# Getting Started

This guide shows how to add **UniversalFriends (`universalfriends`)** to a Minecraft `26.3` mod, guard calls when UF is optional, and verify your integration with a minimal working example.

## 1. Add UniversalFriends as a Dependency

No official Maven coordinates are hardcoded here—replace `<repository-url>`, `<group>`, `<artifact>`, and `<version>` with the artifact published for your target release (for example, your chosen Maven or Modrinth Maven placeholder).

### Fabric (`build.gradle`)

```groovy
repositories {
    maven {
        name = "UniversalFriendsPlaceholder"
        url = uri("<repository-url>")
    }
}

dependencies {
    // Compile against the API without requiring UF at runtime.
    modCompileOnly "<group>:<artifact>:<version>"

    // Optional: include UF in your development client.
    modLocalRuntime "<group>:<artifact>:<version>"
}
```

Declare UF as optional in `fabric.mod.json`:

```json
{
  "suggests": {
    "universalfriends": "*"
  }
}
```

If your mod cannot function without UF, move `"universalfriends"` into `"depends"` with your minimum `<version>` constraint (for example, `">=<version>"`).

### NeoForge (`build.gradle`)

```groovy
repositories {
    maven {
        name = "UniversalFriendsPlaceholder"
        url = uri("<repository-url>")
    }
}

dependencies {
    // Compile against the API without requiring UF at runtime.
    compileOnly "<group>:<artifact>:<version>"

    // Optional: include UF in your development client.
    runtimeOnly "<group>:<artifact>:<version>"
}
```

Declare UF as a client-side optional dependency in `META-INF/neoforge.mods.toml`:

```toml
[[dependencies.<your_mod_id>]]
    modId = "universalfriends"
    type = "optional"
    versionRange = "[<version>,)"
    ordering = "NONE"
    side = "CLIENT"
```

Note: Dependency configuration names (`modCompileOnly` / `modLocalRuntime` on Fabric, `compileOnly` / `runtimeOnly` on NeoForge) should match the Gradle plugin setup you use for Minecraft `26.3`.

## 2. Guard Classloading When UF Is Optional

Never reference classes in `to.my.prei.uf.api` directly from your main mod entrypoint or common/server classes. If UF is not installed (or when running on a dedicated server), the JVM would throw `NoClassDefFoundError` when loading a class that references `UniversalFriends` in its bytecode.

Check for `universalfriends` first, then delegate into a separate client-only bridge class.

### Fabric Loader Check

```java
import net.fabricmc.loader.api.FabricLoader;

public final class UfIntegration {
    private static final String UF_MOD_ID = "universalfriends";

    public static void initIfPresent() {
        if (FabricLoader.getInstance().isModLoaded(UF_MOD_ID)) {
            UfBridge.init();
        }
    }
}
```

### NeoForge Loader Check

```java
import net.neoforged.fml.ModList;

public final class UfIntegration {
    private static final String UF_MOD_ID = "universalfriends";

    public static void initIfPresent() {
        if (ModList.get().isLoaded(UF_MOD_ID)) {
            UfBridge.init();
        }
    }
}
```

Because `UfBridge.init()` is only called inside the `if` branch, the JVM never loads `UfBridge` when UF is absent.

## 3. Minimal 10-Line "Hello World"

Put this inside your isolated client-only bridge class. It listens for incoming messages scoped to your `modId`, checks the local friend cache, and sends a message:

```java
import java.time.Duration;
import java.util.UUID;
import to.my.prei.uf.api.UniversalFriends;

public final class UfBridge {
    private static final String MOD_ID = "your_mod_id";

    public static AutoCloseable init() {
        return UniversalFriends.onMessage(MOD_ID, msg ->
            System.out.println("[" + msg.getTitle() + "] from " + msg.getSenderUuid() + ": " + msg.getBody()));
    }

    public static void ping(UUID target) {
        if (UniversalFriends.isFriend(target)) {
            UniversalFriends.sendMessage(target, MOD_ID, "ping", "hello", Duration.ofMinutes(5));
        }
    }
}
```

What this demonstrates:

1. **Safe before sign-in:** `onMessage` can be registered immediately during client initialization, before the player authenticates.
2. **Main-thread callbacks:** The lambda passed to `onMessage` runs on the Minecraft client main thread, so reading client state is safe.
3. **Zero-cost cache check:** `isFriend(target)` checks the local accepted-friends cache with no network request.
4. **Off-thread networking:** `sendMessage(...)` runs asynchronously off the main thread and returns a `CompletableFuture<Void>`.
5. **Unsubscribing:** Hold onto the returned `AutoCloseable` and call `.close()` when your mod or screen tears down.

## 4. Handling Auth State and Errors

Your mod does not need to manage tokens or run login flows manually—UF handles `authlib` `joinServer` authentication, in-memory sessions, and automatic refresh. When you want to display status or trigger sign-in explicitly:

```java
import to.my.prei.uf.api.UfAuthState;
import to.my.prei.uf.api.UniversalFriends;

public final class UfAuthHelper {
    public static void logAuthStatus() {
        UfAuthState state = UniversalFriends.getAuthState();
        if (state == UfAuthState.SIGNED_IN) {
            System.out.println("Signed in as " + UniversalFriends.getSelfName() + " (" + UniversalFriends.getSelfUuid() + ")");
        } else if (state == UfAuthState.ERROR) {
            System.err.println("UF auth error: " + UniversalFriends.getLastError());
        } else {
            System.out.println("UF auth state: " + state);
        }
    }

    public static void ensureSignedIn() {
        if (UniversalFriends.getAuthState() == UfAuthState.SIGNED_OUT
                || UniversalFriends.getAuthState() == UfAuthState.ERROR) {
            UniversalFriends.signInAsync().exceptionally(err -> {
                System.err.println("UF sign-in failed: " + err.getMessage());
                return null;
            });
        }
    }
}
```

## 5. Testing in Development

- Open the built-in `FriendsScreen` using the `O` key or the centered `UF` button on the Title or Pause screens.
- Launch your dev client with a valid authenticated Minecraft session so `authlib` `joinServer` can complete the `uf-auth` handshake.
- Read [Friends & Privacy](./friends.md) next to build friend-aware features, or jump straight to [Messaging](./messaging.md) and [Cryptographic Proofs](./proofs.md).
