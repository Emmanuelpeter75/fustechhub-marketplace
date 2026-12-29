import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { postJson } from '../lib/api';

type ResetState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'success' }
  | { status: 'expired'; message: string }
  | { status: 'invalid'; message: string }
  | { status: 'error'; message: string };

// Lets a business vendor set a new password from a reset link. Reads uid + token from the query
// string, submits to POST /api/vendor/reset-password, and shows distinct states for an expired
// or invalid link versus a successful reset.
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const uid = params.get('uid') ?? '';
  const token = params.get('token') ?? '';

  const [state, setState] = useState<ResetState>(() => (uid && token ? { status: 'ready' } : { status: 'invalid', message: 'This reset link is missing details.' }));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLocalError(null);
    if (password.length < 8 || password.length > 128) {
      return setLocalError('Password must be 8 to 128 characters.');
    }
    if (password !== confirm) {
      return setLocalError('The passwords do not match.');
    }
    setBusy(true);
    try {
      const res = await postJson('/api/vendor/reset-password', { uid, token, password });
      if (res.ok) {
        setState({ status: 'success' });
      } else {
        const message = res.data.error ?? 'We could not reset your password. Please try again.';
        if (/expired/i.test(message)) setState({ status: 'expired', message });
        else if (/not valid/i.test(message) || res.status === 404) setState({ status: 'invalid', message });
        else setState({ status: 'error', message });
      }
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
        <h1 className="mt-3 font-headline text-[26px] font-semibold md:text-[32px]">Set a new password</h1>
      </header>

      {state.status === 'success' && (
        <section aria-labelledby="reset-ok" className="card space-y-4 p-6 text-center">
          <p role="status" className="rounded-md bg-[#E6F4EA] p-3 text-sm text-success">Your password was reset.</p>
          <p className="text-on-surface-variant">You can now sign in with your new password.</p>
          <Link to="/login/seller" className="btn-primary w-full">Continue to sign in</Link>
        </section>
      )}

      {(state.status === 'expired' || state.status === 'invalid' || state.status === 'error') && (
        <section aria-labelledby="reset-fail" className="card space-y-4 p-6 text-center">
          <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{state.message}</p>
          <Link to="/forgot-password" className="btn-primary w-full">Request a new link</Link>
        </section>
      )}

      {state.status === 'ready' && (
        <form onSubmit={onSubmit} className="card space-y-4 p-6">
          <label className="block text-sm font-semibold">
            New password
            <input
              type="password"
              className="field mt-1"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
          </label>
          <label className="block text-sm font-semibold">
            Confirm new password
            <input
              type="password"
              className="field mt-1"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              autoComplete="new-password"
            />
          </label>
          {localError && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{localError}</p>}
          <button type="submit" className="btn-primary w-full" disabled={busy}>
            {busy ? 'Saving…' : 'Reset password'}
          </button>
          <p className="text-center text-sm text-on-surface-variant">
            <Link to="/login/seller" className="font-semibold text-electric-blue">Back to sign in</Link>
          </p>
        </form>
      )}
    </div>
  );
}
