# Friends & Privacy

UniversalFriends maintains an in-memory local cache of friendships so mods can check friend status instantly on the render or tick thread without blocking on HTTP calls.

## Reading the Local Cache

All cache reads are synchronous, non-blocking, and perform zero network calls:

```java
import java.util.List;
import java.util.UUID;
import to.my.prei.uf.api.UfFriend;
import to.my.prei.uf.api.UfPendingRequest;
import to.my.prei.uf.api.UniversalFriends;

public final class FriendCacheExample {
    public static boolean canInvite(UUID playerUuid) {
        return UniversalFriends.isFriend(playerUuid);
    }

    public static void printSummary() {
        List<UfFriend> friends = UniversalFriends.getFriends();
        List<UfPendingRequest> pending = UniversalFriends.getPendingRequests();

        System.out.println("Accepted friends: " + friends.size());
        for (UfFriend friend : friends) {
            System.out.println(" - " + friend.getName() + " (" + friend.getUuid() + ")");
        }

        System.out.println("Cached pending requests: " + pending.size());
        for (UfPendingRequest req : pending) {
            System.out.println(" - [" + req.getDirection() + "] " + req.getName() + " at " + req.getCreatedAt());
        }
    }
}
```

### Polling vs. On-Demand Fetching

- Background daemon polls run every **10 seconds** by default (remotely configurable via Supabase `app_config.poll_interval_seconds`).
- Background polls fetch **`accepted` friendships only**.
- Pending requests are fetched **on demand** (for example, when the player opens `FriendsScreen`).
- Call `UniversalFriends.refreshFriendsAsync()` when your mod explicitly needs an immediate refresh from the backend.

### Reacting to Cache Changes

Subscribe with `addStateListener(Runnable)` to update UI or caches whenever auth state or the friends list changes. The callback runs on the Minecraft client main thread:

```java
import to.my.prei.uf.api.UniversalFriends;

public final class StateListenerExample {
    private AutoCloseable subscription;

    public void attach(Runnable onUpdate) {
        detach();
        this.subscription = UniversalFriends.addStateListener(onUpdate);
    }

    public void detach() {
        if (this.subscription != null) {
            try {
                this.subscription.close();
            } catch (Exception ignored) {
                // Nothing to recover during listener cleanup.
            }
            this.subscription = null;
        }
    }
}
```

## Managing Friend Requests and Friendships

All mutation methods run off the main thread and return `CompletableFuture<Void>`.

### Send a Request

`sendFriendRequest(String usernameOrUuid)` accepts either a Minecraft username or a UUID string:

```java
UniversalFriends.sendFriendRequest("Alex")
    .thenRun(() -> System.out.println("Friend request sent or auto-accepted."))
    .exceptionally(err -> {
        System.err.println("Request failed: " + err.getMessage());
        return null;
    });
```

### Accept, Decline, or Cancel a Request

`respondToRequest(UUID uuid, boolean accept)` behaves differently depending on `accept` and request direction (`UfPendingRequest.Direction.INCOMING` vs. `OUTGOING`):

| Call | Direction | Backend Effect |
| --- | --- | --- |
| `respondToRequest(uuid, true)` | `INCOMING` | Moves the relationship to `accepted`. |
| `respondToRequest(uuid, false)` | `INCOMING` | Marks the relationship `declined`, blocking the sender from re-requesting you. |
| `respondToRequest(uuid, false)` | `OUTGOING` | Cancels the outgoing request by deleting the row (does not mark `declined`). |

```java
import java.util.UUID;
import to.my.prei.uf.api.UfPendingRequest;
import to.my.prei.uf.api.UniversalFriends;

public final class RequestActions {
    public static void handleIncoming(UfPendingRequest req, boolean accept) {
        if (req.getDirection() == UfPendingRequest.Direction.INCOMING) {
            UniversalFriends.respondToRequest(req.getUuid(), accept)
                .exceptionally(err -> {
                    System.err.println("Failed to respond: " + err.getMessage());
                    return null;
                });
        }
    }

    public static void cancelOutgoing(UUID targetUuid) {
        UniversalFriends.respondToRequest(targetUuid, false)
            .exceptionally(err -> {
                System.err.println("Failed to cancel request: " + err.getMessage());
                return null;
            });
    }
}
```

### Remove a Friend

