# Friends & Privacy

## Local Cache (Zero Network)

```java
boolean ok = UniversalFriends.isFriend(playerUuid);
List<UfFriend> friends = UniversalFriends.getFriends();
List<UfPendingRequest> pending = UniversalFriends.getPendingRequests();
AutoCloseable sub = UniversalFriends.addStateListener(() -> { /* runs on client main thread */ });
```

- Background poll (10s default, `app_config.poll_interval_seconds`) fetches **`accepted` only**.
- Pending requests fetch **on demand** (e.g., opening `FriendsScreen`).
- Force refresh: `UniversalFriends.refreshFriendsAsync()`.

## Actions (Async, Off Main Thread)

```java
UniversalFriends.sendFriendRequest("Alex");         // username or UUID string
UniversalFriends.respondToRequest(uuid, true);      // accept incoming
UniversalFriends.respondToRequest(uuid, false);     // decline incoming OR cancel outgoing
UniversalFriends.removeFriend(uuid);                // unfriend
```

## State Rules

Statuses: `pending`, `accepted`, `declined`.

- Mutual `pending` requests **auto-accept**.
- Declining an `INCOMING` request sets `declined` and blocks re-requests (only the decliner can promote it to `accepted`).
- Calling `respondToRequest(uuid, false)` on an `OUTGOING` request **deletes the row**.

## Privacy & Limits

| Setting / Limit | Value |
| --- | --- |
| Privacy modes | `everyone` (default), `mutuals_only`, `off` |
| Send rate limit | 20 manual requests / hour / sender |
| Incoming pending cap | 100 max / player |
| Stale pending cleanup | Auto-deleted after 30 days |

## `sendFriendRequest` Error Conditions

Inspect the failed `CompletableFuture` exception message (unwrap `CompletionException` if needed):

| Code | Meaning |
| --- | --- |
| `already_pending` | Pending request already exists. |
| `already_friends` | Already accepted friends. |
| `declined` | Target previously declined you; cannot re-request. |
| `user_not_found` | No matching player found. |
| `privacy_blocked` | Blocked by `mutuals_only` or `off`. |
| `inbox_full` | Target hit 100 incoming pending requests. |
| `rate_limited` | Exceeded 20 manual requests/hour. |
