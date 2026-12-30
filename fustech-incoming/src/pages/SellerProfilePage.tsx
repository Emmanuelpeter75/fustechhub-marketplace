import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { ErrorBlock, LoadingBlock } from '../components/DataState';
import { useToast } from '../components/Toast';
import { useApi, postJson } from '../lib/api';
import { useSession } from '../lib/session';
import { CATEGORIES } from '../data/catalog';
import { isValidNigerianWhatsApp } from '../lib/whatsapp';

interface SellerProfile {
  kind: 'student' | 'business';
  storeName: string;
  whatsapp: string;
  description: string | null;
  location: string | null;
  lineOfBusiness: string | null;
  email: string | null;
  pendingEmail: string | null;
}

// One shared seller profile page for both student sellers and business vendors.
// Loads GET /api/seller/profile and saves via POST /api/seller/profile. Business vendors can
// also edit their sign-in email; a changed email is held as pending until verified.
export default function SellerProfilePage() {
  const { loading, session } = useSession();
  const { toast, toasts } = useToast();
  const req = useApi<{ profile: SellerProfile }>('/api/seller/profile');

  const [storeName, setStoreName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [lineOfBusiness, setLineOfBusiness] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const p = req.data?.profile;
    if (!p) return;
    setStoreName(p.storeName);
    setWhatsapp(p.whatsapp);
    setDescription(p.description ?? '');
    setLocation(p.location ?? '');
    setLineOfBusiness(p.lineOfBusiness ?? '');
    setEmail(p.email ?? '');
  }, [req.data]);

  if (loading) return <LoadingBlock />;
  if (!session || !session.vendor) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <p className="text-on-surface-variant">Sign in as a seller to manage your profile.</p>
        <Link to="/login/seller" className="btn-primary">Sign in</Link>
      </div>
    );
  }
  if (req.loading) return <LoadingBlock label="Loading profile…" />;
  if (req.error || !req.data) return <ErrorBlock />;

  const profile = req.data.profile;
  const isBusiness = profile.kind === 'business';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidNigerianWhatsApp(whatsapp)) {
      setError('Enter a valid Nigerian WhatsApp number (e.g. 0803 000 0000 or +2348030000000).');
      return;
    }
    setBusy(true);
    try {
      const res = await postJson('/api/seller/profile', {
        storeName,
        whatsapp,
        description,
        location,
        category: lineOfBusiness,
        email,
      });
      if (res.status === 401) {
        toast('Your session has expired. Please sign in again.', 'error');
        window.location.href = '/login/seller';
        return;
      }
      if (!res.ok) throw new Error(res.data.error ?? 'Your profile could not be saved.');
      if (res.data.emailChangeRequested) {
        toast('Profile saved. We sent a verification link to your new email — confirm it to activate it.');
      } else {
        toast('Profile saved.');
      }
      req.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header className="space-y-1">
        <Link to="/dashboard" className="inline-block text-sm font-semibold text-electric-blue">Back to dashboard</Link>
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Store profile</h1>
        <p className="text-on-surface-variant">
          {isBusiness ? 'Your business details. Changes take effect right away.' : 'Your seller details. Changes take effect right away.'}
        </p>
      </header>

      {toasts}
      {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}

      {profile.pendingEmail && (
        <p role="status" className="rounded-md bg-[#FFF1E6] p-3 text-sm text-warning">
          A new email ({profile.pendingEmail}) is waiting to be confirmed. Your current sign-in email stays active until then.
        </p>
      )}

      <form onSubmit={submit} className="card space-y-4 p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-tint">
            <Icon name={isBusiness ? 'storefront' : 'school'} className="text-[26px] text-navy-deep" />
          </span>
          <p className="text-sm font-semibold text-on-surface-variant">{isBusiness ? 'Business vendor' : 'Student seller'}</p>
        </div>

        <label className="block text-sm font-semibold">
          Store name
          <input className="field mt-1" value={storeName} onChange={(e) => setStoreName(e.target.value)} required />
        </label>

        <label className="block text-sm font-semibold">
          WhatsApp number
          <input
            type="tel"
            className="field mt-1"
            placeholder="0803 000 0000"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            required
          />
        </label>

        <label className="block text-sm font-semibold">
          Short description (optional)
          <textarea className="field mt-1" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          <span className="mt-1 block text-xs font-normal text-on-surface-variant">{description.length} / 500</span>
        </label>

        {isBusiness && (
          <>
            <label className="block text-sm font-semibold">
              Business location
              <input className="field mt-1" placeholder="e.g. LASU main gate" value={location} onChange={(e) => setLocation(e.target.value)} required />
            </label>
            <label className="block text-sm font-semibold">
              Line of business
              <select className="field mt-1" value={lineOfBusiness} onChange={(e) => setLineOfBusiness(e.target.value)} required>
                <option value="" disabled>Choose a category</option>
                {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Sign-in email
              <input type="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <span className="mt-1 block text-xs font-normal text-on-surface-variant">
                Changing this email sends a confirmation link. Your current email keeps working until the new one is confirmed.
              </span>
            </label>
          </>
        )}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? 'Saving…' : 'Save profile'}
        </button>
      </form>
    </div>
  );
}
