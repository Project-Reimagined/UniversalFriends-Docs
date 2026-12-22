# Cryptographic Friendship Proofs

When your mod connects to an external service, relay, or game backend, your server cannot simply trust a client saying "Player A is friends with Player B." UniversalFriends solves this with short-lived **Ed25519 (`EdDSA`) JWT proofs** that your server can verify **completely offline** using a public JWKS endpoint.

## How the Flow Works

1. **Client requests proof:** Your mod calls `UniversalFriends.getFriendProof(friendUuid)`.
2. **Issuance & caching:** UF calls the Supabase `uf-auth` Edge Function (`action: "proof"`) to mint a signed JWT (10-minute / 600-second TTL) and caches it client-side until shortly before `exp`.
3. **Client forwards token:** Your mod sends `proof.getToken()` to your external server (for example, over HTTPS or a custom handshake).
4. **Server verifies offline:** Your server fetches the Ed25519 public key from `https://uf.prei.my.to/api/well-known/jwks.json`, caches it, verifies the `EdDSA` signature, and checks the claims (`alg`, `iss`, `exp`, `sub`, `friend`).

## JWT Structure

### Header

```json
{
  "alg": "EdDSA",
  "typ": "JWT",
  "kid": "<key_id>"
}
```

### Payload

```json
{
  "iss": "[https://universalfriends.invalid](https://universalfriends.invalid)",
  "sub": "<caller_uuid>",
  "friend": "<friend_uuid>",
  "iat": 1766433000,
  "exp": 1766433600
}
```

### Claim Definitions

| Claim | Value | Meaning |
| --- | --- | --- |
| `iss` | `"https://universalfriends.invalid"` | Fixed issuer string for UniversalFriends proofs. |
| `sub` | `"<caller_uuid>"` | UUID of the signed-in player who requested the proof. |
| `friend` | `"<friend_uuid>"` | UUID of the verified accepted friend. |
| `iat` | `<epoch_sec>` | Issued-at Unix timestamp in seconds. |
| `exp` | `<epoch_sec>` | Expiration Unix timestamp in seconds (`iat + 600` for a 10-minute TTL). |

## Public JWKS Endpoint

```text
[https://uf.prei.my.to/api/well-known/jwks.json](https://uf.prei.my.to/api/well-known/jwks.json)
```

The endpoint serves Ed25519 public keys only:

- `kty`: `"OKP"`
- `crv`: `"Ed25519"`
- `alg`: `"EdDSA"`
- `kid`: matches the JWT header `kid`

Cache the JWKS response in memory on your server and re-fetch automatically when you encounter an unknown `kid` (to support key rotation cleanly without calling the endpoint on every request).

## Step 1: Request the Proof on the Client

```java
import java.util.UUID;
import to.my.prei.uf.api.UfProof;
import to.my.prei.uf.api.UniversalFriends;

public final class ProofClientExample {
    public static void requestAndForward(UUID friendUuid, java.util.function.Consumer<String> sendToServer) {
        UniversalFriends.getFriendProof(friendUuid)
            .thenAccept((UfProof proof) -> {
                System.out.println("Proof for " + proof.getFriendUuid() + " expires at " + proof.getExpiresAt());
                sendToServer.accept(proof.getToken());
            })
            .exceptionally(err -> {
                System.err.println("Could not obtain friendship proof: " + err.getMessage());
                return null;
            });
    }
}
```

Calling `getFriendProof(friendUuid)` repeatedly before expiration returns the cached `UfProof` without hitting `uf-auth` again.

## Step 2: Verify the Proof on Your Server (Node.js)

This zero-dependency ES module uses Node.js built-in `node:crypto` and `fetch`. It enforces `alg`, `typ`, `kid`, Ed25519 signature verification, `iss`, `exp`, `iat`, `sub`, and `friend`.

