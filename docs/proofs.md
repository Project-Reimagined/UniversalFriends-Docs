# Cryptographic Friendship Proofs

Verify that two players are friends on an external server using short-lived **Ed25519 (`EdDSA`) JWTs** verified offline against JWKS.

## Flow

1. Client calls `UniversalFriends.getFriendProof(friendUuid)`.
2. UF fetches/caches a signed JWT from Supabase `uf-auth` (`action: "proof"`, **10-min / 600s TTL**, cached until shortly before `exp`).
3. Client sends `proof.getToken()` to your server.
4. Server verifies signature and claims offline using `https://uf.prei.my.to/api/well-known/jwks.json`.

## JWT Format

- **Header:** `{ "alg": "EdDSA", "typ": "JWT", "kid": "<key_id>" }`
- **Payload:** `{ "iss": "https://universalfriends.invalid", "sub": "<caller_uuid>", "friend": "<friend_uuid>", "iat": <epoch_sec>, "exp": <epoch_sec> }`
- **JWKS:** `https://uf.prei.my.to/api/well-known/jwks.json` (`kty: "OKP"`, `crv: "Ed25519"`, `alg: "EdDSA"` — public key only)

## Client (Java)

```java
UniversalFriends.getFriendProof(friendUuid).thenAccept(proof -> {
    String jwt = proof.getToken(); // send to your server
});
```

## Server Verification (Node.js 18+, Zero Dependencies)

```javascript
// verify-uf-proof.mjs
import { createPublicKey, verify } from "node:crypto";

const JWKS_URL = "[https://uf.prei.my.to/api/well-known/jwks.json](https://uf.prei.my.to/api/well-known/jwks.json)";
const ISS = "[https://universalfriends.invalid](https://universalfriends.invalid)";
let cache = { keys: [], exp: 0 };

const b64Json = (s) => JSON.parse(Buffer.from(s, "base64url").toString("utf8"));

async function getKey(kid) {
  const load = async (force) => {
    if (force || !cache.keys.length || Date.now() >= cache.exp) {
      const res = await fetch(JWKS_URL);
      if (!res.ok) throw new Error(`JWKS HTTP ${res.status}`);
      cache = { keys: (await res.json()).keys || [], exp: Date.now() + 600_000 };
    }
    return cache.keys.find((k) => k.kid === kid);
  };
  const jwk = (await load(false)) || (await load(true));
  if (!jwk || jwk.kty !== "OKP" || jwk.crv !== "Ed25519" || jwk.alg !== "EdDSA") {
    throw new Error(`Invalid or missing Ed25519 JWK for kid=${kid}`);
  }
  return createPublicKey({ key: jwk, format: "jwk" });
}

export async function verifyUfProof(token, expectedSub, expectedFriend) {
  const parts = String(token).split(".");
  if (parts.length !== 3) throw new Error("Malformed JWT");
  const [hB64, pB64, sB64] = parts;
  const header = b64Json(hB64);
  if (header.alg !== "EdDSA" || header.typ !== "JWT" || !header.kid) {
    throw new Error("Invalid JWT header");
  }
  const sig = Buffer.from(sB64, "base64url");
  if (sig.length !== 64 || !verify(null, Buffer.from(`${hB64}.${pB64}`), await getKey(header.kid), sig)) {
    throw new Error("Invalid signature");
  }
  const p = b64Json(pB64);
  const now = Math.floor(Date.now() / 1000);
  if (p.iss !== ISS) throw new Error("Bad iss");
  if (typeof p.exp !== "number" || p.exp <= now) throw new Error("Expired");
  if (typeof p.iat !== "number" || p.iat > now + 30) throw new Error("Bad iat");
  if (expectedSub && String(p.sub).toLowerCase() !== expectedSub.toLowerCase()) throw new Error("sub mismatch");
  if (expectedFriend && String(p.friend).toLowerCase() !== expectedFriend.toLowerCase()) throw new Error("friend mismatch");
  return { sub: p.sub, friend: p.friend, iat: p.iat, exp: p.exp };
}
```

Always bind `sub` to your server's authenticated caller UUID so tokens cannot be replayed by another player.
