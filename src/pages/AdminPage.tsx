import { useState } from 'react';
import type React from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { ErrorBlock, LoadingBlock, SkeletonRowList, SkeletonStatGrid } from '../components/DataState';
import { useToast } from '../components/Toast';
import { useApi, postJson } from '../lib/api';
import { formatNaira } from '../lib/format';
import { signOut, useSession } from '../lib/session';
import { TYPE_LABELS } from '../data/catalog';

type Section = 'overview' | 'vendors' | 'products' | 'categories' | 'locations' | 'orders' | 'reports' | 'settings';

const SECTIONS: { id: Section; label: string; icon: string; ready: boolean }[] = [
  { id: 'overview', label: 'Overview', icon: 'space_dashboard', ready: true },
  { id: 'vendors', label: 'Vendor management', icon: 'how_to_reg', ready: true },
  { id: 'products', label: 'Products & listings', icon: 'inventory_2', ready: true },
  { id: 'categories', label: 'Categories', icon: 'category', ready: true },
  { id: 'locations', label: 'Pickup locations', icon: 'pin_drop', ready: true },
  { id: 'orders', label: 'Orders', icon: 'receipt_long', ready: true },
  { id: 'reports', label: 'Reports', icon: 'flag', ready: true },
  { id: 'settings', label: 'Settings', icon: 'settings', ready: true },
];

