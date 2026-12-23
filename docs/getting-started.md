# Getting Started

Replace `<repository-url>`, `<group>`, `<artifact>`, `<version>`, and `<your_mod_id>` with your real values (placeholders).

## 1. Add Dependency

### Fabric (`build.gradle`)

```groovy
repositories {
    maven { url = uri("<repository-url>") }
}
dependencies {
    modCompileOnly "<group>:<artifact>:<version>"
    modLocalRuntime "<group>:<artifact>:<version>" // optional, dev client only
}
```

`fabric.mod.json` (use `"depends"` if required):

```json
{ "suggests": { "universalfriends": "*" } }
```

### NeoForge (`build.gradle`)

```groovy
repositories {
    maven { url = uri("<repository-url>") }
}
dependencies {
    compileOnly "<group>:<artifact>:<version>"
    runtimeOnly "<group>:<artifact>:<version>" // optional, dev client only
}
```

`META-INF/neoforge.mods.toml`:

```toml
[[dependencies.<your_mod_id>]]
    modId = "universalfriends"
    type = "optional"
    versionRange = "[<version>,)"
    ordering = "NONE"
    side = "CLIENT"
```

## 2. Guard Optional Classloading

Never import `to.my.prei.uf.api` in common/server classes. Check first, then call an isolated client-only bridge class:

```java
// Fabric
if (FabricLoader.getInstance().isModLoaded("universalfriends")) UfBridge.init();

// NeoForge
if (ModList.get().isLoaded("universalfriends")) UfBridge.init();
```

## 3. Hello World (`UfBridge.java`)

```java
import java.time.Duration;
import java.util.UUID;
import to.my.prei.uf.api.UniversalFriends;

public final class UfBridge {
    private static final String MOD_ID = "your_mod_id";

    public static AutoCloseable init() {
        return UniversalFriends.onMessage(MOD_ID, msg ->
            System.out.println("[" + msg.getTitle() + "] " + msg.getBody()));
    }

    public static void ping(UUID target) {
        if (UniversalFriends.isFriend(target))
            UniversalFriends.sendMessage(target, MOD_ID, "ping", "hello", Duration.ofMinutes(5));
    }
}
```

- `onMessage` is safe before sign-in; callback runs on the MC client main thread.
- Keep the `AutoCloseable` and call `.close()` on teardown.
- Dev testing requires a valid authenticated MC session (for `authlib` `joinServer`). Press `O` or click `UF` on Title/Pause to open `FriendsScreen`.
