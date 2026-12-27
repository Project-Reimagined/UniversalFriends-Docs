---
order: 2
---

# Getting Started

## 1. Add the dependency

UniversalFriends is served by the [Modrinth Maven](https://support.modrinth.com/en/articles/8801191-modrinth-maven). The coordinate is `maven.modrinth:zN41HbYO:<version-id>`, where `zN41HbYO` is UF's project ID.

Each file on Modrinth has its own version ID, shown on that version's page. Pick the one that matches **your loader and Minecraft version** (for example, `o0hItSPa` is one such ID).

```groovy
repositories {
    exclusiveContent {
        forRepository {
            maven {
                name = "Modrinth"
                url = "https://api.modrinth.com/maven"
            }
        }
        // forRepositories(fg.repository) // uncomment when using ForgeGradle
        filter { includeGroup "maven.modrinth" }
    }
}
dependencies {
    // Minecraft 26.x (unobfuscated)
    compileOnly "maven.modrinth:zN41HbYO:<version-id>"
    runtimeOnly "maven.modrinth:zN41HbYO:<version-id>" // optional: load UF in your dev client
}
```

On Minecraft 1.21.11 and older, the jar must be remapped to your mappings:

| Build tool | Instead of `compileOnly` / `runtimeOnly` |
| --- | --- |
| Loom (Fabric or Architectury) | `modCompileOnly` / `modRuntimeOnly` |
| ForgeGradle | wrap the coordinate in `fg.deobf(...)` |

The Modrinth Maven has no transitive dependency information, so add what your loader needs yourself: on Fabric, UF needs Fabric API at runtime.

## 2. Declare it as optional

The examples from here on are for Minecraft 26.x. The `UniversalFriends` API is the same on older versions, but loader metadata and entrypoints follow that version's own conventions.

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
