import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { postJson } from '../lib/api';
import { startOAuth } from '../lib/oauth';

// Sellers choose how they sell: as a FUSTECH student, or as a business vendor.
export default function SellerLoginPage() {
  const [choice, setChoice] = useState<'student' | 'vendor'>('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [resendNotice, setResendNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // The sign-in API returns 403 with a "Please verify your email" message when the account
  // exists but hasn't confirmed its address yet. Detect that so we can offer a resend link.
  const needsVerification = message?.toLowerCase().includes('verify your email');

  async function onVendorSignIn(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    setResendNotice(null);
    setBusy(true);
    const res = await postJson('/api/vendor/login', { email, password });
    setBusy(false);
    if (!res.ok) return setMessage(res.data.error ?? 'Could not sign in. Please try again.');
    window.location.href = '/dashboard';
  }

  async function resendVerification() {
    setResendNotice(null);
    const res = await postJson('/api/vendor/resend-verification', { email });
    if (res.ok) {
      setResendNotice('A new verification link has been sent to your email. Check your inbox (and spam folder).');
    } else {
      setResendNotice('We could not send the link right now. Please try again.');
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <header className="text-center">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Sign in as a seller</h1>
        <p className="mt-2 text-on-surface-variant">Choose how you sell on FUSTECHHub.</p>
      </header>

      <div role="tablist" aria-label="Seller type" className="grid grid-cols-2 gap-2">
        <button type="button" role="tab" aria-selected={choice === 'student'} className={`chip justify-center ${choice === 'student' ? 'chip-active' : ''}`} onClick={() => setChoice('student')}>
          Student seller
        </button>
        <button type="button" role="tab" aria-selected={choice === 'vendor'} className={`chip justify-center ${choice === 'vendor' ? 'chip-active' : ''}`} onClick={() => setChoice('vendor')}>
          Vendor
        </button>
      </div>

      {choice === 'student' && (
        <section aria-labelledby="student-seller-heading" className="card space-y-4 p-6 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-sky-tint">
            <Icon name="school" className="text-[28px] text-navy-deep" />
          </span>
          <h2 id="student-seller-heading" className="font-headline text-[20px] font-semibold">Student seller</h2>
          <p className="text-on-surface-variant">Sign in with your FUSTECHHub account. Then open your dashboard to apply to sell.</p>
          <button
            type="button"
            className="btn-primary w-full"
            disabled={busy}
            onClick={() => { setBusy(true); startOAuth('seller'); }}
          >
            {busy ? 'Signing in…' : 'Sign in with FUSTECHHub'}
          </button>
        </section>
      )}

      {choice === 'vendor' && (
        <section aria-labelledby="vendor-heading" className="card space-y-4 p-6">
          <h2 id="vendor-heading" className="font-headline text-[20px] font-semibold">Vendor</h2>
          <form onSubmit={onVendorSignIn} className="space-y-4">
            <label className="block text-sm font-semibold">
              Email
              <input type="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </label>
            <label className="block text-sm font-semibold">
              Password
              <input type="password" className="field mt-1" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            </label>
            <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in as vendor'}</button>
            {message && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{message}</p>}
            {needsVerification && (
              <button type="button" className="btn-secondary w-full" onClick={resendVerification}>
                Resend verification email
              </button>
            )}
            {resendNotice && <p role="status" className="rounded-md bg-sky-tint p-3 text-sm text-navy-deep">{resendNotice}</p>}
          </form>
          <p className="text-center text-sm text-on-surface-variant">
            New vendor?{' '}
            <Link to="/vendor/register" className="font-semibold text-electric-blue">Create vendor account</Link>
          </p>
          <p className="text-center text-sm text-on-surface-variant">
            <Link to="/forgot-password" className="font-semibold text-electric-blue">Forgot password?</Link>
          </p>
        </section>
      )}
    </div>
  );
}
