import { b64urlEncode, randomString, sha256 } from '../lib/encoding';
import { AuthStepError } from './errors';
import { verifyIdToken } from './jwt';

// Exact redirect URIs registered with FUSTECHHub. Anything else is refused.
export const ALLOWED_REDIRECT_URIS = [
  'https://market.fustechhub.com.ng/auth/callback',
  'http://localhost:8788/auth/callback',
];

export interface OAuthConfig {
  base: string;
  clientId: string;
}

export interface PendingLogin {
  state: string;
  nonce: string;
  verifier: string;
  redirectUri: string;
  // 'seller' marks a student-seller sign-in intent: the callback redirects to /student/register.
  role?: 'seller';
}

export interface Session {
  sub: string;
  email?: string;
  name?: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // ms since epoch
}

export function endpoints(base: string) {
  return {
    authorize: `${base}/oauth/authorize`,
    token: `${base}/oauth/token`,
    userinfo: `${base}/oauth/userinfo`,
    discovery: `${base}/.well-known/openid-configuration`,
    jwks: `${base}/.well-known/jwks.json`,
  };
}

let discoveryCache: { base: string; issuer: string; jwksUri: string } | null = null;

async function getIssuerAndJwks(base: string) {
  if (discoveryCache?.base === base) return discoveryCache;
  const res = await fetch(endpoints(base).discovery, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new AuthStepError('discovery', `Discovery endpoint returned HTTP ${res.status}`);
  const doc = (await res.json()) as { issuer?: string; jwks_uri?: string };
  discoveryCache = {
    base,
    issuer: doc.issuer ?? base,
    jwksUri: doc.jwks_uri ?? endpoints(base).jwks,
  };
  return discoveryCache;
}

export async function startLogin(cfg: OAuthConfig, redirectUri: string, role?: 'seller') {
  const state = randomString(32);
  const nonce = randomString(32);
  const verifier = randomString(64);
  const challenge = b64urlEncode(await sha256(verifier));

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });

  const pending: PendingLogin = { state, nonce, verifier, redirectUri, ...(role ? { role } : {}) };
  return { url: `${endpoints(cfg.base).authorize}?${params.toString()}`, pending };
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

async function postToken(
  cfg: OAuthConfig,
  body: Record<string, string>,
  step: string,
): Promise<Record<string, unknown>> {
  const res = await fetch(endpoints(cfg.base).token, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
    },
    body: new URLSearchParams({ ...body, client_id: cfg.clientId }).toString(),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const code = str(json.error) ?? `HTTP ${res.status}`;
    const description = str(json.error_description);
    throw new AuthStepError(
      step,
      `Token endpoint rejected the request (${code})${description ? `: ${description}` : ''}`,
    );
  }
  return json;
}

async function fetchUserInfo(cfg: OAuthConfig, accessToken: string) {
  const res = await fetch(endpoints(cfg.base).userinfo, {
    headers: { authorization: `Bearer ${accessToken}`, accept: 'application/json' },
  });
  if (!res.ok) throw new AuthStepError('userinfo', `UserInfo endpoint returned HTTP ${res.status}`);
  const info = (await res.json()) as { sub?: unknown; email?: unknown; name?: unknown };
  const sub = str(info.sub);
  if (!sub) throw new AuthStepError('userinfo', 'UserInfo response has no sub');
  return { sub, email: str(info.email), name: str(info.name) };
}

export async function completeLogin(
  cfg: OAuthConfig,
  pending: PendingLogin,
  query: { code?: string; state?: string },
): Promise<Session> {
  if (!query.code) throw new AuthStepError('callback', 'No authorization code was returned');
  if (query.state !== pending.state) {
    throw new AuthStepError('state', 'State does not match the login attempt');
  }

  const tokens = await postToken(
    cfg,
    {
      grant_type: 'authorization_code',
      code: query.code,
      redirect_uri: pending.redirectUri,
      code_verifier: pending.verifier,
    },
    'token_exchange',
  );

  const accessToken = str(tokens.access_token);
  const idToken = str(tokens.id_token);
  if (!accessToken || !idToken) {
    throw new AuthStepError(
      'token_response',
      'Token response is missing access_token or id_token. Check that the openid scope is granted.',
    );
  }

  const meta = await getIssuerAndJwks(cfg.base);
  const claims = await verifyIdToken(idToken, {
    issuer: meta.issuer,
    clientId: cfg.clientId,
    nonce: pending.nonce,
    jwksUrl: meta.jwksUri,
  });

  const info = await fetchUserInfo(cfg, accessToken);
  if (info.sub !== claims.sub) {
    throw new AuthStepError('subject_match', 'UserInfo subject does not match the ID token subject');
  }

  return {
    sub: claims.sub,
    email: info.email ?? claims.email,
    name: info.name ?? claims.name,
    accessToken,
    refreshToken: str(tokens.refresh_token),
    expiresAt: Date.now() + (num(tokens.expires_in) ?? 3600) * 1000,
  };
}

export async function refreshSession(cfg: OAuthConfig, session: Session): Promise<Session> {
  if (!session.refreshToken) {
    throw new AuthStepError('refresh', 'No refresh token is stored. Sign in again.');
  }
  const tokens = await postToken(
    cfg,
    { grant_type: 'refresh_token', refresh_token: session.refreshToken },
    'refresh',
  );
  const accessToken = str(tokens.access_token);
  if (!accessToken) throw new AuthStepError('refresh', 'Refresh response has no access_token');
  return {
    ...session,
    accessToken,
    refreshToken: str(tokens.refresh_token) ?? session.refreshToken,
    expiresAt: Date.now() + (num(tokens.expires_in) ?? 3600) * 1000,
  };
}
