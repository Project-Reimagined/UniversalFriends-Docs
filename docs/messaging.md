# Mod-Scoped Messaging

UniversalFriends lets mods pass small, short-lived, friend-only messages directly between Minecraft clients without running a relay server.

## How Scoping Works

Every message carries an explicit `modId` string provided by the calling mod:

- UniversalFriends **does not** auto-detect the calling mod's ID.
- Listeners registered via `onMessage(modId, handler)` **only** receive messages whose `modId` matches their subscription.
- Use your own mod ID (for example, `"my_cool_mod"`) consistently when both sending and listening.

## Limits & Delivery Rules

| Field / Rule | Constraint |
| --- | --- |
| `modId` | **1–64 characters**, passed explicitly by your mod. |
| `title` | **Up to 64 characters**. Any short label (for example, `joinRequest`, `systemSpecs`). |
| `body` | **Up to 24 KB (24,576 UTF-8 bytes)**. Plain text or JSON. |
| `ttl` | Positive `Duration`, **capped at 30 minutes (1800 seconds)**. |
| **Recipients** | **Friends only** (`accepted` friendship required). |
| **Delivery semantics** | Ephemeral inbox: messages are **deleted once delivered**. |
| **Expiration cleanup** | Expired undelivered rows are purged by `pg_cron` every **5 minutes**. |

Always measure `body` in **UTF-8 bytes**, not Java `String.length()`, because multibyte characters take up to 4 bytes each in UTF-8.

## Polling Behavior

- Background polling fetches messages from PostgREST every **10 seconds** by default (remotely configurable via Supabase `app_config.poll_interval_seconds`).
- **Listener-gated:** UF **only polls for messages when at least one `onMessage(...)` listener is registered**. If no mod registers a listener, zero message-polling requests are made.
- **Main-thread delivery:** Your `Consumer<UfMessage>` callback always runs on the Minecraft client main thread.
- **Registering early is safe:** You may call `onMessage(...)` before the player signs in. Messages begin arriving once authentication reaches `SIGNED_IN`.

## Sending a Message

```java
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.UUID;
import to.my.prei.uf.api.UniversalFriends;

public final class MessagingSendExample {
    private static final String MOD_ID = "your_mod_id";
    private static final int MAX_TITLE_CHARS = 64;
    private static final int MAX_BODY_BYTES = 24_576;
    private static final Duration MAX_TTL = Duration.ofMinutes(30);

    public static void sendSafe(UUID recipient, String title, String body, Duration requestedTtl) {
        if (!UniversalFriends.isFriend(recipient)) {
            throw new IllegalStateException("Recipient is not an accepted friend.");
        }
        if (title == null || title.length() > MAX_TITLE_CHARS) {
            throw new IllegalArgumentException("Title must be 64 characters or fewer.");
        }
        int utf8Bytes = body.getBytes(StandardCharsets.UTF_8).length;
        if (utf8Bytes > MAX_BODY_BYTES) {
            throw new IllegalArgumentException("Body exceeds 24,576 UTF-8 bytes (" + utf8Bytes + ").");
        }
        if (requestedTtl == null || requestedTtl.isZero() || requestedTtl.isNegative()) {
            throw new IllegalArgumentException("TTL must be a positive Duration.");
        }
        Duration effectiveTtl = requestedTtl.compareTo(MAX_TTL) > 0 ? MAX_TTL : requestedTtl;

        UniversalFriends.sendMessage(recipient, MOD_ID, title, body, effectiveTtl)
            .exceptionally(err -> {
                System.err.println("Failed to send UF message: " + err.getMessage());
                return null;
            });
    }
}
```

## Receiving and Unsubscribing

Store the `AutoCloseable` returned by `onMessage(...)` and call `.close()` when your listener is no longer needed. Unsubscribing unused listeners also lets UF stop polling messages when no listeners remain active.

```java
import to.my.prei.uf.api.UfMessage;
import to.my.prei.uf.api.UniversalFriends;

public final class MessagingListener {
    private static final String MOD_ID = "your_mod_id";
    private AutoCloseable subscription;

    public void start() {
        stop();
        this.subscription = UniversalFriends.onMessage(MOD_ID, this::handleMessage);
    }

    public void stop() {
        if (this.subscription != null) {
            try {
                this.subscription.close();
            } catch (Exception ignored) {
                // Safe to ignore during teardown.
            }
            this.subscription = null;
        }
    }

    private void handleMessage(UfMessage message) {
        switch (message.getTitle()) {
            case "joinRequest" -> handleJoinRequest(message);
            case "systemSpecs" -> handleSystemSpecs(message);
            default -> System.out.println("Ignoring unknown title: " + message.getTitle());
        }
    }

    private void handleJoinRequest(UfMessage message) {
        System.out.println("Join request #" + message.getId()
            + " from " + message.getSenderUuid()
            + " (expires " + message.getExpiresAt() + "): " + message.getBody());
    }

    private void handleSystemSpecs(UfMessage message) {
        System.out.println("Specs from " + message.getSenderUuid() + ": " + message.getBody());
    }
}
```

## Best Practices

1. **Use JSON payloads with a version field:** Even for simple payloads, include a schema version (for example, `"v": 1`) so future updates remain backward-compatible across players running different mod versions.

   ```json
   {
     "v": 1,
     "serverAddress": "play.example.invalid",
     "dimension": "minecraft:overworld"
   }
   ```

2. **Treat `title` as a routing key:** Keep titles short and stable (for example, `joinRequest`, `partyInvite`, `systemSpecs`) and ignore unknown titles gracefully.
3. **Never rely on messaging for permanent storage:** Messages are deleted after delivery and purged 5 minutes after expiry (max TTL 30 minutes). Treat them as signals or invites, not durable logs.
4. **Do not assume instant real-time latency:** Default polling is 10 seconds and can be tuned remotely via `app_config.poll_interval_seconds`. Design UX around brief asynchronous delivery rather than tick-synchronized gameplay.
5. **Treat incoming bodies as untrusted input:** Even though senders must be accepted friends, validate JSON structure, string lengths, and game values before acting on them. Never execute commands or load code from message bodies.
6. **Check friendship before sending:** Call `UniversalFriends.isFriend(to)` locally to avoid sending requests that the backend will reject.
