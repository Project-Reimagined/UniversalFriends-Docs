---
order: 9
---

# Privacy

What the UniversalFriends code stores and sends. UF is built on Supabase (database, authentication and server functions).

## When UF connects

UF signs in automatically when the game starts. While signed in it polls the server (every 10 seconds by default) for your friends, and for messages if a mod is listening. It also checks server settings every 5 minutes.

## What is sent

| To | What |
| --- | --- |
| Mojang | At sign-in, your game's standard "join server" request (your UUID, access token and a one-time challenge) goes to Mojang's session service. |
| UF backend | Your username and the challenge, so the backend can ask Mojang to confirm them. Your access token is not sent. |
| UF backend | With a developer login key: your username and the key. |
| UF backend | Friend requests, responses, settings, invite codes, messages and proof requests. |
| UF backend | If Minecraft friends sync is on (the default): the UUIDs of up to 100 of your Minecraft friends, at sign-in. Turn it off under Settings. |

Like any web service, the backend and its hosting provider see your IP address.

## What is stored on the server

| Data | Kept |
| --- | --- |
| Profile: Minecraft UUID, username, friend request setting, time last updated | No automatic deletion |
| Account record, keyed to your UUID with a generated placeholder address (not your email). Supabase Auth keeps its usual sign-in records, which can include IP address and user agent | No automatic deletion |
| Friendships: both UUIDs, status, who acted, creation time. This includes declined and removed entries | No automatic deletion, except cancelled requests and pending requests older than 30 days |
| Messages: sender, recipient, mod ID, title, body, times | Until delivered, or until expiry (at most about 72 hours), plus a few minutes for cleanup |
| Invite codes | Until revoked, expired or used up |
| Developer login keys: name, salted hash of the key, expiry, last use | Until you delete them; an expired key stays listed until then |
| Login challenges and rate limit counters (which can contain IP address or username) | Short-lived; cleared every 5 minutes after expiry |

Messages are **not end-to-end encrypted**. Whoever operates the backend can technically read them while they are stored.

The hosting provider may keep its own request logs.

## Who can see what

- Any signed-in UF user can look up a player's UUID, username and friend request setting.
- Friendships are visible to the two players involved.
- Messages can be read through UF only by their recipient.
- **Every mod on your client** can use the UF API: read your friends, send or answer requests, remove friends, send and receive messages, and create friendship proofs. UF does not ask for permission first. Only install mods you trust.
- A mod can send a friendship proof (both UUIDs) to its own server.

## Stored on your computer

In `config/universalfriends/`: the friends sync setting, the dev mode flag and the notices you have hidden (which include player UUIDs). Session tokens are kept in memory only.

## Your controls

Set friend requests to Mutuals only or Off, turn off Minecraft friends sync, decline requests, remove friends, delete login keys, revoke invite codes, or remove the mod.

You can delete your account in the Friends screen under Settings, then Delete Account. This removes your profile, account record, friendships and requests, messages, invite codes and login keys, and cannot be undone. Temporary rate-limit entries expire on their own, and friendship proofs already issued stay valid until they expire (10 minutes).

Afterwards UF stays signed out, including after a restart, until you press Sign In yourself. Until then other mods cannot sign you in: `signInAsync()` fails. Signing in again creates a new, empty account.
