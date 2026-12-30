import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { ConsentCheckbox } from '../components/ConsentCheckbox';
import { postJson } from '../lib/api';

// Business vendor sign-up — Step 1: create the auth account and send the email verification link.
// Email verification alone grants no vendor privileges. After verifying, the owner signs in and
// completes Step 2 (business profile) on the vendor dashboard, which puts the application in
// Pending Approval for admin review.
export default function VendorRegisterPage() {
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [consentError, setConsentError] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setConsentError(false);
    const f = new FormData(event.currentTarget);
    if (password !== confirm) return setError('The passwords do not match.');
    if (!agreed) {
      setConsentError(true);
      return;
    }
    setBusy(true);
    const res = await postJson('/api/vendor/register', {
      ownerName: f.get('owner'),
      email: f.get('email'),
      password,
      agreed,
    });
    setBusy(false);
    if (!res.ok) return setError(res.data.error ?? 'We could not create your account. Please try again.');
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-sky-tint">
          <Icon name="email" className="text-[28px] text-navy-deep" />
        </span>
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Check your email</h1>
        <p className="text-on-surface-variant">
          We have sent a verification link to your email. Click it to confirm your address.
        </p>
        <p className="text-sm text-on-surface-variant">
          Once verified, sign in to complete your business profile. Your vendor account is reviewed
          by our team and goes live only after approval.
        </p>
        <div className="flex flex-col gap-2">
          <Link to="/verify-email" className="btn-secondary">Check verification status</Link>
          <Link to="/login/seller" className="btn-primary">Back to sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <header className="space-y-2">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Create vendor account</h1>
        <p className="text-on-surface-variant">
          Start with your account details. We will email you a verification link. After you verify,
          you will sign in to add your business details and submit your application for review.
        </p>
      </header>

      <div className="card flex items-start gap-3 p-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sky-tint">
          <Icon name="badge" className="text-[20px] text-navy-deep" />
        </span>
        <p className="text-sm leading-relaxed text-on-surface-variant">
          Step 1 of 2 — account creation. Email verification alone grants no vendor privileges.
          Your application is submitted for admin approval only after you complete your business
          profile in Step 2. Business vendors sell physical products only.
        </p>
      </div>

      <form onSubmit={onSubmit} className="card space-y-4 p-6" noValidate>
        <label className="block text-sm font-semibold">Full name<input name="owner" className="field mt-1" autoComplete="name" required /></label>
        <label className="block text-sm font-semibold">Email<input type="email" name="email" className="field mt-1" autoComplete="email" required /></label>
        <label className="block text-sm font-semibold">Password<input type="password" className="field mt-1" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <label className="block text-sm font-semibold">Confirm password<input type="password" className="field mt-1" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required /></label>

        <ConsentCheckbox checked={agreed} onChange={setAgreed} error={consentError} context="vendor" />

        {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}

        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>

      <p className="text-center text-sm text-on-surface-variant">
        Already have an account? <Link to="/login/seller" className="font-semibold text-electric-blue">Sign in</Link>
      </p>
    </div>
  );
}