```java
UniversalFriends.removeFriend(friendUuid)
    .thenRun(() -> System.out.println("Friend removed."))
    .exceptionally(err -> {
        System.err.println("Failed to remove friend: " + err.getMessage());
        return null;
    });
```

## Friendship State Machine

Relationships move through three statuses: `pending`, `accepted`, and `declined`.

| Current State | Action | Resulting State |
| --- | --- | --- |
| None | A sends request to B | `pending` (A to B) |
| `pending` (B to A) | A sends request to B | `accepted` (**auto-accept**) |
| `pending` (A to B) | B accepts (`respondToRequest(A, true)`) | `accepted` |
| `pending` (A to B) | B declines (`respondToRequest(A, false)`) | `declined` |
| `pending` (A to B) | A cancels (`respondToRequest(B, false)`) | Row deleted (none) |
| `pending` | Unanswered for 30 days | Row auto-deleted |
| `declined` (A declined by B) | A tries to send request to B | Rejected with `declined` error |
| `declined` (A declined by B) | B changes their mind and promotes it | `accepted` |
| `accepted` | Either player calls `removeFriend` | Removed (not friends) |

Key behavior to keep in mind:

- **Auto-accept on mutual request:** If A sends a request to B while B already has a `pending` request to A, the backend promotes it directly to `accepted`.
- **Decline protection:** When B declines A, A cannot spam re-requests. Only B changing their mind promotes the row to `accepted`.
- **Cancel resets cleanly:** Canceling an outgoing request deletes the row rather than creating a `declined` block.

## Privacy Modes

Each player profile has a friend-request privacy mode:

| Privacy Mode | Behavior |
| --- | --- |
| `everyone` *(default)* | Any eligible player can send a friend request (subject to limits and `declined` blocks). |
| `mutuals_only` | Only players who share at least one mutual friend can send a request. |
| `off` | Incoming friend requests are blocked. |

## Server-Side Protections & Rate Limits

| Protection | Limit |
| --- | --- |
| Manual friend requests sent | **20 per hour** per sender |
| Incoming pending requests | **100 maximum** per player |
| Stale pending request cleanup | Auto-deleted after **30 days** |

## Error Handling on `sendFriendRequest`

When `sendFriendRequest` fails, the returned `CompletableFuture` completes exceptionally. Because `to.my.prei.uf.api` does not define a separate custom exception class, inspect the failure's message (unwrapping `CompletionException` if needed) for these surfaced error conditions:

| Error Condition | Meaning | Suggested UI Message |
| --- | --- | --- |
| `already_pending` | A pending request already exists for this player. | "A friend request is already pending." |
| `already_friends` | You are already accepted friends with this player. | "You are already friends." |
| `declined` | This player previously declined your request and cannot be re-requested. | "Unable to send request to this player." |
| `user_not_found` | No UniversalFriends account matched that username or UUID. | "Player not found." |
| `privacy_blocked` | Target privacy settings (`mutuals_only` or `off`) reject your request. | "This player is not accepting friend requests." |
| `inbox_full` | Target has reached the 100 incoming pending request cap. | "This player's pending request inbox is full." |
| `rate_limited` | Sender exceeded 20 manual requests per hour. | "Too many requests sent. Try again later." |

Example failure handler:

```java
import java.util.concurrent.CompletionException;
import to.my.prei.uf.api.UniversalFriends;

public final class RequestErrorHandler {
    public static void send(String usernameOrUuid) {
        UniversalFriends.sendFriendRequest(usernameOrUuid).exceptionally(ex -> {
            Throwable cause = (ex instanceof CompletionException && ex.getCause() != null)
                ? ex.getCause()
                : ex;
            String message = cause.getMessage() == null ? "" : cause.getMessage();

            if (message.contains("rate_limited")) {
                System.err.println("Rate limit reached (20 requests/hour).");
            } else if (message.contains("privacy_blocked")) {
                System.err.println("Target player's privacy settings block this request.");
            } else if (message.contains("inbox_full")) {
                System.err.println("Target player's incoming inbox is full (100 max).");
            } else if (message.contains("declined")) {
                System.err.println("Request blocked because a previous request was declined.");
            } else if (message.contains("already_friends")) {
                System.err.println("You are already friends.");
            } else if (message.contains("already_pending")) {
                System.err.println("A request is already pending.");
            } else if (message.contains("user_not_found")) {
                System.err.println("User not found.");
            } else {
                System.err.println("Friend request failed: " + message);
            }
            return null;
        });
    }
}
```
