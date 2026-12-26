---
order: 6
---

# Friendship Proofs

A proof is a signed token (Ed25519 JWT) saying "these two players are friends". Your server checks it with UF's public key, without contacting UF for each check.

## Flow

1. The client calls `UniversalFriends.getFriendProof(friendUuid)`.
2. UF returns a token valid for 10 minutes (cached and reused until shortly before it expires).
3. The client sends `proof.getToken()` to your server.
4. Your server verifies the signature and claims.

```java
UniversalFriends.getFriendProof(friendUuid).thenAccept(proof -> {
    String jwt = proof.getToken(); // send to your server
});
```

It fails if you are not signed in, the player is not an accepted friend, or you ask for too many (60 per minute).

## Token format

Header: `{"alg":"EdDSA","typ":"JWT","kid":"<key id>"}`

```json
{
  "iss": "https://universalfriends.invalid",
  "sub": "<uuid of the player who asked>",
  "friend": "<uuid of their friend>",
  "iat": 1800000000,
  "exp": 1800000600
}
```

`iss` is a fixed identifier, not a website. UUIDs are lowercase with dashes.

## Public key

The public key set (JWKS) is at:

```
https://project-reimagined.github.io/UniversalFriends-Docs/jwks.json
```

Fetch it and cache it. If a token has a `kid` you don't know, fetch again.

## Verify (Node.js 18+, no dependencies)

```javascript
// verify-uf-proof.mjs
import { createPublicKey, verify } from "node:crypto";

const JWKS_URL = "https://project-reimagined.github.io/UniversalFriends-Docs/jwks.json";
const ISS = "https://universalfriends.invalid";
let cache = { keys: [], expires: 0, fetched: 0 };

const decode = (s) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));

async function getKey(kid) {
  const load = async () => {
    const res = await fetch(JWKS_URL);
    if (!res.ok) throw new Error(`JWKS HTTP ${res.status}`);
    cache = { keys: (await res.json()).keys, expires: Date.now() + 600_000, fetched: Date.now() };
  };
  if (Date.now() >= cache.expires) await load();
  let jwk = cache.keys.find((k) => k.kid === kid);
  // Unknown kid: refetch for key rotation, at most once a minute
  if (!jwk && Date.now() - cache.fetched > 60_000) {
    await load();
    jwk = cache.keys.find((k) => k.kid === kid);
  }
  if (!jwk || jwk.kty !== "OKP" || jwk.crv !== "Ed25519") throw new Error("Unknown signing key");
  return createPublicKey({ key: jwk, format: "jwk" });
}

export async function verifyUfProof(token, expectedSub, expectedFriend) {
  if (!expectedSub || !expectedFriend) throw new Error("Both UUIDs are required");
  const parts = String(token).split(".");
  if (parts.length !== 3) throw new Error("Malformed token");
  const [h, p, s] = parts;

  const header = decode(h);
  if (header.alg !== "EdDSA" || header.typ !== "JWT" || !header.kid) throw new Error("Bad header");
  const key = await getKey(header.kid);
  if (!verify(null, Buffer.from(`${h}.${p}`), key, Buffer.from(s, "base64url"))) {
    throw new Error("Bad signature");
  }

  const claims = decode(p);
  const now = Math.floor(Date.now() / 1000);
  if (claims.iss !== ISS) throw new Error("Bad issuer");
  if (!(claims.exp > now)) throw new Error("Expired");
  if (!(claims.iat <= now + 30)) throw new Error("Issued in the future");
  if (claims.sub !== expectedSub.toLowerCase()) throw new Error("sub mismatch");
  if (claims.friend !== expectedFriend.toLowerCase()) throw new Error("friend mismatch");
  return claims;
}
```

## Security notes

- `expectedSub` must be the UUID **your server has authenticated** for this connection. Never take it from the client's message, or a stolen token can be replayed by someone else.
- A token stays valid until `exp`, even if the players stop being friends in the meantime.
- A proof says nothing about whether either player is online.
