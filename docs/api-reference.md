# API Reference

Package: **`to.my.prei.uf.api`** (pure Java, zero MC/loader deps).

- Network methods run off the main thread and return `CompletableFuture`.
- Listeners (`onMessage`, `addStateListener`) run on the **MC client main thread**.

## `UniversalFriends`

| Method | Return | Thread | Notes |
| --- | --- | --- | --- |
| `getAuthState()` | `UfAuthState` | Local | `SIGNED_OUT`, `SIGNING_IN`, `SIGNED_IN`, or `ERROR`. |
| `getSelfUuid()` | `UUID` | Local | Signed-in UUID, or `null`. |
| `getSelfName()` | `String` | Local | Signed-in username, or `null`. |
| `getLastError()` | `String` | Local | Last auth error, or `null`. |
| `signInAsync()` | `CompletableFuture<Void>` | Async | Starts MC-backed `authlib` -> `uf-auth` login. |
| `getFriends()` | `List<UfFriend>` | Local | Cached accepted friends. |
| `getPendingRequests()` | `List<UfPendingRequest>` | Local | Cached pending requests (fetched on demand). |
| `isFriend(UUID uuid)` | `boolean` | Local | Cache lookup; zero network cost. |
| `sendFriendRequest(String usernameOrUuid)` | `CompletableFuture<Void>` | Async | Auto-accepts mutual pending; surfaces error codes on failure. |
| `respondToRequest(UUID uuid, boolean accept)` | `CompletableFuture<Void>` | Async | `true`: accept. `false`: decline incoming (`declined`) or cancel outgoing (delete). |
| `removeFriend(UUID uuid)` | `CompletableFuture<Void>` | Async | Removes accepted friend. |
| `refreshFriendsAsync()` | `CompletableFuture<Void>` | Async | Manual backend refresh. |
| `getFriendProof(UUID friendUuid)` | `CompletableFuture<UfProof>` | Async | Cached or fresh Ed25519 JWT (10m TTL). |
| `sendMessage(UUID to, String modId, String title, String body, Duration ttl)` | `CompletableFuture<Void>` | Async | Friends-only; `modId` 1–64 chars, `title` <= 64, `body` <= 24,576 UTF-8 bytes, `ttl` <= 30m. |
| `onMessage(String modId, Consumer<UfMessage> handler)` | `AutoCloseable` | Client main | Safe before login; scoped to `modId`; `.close()` unsubscribes. |
| `addStateListener(Runnable listener)` | `AutoCloseable` | Client main | Fires on auth/friend-list updates; `.close()` unsubscribes. |

## Models

### `UfAuthState` (enum)
`SIGNED_OUT`, `SIGNING_IN`, `SIGNED_IN`, `ERROR`

### `UfFriend`
| Method | Return |
| --- | --- |
| `getUuid()` | `UUID` |
| `getName()` | `String` |

### `UfPendingRequest`
| Method | Return | Notes |
| --- | --- | --- |
| `getUuid()` | `UUID` | Peer UUID |
| `getName()` | `String` | Peer username |
| `getDirection()` | `Direction` | `INCOMING` or `OUTGOING` |
| `getCreatedAt()` | `Instant` | Request creation time |

### `UfMessage`
| Method | Return | Notes |
| --- | --- | --- |
| `getId()` | `long` | Message ID |
| `getSenderUuid()` | `UUID` | Accepted friend UUID |
| `getModId()` | `String` | Explicit sender `modId` |
| `getTitle()` | `String` | <= 64 chars |
| `getBody()` | `String` | Plain text or JSON (<= 24,576 UTF-8 bytes) |
| `getCreatedAt()` | `Instant` | Creation time |
| `getExpiresAt()` | `Instant` | Expiry time (<= 30m from creation) |

### `UfProof`
| Method | Return | Notes |
| --- | --- | --- |
| `getToken()` | `String` | Compact Ed25519 JWT |
| `getFriendUuid()` | `UUID` | Verified friend UUID |
| `getExpiresAt()` | `Instant` | Expiration time (10m TTL) |
