---
name: universalfriends
description: Integrate the UniversalFriends (UF) Minecraft mod API into a Fabric, NeoForge or Forge mod. Use when a mod needs a friends list, friend checks, messages between friends' clients, or signed friendship proofs for a server.
---

# Integrating UniversalFriends

UniversalFriends is a client-side mod for Fabric, NeoForge and Forge. Its main target is Minecraft 26.3 (Java 25), with ports for other versions; the loader metadata and entrypoint examples below are for 26.x. Mod ID `universalfriends`, API package `to.my.prei.uf.api`, entry point `UniversalFriends` (all static). Docs: https://project-reimagined.github.io/UniversalFriends-Docs/

Do not invent methods, classes or artifact coordinates. Everything public is listed here.

## Before writing code

Ask or check: the loader(s), the mod ID, whether UF is optional (default) or required, and the Minecraft version, and the Modrinth version ID of the matching UF file (ask the user; never guess it).

## Dependency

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

`fabric.mod.json`: `"suggests": { "universalfriends": "*" }`

`neoforge.mods.toml` (replace `yourmod`):

```toml
[[dependencies.yourmod]]
modId = "universalfriends"
type = "optional"
versionRange = "[1.0.0,)"
ordering = "NONE"
side = "CLIENT"
```

For a required dependency use `depends` / `type = "required"`.

## Class guarding

UF is client-only and may be absent. Put all `to.my.prei.uf` imports in one client-only class (`UfBridge`). No UF types in the fields or method signatures of other classes. Call the bridge only behind a loaded check:

```java
// Fabric: in the client entrypoint (ClientModInitializer)
if (net.fabricmc.loader.api.FabricLoader.getInstance().isModLoaded("universalfriends")) {
    UfBridge.init();
}

// NeoForge: in a @Mod(value = "yourmod", dist = Dist.CLIENT) constructor
if (net.neoforged.fml.ModList.get().isLoaded("universalfriends")) {
    UfBridge.init();
}

// Forge: in the @Mod constructor. isLoaded is static; dependencies in mods.toml use mandatory=, not type=
if (net.minecraftforge.fml.loading.FMLEnvironment.dist.isClient()
        && net.minecraftforge.fml.ModList.isLoaded("universalfriends")) {
    UfBridge.init();
}
```

Every later call into `UfBridge` (from keybinds, screens, events) needs the same guard. Load order does not matter for `onMessage` and `addStateListener`.

## Threading

- `onMessage` handlers and state listeners run on the client main thread.
- Future callbacks do NOT reliably run there (usually a UF worker thread). Wrap game access in `Minecraft.getInstance().execute(...)`.
- Never `join()`/`get()` on the main thread, and don't block inside a callback.

## Public API

State and cache, no network, safe any time (defaults in brackets before UF initialises):

| Method | Returns |
| --- | --- |
| `isInitialized()` | `boolean` |
| `getAuthState()` | `UfAuthState`: `SIGNED_OUT`, `SIGNING_IN`, `SIGNED_IN`, `ERROR` [`SIGNED_OUT`] |
| `getLastError()` | `String`, nullable |
| `getAnnouncement()` | `String`, nullable; server notice |
| `isDevMode()` | `boolean` |
| `getSelfUuid()` | `UUID`, nullable |
| `getSelfName()` | `String`, nullable |
| `getFriends()` | `List<UfFriend>`, unmodifiable [empty] |
| `isFriend(UUID)` | `boolean` [`false`] |
| `getPendingRequests()` | `List<UfPendingRequest>` [empty]; loaded at sign-in; see Freshness |
| `getNotices()` | `List<to.my.prei.uf.core.UfCore.FriendNotice>` [empty] |

Actions, each returns a `CompletableFuture` that fails rather than throwing:

| Method | Returns | Errors and notes |
| --- | --- | --- |
| `sendFriendRequest(String usernameOrUuidOrInviteCode)` | `CompletableFuture<Void>` | Message starts with `already_pending`, `already_friends`, `declined`, `user_not_found`, `privacy_blocked`, `inbox_full`, `rate_limited`, `invalid_code` or `own_code`; also fails for invalid names and yourself. 20 per hour; codes 10 per hour. |
| `respondToRequest(UUID, boolean accept)` | `CompletableFuture<Void>` | `false` declines incoming or cancels outgoing. Fails if no such pending request. |
| `removeFriend(UUID)` | `CompletableFuture<Void>` | |
| `getFriendProof(UUID)` | `CompletableFuture<UfProof>` | 10 minute token, cached. Fails for non-friends; 60 per minute. |
| `sendMessage(UUID to, String modId, String title, String body, Duration ttl)` | `CompletableFuture<Void>` | See messaging rules. |
| `getFriendsLive()` | `CompletableFuture<List<UfFriend>>` | Real server fetch, at most once per 30 s across all mods; otherwise the cached list. |
| `refreshFriendsAsync()` | `CompletableFuture<Void>` | Reloads friends, pending and notices. |
| `pollNowAsync()` | `CompletableFuture<Void>` | Fetches waiting messages now; friends if stale or the Friends screen is open. |
| `signInAsync()` | `CompletableFuture<Void>` | UF signs in at startup already; only for a player-pressed retry. |

Any action can also fail with: not initialised, not signed in, network error, `Under maintenance, will reconnect automatically`, or `Please update UniversalFriends (server needs X)`. The exception is usually `UfApiException` (`getMessage()`, `getStatusCode()`, `isUnauthorized()`), possibly wrapped in `CompletionException`; bad or null arguments fail the future with `IllegalArgumentException` or `NullPointerException`.

Listeners and other:

