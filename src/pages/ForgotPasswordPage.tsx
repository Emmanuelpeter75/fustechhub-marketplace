import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { postJson } from '../lib/api';

// Requests a password reset link for a business vendor. The endpoint always replies the same
// way, whether or not the email is registered, so the page shows a single generic confirmation.
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await postJson('/api/vendor/forgot-password', { email });
      // Generic on purpose: never reveal whether the email is registered.
      setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <header className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sky-tint">
          <Icon name="lock" className="text-[28px] text-navy-deep" />
        </span>
        <h1 className="mt-3 font-headline text-[26px] font-semibold md:text-[32px]">Reset your password</h1>
        <p className="mt-2 text-on-surface-variant">Enter your vendor email and we will send you a reset link.</p>
      </header>

      {sent ? (
        <section aria-labelledby="forgot-done" className="card space-y-4 p-6 text-center">
          <p role="status" className="rounded-md bg-sky-tint p-3 text-sm text-navy-deep">
            If that email is registered, we have sent you a link.
          </p>
          <p className="text-on-surface-variant">The link works for 30 minutes. Check your inbox, including spam.</p>
          <div className="space-y-2">
            <Link to="/login/seller" className="btn-primary w-full">Back to sign in</Link>
            <button
              type="button"
              className="btn-secondary w-full"
              onClick={() => {
                setSent(false);
                setEmail('');
              }}
            >
              Use a different email
            </button>
          </div>
        </section>
      ) : (
        <form onSubmit={onSubmit} className="card space-y-4 p-6">
          <label className="block text-sm font-semibold">
            Email
            <input
              type="email"
              className="field mt-1"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
          <p className="text-center text-sm text-on-surface-variant">
            <Link to="/login/seller" className="font-semibold text-electric-blue">Back to sign in</Link>
          </p>
        </form>
      )}
    </div>
  );
}
