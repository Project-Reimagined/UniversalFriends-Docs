---
order: 7
---

# API Reference

Package `to.my.prei.uf.api`. `UniversalFriends` is a static facade and every method is safe to call before UF initialises.

## Threading

| What | Runs on |
| --- | --- |
| `onMessage` handlers, `addStateListener` listeners | Client main thread |
| Callbacks on returned futures | **Not** guaranteed: usually a UF worker thread, or your own thread if the future was already complete |

In a future callback, use `Minecraft.getInstance().execute(...)` before touching the game, and don't block it. Never call `join()` or `get()` on the main thread.

## `UniversalFriends`

### State and cached data (no network)

| Method | Returns | Before UF initialises |
| --- | --- | --- |
| `isInitialized()` | `boolean` | `false` |
| `getAuthState()` | `UfAuthState` | `SIGNED_OUT` |
| `getLastError()` | `String` or `null` | `null` |
| `getAnnouncement()` | `String` or `null`: a notice from the UF server | `null` |
| `isDevMode()` | `boolean` | `false` |
| `getSelfUuid()` | `UUID` or `null` | `null` |
| `getSelfName()` | `String` or `null` | `null` |
| `getFriends()` | `List<UfFriend>`, unmodifiable | empty |
| `isFriend(UUID uuid)` | `boolean` | `false` |
| `getPendingRequests()` | `List<UfPendingRequest>`, unmodifiable | empty |
| `getNotices()` | `List<UfCore.FriendNotice>` | empty |

### Actions

All return a `CompletableFuture`. Before UF initialises it fails with `UfApiException`.

| Method | Returns | Notes |
| --- | --- | --- |
| `sendFriendRequest(String usernameOrUuid)` | `CompletableFuture<Void>` | Also takes an invite code. [Error codes](./friends.md#errors-from-sendfriendrequest). |
| `respondToRequest(UUID uuid, boolean accept)` | `CompletableFuture<Void>` | `false` declines incoming or cancels outgoing. Fails if there is no such request. |
| `removeFriend(UUID uuid)` | `CompletableFuture<Void>` | |
| `getFriendProof(UUID friendUuid)` | `CompletableFuture<UfProof>` | See [Proofs](./proofs.md). |
| `sendMessage(UUID to, String modId, String title, String body, Duration ttl)` | `CompletableFuture<Void>` | See [Messaging](./messaging.md). Invalid arguments fail the future. |
| `getFriendsLive()` | `CompletableFuture<List<UfFriend>>` | Fetches from the server, at most once per 30 seconds across all mods; otherwise the cached list. |
| `refreshFriendsAsync()` | `CompletableFuture<Void>` | Reloads friends, pending requests and notices. |
| `pollNowAsync()` | `CompletableFuture<Void>` | Fetches waiting messages now, and friends if the cache is old or the Friends screen is open. |
| `signInAsync()` | `CompletableFuture<Void>` | UF already signs in at startup. |

### Listeners and other

| Method | Returns | Notes |
| --- | --- | --- |
| `onMessage(String modId, Consumer<UfMessage> handler)` | `AutoCloseable` | Throws `IllegalArgumentException` for a bad `modId`. |
| `addStateListener(Runnable listener)` | `AutoCloseable` | Fires on auth and friend list updates, not on registration. |
| `hideNotice(UUID uuid, String status)` | `void` | Hides a notice on this computer. |
| `signOut()` | `void` | Signs out **every** mod using UF. Leave this to UF. |

`attachCore` and `detachCore` are used by UF itself. Don't call them.

## Types

### `UfAuthState`

`SIGNED_OUT`, `SIGNING_IN`, `SIGNED_IN`, `ERROR`

### `UfFriend`

`UUID getUuid()`, `String getName()`

### `UfPendingRequest`

`UUID getUuid()`, `String getName()`, `Direction getDirection()` (`UfPendingRequest.Direction.INCOMING` or `OUTGOING`), `Instant getCreatedAt()` (may be `null`)

### `UfMessage`

`long getId()`, `UUID getSenderUuid()`, `String getModId()`, `String getTitle()`, `String getBody()`, `Instant getCreatedAt()`, `Instant getExpiresAt()`

### `UfProof`

`String getToken()`, `UUID getFriendUuid()`, `Instant getExpiresAt()`, `boolean isValidAt(Instant now, Duration refreshBuffer)`

### `UfCore.FriendNotice`

From `to.my.prei.uf.core.UfCore`. Public fields `UUID uuid`, `String name`, `String status` (`"removed"` or `"declined"`).

### `UfApiException`

A `RuntimeException`. `getMessage()`, `int getStatusCode()` (HTTP status, or a matching code; `-1` if none), `boolean isUnauthorized()`. A future may wrap it in `CompletionException`.
