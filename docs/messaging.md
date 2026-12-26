---
order: 5
---

# Messaging

Short-lived messages between accepted friends, routed by mod ID.

## Send and receive

```java
private static final String MOD_ID = "yourmod";

AutoCloseable subscription = UniversalFriends.onMessage(MOD_ID, msg -> {
    if ("joinRequest".equals(msg.getTitle())) {
        System.out.println(msg.getSenderUuid() + " -> " + msg.getBody());
    }
});

UniversalFriends.sendMessage(friendUuid, MOD_ID, "joinRequest",
        "{\"v\":1,\"world\":\"lobby\"}", Duration.ofHours(24))
    .whenComplete((ignored, error) -> {
        if (error != null) System.out.println("Not sent: " + error.getMessage());
    });
```

## Limits

| Field | Rule |
| --- | --- |
| `modId` | 1 to 64 characters. Use your own mod ID. |
| `title` | Up to 64 characters |
| `body` | Up to 24,576 bytes of UTF-8 |
| `ttl` | Positive; longer than 72 hours is shortened to just under 72 hours |
| Recipients | Accepted friends only |
| Undelivered | 50 per sender per recipient, across all mods |

At the cap, sending fails with a message containing `Too many undelivered messages to this friend`. It clears as the friend receives messages or they expire.

## Delivery

- Your listener only receives messages sent with the same `modId`.
- UF polls every 10 seconds by default, and only for mod IDs that have a listener.
- A message waits until the friend is online with a listener, or until it expires.
- Once fetched it is handed to listeners and deleted from the server. It is not redelivered if your handler throws, so don't treat messages as storage.
- The completed send future means the server stored the message, not that the friend read it.
- Handlers run on the client main thread.
- Unsubscribe with `subscription.close()` (it declares `throws Exception`).

## Good practice

- Check size in bytes: `body.getBytes(StandardCharsets.UTF_8).length`.
- Version your payloads (`"v":1`), use `title` to route, ignore titles you don't know.
- Treat every body as untrusted input. Any mod on the sender's client can send with your `modId`.
- Messages are not end-to-end encrypted. Don't send secrets (see [Privacy](./privacy.md)).
- Don't send on a timer or every tick; combine updates.
