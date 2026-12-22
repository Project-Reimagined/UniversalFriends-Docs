# API Reference

All public types live in package **`to.my.prei.uf.api`** with zero Minecraft or mod-loader dependencies.

## Threading Contract

- **Synchronous cache/state methods:** Return immediately from memory with zero network cost.
- **Network methods:** Run off the main thread and return `CompletableFuture`.
- **Listener callbacks:** Lambdas passed to `onMessage` and `addStateListener` execute on the **Minecraft client main thread**.

---

## `UniversalFriends`

Static entry point for authentication, friendships, cryptographic proofs, and mod-scoped messaging.

| Method | Parameters | Return Type | Thread Behavior | Notes |
| --- | --- | --- | --- | --- |
| `getAuthState()` | None | `UfAuthState` | Synchronous (local) | Returns `SIGNED_OUT`, `SIGNING_IN`, `SIGNED_IN`, or `ERROR`. |
| `getSelfUuid()` | None | `UUID` | Synchronous (local) | Returns the signed-in player's UUID, or `null` if not signed in. |
| `getSelfName()` | None | `String` | Synchronous (local) | Returns the signed-in player's username, or `null` if not signed in. |
| `getLastError()` | None | `String` | Synchronous (local) | Returns the last authentication error message, or `null`. |
| `signInAsync()` | None | `CompletableFuture<Void>` | Async (off main thread) | Starts Minecraft-backed sign-in via `authlib` `joinServer` and Supabase `uf-auth`. |
| `getFriends()` | None | `List<UfFriend>` | Synchronous (local cache) | Returns cached accepted friends. |
| `getPendingRequests()` | None | `List<UfPendingRequest>` | Synchronous (local cache) | Returns cached pending requests (fetched on demand, not during background polling). |
| `isFriend(UUID uuid)` | `uuid`: target player UUID | `boolean` | Synchronous (local cache) | Fast local check against accepted friends with zero network cost. |
| `sendFriendRequest(String usernameOrUuid)` | `usernameOrUuid`: Minecraft username or UUID string | `CompletableFuture<Void>` | Async (off main thread) | Auto-accepts if target already sent a pending request. Surfaces `already_pending`, `already_friends`, `declined`, `user_not_found`, `privacy_blocked`, `inbox_full`, or `rate_limited` on failure. |
| `respondToRequest(UUID uuid, boolean accept)` | `uuid`: peer UUID; `accept`: response flag | `CompletableFuture<Void>` | Async (off main thread) | `true` accepts an incoming request. `false` declines incoming (marks `declined`, blocking re-request) or cancels outgoing (deletes row). |
| `removeFriend(UUID uuid)` | `uuid`: friend UUID | `CompletableFuture<Void>` | Async (off main thread) | Removes an existing friendship. |
| `refreshFriendsAsync()` | None | `CompletableFuture<Void>` | Async (off main thread) | Triggers an explicit refresh of friends state from the backend. |
| `getFriendProof(UUID friendUuid)` | `friendUuid`: accepted friend UUID | `CompletableFuture<UfProof>` | Async (off main thread) | Returns a cached or freshly signed Ed25519 JWT proof (10-minute / 600s TTL). |
| `sendMessage(UUID to, String modId, String title, String body, Duration ttl)` | `to`: friend UUID; `modId`: 1–64 chars; `title`: <= 64 chars; `body`: <= 24,576 UTF-8 bytes; `ttl`: positive `Duration` (max 30 min / 1800s) | `CompletableFuture<Void>` | Async (off main thread) | Sends a friend-only message scoped to `modId`. Deleted once delivered; expired rows purged every 5 minutes. |
| `onMessage(String modId, Consumer<UfMessage> handler)` | `modId`: 1–64 chars; `handler`: callback | `AutoCloseable` | Callback runs on client main thread | Safe to call before login. Receives only messages matching `modId`. Call `.close()` to unsubscribe. Enables message polling while at least one listener is registered. |
| `addStateListener(Runnable listener)` | `listener`: callback | `AutoCloseable` | Callback runs on client main thread | Fires on auth state or friend-list updates. Call `.close()` to unsubscribe. |

---

## `UfAuthState` (enum)

Represents the current authentication lifecycle state.

| Constant | Description |
| --- | --- |
| `SIGNED_OUT` | No active session. |
| `SIGNING_IN` | Authentication handshake is currently in progress. |
| `SIGNED_IN` | Authenticated session is active in memory (with automatic refresh). |
| `ERROR` | Last authentication attempt failed; inspect `UniversalFriends.getLastError()`. |

---

## `UfFriend`

Represents a cached accepted friend.

| Method | Return Type | Notes |
| --- | --- | --- |
| `getUuid()` | `UUID` | Friend's Minecraft UUID. |
| `getName()` | `String` | Friend's Minecraft username. |

---

## `UfPendingRequest`

Represents a cached pending friend request (incoming or outgoing).

| Method | Return Type | Notes |
| --- | --- | --- |
| `getUuid()` | `UUID` | Other player's Minecraft UUID. |
| `getName()` | `String` | Other player's Minecraft username. |
| `getDirection()` | `Direction` | `INCOMING` or `OUTGOING`. |
| `getCreatedAt()` | `Instant` | Timestamp when the pending request was created. |

### `UfPendingRequest.Direction` (enum)

| Constant | Description |
| --- | --- |
| `INCOMING` | Request sent by another player to the signed-in player. |
| `OUTGOING` | Request sent by the signed-in player to another player. |

---

## `UfMessage`

Represents a delivered mod-scoped message received via `onMessage(...)`.

| Method | Return Type | Notes |
| --- | --- | --- |
| `getId()` | `long` | Unique message identifier. |
| `getSenderUuid()` | `UUID` | Sender's Minecraft UUID (an accepted friend). |
| `getModId()` | `String` | Explicit `modId` set by the sending mod (1–64 chars). |
| `getTitle()` | `String` | Short message label (<= 64 chars). |
| `getBody()` | `String` | Payload string (plain text or JSON, <= 24,576 UTF-8 bytes). |
| `getCreatedAt()` | `Instant` | Timestamp when the message was created. |
| `getExpiresAt()` | `Instant` | Timestamp when the message expires (at most 30 minutes after creation). |

---

## `UfProof`

Represents a signed Ed25519 (`EdDSA`) friendship proof JWT.

| Method | Return Type | Notes |
| --- | --- | --- |
| `getToken()` | `String` | Compact JWT string verified offline against `https://uf.prei.my.to/api/well-known/jwks.json`. |
| `getFriendUuid()` | `UUID` | UUID of the friend attested by this proof (`friend` claim). |
| `getExpiresAt()` | `Instant` | Expiration timestamp matching the JWT `exp` claim (10-minute / 600s TTL). |
