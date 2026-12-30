import { useEffect, useRef, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { handleCallback, type OAuthIdentity } from '../lib/oauth';
import { postJson } from '../lib/api';

// Client-side OAuth callback page.
// Reads ?code= and ?state= from the URL, verifies state against sessionStorage,
// exchanges the code at the Supabase token endpoint, then posts the identity to
// /api/auth/oauth-callback so the server can create a session and set the cookie.
export default function AuthCallbackPage() {
  const [status, setStatus] = useState<'working' | 'error'>('working');
  const [error, setError] = useState<string>('');
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    (async () => {
      try {
        const { identity, role } = await handleCallback();

        // Ask the server to create/update the user and start a session.
        // For new account creation, forward the consent flag stored by the login page.
        const agreed = sessionStorage.getItem('fth_oauth_agreed') === 'true';
        sessionStorage.removeItem('fth_oauth_agreed');
        const res = await postJson<{ ok?: boolean; error?: string }>(
          '/api/auth/oauth-callback',
          {
            sub: identity.sub,
            email: identity.email,
            name: identity.name,
            agreed,
            ...(role ? { role } : {}),
          },
        );

        if (!res.ok) {
          throw new Error(res.data.error ?? `Server returned HTTP ${res.status}`);
        }

        // Session cookie is now set. Redirect based on role.
        setRedirectTo(role === 'seller' ? '/student/register' : '/account');
      } catch (err) {
        setStatus('error');
        setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
      }
    })();
  }, []);

  if (status === 'error') {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <header className="text-center">
          <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Sign-in failed</h1>
          <p className="mt-2 text-on-surface-variant">{error}</p>
        </header>
        <a href="/login" className="btn-primary w-full">Back to sign in</a>
      </div>
    );
  }

  if (redirectTo) {
    return <Navigate to={redirectTo} replace />;
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <header className="text-center">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Signing you in…</h1>
        <p className="mt-2 text-on-surface-variant">Completing your FUSTECHHub sign-in.</p>
      </header>
    </div>
  );
}
