import { b64urlDecode } from '../lib/encoding';
import { AuthStepError } from './errors';

type JwkWithKid = JsonWebKey & { kid?: string };
type SupportedAlg = 'RS256' | 'ES256';

const CLOCK_SKEW_MS = 60_000;
const decoder = new TextDecoder();
let jwksCache: { url: string; keys: JwkWithKid[] } | null = null;

function fail(message: string): never {
  throw new AuthStepError('id_token', message);
}

function decodeSegment(part: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(decoder.decode(b64urlDecode(part)));
  } catch {
    fail('ID token segment is not valid JSON');
  }
  if (typeof parsed !== 'object' || parsed === null) fail('ID token segment is not an object');
  return parsed as Record<string, unknown>;
}

async function loadKeys(url: string, force: boolean): Promise<JwkWithKid[]> {
  if (!force && jwksCache?.url === url) return jwksCache.keys;
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new AuthStepError('jwks', `JWKS endpoint returned HTTP ${res.status}`);
  const body = (await res.json()) as { keys?: JwkWithKid[] };
  jwksCache = { url, keys: Array.isArray(body.keys) ? body.keys : [] };
  return jwksCache.keys;
}

async function importVerificationKey(jwk: JwkWithKid, alg: SupportedAlg): Promise<CryptoKey> {
  if ((alg === 'RS256') !== (jwk.kty === 'RSA')) fail('Signing key type does not match the token algorithm');
  if (alg === 'ES256' && jwk.crv !== 'P-256') fail('Unsupported elliptic curve for ES256');
  const material: JsonWebKey =
    jwk.kty === 'RSA'
      ? { kty: 'RSA', n: jwk.n, e: jwk.e }
      : { kty: 'EC', crv: jwk.crv, x: jwk.x, y: jwk.y };
  const params: SubtleCryptoImportKeyAlgorithm =
    alg === 'RS256'
      ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
      : { name: 'ECDSA', namedCurve: 'P-256' };
  try {
    return await crypto.subtle.importKey('jwk', material, params, false, ['verify']);
  } catch {
    fail('Could not import the signing key from JWKS');
  }
}

export interface IdTokenClaims {
  sub: string;
  email?: string;
  name?: string;
}

export interface VerifyOptions {
  issuer: string;
  clientId: string;
  nonce: string;
  jwksUrl: string;
}

// Verifies signature, issuer, audience, expiry and nonce. Only RS256 and ES256 are accepted,
// so "none" or HMAC downgrade attacks are rejected before any key lookup.
export async function verifyIdToken(token: string, opts: VerifyOptions): Promise<IdTokenClaims> {
  const parts = token.split('.');
  if (parts.length !== 3) fail('ID token is malformed');

  const header = decodeSegment(parts[0]);
  const payload = decodeSegment(parts[1]);

  const alg = header.alg;
  if (alg !== 'RS256' && alg !== 'ES256') {
    fail(`Unsupported ID token algorithm: ${String(alg)}`);
  }
  const kid = typeof header.kid === 'string' ? header.kid : undefined;

  let jwk = (await loadKeys(opts.jwksUrl, false)).find((k) => k.kid === kid);
  if (!jwk) jwk = (await loadKeys(opts.jwksUrl, true)).find((k) => k.kid === kid);
  if (!jwk) fail('No matching signing key found in JWKS');

  const key = await importVerificationKey(jwk, alg);
  const verifyParams: string | SubtleCryptoSignAlgorithm =
    alg === 'RS256' ? 'RSASSA-PKCS1-v1_5' : { name: 'ECDSA', hash: 'SHA-256' };
  const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const valid = await crypto.subtle.verify(verifyParams, key, b64urlDecode(parts[2]), signed);
  if (!valid) fail('ID token signature is invalid');

  if (payload.iss !== opts.issuer) fail('ID token issuer does not match the expected issuer');

  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!aud.includes(opts.clientId)) fail('ID token audience does not include this client');
  if (aud.length > 1 && payload.azp !== opts.clientId) fail('ID token azp does not match this client');

  if (typeof payload.exp !== 'number' || payload.exp * 1000 + CLOCK_SKEW_MS < Date.now()) {
    fail('ID token has expired');
  }
  if (payload.nonce !== opts.nonce) fail('ID token nonce does not match the login attempt');
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) fail('ID token has no subject');

  return {
    sub: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
  };
}