```javascript
// verify-uf-proof.mjs (Node.js 18+)
import { createPublicKey, verify } from "node:crypto";

const JWKS_URL = "[https://uf.prei.my.to/api/well-known/jwks.json](https://uf.prei.my.to/api/well-known/jwks.json)";
const EXPECTED_ISS = "[https://universalfriends.invalid](https://universalfriends.invalid)";
const JWKS_CACHE_MS = 10 * 60 * 1000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let cachedKeys = [];
let cacheExpiresAtMs = 0;

async function fetchKeys(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedKeys.length > 0 && now < cacheExpiresAtMs) {
    return cachedKeys;
  }

  const response = await fetch(JWKS_URL);
  if (!response.ok) {
    throw new Error(`JWKS fetch failed with HTTP ${response.status}`);
  }

  const data = await response.json();
  if (!Array.isArray(data.keys)) {
    throw new Error("JWKS response is missing a keys array");
  }

  cachedKeys = data.keys;
  cacheExpiresAtMs = now + JWKS_CACHE_MS;
  return cachedKeys;
}

async function getKeyByKid(kid) {
  let keys = await fetchKeys(false);
  let match = keys.find((k) => k.kid === kid);

  if (!match) {
    // Handle possible key rotation once by refreshing the JWKS cache.
    keys = await fetchKeys(true);
    match = keys.find((k) => k.kid === kid);
  }

  if (!match) {
    throw new Error(`No JWKS key found for kid=${kid}`);
  }
  if (match.kty !== "OKP" || match.crv !== "Ed25519" || match.alg !== "EdDSA") {
    throw new Error("JWKS key does not match OKP/Ed25519/EdDSA");
  }

  return createPublicKey({ key: match, format: "jwk" });
}

function decodeBase64UrlJson(segment, label) {
  const raw = Buffer.from(segment, "base64url").toString("utf8");
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Invalid JSON in JWT ${label}`);
  }
}

export async function verifyUfProof(token, expectedCallerUuid, expectedFriendUuid) {
  if (typeof token !== "string") {
    throw new Error("Token must be a string");
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed JWT: expected 3 dot-separated segments");
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson(headerB64, "header");

  if (header.alg !== "EdDSA") {
    throw new Error(`Unsupported JWT alg: ${header.alg}`);
  }
  if (header.typ !== "JWT") {
    throw new Error(`Unexpected JWT typ: ${header.typ}`);
  }
  if (typeof header.kid !== "string" || header.kid.length === 0) {
    throw new Error("Missing JWT kid header");
  }

  const publicKey = await getKeyByKid(header.kid);
  const signature = Buffer.from(sigB64, "base64url");
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, "utf8");

  if (signature.length !== 64 || !verify(null, signingInput, publicKey, signature)) {
    throw new Error("Invalid Ed25519 JWT signature");
  }

  const payload = decodeBase64UrlJson(payloadB64, "payload");
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.iss !== EXPECTED_ISS) {
    throw new Error(`Unexpected issuer: ${payload.iss}`);
  }
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= nowSec) {
    throw new Error("Proof token has expired");
  }
  if (typeof payload.iat !== "number" || !Number.isFinite(payload.iat) || payload.iat > nowSec + 30) {
    throw new Error("Proof token has an invalid iat timestamp");
  }
  if (typeof payload.sub !== "string" || !UUID_PATTERN.test(payload.sub)) {
    throw new Error("Invalid sub UUID claim");
  }
  if (typeof payload.friend !== "string" || !UUID_PATTERN.test(payload.friend)) {
    throw new Error("Invalid friend UUID claim");
  }

  if (expectedCallerUuid && payload.sub.toLowerCase() !== expectedCallerUuid.toLowerCase()) {
    throw new Error("Proof sub does not match expected caller UUID");
  }
  if (expectedFriendUuid && payload.friend.toLowerCase() !== expectedFriendUuid.toLowerCase()) {
    throw new Error("Proof friend does not match expected friend UUID");
  }

  return {
    callerUuid: payload.sub.toLowerCase(),
    friendUuid: payload.friend.toLowerCase(),
    issuedAt: payload.iat,
    expiresAt: payload.exp,
  };
}
```

### Usage Example

```javascript
import { verifyUfProof } from "./verify-uf-proof.mjs";

const verified = await verifyUfProof(
  incomingToken,
  session.playerUuid,
  requestedTargetFriendUuid
);
console.log("Verified friendship:", verified.callerUuid, "<->", verified.friendUuid);
```

## Verification Checklist

- **Enforce `alg === "EdDSA"` explicitly.** Never trust the header algorithm blindly or allow `none`.
- **Match `sub` to the authenticated session.** A proof only proves that `sub` and `friend` were friends when the proof was issued; bind `sub` to the caller making the request to your server so tokens cannot be replayed by a third party.
- **Expect short lifetimes.** Proofs expire after 10 minutes (600 seconds). Refresh on the client via `getFriendProof(friendUuid)` when making new requests.
- **Remember point-in-time semantics.** A valid proof confirms friendship at `iat` and remains cryptographically valid until `exp`.
