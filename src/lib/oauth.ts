import { OAUTH_CLIENT_ID, OAUTH_BASE_URL, getRedirectUri } from './oauth-config';

// ---- Base64URL helpers (browser-native) ----

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

// ---- Crypto helpers ----

function randomString(byteLength: number): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function sha256(input: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return new Uint8Array(digest);
}

// ---- PKCE + state storage ----

interface PendingOAuth {
  codeVerifier: string;
  state: string;
  role?: 'seller';
}

const PENDING_KEY = 'fth_oauth_pending';

function savePending(pending: PendingOAuth): void {
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
}

function loadPending(): PendingOAuth | null {
  const raw = sessionStorage.getItem(PENDING_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PendingOAuth;
  } catch {
    return null;
  }
}

function clearPending(): void {
  sessionStorage.removeItem(PENDING_KEY);
}

// ---- Step 1: Start the OAuth flow ----
// Generates a PKCE code_verifier, computes the code_challenge, and redirects
// the browser straight to the Supabase authorize endpoint. No /auth/login server
// route is involved — this is entirely client-side.
export async function startOAuth(role?: 'seller'): Promise<void> {
  const codeVerifier = randomString(64); // 43–128 char range (base64url of 64 bytes = 86 chars)
  const state = randomString(32);
  const codeChallenge = base64UrlEncode(await sha256(codeVerifier));

  savePending({ codeVerifier, state, ...(role ? { role } : {}) });

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: OAUTH_CLIENT_ID,
    redirect_uri: getRedirectUri(),
    scope: 'openid email profile',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  });

  window.location.href = `${OAUTH_BASE_URL}/oauth/authorize?${params.toString()}`;
}

// ---- Step 2: Handle the callback ----
// Reads code + state from the URL, verifies state against sessionStorage,
// exchanges the code at the Supabase token endpoint, then stores the session.
export interface OAuthIdentity {
  sub: string;
  email: string;
  name: string;
}

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

export async function handleCallback(): Promise<{ identity: OAuthIdentity; tokens: OAuthTokens; role?: 'seller' }> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state');
  const error = params.get('error');

  if (error) {
    throw new Error(`OAuth error: ${error}${params.get('error_description') ? ` — ${params.get('error_description')}` : ''}`);
  }

  if (!code) throw new Error('No authorization code was returned in the callback URL.');
  if (!state) throw new Error('No state was returned in the callback URL.');

  const pending = loadPending();
  if (!pending) throw new Error('No pending login found in sessionStorage. Please try signing in again.');
  if (state !== pending.state) throw new Error('State does not match the login attempt. Please try again.');

  // Exchange the code for tokens.
  const tokenRes = await fetch(`${OAUTH_BASE_URL}/oauth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: getRedirectUri(),
      client_id: OAUTH_CLIENT_ID,
      code_verifier: pending.codeVerifier,
    }).toString(),
  });

  if (!tokenRes.ok) {
    const errBody = (await tokenRes.json().catch(() => ({}))) as { error?: string; error_description?: string };
    throw new Error(`Token exchange failed (${errBody.error ?? `HTTP ${tokenRes.status}`})${errBody.error_description ? `: ${errBody.error_description}` : ''}`);
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    id_token?: string;
  };

  const accessToken = tokenJson.access_token;
  if (!accessToken) throw new Error('Token response is missing access_token.');

  // Fetch user info with the access token.
  const userinfoRes = await fetch(`${OAUTH_BASE_URL}/oauth/userinfo`, {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
  });
  if (!userinfoRes.ok) throw new Error(`UserInfo endpoint returned HTTP ${userinfoRes.status}.`);

  const info = (await userinfoRes.json()) as { sub?: string; email?: string; name?: string };
  if (!info.sub) throw new Error('UserInfo response has no sub.');

  clearPending();

  return {
    identity: {
      sub: info.sub,
      email: info.email ?? '',
      name: info.name ?? '',
    },
    tokens: {
      accessToken,
      refreshToken: tokenJson.refresh_token,
      expiresAt: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
    },
    role: pending.role,
  };
}
