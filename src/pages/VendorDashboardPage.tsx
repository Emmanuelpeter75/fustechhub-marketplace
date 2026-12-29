import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { LoadingBlock } from '../components/DataState';
import { useSession } from '../lib/session';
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
        {vendor?.status === 'pending' && <span className="rounded-full bg-[#FFF1E6] px-3 py-1 text-sm font-semibold text-warning">Waiting for approval</span>}
        {vendor?.status === 'approved' && <span className="rounded-full bg-[#E6F4EA] px-3 py-1 text-sm font-semibold text-success">Approved</span>}
        {vendor && (vendor.status === 'rejected' || vendor.status === 'suspended') && (
          <span className="rounded-full bg-error-container px-3 py-1 text-sm font-semibold text-[#93000A]">Not active. Contact the FUSTECHHub team.</span>
        )}
      </section>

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
