# UniversalFriends (UF) v1

Client-only cross-mod Friends, Messaging, and Ed25519 Proof API for **Minecraft `26.3`** (Fabric & NeoForge). Mod ID: `universalfriends`. API package: `to.my.prei.uf.api`.

## Why Use UF

- **Zero backend:** Managed Supabase handles auth (`authlib` `joinServer` -> `uf-auth` Edge Function), friends, messaging, and proof signing.
- **Loader-agnostic core:** Pure-Java `common` module (zero MC/loader deps) + thin Fabric/NeoForge shims.
- **Dedicated-server safe:** Client-only; optional dependency for mods.
- **Low overhead:** `isFriend(uuid)` is local (0 network). Daemon polls `accepted` friends every 10s (remote config: `app_config.poll_interval_seconds`). Messages poll only when a listener is registered.
- **Built-in UI:** `FriendsScreen` (`O` key or centered `UF` button on Title/Pause screens).

## Quick Example

```java
import java.time.Duration;
import java.util.UUID;
import to.my.prei.uf.api.UniversalFriends;

public final class QuickStart {
    private static final String MOD_ID = "your_mod_id";

    public static AutoCloseable listen() {
        return UniversalFriends.onMessage(MOD_ID, msg ->
            System.out.println(msg.getTitle() + " from " + msg.getSenderUuid() + ": " + msg.getBody()));
    }

    public static void ping(UUID target) {
        if (UniversalFriends.isFriend(target))
            UniversalFriends.sendMessage(target, MOD_ID, "ping", "hello", Duration.ofMinutes(5));
    }
}
```

## Docs

- [Getting Started](./getting-started.md) — Dependency setup, loader guard, Hello World.
- [Friends & Privacy](./friends.md) — Cache, requests, state rules, privacy, limits, errors.
- [Messaging](./messaging.md) — `modId` scoping, limits, polling, lifecycle.
- [Cryptographic Proofs](./proofs.md) — Ed25519 JWT issuance and offline JWKS verification.
- [API Reference](./api-reference.md) — Every class, enum, and method in `to.my.prei.uf.api`.
- [FAQ](./faq.md) — Short answers to common integration questions.
