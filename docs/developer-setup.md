---
order: 3
---

# Developer Setup

A game started from an IDE usually has no real Minecraft session, so UF cannot sign in the normal way. You don't have to log into your Minecraft account inside the IDE: use a **login key** instead.

## 1. Create a login key (once)

Do this in a normal game where you are signed in to your Minecraft account and UF shows you as signed in.

1. Press `O` to open the Friends screen.
2. Type `DEV-MODE` into the add-friend box and press **Add** 7 times. You will see "dev-mode enabled".
3. Press the new **Dev Mode** button.
4. Enter a key name and, optionally, a number of days until it expires (leave empty for no expiry). Press **New**.
5. Press **Copy Key**. The key is shown only once.

Repeat step 2 to turn dev mode off again.

## 2. Set two environment variables

| Variable | Value |
| --- | --- |
| `UF_USERNAME` | The Minecraft username the key was created for |
| `UF_KEY` | The login key |

In IntelliJ IDEA, add them under **Run > Edit Configurations > Environment variables** for your client run configuration. From a terminal:

```bash
export UF_USERNAME="YourName"
export UF_KEY="<your-login-key>"
./gradlew runClient
```

On Windows PowerShell use `$env:UF_USERNAME = "YourName"` and `$env:UF_KEY = "<your-login-key>"`.

Both must be set. Then start the client and press `O`: you should be signed in as `UF_USERNAME`.

## Rules

- A key only works for the username it was created for.
- An account can have up to 10 keys.
- Treat a key like a password: don't commit it, paste it in issues or share run configurations that contain it.
- If a key leaks, delete it in the Dev Mode screen.
- Minecraft friends auto-sync does not run when the key's account differs from the game's own session.
- Testing friend requests and messages needs two different accounts.
