# UniversalFriends (UF) v1

**UniversalFriends (`universalfriends`)** is a lightweight, client-only cross-mod Friends, Messaging, and Cryptographic Proof API for **Minecraft Java Edition `26.3`** (Fabric and NeoForge).

It gives mod developers a shared friends graph, friend-only mod messaging, and verifiable Ed25519 friendship proofs without building, hosting, or securing their own backend.

## Why Use UniversalFriends?

- **Zero backend to build or run:** Authentication, friend storage, short-lived message delivery, and proof signing run on a managed Supabase backend backed by Minecraft authentication (`authlib` `joinServer` to the `uf-auth` Edge Function).
- **One API for Fabric and NeoForge:** A pure-Java `common` core keeps `to.my.prei.uf.api` completely free of Minecraft and loader dependencies, paired with thin Fabric and NeoForge shims and an isolated UI.
- **Client-only and safe on dedicated servers:** Server installations do not need UF, and client mods can treat UF as an optional dependency.
- **Fast local checks:** Read cached friendships synchronously with `UniversalFriends.isFriend(uuid)` at zero network cost.
- **Low overhead:** Background polling runs on a daemon thread every 10 seconds by default (tunable via remote config) and **only polls messages when at least one `onMessage` listener is registered**.
- **Built-in UI for players:** Players manage friends and requests inside `FriendsScreen`, opened with the `O` key or the centered `UF` button on the Title and Pause screens.
- **Future-proof architecture:** Because the API and core contain zero Minecraft or loader types, integrations stay clean across loader changes.

## Quick Example

Register a listener, check the local friend cache, and send a mod-scoped message in one small helper:

```java
import java.time.Duration;
import java.util.UUID;
import to.my.prei.uf.api.UniversalFriends;

public final class QuickStartExample {
    private static final String MOD_ID = "your_mod_id";

    public static AutoCloseable startListening() {
        return UniversalFriends.onMessage(MOD_ID, msg ->
            System.out.println("[" + msg.getTitle() + "] " + msg.getSenderUuid() + ": " + msg.getBody())
        );
    }

    public static void greetFriend(UUID target) {
        if (UniversalFriends.isFriend(target)) {
            UniversalFriends.sendMessage(target, MOD_ID, "hello", "Ready to join?", Duration.ofMinutes(5));
        }
    }
}
```

## Feature Summary

| Capability | Summary |
| --- | --- |
| **Authentication** | Minecraft-backed via `authlib` `joinServer` and Supabase `uf-auth` Edge Function. In-memory session with automatic refresh; works sandboxed and unsandboxed. |
| **Friends Graph** | Cached accepted friends, on-demand pending requests, auto-accept on mutual request, `declined` re-request blocking, privacy modes (`everyone`, `mutuals_only`, `off`), and rate limits. |
| **Mod-Scoped Messaging** | Friends-only delivery scoped by explicit `modId` (1–64 chars), `title` up to 64 chars, `body` up to 24 KB (24,576 UTF-8 bytes), TTL up to 30 minutes (1800s), deleted on delivery. |
| **Cryptographic Proofs** | Client requests a cached or fresh Ed25519 (`EdDSA`) JWT (10-minute TTL) proving friendship. External servers verify it offline via JWKS. |
| **Threading** | All network calls run off the main thread and return `CompletableFuture`. All `onMessage` and `addStateListener` callbacks run on the Minecraft client main thread. |

## Documentation Guide

- [Getting Started](./getting-started.md) — Add UF as an optional dependency, guard classloading on Fabric and NeoForge, and run a 10-line Hello World.
- [Friends & Privacy](./friends.md) — Cache reads, requests, responses, state transitions, privacy modes, rate limits, and error codes.
- [Messaging](./messaging.md) — Mod-scoped payloads, size and TTL rules, listener-gated polling, lifecycle cleanup, and JSON versioning.
- [Cryptographic Proofs](./proofs.md) — Issue Ed25519 JWT proofs on the client and verify them offline on your backend using JWKS.
- [API Reference](./api-reference.md) — Complete reference for `UniversalFriends` and every model class in `to.my.prei.uf.api`.
- [FAQ](./faq.md) — Dedicated server safety, explicit `modId`, offline/dev behavior, and remote polling configuration.
