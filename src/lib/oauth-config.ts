// Public OAuth configuration for FUSTECHHub sign-in.
// These values are NOT secrets — the client_id is public by OAuth design.
// The Supabase project ref and base URL match the OAUTH_ISSUER_BASE in wrangler.toml.

export const OAUTH_CLIENT_ID = '19d6b007-b10b-4a64-a826-68d2f69cf029';
export const OAUTH_BASE_URL = 'https://pcqghwkofiajfnigiyrv.supabase.co/auth/v1';

// Must match ALLOWED_REDIRECT_URIS in server/auth/oauth.ts and the redirect URI
// registered in the Supabase auth provider settings. Computed lazily so this
// module can be imported in test/Node environments where `window` is absent.
export function getRedirectUri(): string {
  return window.location.origin + '/auth/callback';
}
