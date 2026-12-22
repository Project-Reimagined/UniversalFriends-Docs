# FAQ

## Does UniversalFriends require me to host a backend?

No. UniversalFriends is backed by a managed Supabase setup (`uf-auth` Edge Function for authentication and proof signing, PostgREST for polling, and `pg_cron` for cleanup). You only need your own server if you choose to consume and verify `UfProof` tokens on an external service.

## Is UniversalFriends safe on dedicated servers?

Yes. UniversalFriends is a **client-only mod** and is safe with dedicated servers. When integrating UF as an optional dependency in a cross-side mod:

- Guard calls behind `FabricLoader.getInstance().isModLoaded("universalfriends")` (Fabric) or `ModList.get().isLoaded("universalfriends")` (NeoForge).
- Put all references to `to.my.prei.uf.api.*` in an isolated client-only bridge class so dedicated servers never attempt to load UF classes.

## Why isn't `modId` auto-detected on `sendMessage` or `onMessage`?

The UniversalFriends core and API (`to.my.prei.uf.api`) are pure Java with **zero Minecraft or loader dependencies**. Relying on loader introspection or stack walking to guess the calling mod would break that isolation and fail in shaded libraries or multi-module projects. Passing `modId` (1–64 chars) explicitly keeps routing deterministic and predictable.

## What happens when a player is offline or in dev mode?

Authentication is Minecraft-backed: UF uses `authlib` `joinServer` to prove account ownership to the Supabase `uf-auth` Edge Function, which issues an **in-memory session with automatic refresh**.

- **Offline / unauthenticated players:** Cannot complete `joinServer`, so they remain `SIGNED_OUT` or enter `ERROR` (check `UniversalFriends.getLastError()`).
- **Development environments:** UF works both sandboxed and unsandboxed as long as the dev client launches with a valid authenticated Minecraft session.
- **Defensive handling:** Check `UniversalFriends.getAuthState() == UfAuthState.SIGNED_IN` before triggering user actions that require network calls, and handle failed `CompletableFuture` results cleanly.

## How does remote config and polling work?

- A background daemon polls PostgREST every **10 seconds** by default.
- That interval is remotely configurable via Supabase `app_config.poll_interval_seconds`, so polling cadence can be tuned server-side without requiring mod updates.
- **Accepted friendships only:** Background polls fetch `accepted` friendships only. Pending requests are fetched on demand (for example, when opening `FriendsScreen`).
- **Listener-gated messaging:** Message polling only runs when at least one `onMessage(...)` listener is registered. Always close returned `AutoCloseable` handles when unsubscribing so unneeded polling stops.

## How do players open the friends UI?

Players open `FriendsScreen` either by pressing the **`O`** key or by clicking the centered **`UF`** button on the Title and Pause screens.

## Does calling `isFriend(uuid)` hit the network?

No. `UniversalFriends.isFriend(uuid)` performs a fast local cache check against cached accepted friendships with zero network cost.

## Can I register `onMessage(...)` before the player signs in?

Yes. `UniversalFriends.onMessage(modId, handler)` is explicitly safe to call before login. Your handler simply stays idle until authentication reaches `SIGNED_IN` and matching messages are polled.

## How long are undelivered messages kept?

Message TTL must be a positive `Duration` capped at **30 minutes (1800 seconds)**. Once delivered to the recipient, messages are deleted. Expired undelivered rows are purged by `pg_cron` every **5 minutes**.

## Where are authentication tokens stored on disk?

Nowhere. UniversalFriends keeps the session **in memory** with automatic refresh.
