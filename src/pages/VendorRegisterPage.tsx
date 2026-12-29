import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIES } from '../data/catalog';
import { postJson } from '../lib/api';
import { isValidNigerianWhatsApp } from '../lib/whatsapp';

// Business vendor sign-up. Every account waits for admin approval before it can list products.
export default function VendorRegisterPage() {
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const f = new FormData(event.currentTarget);
    if (password !== confirm) return setError('The passwords do not match.');
    if (!isValidNigerianWhatsApp(String(f.get('whatsapp') ?? ''))) {
      return setError('Enter a valid Nigerian WhatsApp number (e.g. 0803 000 0000 or +2348030000000).');
    }
    setBusy(true);
    const res = await postJson('/api/vendor/register', {
      businessName: f.get('business'),
      ownerName: f.get('owner'),
      location: f.get('location'),
      category: f.get('category'),
      whatsapp: f.get('whatsapp'),
      email: f.get('email'),
      password,
    });
    setBusy(false);
    if (!res.ok) return setError(res.data.error ?? 'We could not send your application. Please try again.');
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-xl space-y-4 text-center">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Thanks, your application is in</h1>
        <p className="text-on-surface-variant">
          Please check your email and click the verification link to confirm your address. Your account is
          reviewed by our team and goes live only after you verify — until then it stays hidden from admin review.
        </p>
        <p className="text-sm text-on-surface-variant">
          Once verified and approved, you can sign in with your email and password.
        </p>
        <Link to="/verify-email" className="btn-secondary">Check verification status</Link>
        <Link to="/login/seller" className="btn-primary">Back to sign in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <header className="space-y-2">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Create vendor account</h1>
        <p className="text-on-surface-variant">
          Vendor accounts can list physical products only. Digital products and courses are for student sellers. Your account is reviewed before it goes live.
        </p>
      </header>

      <form onSubmit={onSubmit} className="card space-y-4 p-6" noValidate>
        <label className="block text-sm font-semibold">Business or store name<input name="business" className="field mt-1" required /></label>
        <label className="block text-sm font-semibold">Owner name<input name="owner" className="field mt-1" required /></label>
        <label className="block text-sm font-semibold">Business location<input name="location" className="field mt-1" placeholder="e.g. Shop 14, Junction Plaza, Epe" required /></label>
        <label className="block text-sm font-semibold">
          Line of business
          <select name="category" className="field mt-1" required defaultValue="">
            <option value="" disabled>Choose a category</option>
            {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">WhatsApp number<input type="tel" name="whatsapp" className="field mt-1" placeholder="0803 000 0000" required /></label>
        <label className="block text-sm font-semibold">Email<input type="email" name="email" className="field mt-1" autoComplete="email" required /></label>
        <label className="block text-sm font-semibold">Password<input type="password" className="field mt-1" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <label className="block text-sm font-semibold">Confirm password<input type="password" className="field mt-1" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required /></label>

        {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}

        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Submit for review'}</button>
      </form>

      <p className="text-center text-sm text-on-surface-variant">
        Already have an approved account? <Link to="/login/seller" className="font-semibold text-electric-blue">Sign in</Link>
      </p>
    </div>
  );
}
