---
order: 10
---

# FAQ

**Do I need my own backend?**
No. You only need a server if you want to verify [friendship proofs](./proofs.md) there.

**Is UF safe on dedicated servers?**
UF only does anything on the client. Keep your own UF calls in client-only classes.

**Which versions are supported?**
26.3 is the main version, and there are ports from 1.7.10 to 26.4. Which loaders and versions you can download is listed on the Modrinth Versions tab.

**Where do I download it or find the Maven coordinates?**
UF is distributed on Modrinth, and its files are available through the Modrinth Maven. See [Getting Started](./getting-started.md#_1-add-the-dependency).

**Why do I have to pass `modId` myself?**
UF does not detect the calling mod. The ID routes messages to the right listener.

**How does sign-in work?**
UF gets a one-time challenge from a database function, proves your session to Mojang the same way joining a server does, and a backend function confirms it with Mojang. UF never receives your password, and your Minecraft access token is not sent to the UF backend.

**Why am I `SIGNED_OUT` or `ERROR` in my IDE?**
Without a real Minecraft session you need a [login key](./developer-setup.md). `getLastError()` says what went wrong.

**Are session tokens saved to disk?**
No.

**How do players open the UI?**
The `O` key, or the `UF` button on the title and pause screens.

**Can any mod use the API?**
Yes. Every mod installed on the client can read the friends list and act through UF without asking the player. See [Privacy](./privacy.md).

**What is the license?**
All Rights Reserved. Author: Fynn.
