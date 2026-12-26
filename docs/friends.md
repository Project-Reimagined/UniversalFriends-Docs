---
order: 4
---

# Friends & Privacy

## Reading (local, no network)

```java
boolean friends = UniversalFriends.isFriend(playerUuid);
List<UfFriend> list = UniversalFriends.getFriends();
List<UfPendingRequest> pending = UniversalFriends.getPendingRequests();
```

- A background poll (every 10 seconds by default) updates **accepted friends** only.
- Pending requests and notices are loaded by `refreshFriendsAsync()`, by friend actions and by opening the Friends screen. Right after sign-in the pending list can be empty until one of these happens.
- `addStateListener` fires on sign-in changes and after each refresh, including background polls where nothing changed. Keep it cheap.

## Actions

```java
UniversalFriends.sendFriendRequest("Alex");          // username, UUID string or invite code
UniversalFriends.respondToRequest(uuid, true);       // accept an incoming request
UniversalFriends.respondToRequest(uuid, false);      // decline incoming, or cancel outgoing
UniversalFriends.removeFriend(uuid);
UniversalFriends.refreshFriendsAsync();
```

These act as the player. Only call them in response to something the player did.

## How requests behave

- If both players request each other, they become friends.
- A player whose request was declined cannot send it again. The one who declined can still send a request later, which makes them friends.
- Cancelling an outgoing request deletes it.
- Unanswered requests are deleted after 30 days.

## Player settings

These are in the Friends screen under **Settings**; they are not part of the public API.

| Setting | Effect |
| --- | --- |
| Friend requests: Everyone / Mutuals only / Off | Who can send this player a new request. Default: Everyone. |
| Sync Minecraft friends | On by default. See below. |
| Decline All | Declines every incoming request, after a confirmation. |
| Invite Codes | Create and revoke invite codes. |

### Minecraft friends auto-sync

When on, UF reads the built-in Minecraft friends list at sign-in (up to 100 entries) and sends a UF friend request to those who use UF, accepting requests they already sent. Their privacy settings still apply.

### Invite codes

A code looks like `XXXXX-XXXXX` and can be typed wherever a username is accepted, including `sendFriendRequest`. A code works even when its owner has requests set to Off, but the owner still has to accept. When creating one, the player picks how long it lasts (1, 24, 72 or 168 hours) and how many uses it has (1, 5, 10 or 25). An account can have 5 active codes.

## Limits

| Limit | Value |
| --- | --- |
| Friend requests sent | 20 per hour |
| Invite codes redeemed | 10 attempts per hour |
| Incoming pending requests | 100 per player |

## Errors from `sendFriendRequest`

The future fails with a `UfApiException` whose message starts with a code:

| Code | Meaning |
| --- | --- |
| `already_pending` | A request is already waiting. |
| `already_friends` | You are already friends. |
| `declined` | This player declined you before. |
| `user_not_found` | No UF player with that name or UUID. |
| `privacy_blocked` | The player's settings don't allow the request. |
| `inbox_full` | The player has 100 pending requests. |
| `rate_limited` | Too many requests; try later. |
| `invalid_code` | The invite code is wrong, expired or used up. |
| `own_code` | You entered your own invite code. |

Other failures (not signed in, network errors, maintenance, invalid input) have no code, so always show a fallback.

```java
UniversalFriends.sendFriendRequest(input).whenComplete((ignored, error) -> {
    if (error == null) return;
    Throwable cause = error instanceof CompletionException && error.getCause() != null
        ? error.getCause() : error;
    String message = String.valueOf(cause.getMessage());
    Minecraft.getInstance().execute(() -> showError(message)); // showError is yours
});
```

## Maintenance and old versions

The server can switch on maintenance mode or require a newer UF version. While it does, `getAuthState()` returns `ERROR`, `getLastError()` says why, and actions fail with the same message. UF checks again every 5 minutes and reconnects by itself. `getFriends()` and `isFriend()` keep returning the last cached list.
