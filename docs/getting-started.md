---
order: 2
---

# Getting Started

## 1. Add the dependency

::: warning Not published yet
There are no public Maven or Modrinth coordinates for UniversalFriends yet. `<repository-url>`, `<group>`, `<artifact>` and `<version>` below are placeholders. Until it is published, compile against a jar you have been given: `compileOnly files("libs/<uf-jar-name>.jar")`.
:::

Minecraft 26.x is unobfuscated, so use plain `compileOnly` / `runtimeOnly`, not the `mod*` remapping configurations.

```groovy
repositories {
    maven { url = uri("<repository-url>") }
}
dependencies {
    compileOnly "<group>:<artifact>:<version>"
    runtimeOnly "<group>:<artifact>:<version>" // optional: load UF in your dev client
}
```

Pick the artifact for your loader. If you load UF in a Fabric dev client, Fabric API must be present too.

## 2. Declare it as optional

Fabric, `fabric.mod.json`:

```json
{ "suggests": { "universalfriends": "*" } }
```

NeoForge, `META-INF/neoforge.mods.toml`:

```toml
[[dependencies.yourmod]]
modId = "universalfriends"
type = "optional"
versionRange = "[1.0.0,)"
ordering = "NONE"
side = "CLIENT"
```

If your mod cannot work without UF, use `depends` (Fabric) or `type = "required"` (NeoForge).

## 3. Guard the class loading

For an optional dependency, keep every `to.my.prei.uf` import inside one client-only class (here `UfBridge`), and only touch that class after checking that UF is loaded. Never call it from common or server code.

Fabric:

```java
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.loader.api.FabricLoader;

public final class YourModClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        if (FabricLoader.getInstance().isModLoaded("universalfriends")) {
            UfBridge.init();
        }
    }
}
```

NeoForge:

```java
import net.neoforged.api.distmarker.Dist;
import net.neoforged.fml.ModList;
import net.neoforged.fml.common.Mod;

@Mod(value = "yourmod", dist = Dist.CLIENT)
public final class YourModClient {
    public YourModClient() {
        if (ModList.get().isLoaded("universalfriends")) {
            UfBridge.init();
        }
    }
}
```

Forge:

```java
import net.minecraftforge.fml.ModList;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.loading.FMLEnvironment;

@Mod("yourmod")
public final class YourModForge {
    public YourModForge() {
        if (FMLEnvironment.dist.isClient() && ModList.isLoaded("universalfriends")) {
            UfBridge.init();
        }
    }
}
```

In Forge's `META-INF/mods.toml`, dependencies use `mandatory = true` or `false` instead of `type`.

## 4. Write the bridge

```java
import to.my.prei.uf.api.UniversalFriends;

public final class UfBridge {
    private static final String MOD_ID = "yourmod";

    public static void init() {
        UniversalFriends.onMessage(MOD_ID, msg ->
            System.out.println("[" + msg.getTitle() + "] " + msg.getBody()));

        UniversalFriends.addStateListener(() ->
            System.out.println("UF: " + UniversalFriends.getAuthState()
                + ", friends: " + UniversalFriends.getFriends().size()));
    }
}
```

Mod load order doesn't matter: `onMessage` and `addStateListener` work even if you call them before UF has initialised. Actions such as `sendMessage` need UF to be signed in, and return a failed future otherwise.

Both callbacks run on the client main thread. Futures returned by actions do **not** (see [threading](./api-reference.md#threading)).

Next: [sign in from your IDE](./developer-setup.md).
