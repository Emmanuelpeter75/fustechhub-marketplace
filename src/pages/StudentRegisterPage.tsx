import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { LoadingBlock } from '../components/DataState';
import { Icon } from '../components/Icon';
import { postJson } from '../lib/api';
import { useSession } from '../lib/session';
import { isValidNigerianWhatsApp } from '../lib/whatsapp';

// Student seller registration. The buyer signs in with FUSTECHHub first; their name and email
// are taken from that account. The form only collects the business name, business location
// (school/campus), and WhatsApp number — no password is re-entered.
export default function StudentRegisterPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Not signed in: start the FUSTECHHub sign-in with a seller intent, then come back here.
  useEffect(() => {
    if (!loading && !session) window.location.replace('/auth/login?role=seller');
  }, [loading, session]);

  if (loading) return <LoadingBlock />;
  if (!session) return <LoadingBlock label="Taking you to sign in" />;
  // Already applied: go straight to the student dashboard.
  if (session.vendor) return <Navigate to="/dashboard" replace />;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const f = new FormData(event.currentTarget);
    const whatsapp = String(f.get('whatsapp') ?? '');
    if (!isValidNigerianWhatsApp(whatsapp)) {
      return setError('Enter a valid Nigerian WhatsApp number (e.g. 0803 000 0000 or +2348030000000).');
    }
    if (f.get('agreed') !== 'true') {
      return setError('Please agree to the Selling Guidelines to continue.');
    }
    setBusy(true);
    const res = await postJson('/api/seller/student-application', {
      businessName: f.get('business'),
      location: f.get('location'),
      whatsapp,
      agreed: true,
    });
    setBusy(false);
    if (!res.ok) return setError(res.data.error ?? 'We could not send your application. Please try again.');
    navigate('/dashboard');
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <header className="space-y-2">
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Become a student seller</h1>
        <p className="text-on-surface-variant">
          You're signed in with your FUSTECHHub account. Add your business details to start selling physical products, digital products and courses. Your account is reviewed before it goes live.
        </p>
      </header>

      <div className="card flex items-center gap-3 p-4">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-sky-tint"><Icon name="person" className="text-[20px] text-navy-deep" /></span>
        <div className="min-w-0">
          <p className="text-xs text-on-surface-variant">Signed in as</p>
          <p className="font-semibold">{session.name} · {session.email}</p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="card space-y-4 p-6" noValidate>
        <label className="block text-sm font-semibold">Business name<input name="business" className="field mt-1" placeholder="e.g. Tunde's Notes" required /></label>
        <label className="block text-sm font-semibold">Business location (school / campus)<input name="location" className="field mt-1" placeholder="e.g. LASU — 7 block chemistry laboratory" required /></label>
        <label className="block text-sm font-semibold">WhatsApp number<input type="tel" name="whatsapp" className="field mt-1" placeholder="0803 000 0000" required /></label>

        <label className="flex items-start gap-2 text-sm text-on-surface-variant">
          <input type="checkbox" name="agreed" value="true" className="mt-0.5" />
          <span>I agree to the FUSTECHHub Selling Guidelines and confirm the details above are correct.</span>
        </label>

        {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}

        <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Submitting…' : 'Submit for review'}</button>
      </form>

      <p className="text-center text-sm text-on-surface-variant">
        Want to sell as a business vendor instead? <a href="/sell" className="font-semibold text-electric-blue">See business options</a>
      </p>
    </div>
  );
}
