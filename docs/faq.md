# FAQ

- **Need my own backend?** No. Managed Supabase runs auth, friends, messaging, and proof signing. You only need a server if you verify `UfProof` tokens externally.
- **Safe on dedicated servers?** Yes. UF is client-only. Guard calls with `isModLoaded("universalfriends")` and isolate `to.my.prei.uf.api` in a client-only class.
- **Why isn't `modId` auto-detected?** The core/API has zero MC/loader dependencies; passing `modId` explicitly keeps routing reliable.
- **Offline or dev mode?** Auth uses `authlib` `joinServer` -> `uf-auth` (in-memory session, auto-refresh; works sandboxed and unsandboxed). Without a valid MC session, players stay `SIGNED_OUT` or enter `ERROR` (see `getLastError()`).
- **How does polling / remote config work?** Default 10s PostgREST poll (`app_config.poll_interval_seconds`). Polls `accepted` friends only; pending requests fetch on demand. Messages poll only while >= 1 `onMessage` listener is registered.
- **How do players open the UI?** `O` key or the centered `UF` button on Title/Pause screens (`FriendsScreen`).
- **Tokens saved on disk?** No — in-memory only with automatic refresh.
- **Call `onMessage` before login?** Yes. Callbacks start firing once `SIGNED_IN`.
- **Undelivered message lifetime?** TTL is max 30 min (1800s). Deleted on delivery; expired rows purged by `pg_cron` every 5 min.
