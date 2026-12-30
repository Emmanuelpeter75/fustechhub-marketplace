import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { postJson } from '../lib/api';

type VerifyState =
  | { status: 'loading' }
  | { status: 'success' }
  | { status: 'expired'; message: string }
  | { status: 'error'; message: string };

// Confirms a business vendor's email from the link sent at sign-up (or when changing email).
// Reads uid + token from the query string, calls POST /api/vendor/verify-email, and offers a
// resend form when the link has expired.
export default function VerifyEmailPage() {
  const [params] = useSearchParams();
  const uid = params.get('uid') ?? '';
  const token = params.get('token') ?? '';

  const [state, setState] = useState<VerifyState>({ status: 'loading' });
  const [resendEmail, setResendEmail] = useState('');
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [resendBusy, setResendBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!uid || !token) {
      setState({ status: 'error', message: 'This verification link is missing details.' });
      return;
    }
    postJson('/api/vendor/verify-email', { uid, token }).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setState({ status: 'success' });
      } else {
        const message = res.data.error ?? 'We could not verify your email. Please try again.';
        const expired = /expired/i.test(message);
        setState({ status: expired ? 'expired' : 'error', message });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [uid, token]);

  async function onResend(event: FormEvent) {
    event.preventDefault();
    setResendMsg(null);
    setResendBusy(true);
    try {
      const res = await postJson('/api/vendor/resend-verification', { email: resendEmail });
      setResendMsg(
        res.ok
          ? 'If that email is registered, we have sent you a new link.'
          : (res.data.error ?? 'We could not send a new link. Please try again.'),
      );
    } finally {
      setResendBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <header className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sky-tint">
          <Icon name="verified_user" className="text-[28px] text-navy-deep" />
        </span>
        <h1 className="mt-3 font-headline text-[26px] font-semibold md:text-[32px]">Confirm your email</h1>
      </header>

      {state.status === 'loading' && (
        <p role="status" className="card p-6 text-center text-on-surface-variant">Checking your verification link…</p>
      )}

      {state.status === 'success' && (
        <section aria-labelledby="verify-ok" className="card space-y-4 p-6 text-center">
          <p role="status" className="rounded-md bg-[#E6F4EA] p-3 text-sm text-success">Your email is confirmed.</p>
          <p className="text-on-surface-variant">Email verification is complete. Sign in to finish your business profile and submit your application for review.</p>
          <Link to="/login/seller" className="btn-primary w-full">Continue to sign in</Link>
        </section>
      )}

      {(state.status === 'expired' || state.status === 'error') && (
        <section aria-labelledby="verify-fail" className="card space-y-4 p-6">
          <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{state.message}</p>
          {state.status === 'expired' && (
            <form onSubmit={onResend} className="space-y-4">
              <label className="block text-sm font-semibold">
                Email
                <input
                  type="email"
                  className="field mt-1"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </label>
              {resendMsg && (
                <p role="status" className="rounded-md bg-sky-tint p-3 text-sm text-navy-deep">{resendMsg}</p>
              )}
              <button type="submit" className="btn-primary w-full" disabled={resendBusy}>
                {resendBusy ? 'Sending…' : 'Resend verification email'}
              </button>
            </form>
          )}
          <p className="text-center text-sm text-on-surface-variant">
            <Link to="/login/seller" className="font-semibold text-electric-blue">Back to sign in</Link>
          </p>
        </section>
      )}
    </div>
  );
}
