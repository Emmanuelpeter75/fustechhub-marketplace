import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { useSession } from '../lib/session';
import { SellerOrders } from '../components/SellerOrders';
import { SellerListings } from '../components/SellerListings';
import { isValidNigerianWhatsApp } from '../lib/whatsapp';

// Student seller dashboard: the store application and its status.
export default function StudentDashboardPage() {
  const { session, reload } = useSession();
  const [businessName, setBusinessName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [description, setDescription] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const vendor = session?.vendor ?? null;

  async function apply(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!isValidNigerianWhatsApp(whatsapp)) {
      setError('Enter a valid Nigerian WhatsApp number (e.g. 0803 000 0000 or +2348030000000).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/seller/student-application', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ businessName, whatsapp, description, agreed }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) setError(json.error ?? 'We could not send your application. Please try again.');
      else reload();
    } catch {
      setError('We could not reach the marketplace. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header>
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Student dashboard</h1>
      </header>
      {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}

      {!vendor && (
        <section aria-labelledby="apply-heading" className="card space-y-5 p-6">
          <div>
            <h2 id="apply-heading" className="font-headline text-[20px] font-semibold">Start your store</h2>
            <p className="text-sm text-on-surface-variant">
              No business location needed for students. Our team approves every store before it can list products.
            </p>
          </div>
          <form onSubmit={apply} className="space-y-4">
            <label className="block text-sm font-semibold">
              Business name
              <input className="field mt-1" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
            </label>
            <label className="block text-sm font-semibold">
              WhatsApp number
              <input type="tel" className="field mt-1" placeholder="0803 000 0000" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} required />
            </label>
            <label className="block text-sm font-semibold">
              Short description (optional)
              <textarea className="field mt-1" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-electric-blue" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>I agree to the Selling Guidelines.</span>
            </label>
            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? 'Sending...' : 'Submit application'}
            </button>
          </form>
        </section>
      )}

      {vendor && (
        <section aria-labelledby="status-heading" className="card flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="text-sm text-on-surface-variant">Store status</p>
            <p id="status-heading" className="font-headline text-[20px] font-semibold">{vendor.storeName}</p>
          </div>
          {vendor.status === 'pending' && <span className="rounded-full bg-[#FFF1E6] px-3 py-1 text-sm font-semibold text-warning">Waiting for approval</span>}
          {vendor.status === 'approved' && <span className="rounded-full bg-[#E6F4EA] px-3 py-1 text-sm font-semibold text-success">Approved</span>}
          {(vendor.status === 'rejected' || vendor.status === 'suspended') && (
            <span className="rounded-full bg-error-container px-3 py-1 text-sm font-semibold text-[#93000A]">Not approved. Contact the FUSTECHHub team.</span>
          )}
        </section>
      )}

      {vendor?.status === 'pending' && (
        <p className="flex items-center gap-2 text-sm text-on-surface-variant">
          <Icon name="schedule" className="text-[18px]" />
          You can start listing products once our team approves your store.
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
