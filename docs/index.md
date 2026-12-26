---
order: 1
---

# UniversalFriends

UniversalFriends (UF) is a client-side Minecraft mod that gives other mods a shared friends list, short-lived mod-to-mod messages and signed friendship proofs, so your mod doesn't need its own friends backend.

| | |
| --- | --- |
| Minecraft | 26.3 (Java 25) |
| Loaders | Fabric, NeoForge |
| Mod ID | `universalfriends` |
| API package | `to.my.prei.uf.api` |

Forge support is planned but not available.

## What your mod gets

- **Friends:** `isFriend(uuid)` is a local lookup with no network call.
- **Messages:** send up to 24 KB to a friend, scoped to your mod ID, kept for up to 72 hours.
- **Proofs:** a signed token your own server can use to check a friendship offline.
- **UI included:** players manage friends with the `O` key or the `UF` button on the title and pause screens.

## Quick example

```java
import java.time.Duration;
import java.util.UUID;
import to.my.prei.uf.api.UniversalFriends;

public final class QuickStart {
    private static final String MOD_ID = "yourmod";

    public static AutoCloseable listen() {
        return UniversalFriends.onMessage(MOD_ID, msg ->
            System.out.println(msg.getTitle() + " from " + msg.getSenderUuid() + ": " + msg.getBody()));
    }

    public static void ping(UUID friend) {
        if (UniversalFriends.isFriend(friend)) {
            UniversalFriends.sendMessage(friend, MOD_ID, "ping", "hello", Duration.ofMinutes(5));
        }
    }
}
```

## Where to go next

1. [Getting Started](./getting-started.md): add UF to your mod.
2. [Developer Setup](./developer-setup.md): sign in from your IDE.
3. [Friends](./friends.md), [Messaging](./messaging.md), [Proofs](./proofs.md)
4. [API Reference](./api-reference.md)
5. [AI Agent Skill](./ai-skill.md): hand the integration to a coding AI.
6. [Privacy](./privacy.md) and [FAQ](./faq.md)

---

UniversalFriends is made by Fynn. All Rights Reserved.
