import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { LoadingBlock } from '../components/DataState';
import { useSession } from '../lib/session';
import { postJson } from '../lib/api';
import { CATEGORIES } from '../data/catalog';
import { isValidNigerianWhatsApp } from '../lib/whatsapp';
import { SellerOrders } from '../components/SellerOrders';
import { SellerListings } from '../components/SellerListings';

// Business vendor dashboard: store status, products and orders.
export default function VendorDashboardPage() {
  const { loading, session } = useSession();
  if (loading) return <LoadingBlock />;
  const vendor = session?.vendor ?? null;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-electric-blue">Vendor dashboard</p>
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">{vendor?.storeName ?? 'Your store'}</h1>
        <p className="text-on-surface-variant">Business vendors sell physical products only.</p>
      </header>

      <section className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <p className="text-sm text-on-surface-variant">Account status</p>
          <p className="font-headline text-[20px] font-semibold">{session?.name || session?.email}</p>
        </div>
        {!vendor && <span className="rounded-full bg-sky-tint px-3 py-1 text-sm font-semibold text-navy-deep">Email verified — complete business profile</span>}
        {vendor?.status === 'pending' && <span className="rounded-full bg-[#FFF1E6] px-3 py-1 text-sm font-semibold text-warning">Waiting for approval</span>}
        {vendor?.status === 'approved' && <span className="rounded-full bg-[#E6F4EA] px-3 py-1 text-sm font-semibold text-success">Approved</span>}
        {vendor && (vendor.status === 'rejected' || vendor.status === 'suspended') && (
          <span className="rounded-full bg-error-container px-3 py-1 text-sm font-semibold text-[#93000A]">Not active. Contact the FUSTECHHub team.</span>
        )}
      </section>

      {!vendor && (
        <div className="card space-y-4 p-6">
          <h2 className="font-headline text-[18px] font-semibold">Complete your business profile</h2>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            Your email is verified. Add your business details to submit your application for review.
            Business vendors sell physical products only.
          </p>
          <BusinessProfileForm ownerName={session?.name ?? ''} />
        </div>
      )}

      {vendor?.status === 'pending' && (
        <p className="flex items-center gap-2 text-sm text-on-surface-variant">
          <Icon name="schedule" className="text-[18px]" />
          Our team is reviewing your account. You can add products once it is approved.
        </p>
      )}
      {vendor?.status === 'approved' && <SellerListings />}

      {vendor?.status === 'approved' && <SellerOrders />}

      {vendor?.status === 'approved' && (
        <div className="flex flex-col gap-2">
          <Link to="/seller/profile" className="btn-secondary w-full"><Icon name="settings" className="text-[18px]" />Store profile</Link>
          <Link to="/sell/listing/new" className="btn-primary w-full"><Icon name="add" className="text-[18px]" />Add a product</Link>
        </div>
      )}
    </div>
  );
}

// Step 2 form: collects the business details for a verified business vendor who has no vendor
// row yet. Posts to /api/vendor/business-profile and shows the resulting pending status.
// The owner's name is shown for reference only — it was collected in Step 1 and the server
// reads it from the authenticated account, so it is not submitted in this form.
function BusinessProfileForm({ ownerName }: { ownerName: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const f = new FormData(event.currentTarget);
    if (!isValidNigerianWhatsApp(String(f.get('whatsapp') ?? ''))) {
      return setError('Enter a valid Nigerian WhatsApp number (e.g. 0803 000 0000 or +2348030000000).');
    }
    setBusy(true);
    // The owner's name was collected in Step 1 and saved to the account. The server
    // reads it from the authenticated user, so we don't send it again here.
    const res = await postJson('/api/vendor/business-profile', {
      businessName: f.get('business'),
      location: f.get('location'),
      category: f.get('category'),
      whatsapp: f.get('whatsapp'),
      description: f.get('description'),
    });
    setBusy(false);
    if (!res.ok) return setError(res.data.error ?? 'We could not submit your application. Please try again.');
    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-3">
        <p role="status" className="rounded-md bg-[#E6F4EA] p-3 text-sm text-success">
          Your business profile has been submitted. Your application is now waiting for admin approval.
        </p>
        <button type="button" onClick={() => window.location.reload()} className="btn-secondary w-full">Refresh status</button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <label className="block text-sm font-semibold">Business or store name<input name="business" className="field mt-1" required /></label>
      <p className="text-xs text-on-surface-variant">Owner name: {ownerName || '—'} (collected in Step 1)</p>
      <label className="block text-sm font-semibold">Business location (address)<input name="location" className="field mt-1" placeholder="e.g. Shop 14, Junction Plaza, Epe" required /></label>
      <label className="block text-sm font-semibold">
        Line of business
        <select name="category" className="field mt-1" required defaultValue="">
          <option value="" disabled>Choose a category</option>
          {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
        </select>
      </label>
      <label className="block text-sm font-semibold">WhatsApp number<input type="tel" name="whatsapp" className="field mt-1" placeholder="0803 000 0000" required /></label>
      <label className="block text-sm font-semibold">Description (optional)<textarea name="description" className="field mt-1" rows={3} placeholder="Tell buyers about your business" /></label>

      {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}

      <button type="submit" className="btn-primary w-full" disabled={busy}>{busy ? 'Submitting…' : 'Submit for review'}</button>
    </form>
  );
}