export default function AdminPage() {
  const { loading, session } = useSession();
  const [params, setParams] = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);

  if (loading) return <LoadingBlock />;
  if (!session || session.role !== 'admin') return <Navigate to="/admin/login" replace />;

  const adminEmail = session.email;
  const requested = params.get('section');
  const section: Section = SECTIONS.some((s) => s.id === requested) ? (requested as Section) : 'overview';
  const current = SECTIONS.find((s) => s.id === section)!;
  const link = (s: Section) => (s === 'overview' ? '/admin' : `/admin?section=${s}`);

  function Nav() {
    return (
      <>
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-navy-deep text-white"><Icon name="admin_panel_settings" /></span>
          <div className="min-w-0">
            <p className="font-semibold">Marketplace Admin</p>
            <p className="truncate text-xs text-on-surface-variant">{adminEmail}</p>
          </div>
        </div>
        <nav aria-label="Admin sections" className="flex flex-col gap-1">
          {SECTIONS.map((s) => (
            <Link
              key={s.id}
              to={link(s.id)}
              onClick={() => setMenuOpen(false)}
              aria-current={section === s.id ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors ${section === s.id ? 'bg-sky-tint text-navy-deep' : 'text-on-surface-variant hover:bg-surface-low'}`}
            >
              <Icon name={s.icon} className="text-[20px]" />
              {s.label}
            </Link>
          ))}
        </nav>
        <button
          type="button"
          className="mt-6 w-full rounded-md px-3 py-2.5 text-left text-sm font-semibold text-error hover:bg-surface-low"
          onClick={async () => {
            await signOut();
            window.location.href = '/';
          }}
        >
          Sign out
        </button>
      </>
    );
  }

  return (
    <div className="flex gap-6">
      <aside className="hidden w-60 shrink-0 md:block">
        <div className="sticky top-24 rounded-2xl border border-outline-variant bg-surface-lowest p-4">
          <Nav />
        </div>
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85%] overflow-y-auto bg-surface-lowest p-4 shadow-xl">
            <div className="mb-4 flex justify-end">
              <button type="button" className="btn-secondary px-3 py-2" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
            <Nav />
          </aside>
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-6">
        <div className="flex items-center gap-3 md:hidden">
          <button type="button" className="btn-secondary px-3 py-2" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Icon name="menu" className="text-[20px]" />
            Menu
          </button>
          <p className="font-semibold">{current.label}</p>
        </div>

        {section === 'overview' && <Overview link={link} />}
        {section === 'vendors' && <VendorManagement />}
        {section === 'products' && <ListingsView view="pending" title="Products & listings" />}
        {section === 'categories' && <CategoriesView />}
        {section === 'locations' && <LocationsView />}
        {section === 'orders' && <OrdersView />}
        {section === 'reports' && <ReportsView />}
        {section === 'settings' && <SettingsView />}
      </div>
    </div>
  );
}

interface Counts {
  pendingApplications: number;
  approvedStudents: number;
  approvedBusinesses: number;
  liveListings: number;
  featuredListings: number;
  buyers: number;
}

function Overview({ link }: { link: (s: Section) => string }) {
  const req = useApi<{ counts: Counts }>('/api/admin/overview');
  if (req.loading) return <SkeletonStatGrid count={6} />;
  if (req.error || !req.data) return <ErrorBlock />;
  const c = req.data.counts;
  const cards: { label: string; value: number; to: Section | null }[] = [
    { label: 'Pending approval', value: c.pendingApplications, to: 'vendors' },
    { label: 'Approved student sellers', value: c.approvedStudents, to: 'vendors' },
    { label: 'Approved business vendors', value: c.approvedBusinesses, to: 'vendors' },
    { label: 'Live listings', value: c.liveListings, to: 'products' },
    { label: 'Featured', value: c.featuredListings, to: 'products' },
    { label: 'Buyer accounts', value: c.buyers, to: null },
  ];
  return (
    <section className="space-y-6">
      <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Overview</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {cards.map((card) =>
          card.to ? (
            <Link key={card.label} to={link(card.to)} className="card p-5 transition-shadow hover:shadow-md">
              <p className="text-sm text-on-surface-variant">{card.label}</p>
              <p className="mt-1 font-headline text-[28px] font-semibold tabular-nums">{card.value}</p>
              <p className="mt-2 text-sm font-semibold text-electric-blue">Open</p>
            </Link>
          ) : (
            <div key={card.label} className="card p-5">
              <p className="text-sm text-on-surface-variant">{card.label}</p>
              <p className="mt-1 font-headline text-[28px] font-semibold tabular-nums">{card.value}</p>
            </div>
          ),
        )}
      </div>
    </section>
  );
}

// ---- Vendor management (merges the old pending-approvals queue and the approved-sellers list) ----

interface VendorApplication {
  id: string;
  kind: 'student' | 'business';
  storeName: string;
  slug: string;
  ownerName: string | null;
  location: string | null;
  whatsapp: string;
  description: string | null;
  status: string;
  rejectionReason: string | null;
  createdAt: string;
  email: string;
  lineOfBusiness: string | null;
}

const VENDOR_TYPES = [
  { id: 'student', label: 'Student sellers' },
  { id: 'business', label: 'Business vendors' },
] as const;

const VENDOR_STATUSES = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
] as const;

// One section for both seller kinds and every application status. The API returns a `kind`
// field on each row, so the vendor-type tab filters client-side; the status sub-tab drives the
// /api/admin/applications?status=X request.
function VendorManagement() {
  const { toast, toasts } = useToast();
  const [vendorType, setVendorType] = useState<'student' | 'business'>('student');
  const [status, setStatus] = useState<(typeof VENDOR_STATUSES)[number]['id']>('pending');
  const req = useApi<{ applications: VendorApplication[] }>(`/api/admin/applications?status=${status}`);
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  async function decide(id: string, decision: 'approve' | 'reject', why?: string) {
    const res = await postJson(`/api/admin/vendors/${encodeURIComponent(id)}/decision`, { decision, reason: why });
    if (res.status === 401) {
      toast('Your session has expired. Please sign in again.', 'error');
      window.location.href = '/admin/login';
      return;
    }
    if (!res.ok) return toast(res.data.error ?? 'Could not save the decision.', 'error');
    setRejecting(null);
    setReason('');
    toast(decision === 'approve' ? 'Approved. The seller can now list products.' : 'Rejected. The seller will see your reason.');
    req.reload();
  }

  if (req.loading) return <SkeletonRowList count={3} />;
  if (req.notFound || (req.error && !req.data)) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <p className="text-on-surface-variant">Admin sign-in is required to see vendors.</p>
        <Link to="/admin/login" className="btn-primary">Admin sign-in</Link>
      </div>
    );
  }
  if (req.error) return <ErrorBlock />;

  const apps = (req.data?.applications ?? []).filter((a) => a.kind === vendorType);

  return (
    <section className="space-y-6">
      <header>
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Vendor management</h1>
        <p className="text-on-surface-variant">Review seller applications and manage approved vendors.</p>
      </header>
      {toasts}

      <div role="tablist" aria-label="Vendor type" className="flex flex-wrap gap-2">
        {VENDOR_TYPES.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={vendorType === t.id} className={`chip ${vendorType === t.id ? 'chip-active' : ''}`} onClick={() => setVendorType(t.id)}>
            {t.label}
          </button>
        ))}
      </div>

      <div role="tablist" aria-label="Application status" className="flex flex-wrap gap-2">
        {VENDOR_STATUSES.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={status === s.id} className={`chip ${status === s.id ? 'chip-active' : ''}`} onClick={() => { setStatus(s.id); setRejecting(null); }}>
            {s.label}
          </button>
        ))}
      </div>

      {apps.length === 0 ? (
        <p className="card p-6 text-on-surface-variant">
          No {vendorType === 'student' ? 'student sellers' : 'business vendors'} here.
        </p>
      ) : (
        <ul className="space-y-4">
          {apps.map((a) => (
            <li key={a.id} className="card space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-headline text-[18px] font-semibold">{a.storeName}</p>
                <span className="rounded-full bg-sky-tint px-3 py-1 text-xs font-semibold">{a.kind === 'student' ? 'Student seller' : 'Business vendor'}</span>
              </div>
              <dl className="grid gap-1 text-sm sm:grid-cols-2">
                <div><dt className="inline text-on-surface-variant">Owner: </dt><dd className="inline">{a.ownerName ?? '-'}</dd></div>
                <div><dt className="inline text-on-surface-variant">Email: </dt><dd className="inline">{a.email}</dd></div>
                <div><dt className="inline text-on-surface-variant">WhatsApp: </dt><dd className="inline">{a.whatsapp}</dd></div>
                <div><dt className="inline text-on-surface-variant">Location: </dt><dd className="inline">{a.location ?? 'Not required for students'}</dd></div>
                <div><dt className="inline text-on-surface-variant">Line of business: </dt><dd className="inline">{a.lineOfBusiness ?? '-'}</dd></div>
                <div><dt className="inline text-on-surface-variant">Applied: </dt><dd className="inline">{a.createdAt.slice(0, 10)}</dd></div>
              </dl>
              {a.description && <p className="text-sm text-on-surface-variant">{a.description}</p>}
              {a.rejectionReason && <p className="text-sm text-error">Rejection reason: {a.rejectionReason}</p>}

              {(status === 'pending' || status === 'rejected') && (
                rejecting === a.id ? (
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold">
                      Reason (shown to the seller)
                      <textarea className="field mt-1" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn-primary bg-error hover:bg-error" disabled={reason.trim().length < 3} onClick={() => decide(a.id, 'reject', reason)}>Confirm rejection</button>
                      <button type="button" className="btn-secondary" onClick={() => setRejecting(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-primary" onClick={() => decide(a.id, 'approve')}>
                      {status === 'rejected' ? 'Re-approve' : 'Approve'}
                    </button>
                    {status === 'pending' && (
                      <button type="button" className="btn-secondary" onClick={() => setRejecting(a.id)}>Reject</button>
                    )}
                  </div>
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---- Products & listings (Featured is now just another status tab) ----

interface AdminListing {
  id: string;
  title: string;
  price: number;
  type: string;
  categorySlug: string | null;
  status: string;
  soldOut: boolean;
  featured: boolean;
  featuredOrder: number | null;
  rejectionReason: string | null;
  vendorName: string;
  vendorKind: string;
}

const VIEWS = [
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'archived', label: 'Archived' },
  { id: 'removed', label: 'Removed' },
  { id: 'featured', label: 'Featured' },
] as const;

function ListingsView({ view: initialView, title, category }: { view: string; title: string; category?: string }) {
  const [view, setView] = useState(initialView);
  const path = `/api/admin/listings?view=${view}${category ? `&category=${category}` : ''}`;
  const req = useApi<{ listings: AdminListing[] }>(path);
  const isFeatured = view === 'featured';
  return (
    <section className="space-y-4">
      {!category && <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">{title}</h1>}
      {!category && (
        <>
          <div role="tablist" aria-label="Status" className="flex flex-wrap gap-2">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={`chip ${view === v.id ? 'chip-active' : ''}`} onClick={() => setView(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          {isFeatured && <p className="text-on-surface-variant">The homepage shows the first four in this order. Reorder with the Up / Down buttons.</p>}
        </>
      )}
      {req.loading && <SkeletonRowList count={3} />}
      {req.error && <ErrorBlock />}
      {!req.loading && !req.error && (req.data?.listings ?? []).length === 0 && (
        <p className="card p-6 text-on-surface-variant">No listings here.</p>
      )}
      <ul className="space-y-3">
        {(req.data?.listings ?? []).map((l, i) => (
          <ListingRow
            key={l.id}
            listing={l}
            onChanged={req.reload}
            position={isFeatured ? { index: i, total: (req.data?.listings ?? []).length } : undefined}
          />
        ))}
      </ul>
    </section>
  );
}

function ListingRow({ listing: l, onChanged, position }: { listing: AdminListing; onChanged: () => void; position?: { index: number; total: number } }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setError(null);
    const res = await postJson(`/api/admin/listings/${encodeURIComponent(l.id)}/action`, { action, ...extra });
    setBusy(false);
    if (!res.ok) return setError(res.data.error ?? 'Could not save. Try again.');
    setRejecting(false);
    setReason('');
    onChanged();
  }

  async function move(direction: -1 | 1) {
    setBusy(true);
    const res = await postJson(`/api/admin/listings/${encodeURIComponent(l.id)}/move`, { direction });
    setBusy(false);
    if (!res.ok) return setError(res.data.error ?? 'Could not move. Try again.');
    onChanged();
  }

  const btn = 'btn-secondary px-3 py-2 text-sm';
  return (
    <li className="card space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{l.title}</p>
          <p className="text-sm text-on-surface-variant">
            {l.vendorName} · {l.type === 'physical' ? 'Physical' : TYPE_LABELS[l.type as 'digital' | 'course']} · {formatNaira(l.price)}
          </p>
          {l.rejectionReason && <p className="text-sm text-error">Reason: {l.rejectionReason}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {l.featured && <span className="rounded-full bg-navy-deep px-2.5 py-1 text-xs font-semibold text-white">Featured</span>}
          {l.soldOut && <span className="rounded-full bg-error-container px-2.5 py-1 text-xs font-semibold text-[#93000A]">Sold out</span>}
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-error">{error}</p>}

      {rejecting ? (
        <div className="space-y-2">
          <label className="block text-sm font-semibold">
            Reason (shown to the seller)
            <textarea className="field mt-1" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary bg-error hover:bg-error" disabled={busy || reason.trim().length < 3} onClick={() => act('reject', { reason })}>Confirm rejection</button>
            <button type="button" className={btn} onClick={() => setRejecting(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {(l.status === 'pending' || l.status === 'rejected') && <button type="button" className="btn-primary px-3 py-2 text-sm" disabled={busy} onClick={() => act('approve')}>Approve</button>}
          {l.status === 'pending' && <button type="button" className={btn} disabled={busy} onClick={() => setRejecting(true)}>Reject</button>}
          {l.status === 'approved' && !l.featured && <button type="button" className={btn} disabled={busy} onClick={() => act('feature')}>Feature</button>}
          {l.status === 'approved' && l.featured && <button type="button" className={btn} disabled={busy} onClick={() => act('unfeature')}>Unfeature</button>}
          {l.status === 'approved' && !l.soldOut && <button type="button" className={btn} disabled={busy} onClick={() => act('sold_out')}>Mark sold out</button>}
          {l.status === 'approved' && l.soldOut && <button type="button" className={btn} disabled={busy} onClick={() => act('available')}>Back on sale</button>}
          {l.status === 'approved' && <button type="button" className={btn} disabled={busy} onClick={() => act('archive')}>Archive</button>}
          {(l.status === 'archived' || l.status === 'removed') && <button type="button" className={btn} disabled={busy} onClick={() => act('restore')}>Restore</button>}
          {l.status !== 'removed' && (
            <button type="button" className="px-3 py-2 text-sm font-semibold text-error" disabled={busy} onClick={() => { if (window.confirm(`Remove "${l.title}"? It will be hidden from buyers.`)) act('remove'); }}>Remove</button>
          )}
          {position && (
            <>
              <button type="button" className={btn} aria-label={`Move ${l.title} up`} disabled={busy || position.index === 0} onClick={() => move(-1)}>
                <Icon name="arrow_upward" className="text-[18px]" /> Up
              </button>
              <button type="button" className={btn} aria-label={`Move ${l.title} down`} disabled={busy || position.index === position.total - 1} onClick={() => move(1)}>
                <Icon name="arrow_downward" className="text-[18px]" /> Down
              </button>
            </>
          )}
        </div>
      )}
    </li>
  );
}

// ---- Categories ----

interface AdminCategory {
  slug: string;
  label: string;
  listingCount: number;
}

function CategoriesView() {
  const req = useApi<{ categories: AdminCategory[] }>('/api/admin/categories');
  const [open, setOpen] = useState<string | null>(null);
  if (req.loading) return <SkeletonRowList count={4} />;
  if (req.error || !req.data) return <ErrorBlock />;
  return (
    <section className="space-y-4">
      <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Categories</h1>
      <p className="text-on-surface-variant">Tap a category to see its products and manage them.</p>
      <ul className="space-y-3">
        {req.data.categories.map((c) => {
          const isOpen = open === c.slug;
          return (
            <li key={c.slug} className="card overflow-hidden">
              <button type="button" aria-expanded={isOpen} className="flex w-full items-center justify-between gap-3 p-4 text-left" onClick={() => setOpen(isOpen ? null : c.slug)}>
                <span className="font-semibold">{c.label}</span>
                <span className="flex items-center gap-2 text-sm text-on-surface-variant">
                  {c.listingCount} {c.listingCount === 1 ? 'listing' : 'listings'}
                  <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-[22px]" />
                </span>
              </button>
              {isOpen && (
                <div className="border-t border-outline-variant p-4">
                  <CategoryProducts slug={c.slug} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CategoryProducts({ slug }: { slug: string }) {
  const req = useApi<{ listings: AdminListing[] }>(`/api/admin/listings?view=all&category=${slug}`);
  if (req.loading) return <SkeletonRowList count={3} />;
  if (req.error || !req.data) return <ErrorBlock />;
  if (req.data.listings.length === 0) return <p className="text-on-surface-variant">No products in this category yet.</p>;
  return (
    <ul className="space-y-3">
      {req.data.listings.map((l) => (
        <ListingRow key={l.id} listing={l} onChanged={req.reload} />
      ))}
    </ul>
  );
}

// ---- Pickup locations ----

interface PickupLocation {
  id: string;
  campus: string;
  name: string;
  active: boolean;
}

function LocationsView() {
  const req = useApi<{ locations: PickupLocation[] }>('/api/admin/pickup-locations');
  const [campus, setCampus] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await postJson('/api/admin/pickup-locations', { campus, name });
    setBusy(false);
    if (!res.ok) return setError(res.data.error ?? 'Could not add the location.');
    setCampus('');
    setName('');
    req.reload();
  }

  async function toggle(l: PickupLocation) {
    const res = await postJson(`/api/admin/pickup-locations/${encodeURIComponent(l.id)}/active`, { active: !l.active });
    if (!res.ok) return setError(res.data.error ?? 'Could not change the location.');
    req.reload();
  }

  if (req.loading) return <SkeletonRowList count={4} />;
  if (req.error || !req.data) return <ErrorBlock />;
  const byCampus = req.data.locations.reduce<Record<string, PickupLocation[]>>((acc, l) => {
    (acc[l.campus] ??= []).push(l);
    return acc;
  }, {});

  return (
    <section className="space-y-6">
      <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Pickup locations</h1>
      <p className="text-on-surface-variant">Sellers choose one pickup location for each physical product. Buyers see only that location.</p>

      <form onSubmit={add} className="card space-y-4 p-5">
        <label className="block text-sm font-semibold">Campus<input className="field mt-1" placeholder="e.g. LASU" value={campus} onChange={(e) => setCampus(e.target.value)} required /></label>
        <label className="block text-sm font-semibold">Location<input className="field mt-1" placeholder="e.g. 7 block chemistry laboratory beside the VC office" value={name} onChange={(e) => setName(e.target.value)} required /></label>
        {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Adding...' : 'Add location'}</button>
      </form>

      {Object.keys(byCampus).length === 0 && <p className="card p-6 text-on-surface-variant">No locations yet.</p>}
      {Object.entries(byCampus).map(([c, list]) => (
        <div key={c} className="space-y-2">
          <h2 className="font-headline text-[18px] font-semibold">{c}</h2>
          <ul className="space-y-2">
            {list.map((l) => (
              <li key={l.id} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <span className={l.active ? '' : 'text-on-surface-variant line-through'}>{l.name}</span>
                <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => toggle(l)}>{l.active ? 'Turn off' : 'Turn on'}</button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}

// ---- Orders ----

interface AdminOrder {
  reference: string;
  status: string;
  listingTitle: string;
  listingType: string;
  price: number;
  pickup: string | null;
  stockWarning: boolean;
  buyerName: string;
  buyerPhone: string;
  sellerName: string;
  linkExpiresAt: string | null;
}

const ORDER_VIEWS = [
  { id: 'open', label: 'Waiting for payment' },
  { id: 'expired', label: 'Link expired' },
  { id: 'paid', label: 'Paid' },
  { id: 'all', label: 'All' },
] as const;

function OrdersView() {
  const [view, setView] = useState<(typeof ORDER_VIEWS)[number]['id']>('open');
  const req = useApi<{ orders: AdminOrder[] }>(`/api/admin/orders?view=${view}`);
  const [error, setError] = useState<string | null>(null);

  async function act(ref: string, step: 'mark-paid' | 'handed-over' | 'renew-link') {
    setError(null);
    const res = await postJson(`/api/admin/orders/${encodeURIComponent(ref)}/${step}`, {});
    if (!res.ok) return setError(res.data.error ?? 'Could not save. Try again.');
    req.reload();
  }

  return (
    <section className="space-y-4">
      <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Orders</h1>
      <div role="tablist" aria-label="Order view" className="flex flex-wrap gap-2">
        {ORDER_VIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={`chip ${view === v.id ? 'chip-active' : ''}`} onClick={() => setView(v.id)}>{v.label}</button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}
      {req.loading && <SkeletonRowList count={3} />}
      {req.error && <ErrorBlock />}
      {!req.loading && !req.error && (req.data?.orders ?? []).length === 0 && <p className="card p-6 text-on-surface-variant">No orders here.</p>}
      <ul className="space-y-3">
        {(req.data?.orders ?? []).map((o) => (
          <li key={o.reference} className="card space-y-2 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{o.listingTitle} <span className="font-mono text-xs font-normal text-on-surface-variant">{o.reference}</span></p>
                <p className="text-sm text-on-surface-variant">{o.sellerName} · {o.buyerName || 'Buyer'} · {o.buyerPhone} · {formatNaira(o.price)}</p>
                {o.pickup && <p className="text-sm text-on-surface-variant">Pickup: {o.pickup}</p>}
                {o.stockWarning && <p className="text-sm text-error">Stock warning</p>}
              </div>
              <span className="rounded-full bg-sky-tint px-3 py-1 text-xs font-semibold">{o.status === 'sent' ? 'Waiting for payment' : o.status === 'marked_paid' ? 'Paid' : o.status === 'handed_over' ? 'Delivered' : o.status === 'access_released' ? 'Payment Approved' : 'Completed'}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {o.status === 'sent' && <button type="button" className="btn-primary px-3 py-2 text-sm" onClick={() => act(o.reference, 'mark-paid')}>Mark as paid</button>}
              {o.status === 'marked_paid' && o.listingType === 'physical' && <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => act(o.reference, 'handed-over')}>Mark as delivered</button>}
              {o.status === 'sent' && <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => act(o.reference, 'renew-link')}>Send seller a new link</button>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- Reports ----

interface AdminReport {
  id: string;
  reason: string;
  details: string | null;
  createdAt: string;
  listingTitle: string;
  listingStatus: string;
  reporterEmail: string | null;
}

function ReportsView() {
  const [status, setStatus] = useState<'open' | 'dismissed' | 'actioned'>('open');
  const req = useApi<{ reports: AdminReport[] }>(`/api/admin/reports?status=${status}`);
  const [error, setError] = useState<string | null>(null);

  async function act(id: string, action: 'dismiss' | 'hide') {
    setError(null);
    const res = await postJson(`/api/admin/reports/${encodeURIComponent(id)}/action`, { action });
    if (!res.ok) return setError(res.data.error ?? 'Could not save. Try again.');
    req.reload();
  }

  return (
    <section className="space-y-4">
      <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Reports</h1>
      <p className="text-on-surface-variant">Only admins see reports. Dismiss keeps the product live. Hide takes it off the marketplace.</p>
      <div role="tablist" aria-label="Report status" className="flex flex-wrap gap-2">
        {(['open', 'dismissed', 'actioned'] as const).map((s) => (
          <button key={s} type="button" role="tab" aria-selected={status === s} className={`chip ${status === s ? 'chip-active' : ''}`} onClick={() => setStatus(s)}>
            {s === 'open' ? 'Open' : s === 'dismissed' ? 'Dismissed' : 'Hidden'}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}
      {req.loading && <SkeletonRowList count={3} />}
      {req.error && <ErrorBlock />}
      {!req.loading && !req.error && (req.data?.reports ?? []).length === 0 && <p className="card p-6 text-on-surface-variant">No reports here.</p>}
      <ul className="space-y-3">
        {(req.data?.reports ?? []).map((r) => (
          <li key={r.id} className="card space-y-2 p-4">
            <p className="font-semibold">{r.listingTitle} <span className="text-sm font-normal text-on-surface-variant">· {r.listingStatus}</span></p>
            <p className="text-sm"><strong>Reason:</strong> {r.reason}</p>
            {r.details && <p className="text-sm text-on-surface-variant">“{r.details}”</p>}
            <p className="text-xs text-on-surface-variant">Reported by {r.reporterEmail ?? 'a signed-in buyer'} · {r.createdAt.slice(0, 16)}</p>
            {status === 'open' && (
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-secondary px-3 py-2 text-sm" onClick={() => act(r.id, 'dismiss')}>Dismiss</button>
                <button type="button" className="btn-primary px-3 py-2 text-sm" onClick={() => act(r.id, 'hide')}>Hide product</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- Settings (admin password change only; no theme settings) ----

function SettingsView() {
  const { toast, toasts } = useToast();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function change(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 12) return setError('New password must be at least 12 characters.');
    setBusy(true);
    try {
      const res = await postJson('/api/admin/change-password', { currentPassword, newPassword });
      if (res.status === 401) {
        toast('Your session has expired. Please sign in again.', 'error');
        window.location.href = '/admin/login';
        return;
      }
      if (!res.ok) throw new Error(res.data.error ?? 'Could not change your password.');
      toast('Your password was changed.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="font-headline text-[26px] font-semibold md:text-[32px]">Settings</h1>
        <p className="text-on-surface-variant">Change your admin password.</p>
      </header>
      {toasts}
      {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}
      <form onSubmit={change} className="card space-y-4 p-6">
        <label className="block text-sm font-semibold">
          Current password
          <input type="password" className="field mt-1" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required autoComplete="current-password" />
        </label>
        <label className="block text-sm font-semibold">
          New password
          <input type="password" className="field mt-1" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required autoComplete="new-password" />
          <span className="mt-1 block text-xs font-normal text-on-surface-variant">At least 12 characters.</span>
        </label>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
      </form>
    </section>
  );
}