| Method | Returns | Notes |
| --- | --- | --- |
| `onMessage(String modId, Consumer<UfMessage>)` | `AutoCloseable` | Throws `IllegalArgumentException` if `modId` is not 1-64 characters. |
| `addStateListener(Runnable)` | `AutoCloseable` | Fires on auth changes and when friends, requests or notices change. Does not keep UF connected. Not called on registration. |
| `hideNotice(UUID, String status)` | `void` | Only from your own notice UI. |
| `signOut()` | `void` | Signs out every mod. Do not call. |
| `attachCore`, `detachCore` | | Internal. Do not call. |

`AutoCloseable.close()` declares `throws Exception`.

Types:

- `UfFriend`: `getUuid()`, `getName()`
- `UfPendingRequest`: `getUuid()`, `getName()`, `getDirection()` (`UfPendingRequest.Direction.INCOMING`/`OUTGOING`), `getCreatedAt()` (`Instant`, nullable)
- `UfMessage`: `getId()` (`long`), `getSenderUuid()`, `getModId()`, `getTitle()`, `getBody()`, `getCreatedAt()`, `getExpiresAt()`
- `UfProof`: `getToken()`, `getFriendUuid()`, `getExpiresAt()`, `isValidAt(Instant, Duration)`
- `UfCore.FriendNotice`: fields `uuid`, `name`, `status` (`"removed"`/`"declined"`)

Invite code creation, privacy settings and login keys are not in the API; players use the Friends screen (`O`).

## Messaging rules

Friends only. `title` up to 64 characters, `body` up to 24,576 UTF-8 bytes, `ttl` positive and at most 72 h (longer is shortened). At most 50 undelivered messages per sender per recipient across all mods (`Too many undelivered messages to this friend`). Delivered only while a listener is registered (pushed over a realtime connection, or checked every 15 s when that is unavailable), then deleted; no redelivery. Waiting messages are fetched when a listener is added. Success means stored, not read.

## Freshness

There is no timed polling. `getFriends()` and `isFriend()` are synchronous cache reads: loaded at sign-in, kept live while a message listener exists or the Friends screen is open, and otherwise refreshed in the background when read after 5 minutes. Use `getFriendsLive()` when it must be current.

## Do

- Use your own mod ID as `modId`.
- Handle every future's failure and show the player something readable.
- Version message bodies and validate them as untrusted input.
- Degrade cleanly when UF is absent or signed out.

## Don't

- Don't add, accept, decline or remove friends without an explicit player action.
- Don't send messages every tick or on a tight loop.
- Don't call `refreshFriendsAsync()` or `pollNowAsync()` from a state listener (endless loop).
- Don't put secrets or personal data in messages; they are not end-to-end encrypted.
- Don't log or hard-code login keys or proof tokens.
- Don't build your own polling; use the listeners.
- Don't call UF's backend directly.

## Complete example

`UfBridge.java`, client only:

```java
package com.example.yourmod.client;

import net.minecraft.client.Minecraft;
import to.my.prei.uf.api.UfAuthState;
import to.my.prei.uf.api.UfFriend;
import to.my.prei.uf.api.UfMessage;
import to.my.prei.uf.api.UniversalFriends;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletionException;

public final class UfBridge {
    private static final String MOD_ID = "yourmod";

    /** Call once from the client entrypoint, after checking that UF is loaded. */
    public static void init() {
        UniversalFriends.onMessage(MOD_ID, UfBridge::receive);
        UniversalFriends.addStateListener(UfBridge::stateChanged);
    }

    public static List<UfFriend> friends() {
        return UniversalFriends.getFriends();
    }

    /** Call when the player presses your "wave" button. */
    public static void wave(UUID friend) {
        if (UniversalFriends.getAuthState() != UfAuthState.SIGNED_IN || !UniversalFriends.isFriend(friend)) {
            return;
        }
        String body = "{\"v\":1}";
        if (body.getBytes(StandardCharsets.UTF_8).length > 24_576) {
            return;
        }
        UniversalFriends.sendMessage(friend, MOD_ID, "wave", body, Duration.ofHours(1))
                .whenComplete((ignored, error) -> Minecraft.getInstance().execute(() ->
                        System.out.println(error == null ? "Wave sent" : "Wave failed: " + errorText(error))));
    }

    private static void receive(UfMessage message) {
        if ("wave".equals(message.getTitle())) {
            System.out.println("Wave from " + message.getSenderUuid());
        }
    }

    private static void stateChanged() {
        // Runs often: only update cheap UI state here.
    }

    private static String errorText(Throwable error) {
        Throwable cause = error instanceof CompletionException && error.getCause() != null
                ? error.getCause() : error;
        return String.valueOf(cause.getMessage());
    }
}
```

## Friendship proofs on a server

Send `proof.getToken()` to the server. It is a JWT with header `alg=EdDSA`, `typ=JWT`, `kid`, and claims `iss` (`https://universalfriends.invalid`), `sub` (requesting player), `friend`, `iat`, `exp` (10 minutes). Public keys: https://project-reimagined.github.io/UniversalFriends-Docs/jwks.json

The server must verify the Ed25519 signature, `iss`, `exp`, `friend`, and that `sub` equals the UUID the server itself authenticated. Proofs stay valid until `exp` even if the friendship ends.

## Testing from an IDE

No Minecraft login in the IDE is needed. In a normal signed-in game press `O`, type `DEV-MODE` in the add-friend box and press Add 7 times, open Dev Mode and create a login key. The developer then sets `UF_USERNAME` (the account the key belongs to) and `UF_KEY` in the run configuration. Ask the developer to do this; never ask them to paste the key into chat or commit it.
