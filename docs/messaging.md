# Messaging

Friends-only, ephemeral, `modId`-scoped delivery. Pass `modId` explicitly (no auto-detection).

## Limits & Rules

| Field | Rule |
| --- | --- |
| `modId` | 1–64 chars (explicit; listeners only receive matching `modId`) |
| `title` | <= 64 chars (e.g., `joinRequest`, `systemSpecs`) |
| `body` | <= 24 KB (**24,576 UTF-8 bytes**), plain text or JSON |
| `ttl` | Positive `Duration`, capped at **30 min (1800s)** |
| Recipients | `accepted` friends only |
| Cleanup | Deleted on delivery; expired rows purged by `pg_cron` every 5 min |

## Polling & Lifecycle

- Polls PostgREST every **10s** default (`app_config.poll_interval_seconds`).
- **Listener-gated:** polls messages only when >= 1 `onMessage` listener is active.
- Safe to register `onMessage` before sign-in.
- Handler runs on the MC client main thread. Call `.close()` to unsubscribe.

## Send & Listen

```java
import java.time.Duration;
import java.util.UUID;
import to.my.prei.uf.api.UfMessage;
import to.my.prei.uf.api.UniversalFriends;

private static final String MOD_ID = "your_mod_id";

AutoCloseable sub = UniversalFriends.onMessage(MOD_ID, (UfMessage msg) -> {
    if ("joinRequest".equals(msg.getTitle())) {
        System.out.println(msg.getSenderUuid() + " -> " + msg.getBody());
    }
});

if (UniversalFriends.isFriend(targetUuid)) {
    UniversalFriends.sendMessage(
        targetUuid,
        MOD_ID,
        "joinRequest",
        "{\"v\":1,\"world\":\"lobby\"}",
        Duration.ofMinutes(10)
    );
}
```

## Best Practices

- Measure `body` in UTF-8 bytes (`body.getBytes(StandardCharsets.UTF_8).length`), not `String.length()`.
- Send versioned JSON (e.g., `"v": 1`) and use `title` as a routing key; ignore unknown titles.
- Treat incoming bodies as untrusted input and do not rely on messaging for permanent storage.
