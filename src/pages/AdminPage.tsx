import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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

const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'space_dashboard' },
  { id: 'vendors', label: 'Vendor Management', icon: 'groups' },
  { id: 'products', label: 'Product Listing', icon: 'inventory_2' },
  { id: 'categories', label: 'Categories', icon: 'category' },
  { id: 'locations', label: 'Pickup Locations', icon: 'location_on' },
  { id: 'orders', label: 'Orders', icon: 'receipt_long' },
  { id: 'reports', label: 'Reports & Moderation', icon: 'flag' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

// The four real campuses used wherever campus selection is required.
const CAMPUSES = ['FUSTECH Epe', 'LASU Epe', 'YABATECH', 'LASUED'] as const;

export default function AdminPage() {
  const { loading, session } = useSession();
  const [params, setParams] = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);
  // On phones the admin takes over the whole screen (public header / bottom bar hidden).
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 1023px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 1023px)');
    const onChange = () => setIsMobile(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // While the menu is open: Escape closes it, and the page behind stops scrolling.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [menuOpen]);

  if (loading) return <LoadingBlock />;
  if (!session || session.role !== 'admin') return <Navigate to="/admin/login" replace />;

  const adminSession = session;
  const requested = params.get('section');
  const section: Section = SECTIONS.some((s) => s.id === requested) ? (requested as Section) : 'overview';
  // A `tab` query param lets the Overview stat cards jump straight to a filtered tab
  // (e.g. Pending Vendor Approvals -> Vendor Management -> Pending tab).
  const initialTab = params.get('tab');
  const link = (s: Section, tab?: string) => {
    const next = new URLSearchParams(params);
    next.set('section', s);
    if (tab) next.set('tab', tab);
    else next.delete('tab');
    return `/admin?${next.toString()}`;
  };

  function Brand() {
    return (
      <div className="flex items-center gap-gutter-sm min-w-0">
        <div className="w-9 h-9 rounded-sm bg-electric-blue text-light-on-primary flex items-center justify-center shrink-0">
          <Icon name="admin_panel_settings" className="text-[20px]" />
        </div>
        <div className="min-w-0">
          <p className="font-title text-title-md text-light-on-primary leading-tight">FUSTECHHub</p>
          <p className="font-label text-label-sm text-sky-bright leading-tight">Marketplace Admin</p>
        </div>
      </div>
    );
  }

  function Nav() {
    return (
      <nav aria-label="Admin sections" className="flex flex-col gap-gutter-xs">
        {SECTIONS.map((s) => (
          <Link
            key={s.id}
            to={link(s.id)}
            onClick={() => setMenuOpen(false)}
            aria-current={section === s.id ? 'page' : undefined}
            className={`flex items-center justify-between gap-gutter-sm rounded px-3 py-2.5 font-label transition-colors duration-state-change ease-state-change ${
              section === s.id
                ? 'bg-electric-blue text-light-on-primary'
                : 'text-light-surface-container-low hover:bg-glass-surface'
            }`}
          >
            <span className="flex items-center gap-gutter-sm min-w-0">
              <Icon name={s.icon} className="text-[18px] shrink-0" />
              <span className="text-label-md truncate">{s.label}</span>
            </span>
          </Link>
        ))}
      </nav>
    );
  }

  function ProfileFooter() {
    const initials = (adminSession.name || adminSession.email).slice(0, 2).toUpperCase();
    return (
      <div className="pt-gutter-md border-t border-glass-border/40 flex flex-col gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm px-gutter-xs">
          <div className="w-9 h-9 rounded-full bg-electric-blue text-light-on-primary flex items-center justify-center font-label shrink-0">
            <span className="text-label-md">{initials}</span>
          </div>
          <div className="min-w-0">
            <p className="font-label text-label-md text-light-on-primary leading-tight truncate">{adminSession.name || 'Admin'}</p>
            <p className="font-label text-label-sm text-sky-bright leading-tight truncate">Super Admin</p>
          </div>
        </div>
        <button
          type="button"
          className="w-full flex items-center gap-gutter-sm rounded bg-glass-surface hover:bg-electric-blue px-3 py-2 font-label text-light-on-primary transition-colors duration-state-change ease-state-change"
          onClick={async () => {
            await signOut();
            window.location.href = '/';
          }}
        >
          <Icon name="logout" className="text-[18px]" />
          <span className="text-label-md">Log Out</span>
        </button>
      </div>
    );
  }

  const shell = (
    <div className="flex flex-col lg:flex-row min-h-screen bg-light-surface fixed inset-0 z-[100] overflow-y-auto lg:static lg:inset-auto lg:z-auto lg:overflow-visible">
      {/* Mobile top bar: the menu button shows ☰ when closed. */}
      <header className="lg:hidden sticky top-0 z-30 shrink-0 bg-hero-top text-light-on-primary border-b border-glass-border/40 px-page-margin-mobile py-3 flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <MenuButton open={menuOpen} onToggle={() => setMenuOpen((o) => !o)} />
          <Brand />
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1 rounded-full bg-glass-surface border border-glass-border px-3 py-1.5 font-label text-label-sm text-light-on-primary shrink-0 hover:bg-electric-blue transition-colors"
        >
          <Icon name="open_in_new" className="text-[16px]" />
          <span className="text-label-sm">Store</span>
        </Link>
      </header>

      {/* Desktop persistent sidebar */}
      <aside
        aria-label="Admin navigation"
        className="hidden lg:flex lg:w-72 lg:shrink-0 min-h-screen bg-hero-top text-light-on-primary border-r border-glass-border/40 p-gutter-md flex-col justify-between"
      >
        <div className="flex flex-col gap-gutter-lg">
          <div className="flex items-center px-gutter-xs pb-gutter-md border-b border-glass-border/40">
            <Brand />
          </div>
          <Nav />
        </div>
        <ProfileFooter />
      </aside>

      {/* Mobile full-screen menu. Its own top bar puts the X exactly where the ☰ was. */}
      {menuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation"
          className="fixed inset-0 z-50 lg:hidden bg-hero-top text-light-on-primary flex flex-col"
        >
          <div className="flex items-center justify-between gap-gutter-sm px-page-margin-mobile py-3 border-b border-glass-border/40 shrink-0">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <MenuButton open={menuOpen} onToggle={() => setMenuOpen(false)} />
              <Brand />
            </div>
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="inline-flex items-center gap-1 rounded-full bg-glass-surface border border-glass-border px-3 py-1.5 font-label text-label-sm text-light-on-primary shrink-0 hover:bg-electric-blue transition-colors"
            >
              <Icon name="open_in_new" className="text-[16px]" />
              <span className="text-label-sm">Store</span>
            </Link>
          </div>
          <div className="flex-1 overflow-y-auto px-page-margin-mobile py-gutter-lg flex flex-col justify-between gap-gutter-lg">
            <Nav />
            <ProfileFooter />
          </div>
        </div>
      )}

      {/* Main workspace */}
      <main className="flex-1 min-w-0 px-page-margin-mobile lg:px-page-margin-desktop py-gutter-lg pb-24 flex flex-col gap-gutter-lg max-w-7xl">
        {section === 'overview' && <Overview link={link} />}
        {section === 'vendors' && <VendorManagement initialTab={initialTab} />}
        {section === 'products' && <ListingsView initialTab={initialTab} />}
        {section === 'categories' && <CategoriesView />}
        {section === 'locations' && <LocationsView />}
        {section === 'orders' && <OrdersView initialTab={initialTab} />}
        {section === 'reports' && <ReportsView />}
        {section === 'settings' && <SettingsView />}
      </main>
    </div>
  );

  // Mobile: render at the top of <body> so nothing from the public layout can sit above or around it.
  return isMobile ? createPortal(shell, document.body) : shell;
}

// Hamburger (☰) when closed, X when open.
function MenuButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-label={open ? 'Close navigation' : 'Open navigation'}
      aria-expanded={open}
      onClick={onToggle}
      className="w-9 h-9 rounded-sm bg-glass-surface border border-glass-border text-light-on-primary flex items-center justify-center shrink-0 hover:bg-electric-blue transition-colors"
    >
      <Icon name={open ? 'close' : 'menu'} className="text-[20px]" />
    </button>
  );
}

// ---- shared small components ----

function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs min-w-0">
        <h1 className="font-headline text-headline-md text-light-primary text-balance">{title}</h1>
        {subtitle && <p className="font-body text-body-md text-light-on-surface-variant text-pretty">{subtitle}</p>}
      </div>
      {children && <div className="flex items-center gap-gutter-sm shrink-0">{children}</div>}
    </header>
  );
}

function StatusBadge({ tone, children }: { tone: 'success' | 'warning' | 'error' | 'neutral' | 'info'; children: React.ReactNode }) {
  const styles: Record<string, string> = {
    success: 'bg-success-tint text-success',
    warning: 'bg-warning-tint text-warning',
    error: 'bg-light-error-container text-light-on-error-container',
    neutral: 'bg-light-surface-container-high text-light-on-surface-variant',
    info: 'bg-sky-tint text-electric-blue',
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-label-sm ${styles[tone]}`}>
      {children}
    </span>
  );
}

function FeaturedPill() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-tint text-electric-blue px-2.5 py-0.5 font-label text-label-sm">
      <Icon name="star" className="text-[14px]" filled />
      <span className="text-label-sm">Featured</span>
    </span>
  );
}

// Featured toggle switch, matching the Stitch design.
function FeaturedToggle({ checked, onChange, disabled }: { checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  return (
    <label className="inline-flex items-center gap-gutter-sm cursor-pointer select-none">
      <input
        type="checkbox"
        className="sr-only peer"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        aria-label="Featured"
      />
      <span className="relative w-10 h-6 rounded-full bg-light-outline-variant peer-checked:bg-electric-blue transition-colors duration-state-change ease-state-change after:content-[''] after:absolute after:top-1 after:left-1 after:w-4 after:h-4 after:rounded-full after:bg-light-on-primary after:transition-transform peer-checked:after:translate-x-4 peer-disabled:opacity-50" />
      <span className="font-label text-label-md text-light-on-surface">Featured</span>
    </label>
  );
}

function Modal({ title, subtitle, onClose, children, footer, wide }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-hero-top/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-0 text-light-on-surface shadow-xl flex flex-col max-h-[90vh]`}
      >
        <header className="flex items-start justify-between gap-gutter-md p-gutter-md border-b border-light-outline-variant shrink-0">
          <div className="min-w-0">
            <h2 className="font-title text-title-lg text-light-primary">{title}</h2>
            {subtitle && <p className="font-body text-body-sm text-light-on-surface-variant">{subtitle}</p>}
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface flex items-center justify-center shrink-0"
          >
            <Icon name="close" className="text-[18px]" />
          </button>
        </header>
        <div className="p-gutter-md flex flex-col gap-gutter-md overflow-y-auto">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-gutter-sm p-gutter-md border-t border-light-outline-variant bg-light-surface-container-low shrink-0">{footer}</footer>}
      </div>
    </div>
  );
}

function Btn({ variant, children, ...rest }: { variant: 'primary' | 'secondary' | 'danger' | 'warn'; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles: Record<string, string> = {
    primary: 'rounded bg-electric-blue hover:bg-electric-blue-hover text-light-on-primary',
    secondary: 'rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-primary',
    danger: 'rounded bg-light-error text-light-on-error hover:bg-light-error-container',
    warn: 'rounded border border-warning text-warning hover:bg-warning-tint',
  };
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 px-gutter-md py-gutter-sm font-label text-label-md transition-colors duration-state-change ease-state-change disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant]} ${rest.className ?? ''}`}
    >
      {children}
    </button>
  );
}

function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <Icon name="search" className="text-[18px] text-light-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-9 pr-3 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
      />
    </div>
  );
}

// ---- Overview ----

interface Counts {
  pendingApplications: number;
  approvedStudents: number;
  approvedBusinesses: number;
  liveListings: number;
  featuredListings: number;
  buyers: number;
  pendingListings: number;
  approvedSellers: number;
  totalListings: number;
  totalOrders: number;
  completedOrders: number;
}

interface ActivityItem {
  id: string;
  icon: string;
  tone: 'info' | 'warning' | 'success' | 'error' | 'neutral';
  title: string;
  detail: string;
  at: string;
}

function Overview({ link }: { link: (s: Section, tab?: string) => string }) {
  const [range, setRange] = useState<'7' | '30'>('30');
  const req = useApi<{ counts: Counts; activities: ActivityItem[] }>(`/api/admin/overview?days=${range}`);
  if (req.loading) return <SkeletonStatGrid count={8} />;
  if (req.error || !req.data) return <ErrorBlock />;
  const c = req.data.counts;

  // Eight required statistics, each linked to its management page / filtered tab.
  const cards: { label: string; value: number; to?: Section; tab?: string; icon: string; tone: string }[] = [
    { label: 'Pending Vendor Approvals', value: c.pendingApplications, to: 'vendors', tab: 'pending', icon: 'person_add', tone: 'text-warning' },
    { label: 'Pending Listing Approvals', value: c.pendingListings, to: 'products', tab: 'pending', icon: 'pending_actions', tone: 'text-warning' },
    { label: 'Approved Sellers', value: c.approvedSellers, to: 'vendors', tab: 'approved', icon: 'verified', tone: 'text-light-primary' },
    { label: 'Featured Products', value: c.featuredListings, to: 'products', tab: 'featured', icon: 'star', tone: 'text-electric-blue' },
    { label: 'Total Product Listings', value: c.totalListings, to: 'products', tab: 'all', icon: 'inventory_2', tone: 'text-light-primary' },
    { label: 'Buyer Accounts', value: c.buyers, icon: 'group', tone: 'text-light-primary' },
    { label: 'Total Orders', value: c.totalOrders, to: 'orders', tab: 'all', icon: 'shopping_bag', tone: 'text-light-primary' },
    { label: 'Completed Orders', value: c.completedOrders, to: 'orders', tab: 'completed', icon: 'task_alt', tone: 'text-success' },
  ];

  return (
    <section className="flex flex-col gap-gutter-lg">
      <PageHeader title="Marketplace Overview" subtitle="Monitor pending approvals, active sellers, product inventory, and marketplace activity.">
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-primary px-gutter-md py-gutter-sm font-label transition-colors"
        >
          <Icon name="open_in_new" className="text-[18px]" />
          <span className="text-label-lg">View Storefront</span>
        </Link>
      </PageHeader>

      <section aria-label="Marketplace statistics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
        {cards.map((card) =>
          card.to ? (
            <Link
              key={card.label}
              to={link(card.to, card.tab)}
              className="h-full text-left rounded-lg bg-light-surface-container-lowest border border-light-outline-variant hover:border-electric-blue p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors duration-state-change ease-state-change"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="w-9 h-9 rounded bg-sky-tint text-electric-blue flex items-center justify-center shrink-0">
                  <Icon name={card.icon} className="text-[20px]" />
                </span>
                <Icon name="arrow_forward" className="text-[18px] text-light-on-surface-variant" />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className={`font-headline text-headline-md tabular-nums ${card.tone}`}>{card.value}</span>
                <span className="font-label text-label-md text-light-on-surface-variant">{card.label}</span>
              </div>
            </Link>
          ) : (
            <div key={card.label} className="h-full rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="w-9 h-9 rounded bg-light-surface-container-low text-light-primary flex items-center justify-center shrink-0">
                  <Icon name={card.icon} className="text-[20px]" />
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <span className={`font-headline text-headline-md tabular-nums ${card.tone}`}>{card.value}</span>
                <span className="font-label text-label-md text-light-on-surface-variant">{card.label}</span>
              </div>
            </div>
          ),
        )}
      </section>

      {/* Recent Activities — grouped by date, with a range selector and per-entry history removal. */}
      <RecentActivities activities={req.data.activities} range={range} setRange={setRange} onHide={() => req.reload()} />
    </section>
  );
}

// Groups the Overview activity feed by date (Today / Yesterday / dated), with a 7/30 day
// selector, a limited number of items per date, "Show more" per date, and a delete action
// that removes only the history entry (never the underlying user/order/product).
function RecentActivities({
  activities,
  range,
  setRange,
  onHide,
}: {
  activities: ActivityItem[];
  range: '7' | '30';
  setRange: (r: '7' | '30') => void;
  onHide: () => void;
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const { toast } = useToast();

  const toneBg: Record<string, string> = {
    info: 'bg-sky-tint text-electric-blue',
    warning: 'bg-warning-tint text-warning',
    success: 'bg-success-tint text-success',
    error: 'bg-light-error-container text-light-on-error-container',
    neutral: 'bg-light-surface-container-low text-light-primary',
  };

  const PER_DATE_LIMIT = 3;
  const groups = groupByDay(activities);

  async function hide(id: string) {
    setBusyId(id);
    const res = await postJson(`/api/admin/activities/${encodeURIComponent(id)}/hide`, {});
    setBusyId(null);
    if (res.ok) {
      toast('Activity removed from history.', 'success');
      onHide();
    } else {
      toast(res.data.error ?? 'Could not remove the activity.', 'error');
    }
  }

  return (
    <section aria-label="Recent marketplace activities">
      <article className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-start justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-title text-title-lg text-light-primary">Recent Activities</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">Latest registrations, listing reviews, orders, and moderation events.</p>
          </div>
          <div role="group" aria-label="Activity date range" className="flex rounded-full border border-light-outline-variant overflow-hidden">
            {(['7', '30'] as const).map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={range === d}
                onClick={() => { setRange(d); setExpanded({}); }}
                className={`px-3 py-1.5 text-label-sm font-semibold transition-colors ${range === d ? 'bg-electric-blue text-light-on-primary' : 'bg-transparent text-light-on-surface-variant hover:bg-light-surface-container-low'}`}
              >
                Last {d} Days
              </button>
            ))}
          </div>
        </header>
        {activities.length === 0 ? (
          <p className="font-body text-body-md text-light-on-surface-variant">No recent activity yet.</p>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {groups.map((group) => {
              const visible = expanded[group.key] ? group.items : group.items.slice(0, PER_DATE_LIMIT);
              return (
                <div key={group.key} className="flex flex-col gap-gutter-xs">
                  <h3 className="font-label text-label-md font-semibold text-light-on-surface-variant">{group.label}</h3>
                  <ul className="flex flex-col divide-y divide-light-outline-variant">
                    {visible.map((a) => (
                      <li key={a.id} className="py-gutter-sm first:pt-0 last:pb-0 flex items-start justify-between gap-gutter-md">
                        <div className="flex items-start gap-gutter-sm min-w-0">
                          <span className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${toneBg[a.tone]}`}>
                            <Icon name={a.icon} className="text-[18px]" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-body text-body-md text-light-on-surface">{a.title}</p>
                            {a.detail && <p className="font-body text-body-sm text-light-on-surface-variant">{a.detail}</p>}
                          </div>
                        </div>
                        <div className="flex items-center gap-gutter-sm shrink-0">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">{formatRelative(a.at)}</span>
                          <button
                            type="button"
                            onClick={() => hide(a.id)}
                            disabled={busyId === a.id}
                            aria-label="Remove this activity from history"
                            title="Remove from history (does not delete the underlying record)"
                            className="grid h-7 w-7 place-items-center rounded-full text-light-on-surface-variant hover:bg-light-error-container hover:text-light-on-error-container transition-colors disabled:opacity-50"
                          >
                            <Icon name="delete" className="text-[16px]" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {group.items.length > PER_DATE_LIMIT && (
                    <button
                      type="button"
                      onClick={() => setExpanded((p) => ({ ...p, [group.key]: !p[group.key] }))}
                      className="self-start text-label-sm font-semibold text-electric-blue hover:underline"
                    >
                      {expanded[group.key] ? 'Show fewer' : `Show more (${group.items.length - PER_DATE_LIMIT} more)`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </article>
    </section>
  );
}

// Buckets activity items into Today / Yesterday / dated groups, newest first within each group.
function groupByDay(activities: ActivityItem[]): { key: string; label: string; items: ActivityItem[] }[] {
  const today = new Date();
  const todayKey = dayKey(today);
  const yesterdayKey = dayKey(new Date(today.getTime() - 24 * 60 * 60 * 1000));
  const buckets = new Map<string, { key: string; label: string; items: ActivityItem[] }>();
  const sorted = [...activities].sort((a, b) => (b.at > a.at ? 1 : b.at < a.at ? -1 : 0));
  for (const a of sorted) {
    const d = new Date(a.at);
    if (Number.isNaN(d.getTime())) continue;
    const key = dayKey(d);
    if (!buckets.has(key)) {
      const label = key === todayKey ? 'Today' : key === yesterdayKey ? 'Yesterday' : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
      buckets.set(key, { key, label, items: [] });
    }
    buckets.get(key)!.items.push(a);
  }
  return [...buckets.values()];
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatRelative(iso: string): string {
  const then = new Date(iso).getTime();
  if (!then || Number.isNaN(then)) return '';
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

// ---- Vendor management ----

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

const VENDOR_STATUSES = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
] as const;

function VendorManagement({ initialTab }: { initialTab: string | null }) {
  const { toast, toasts } = useToast();
  const [status, setStatus] = useState<(typeof VENDOR_STATUSES)[number]['id']>(
    VENDOR_STATUSES.some((s) => s.id === initialTab) ? (initialTab as (typeof VENDOR_STATUSES)[number]['id']) : 'pending',
  );
  const [type, setType] = useState<'all' | 'student' | 'business'>('all');
  const [search, setSearch] = useState('');
  const req = useApi<{ applications: VendorApplication[] }>(status === 'all' ? null : `/api/admin/applications?status=${status}`);
  const [managed, setManaged] = useState<VendorApplication | null>(null);
  const [rejecting, setRejecting] = useState<VendorApplication | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function decide(id: string, decision: 'approve' | 'reject', why?: string) {
    setBusy(true);
    const res = await postJson(`/api/admin/vendors/${encodeURIComponent(id)}/decision`, { decision, reason: why });
    setBusy(false);
    if (res.status === 401) {
      toast('Your session has expired. Please sign in again.', 'error');
      window.location.href = '/admin/login';
      return;
    }
    if (!res.ok) return toast(res.data.error ?? 'Could not save the decision.', 'error');
    setManaged(null);
    setRejecting(null);
    setReason('');
    toast(decision === 'approve' ? 'Vendor approved and activated.' : 'Vendor rejected. The seller will see your reason.');
    req.reload();
  }

  // Status "all" shows everything; the API only filters by a single status, so fetch the
  // three lists the all-tab needs and merge. Pending/approved/rejected are fetched lazily.
  const allData = useApi<{ applications: VendorApplication[] }>(status === 'all' ? '/api/admin/applications?status=pending' : null);
  const approvedData = useApi<{ applications: VendorApplication[] }>(status === 'all' ? '/api/admin/applications?status=approved' : null);
  const rejectedData = useApi<{ applications: VendorApplication[] }>(status === 'all' ? '/api/admin/applications?status=rejected' : null);

  let apps: VendorApplication[] = [];
  if (status !== 'all') {
    apps = req.data?.applications ?? [];
  } else {
    apps = [...(allData.data?.applications ?? []), ...(approvedData.data?.applications ?? []), ...(rejectedData.data?.applications ?? [])];
  }
  const loading = status !== 'all' ? req.loading : allData.loading || approvedData.loading || rejectedData.loading;
  const error = status !== 'all' ? req.error : allData.error || approvedData.error || rejectedData.error;

  const filtered = apps.filter((a) => (type === 'all' ? true : a.kind === type)).filter((a) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return [a.storeName, a.ownerName ?? '', a.whatsapp, a.kind === 'student' ? 'student seller' : 'business vendor', a.lineOfBusiness ?? ''].join(' ').toLowerCase().includes(q);
  });

  function setTab(s: (typeof VENDOR_STATUSES)[number]['id']) {
    setStatus(s);
    setRejecting(null);
    // keep the URL tab in sync for deep links
    const next = new URLSearchParams(window.location.search);
    next.set('tab', s);
    window.history.replaceState({}, '', `/admin?${next.toString()}`);
  }

  if (loading) return <SkeletonRowList count={4} />;
  if (error && !apps.length) return <ErrorBlock />;

  return (
    <section className="flex flex-col gap-gutter-lg">
      {toasts}
      <PageHeader title="Vendor Management" subtitle="Review, approve, and manage both Student Sellers and External Business Vendors in one unified queue.">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-tint text-electric-blue px-3 py-1.5 font-label tabular-nums">
          <Icon name="groups" className="text-[16px]" />
          <span className="text-label-md">{filtered.length} {filtered.length === 1 ? 'Vendor Shown' : 'Vendors Shown'}</span>
        </span>
      </PageHeader>

      <section aria-label="Vendor filters" className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
        <div role="tablist" aria-label="Vendor status tabs" className="flex flex-wrap items-center gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          {VENDOR_STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={status === s.id}
              onClick={() => setTab(s.id)}
              className={`rounded-full px-3.5 py-1.5 font-label text-label-md transition-colors duration-state-change ease-state-change ${
                status === s.id ? 'bg-electric-blue text-light-on-primary' : 'bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm items-center">
          <div className="md:col-span-2">
            <SearchField value={search} onChange={setSearch} placeholder="Search store name, account holder, or WhatsApp..." />
          </div>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as 'all' | 'student' | 'business')}
            aria-label="Filter by vendor type"
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
          >
            <option value="all">All Vendor Types</option>
            <option value="student">Student Seller</option>
            <option value="business">Business Vendor</option>
          </select>
        </div>
      </section>

      <section aria-label="Vendor directory" className="grid grid-cols-1 gap-gutter-md">
        {filtered.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <Icon name="person_search" className="text-[32px] text-light-on-surface-variant" />
            <h2 className="font-title text-title-md text-light-primary">No matching vendors found</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">Try clearing your search query or switching vendor status tabs.</p>
          </div>
        ) : (
          filtered.map((a) => {
            const statusTone = a.status === 'approved' ? 'success' : a.status === 'rejected' ? 'error' : 'warning';
            const typeLabel = a.kind === 'student' ? 'Student Seller' : 'Business Vendor';
            return (
              <article key={a.id} className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <h2 className="font-title text-title-md text-light-primary">{a.storeName}</h2>
                    <StatusBadge tone="info">{typeLabel}</StatusBadge>
                    <StatusBadge tone={statusTone as 'success' | 'warning' | 'error'}>{a.status === 'pending' ? 'Pending' : a.status === 'approved' ? 'Approved' : 'Rejected'}</StatusBadge>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs text-light-on-surface-variant">
                    <span className="font-body text-body-sm">Holder: <strong className="font-label text-light-on-surface">{a.ownerName ?? '—'}</strong></span>
                    <span className="font-body text-body-sm tabular-nums">WhatsApp: {a.whatsapp || '—'}</span>
                    <span className="font-body text-body-sm tabular-nums">Registered: {a.createdAt.slice(0, 10)}</span>
                  </div>
                  {(a.lineOfBusiness || a.description) && (
                    <p className="font-body text-body-sm text-light-on-surface-variant">{a.lineOfBusiness || a.description}</p>
                  )}
                  {a.rejectionReason && <p className="font-body text-body-sm text-light-error">Reason: {a.rejectionReason}</p>}
                </div>
                <div className="flex items-center gap-gutter-sm shrink-0">
                  {a.status === 'pending' ? (
                    <>
                      <Btn variant="primary" onClick={() => setManaged(a)}>Review Account</Btn>
                      <Btn variant="secondary" disabled={busy} onClick={() => { setRejecting(a); setReason(''); }}>Reject</Btn>
                    </>
                  ) : a.status === 'approved' ? (
                    <Btn variant="secondary" onClick={() => setManaged(a)}>Manage</Btn>
                  ) : (
                    <Btn variant="secondary" onClick={() => setManaged(a)}>Inspect</Btn>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>

      {managed && <VendorModal vendor={managed} onClose={() => setManaged(null)} onDecide={decide} busy={busy} />}

      {rejecting && (
        <Modal
          title="Reject Vendor Application"
          subtitle="The seller will see this reason."
          onClose={() => setRejecting(null)}
          footer={
            <>
              <Btn variant="secondary" onClick={() => setRejecting(null)}>Cancel</Btn>
              <Btn variant="danger" disabled={busy || reason.trim().length < 3} onClick={() => decide(rejecting.id, 'reject', reason)}>Confirm rejection</Btn>
            </>
          }
        >
          <label className="block font-label text-label-md text-light-on-surface">
            Reason (shown to the seller)
            <textarea
              className="field mt-1"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this application is being rejected (3 to 300 characters)."
            />
          </label>
        </Modal>
      )}
    </section>
  );
}

function VendorModal({ vendor, onClose, onDecide, busy }: { vendor: VendorApplication; onClose: () => void; onDecide: (id: string, d: 'approve' | 'reject', why?: string) => void; busy: boolean }) {
  const isPending = vendor.status === 'pending';
  const typeLabel = vendor.kind === 'student' ? 'Student Seller' : 'Business Vendor';
  return (
    <Modal
      title="Vendor Account Details"
      subtitle="Review registration credentials and update vendor approval status."
      onClose={onClose}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>Close</Btn>
          {isPending ? (
            <Btn variant="primary" disabled={busy} onClick={() => onDecide(vendor.id, 'approve')}>Approve Vendor</Btn>
          ) : vendor.status === 'rejected' ? (
            <Btn variant="primary" disabled={busy} onClick={() => onDecide(vendor.id, 'approve')}>Re-approve Vendor</Btn>
          ) : null}
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <span className="font-title text-title-md text-light-primary">{vendor.storeName}</span>
        <div className="flex items-center gap-gutter-xs">
          <StatusBadge tone="info">{typeLabel}</StatusBadge>
          <StatusBadge tone={vendor.status === 'approved' ? 'success' : vendor.status === 'rejected' ? 'error' : 'warning'}>
            {vendor.status === 'pending' ? 'Pending' : vendor.status === 'approved' ? 'Approved' : 'Rejected'}
          </StatusBadge>
        </div>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Account Holder</dt>
          <dd className="font-body text-body-md text-light-on-surface">{vendor.ownerName ?? '—'}</dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">WhatsApp Contact</dt>
          <dd className="font-body text-body-md text-light-on-surface tabular-nums">{vendor.whatsapp || '—'}</dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Email</dt>
          <dd className="font-body text-body-md text-light-on-surface break-all">{vendor.email}</dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Registration Date</dt>
          <dd className="font-body text-body-md text-light-on-surface tabular-nums">{vendor.createdAt.slice(0, 10)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Seller Details</dt>
          <dd className="font-body text-body-md text-light-on-surface">
            {[vendor.lineOfBusiness, vendor.location && `Location: ${vendor.location}`, vendor.description].filter(Boolean).join(' • ') || '—'}
          </dd>
        </div>
        {vendor.rejectionReason && (
          <div className="sm:col-span-2">
            <dt className="font-label text-label-sm text-light-on-surface-variant">Rejection Reason</dt>
            <dd className="font-body text-body-md text-light-error">{vendor.rejectionReason}</dd>
          </div>
        )}
      </dl>
      {!isPending && vendor.status === 'approved' && (
        <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
          <p className="font-body text-body-sm text-light-on-surface-variant">This vendor is approved and can list products.</p>
          <Link to={`/stores/${encodeURIComponent(vendor.slug)}`} className="inline-flex items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-primary px-gutter-md py-gutter-sm font-label">
            <Icon name="open_in_new" className="text-[16px]" />
            <span className="text-label-md">View Store</span>
          </Link>
        </div>
      )}
    </Modal>
  );
}

// ---- Product listing ----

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
  createdAt: string;
  imageUrl: string | null;
}

const LISTING_TABS = [
  { id: 'all', label: 'All' },
  { id: 'approved', label: 'Approved' },
  { id: 'pending', label: 'Pending' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'archived', label: 'Archived' },
  { id: 'removed', label: 'Removed' },
  { id: 'featured', label: 'Featured' },
] as const;

function ListingsView({ initialTab }: { initialTab: string | null }) {
  const [tab, setTab] = useState<(typeof LISTING_TABS)[number]['id']>(
    LISTING_TABS.some((t) => t.id === initialTab) ? (initialTab as (typeof LISTING_TABS)[number]['id']) : 'all',
  );
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [type, setType] = useState('all');
  const path = `/api/admin/listings?view=${tab}`;
  const req = useApi<{ listings: AdminListing[] }>(path);
  const categoriesReq = useApi<{ categories: { slug: string; label: string }[] }>('/api/admin/categories');

  const listings = (req.data?.listings ?? []).filter((l) => (category === 'all' ? true : l.categorySlug === category)).filter((l) => (type === 'all' ? true : l.type === type)).filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return [l.title, l.vendorName, l.type].join(' ').toLowerCase().includes(q);
  });

  function setTabAndUrl(t: (typeof LISTING_TABS)[number]['id']) {
    setTab(t);
    const next = new URLSearchParams(window.location.search);
    next.set('tab', t);
    window.history.replaceState({}, '', `/admin?${next.toString()}`);
  }

  return (
    <section className="flex flex-col gap-gutter-lg">
      <PageHeader title="Product Listing" subtitle="Inspect product submissions, toggle featured items, and manage marketplace inventory across all statuses.">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-tint text-electric-blue px-3 py-1.5 font-label tabular-nums">
          <Icon name="inventory_2" className="text-[16px]" />
          <span className="text-label-md">{listings.length} {listings.length === 1 ? 'Product Shown' : 'Products Shown'}</span>
        </span>
      </PageHeader>

      <section aria-label="Product filters" className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
        <div role="tablist" aria-label="Product status tabs" className="flex flex-wrap items-center gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          {LISTING_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTabAndUrl(t.id)}
              className={`rounded-full px-3.5 py-1.5 font-label text-label-md transition-colors duration-state-change ease-state-change ${
                tab === t.id ? 'bg-electric-blue text-light-on-primary' : 'bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-sm items-center">
          <div className="md:col-span-2">
            <SearchField value={search} onChange={setSearch} placeholder="Search product name or seller store..." />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
          >
            <option value="all">All Categories</option>
            {(categoriesReq.data?.categories ?? []).map((c) => (
              <option key={c.slug} value={c.slug}>{c.label}</option>
            ))}
          </select>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            aria-label="Filter by product type"
            className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
          >
            <option value="all">All Product Types</option>
            <option value="physical">Physical Product</option>
            <option value="digital">Digital Product</option>
            <option value="course">Course</option>
          </select>
        </div>
      </section>

      <section aria-label="Product listings" className="grid grid-cols-1 gap-gutter-md">
        {req.loading ? (
          <SkeletonRowList count={4} />
        ) : listings.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <Icon name="inventory_2" className="text-[32px] text-light-on-surface-variant" />
            <h2 className="font-title text-title-md text-light-primary">No products in this view</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">Try another status tab or adjust your search and category filters.</p>
          </div>
        ) : (
          listings.map((l, i) => (
            <ListingCard key={l.id} listing={l} onChanged={req.reload} position={tab === 'featured' ? { index: i, total: listings.length } : undefined} />
          ))
        )}
      </section>
    </section>
  );
}

function ListingCard({ listing, onChanged, position }: { listing: AdminListing; onChanged: () => void; position?: { index: number; total: number } }) {
  const { toast } = useToast();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState(false);

  async function act(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    const res = await postJson(`/api/admin/listings/${encodeURIComponent(listing.id)}/action`, { action, ...extra });
    setBusy(false);
    if (!res.ok) return toast(res.data.error ?? 'Could not save. Try again.', 'error');
    setRejecting(false);
    setReason('');
    onChanged();
  }

  async function move(direction: -1 | 1) {
    setBusy(true);
    const res = await postJson(`/api/admin/listings/${encodeURIComponent(listing.id)}/move`, { direction });
    setBusy(false);
    if (!res.ok) return toast(res.data.error ?? 'Could not move. Try again.', 'error');
    onChanged();
  }

  async function toggleFeatured(next: boolean) {
    if (busy) return;
    setBusy(true);
    const res = await postJson(`/api/admin/listings/${encodeURIComponent(listing.id)}/action`, { action: next ? 'feature' : 'unfeature' });
    setBusy(false);
    if (!res.ok) {
      toast(res.data.error ?? 'Could not update featured status.', 'error');
      onChanged();
      return;
    }
    toast(next ? 'Added to Featured Products' : 'Removed from Featured Products');
    onChanged();
  }

  const statusTone = listing.status === 'approved' ? 'success' : listing.status === 'pending' ? 'warning' : listing.status === 'rejected' ? 'error' : 'neutral';
  const statusLabel = listing.status.charAt(0).toUpperCase() + listing.status.slice(1);
  const isApproved = listing.status === 'approved';

  return (
    <>
      <article className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => setDetail(true)}
            className="flex items-start gap-gutter-md text-left min-w-0 flex-1 group"
          >
            <img
              src={listing.imageUrl ?? ''}
              alt={listing.title}
              className="w-16 h-16 rounded object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low"
              onError={(e) => { (e.currentTarget.style.display = 'none'); }}
            />
            <div className="min-w-0 flex flex-col gap-gutter-xs">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <h2 className="font-title text-title-md text-light-primary group-hover:text-electric-blue">{listing.title}</h2>
                <StatusBadge tone={statusTone as 'success' | 'warning' | 'error' | 'neutral'}>{statusLabel}</StatusBadge>
                {listing.featured && <FeaturedPill />}
                {listing.soldOut && <StatusBadge tone="error">Sold out</StatusBadge>}
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {listing.vendorName} ({listing.vendorKind === 'student' ? 'Student Seller' : 'Business Vendor'}) • {listing.type === 'physical' ? 'Physical' : TYPE_LABELS[listing.type as 'digital' | 'course']}
              </p>
              <p className="font-headline text-label-lg text-electric-blue tabular-nums">{formatNaira(listing.price)}</p>
            </div>
          </button>

          {isApproved ? (
            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-gutter-md pt-gutter-sm lg:pt-0 border-t lg:border-t-0 border-light-outline-variant shrink-0">
              <FeaturedToggle checked={listing.featured} disabled={busy} onChange={toggleFeatured} />
              <div className="flex flex-wrap items-center gap-gutter-xs">
                <Btn variant="secondary" disabled={busy} onClick={() => act(listing.soldOut ? 'available' : 'sold_out')}>
                  {listing.soldOut ? 'Back on sale' : 'Mark as Sold Out'}
                </Btn>
                <Btn variant="secondary" disabled={busy} onClick={() => act('archive')}>Archive</Btn>
                <Btn variant="danger" disabled={busy} onClick={() => { if (window.confirm(`Remove "${listing.title}"? It will be hidden from buyers.`)) act('remove'); }}>Remove</Btn>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-gutter-sm shrink-0">
              {(listing.status === 'pending' || listing.status === 'rejected') && <Btn variant="primary" disabled={busy} onClick={() => act('approve')}>Approve</Btn>}
              {listing.status === 'pending' && <Btn variant="secondary" disabled={busy} onClick={() => { setRejecting(true); setReason(''); }}>Reject</Btn>}
              {(listing.status === 'archived' || listing.status === 'removed') && <Btn variant="secondary" disabled={busy} onClick={() => act('restore')}>Restore</Btn>}
              {listing.status !== 'removed' && <Btn variant="danger" disabled={busy} onClick={() => { if (window.confirm(`Remove "${listing.title}"? It will be hidden from buyers.`)) act('remove'); }}>Remove</Btn>}
              {position && (
                <>
                  <Btn variant="secondary" disabled={busy || position.index === 0} onClick={() => move(-1)} aria-label={`Move ${listing.title} up`}>
                    <Icon name="arrow_upward" className="text-[16px]" /> Up
                  </Btn>
                  <Btn variant="secondary" disabled={busy || position.index === position.total - 1} onClick={() => move(1)} aria-label={`Move ${listing.title} down`}>
                    <Icon name="arrow_downward" className="text-[16px]" /> Down
                  </Btn>
                </>
              )}
            </div>
          )}
        </div>
      </article>

      {rejecting && (
        <Modal
          title="Reject Product Listing"
          subtitle="The seller will see this reason."
          onClose={() => setRejecting(false)}
          footer={
            <>
              <Btn variant="secondary" onClick={() => setRejecting(false)}>Cancel</Btn>
              <Btn variant="danger" disabled={busy || reason.trim().length < 3} onClick={() => act('reject', { reason })}>Confirm rejection</Btn>
            </>
          }
        >
          <label className="block font-label text-label-md text-light-on-surface">
            Reason (shown to the seller)
            <textarea className="field mt-1" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Explain why this listing is being rejected (3 to 300 characters)." />
          </label>
        </Modal>
      )}

      {detail && <ProductDetailModal listing={listing} onClose={() => setDetail(false)} />}
    </>
  );
}

function ProductDetailModal({ listing, onClose }: { listing: AdminListing; onClose: () => void }) {
  const statusLabel = listing.status.charAt(0).toUpperCase() + listing.status.slice(1);
  return (
    <Modal
      title="Product Details"
      subtitle={`Updated ${listing.createdAt.slice(0, 10)}`}
      onClose={onClose}
      footer={
        <>
          <Link to={`/listing/${encodeURIComponent(listing.id)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low text-light-primary px-gutter-md py-gutter-sm font-label">
            <Icon name="open_in_new" className="text-[16px]" />
            <span className="text-label-md">View in Store</span>
          </Link>
          <Btn variant="primary" onClick={onClose}>Done</Btn>
        </>
      }
    >
      <div className="flex items-start gap-gutter-md">
        <img
          src={listing.imageUrl ?? ''}
          alt={listing.title}
          className="w-24 h-24 rounded object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low"
          onError={(e) => { (e.currentTarget.style.display = 'none'); }}
        />
        <div className="min-w-0 flex flex-col gap-gutter-xs">
          <h3 className="font-title text-title-md text-light-primary">{listing.title}</h3>
          <p className="font-body text-body-sm text-light-on-surface-variant">{listing.vendorName}</p>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-headline text-title-md text-electric-blue tabular-nums">{formatNaira(listing.price)}</span>
            <StatusBadge tone={listing.status === 'approved' ? 'success' : listing.status === 'pending' ? 'warning' : listing.status === 'rejected' ? 'error' : 'neutral'}>{statusLabel}</StatusBadge>
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Category & Type</dt>
          <dd className="font-body text-body-md text-light-on-surface">{listing.categorySlug ?? 'Uncategorised'} • {listing.type === 'physical' ? 'Physical Product' : TYPE_LABELS[listing.type as 'digital' | 'course']}</dd>
        </div>
        <div>
          <dt className="font-label text-label-sm text-light-on-surface-variant">Seller</dt>
          <dd className="font-body text-body-md text-light-on-surface">{listing.vendorName} ({listing.vendorKind === 'student' ? 'Student Seller' : 'Business Vendor'})</dd>
        </div>
        {listing.rejectionReason && (
          <div className="sm:col-span-2">
            <dt className="font-label text-label-sm text-light-on-surface-variant">Rejection Reason</dt>
            <dd className="font-body text-body-md text-light-error">{listing.rejectionReason}</dd>
          </div>
        )}
      </dl>
    </Modal>
  );
}

// ---- Categories ----

interface AdminCategory {
  slug: string;
  label: string;
  listingCount: number;
  icon?: string;
}

function CategoriesView() {
  const req = useApi<{ categories: AdminCategory[] }>('/api/admin/categories');
  const [open, setOpen] = useState<string | null>(null);
  if (req.loading) return <SkeletonRowList count={4} />;
  if (req.error || !req.data) return <ErrorBlock />;
  return (
    <section className="flex flex-col gap-gutter-lg">
      <PageHeader title="Categories" subtitle="Expand any category to inspect and manage its product listings using the same controls as Product Listing." />
      <section aria-label="Marketplace categories" className="flex flex-col gap-gutter-md">
        {req.data.categories.map((c) => {
          const isOpen = open === c.slug;
          return (
            <article key={c.slug} className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : c.slug)}
                className="w-full p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-light-surface-container-low transition-colors text-left"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="w-10 h-10 rounded bg-sky-tint text-electric-blue flex items-center justify-center shrink-0">
                    <Icon name={c.icon || 'category'} className="text-[22px]" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-title text-title-md text-light-primary">{c.label}</h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">{c.listingCount} {c.listingCount === 1 ? 'Product Listing' : 'Product Listings'}</p>
                  </div>
                </div>
                <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-[22px] text-light-on-surface-variant shrink-0" />
              </button>
              {isOpen && (
                <div className="border-t border-light-outline-variant bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-sm">
                  <CategoryProducts slug={c.slug} />
                </div>
              )}
            </article>
          );
        })}
      </section>
    </section>
  );
}

// Expanded category shows approved products only.
function CategoryProducts({ slug }: { slug: string }) {
  const req = useApi<{ listings: AdminListing[] }>(`/api/admin/listings?view=approved&category=${encodeURIComponent(slug)}`);
  if (req.loading) return <SkeletonRowList count={3} />;
  if (req.error || !req.data) return <ErrorBlock />;
  if (req.data.listings.length === 0) return <p className="font-body text-body-sm text-light-on-surface-variant">No approved products in this category yet.</p>;
  return (
    <div className="flex flex-col gap-gutter-sm">
      {req.data.listings.map((l) => (
        <ListingCard key={l.id} listing={l} onChanged={req.reload} />
      ))}
    </div>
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
  const { toast } = useToast();
  const req = useApi<{ locations: PickupLocation[] }>('/api/admin/pickup-locations');
  const [search, setSearch] = useState('');
  const [campusFilter, setCampusFilter] = useState('all');
  const [editing, setEditing] = useState<PickupLocation | 'new' | null>(null);
  const [removing, setRemoving] = useState<PickupLocation | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggle(l: PickupLocation) {
    const res = await postJson(`/api/admin/pickup-locations/${encodeURIComponent(l.id)}/active`, { active: !l.active });
    if (!res.ok) return toast(res.data.error ?? 'Could not change the location.', 'error');
    req.reload();
  }

  async function remove(l: PickupLocation) {
    setBusy(true);
    const res = await postJson(`/api/admin/pickup-locations/${encodeURIComponent(l.id)}/remove`, {});
    setBusy(false);
    if (!res.ok) return toast(res.data.error ?? 'Could not remove the location.', 'error');
    setRemoving(null);
    toast('Pickup location removed.');
    req.reload();
  }

  const locations = (req.data?.locations ?? []).filter((l) => (campusFilter === 'all' ? true : l.campus === campusFilter)).filter((l) => (search.trim() ? `${l.campus} ${l.name}`.toLowerCase().includes(search.toLowerCase()) : true));

  return (
    <section className="flex flex-col gap-gutter-lg">
      <PageHeader title="Pickup Locations" subtitle="Manage predefined campus pickup and delivery meeting points available to sellers and buyers.">
        <Btn variant="primary" onClick={() => setEditing('new')}>
          <Icon name="add_location_alt" className="text-[18px]" />
          <span>Add Location</span>
        </Btn>
      </PageHeader>

      <section aria-label="Filter pickup locations" className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
        <div className="md:col-span-2">
          <SearchField value={search} onChange={setSearch} placeholder="Search pickup location or campus..." />
        </div>
        <select
          value={campusFilter}
          onChange={(e) => setCampusFilter(e.target.value)}
          aria-label="Filter by campus"
          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
        >
          <option value="all">All Campuses</option>
          {CAMPUSES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </section>

      <section aria-label="Predefined pickup locations" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        {req.loading ? (
          <SkeletonRowList count={4} />
        ) : locations.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm md:col-span-2">
            <Icon name="location_on" className="text-[32px] text-light-on-surface-variant" />
            <p className="font-body text-body-md text-light-on-surface-variant">No pickup locations match this filter.</p>
          </div>
        ) : (
          locations.map((l) => (
            <article key={l.id} className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col justify-between gap-gutter-md">
              <div className="flex items-start gap-gutter-sm">
                <span className="w-9 h-9 rounded bg-sky-tint text-electric-blue flex items-center justify-center shrink-0">
                  <Icon name="location_on" className="text-[20px]" />
                </span>
                <div className="min-w-0 flex flex-col gap-gutter-xs">
                  <span className="inline-flex self-start rounded-full bg-sky-tint text-light-secondary px-2.5 py-0.5 font-label text-label-sm">{l.campus}</span>
                  <h2 className="font-title text-title-md text-light-primary">{l.name}</h2>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant">
                <span className="font-body text-body-sm text-light-on-surface-variant">{l.active ? 'Active' : 'Inactive'}</span>
                <div className="flex items-center gap-gutter-xs">
                  <Btn variant="secondary" onClick={() => toggle(l)}>{l.active ? 'Turn off' : 'Turn on'}</Btn>
                  <Btn variant="secondary" onClick={() => setEditing(l)}>Edit Location</Btn>
                  <Btn variant="danger" onClick={() => setRemoving(l)}>Remove Location</Btn>
                </div>
              </div>
            </article>
          ))
        )}
      </section>

      {editing && <LocationFormModal location={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={req.reload} />}

      {removing && (
        <Modal
          title="Remove Pickup Location?"
          onClose={() => setRemoving(null)}
          footer={
            <>
              <Btn variant="secondary" onClick={() => setRemoving(null)}>Cancel</Btn>
              <Btn variant="danger" disabled={busy} onClick={() => remove(removing)}>Confirm Remove</Btn>
            </>
          }
        >
          <p className="font-body text-body-md text-light-on-surface">Remove "{removing.name}" from available pickup locations? Locations still used by listings cannot be removed.</p>
        </Modal>
      )}
    </section>
  );
}

function LocationFormModal({ location, onClose, onSaved }: { location: PickupLocation | null; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [campus, setCampus] = useState(location?.campus ?? CAMPUSES[0]);
  const [name, setName] = useState(location?.name ?? '');
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    if (location) {
      const res = await postJson(`/api/admin/pickup-locations/${encodeURIComponent(location.id)}/edit`, { campus, name });
      setBusy(false);
      if (!res.ok) return toast(res.data.error ?? 'Could not save the location.', 'error');
      toast('Pickup location updated.');
    } else {
      const res = await postJson('/api/admin/pickup-locations', { campus, name });
      setBusy(false);
      if (!res.ok) return toast(res.data.error ?? 'Could not add the location.', 'error');
      toast('Pickup location added.');
    }
    onSaved();
    onClose();
  }

  return (
    <Modal
      title={location ? 'Edit Pickup Location' : 'Add Pickup Location'}
      onClose={onClose}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>Cancel</Btn>
          <Btn variant="primary" disabled={busy || name.trim().length < 3} onClick={save}>{location ? 'Save Changes' : 'Save Location'}</Btn>
        </>
      }
    >
      <div className="flex flex-col gap-gutter-xs">
        <label className="font-label text-label-md text-light-on-surface" htmlFor="loc-campus">Campus</label>
        <select
          id="loc-campus"
          value={campus}
          onChange={(e) => setCampus(e.target.value)}
          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
        >
          {CAMPUSES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <label className="font-label text-label-md text-light-on-surface" htmlFor="loc-name">Location Name</label>
        <input
          id="loc-name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Library Courtyard"
          className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20"
        />
      </div>
    </Modal>
  );
}

// ---- Orders ----

interface AdminOrder {
  reference: string;
  status: string;
  listingId: string;
  listingTitle: string;
  listingType: string;
  price: number;
  pickup: string | null;
  stockWarning: boolean;
  buyerName: string;
  buyerPhone: string;
  sellerName: string;
  sellerWhatsapp: string | null;
  createdAt: string;
  linkExpiresAt: string | null;
  imageUrl: string | null;
}

const ORDER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Waiting for Payment' },
  { id: 'expired', label: 'Link Expired' },
  { id: 'paid', label: 'Paid' },
  { id: 'completed', label: 'Completed' },
] as const;

const ORDER_STATUS_LABEL: Record<string, { label: string; tone: 'info' | 'success' | 'warning' | 'error' }> = {
  sent: { label: 'Waiting for Payment', tone: 'warning' },
  marked_paid: { label: 'Paid', tone: 'info' },
  handed_over: { label: 'Delivered', tone: 'info' },
  access_released: { label: 'Payment Approved', tone: 'info' },
  completed: { label: 'Completed', tone: 'success' },
};

function OrdersView({ initialTab }: { initialTab: string | null }) {
  const { toast } = useToast();
  const [tab, setTab] = useState<(typeof ORDER_TABS)[number]['id']>(
    ORDER_TABS.some((t) => t.id === initialTab) ? (initialTab as (typeof ORDER_TABS)[number]['id']) : 'open',
  );
  const [search, setSearch] = useState('');
  const req = useApi<{ orders: AdminOrder[] }>(`/api/admin/orders?view=${tab}`);
  const [workspace, setWorkspace] = useState<AdminOrder | null>(null);

  async function act(ref: string, step: 'mark-paid' | 'handed-over' | 'renew-link') {
    const res = await postJson(`/api/admin/orders/${encodeURIComponent(ref)}/${step}`, {});
    if (!res.ok) return toast(res.data.error ?? 'Could not save. Try again.', 'error');
    req.reload();
  }

  const orders = (req.data?.orders ?? []).filter((o) => (search.trim() ? `${o.reference} ${o.listingTitle} ${o.buyerName} ${o.sellerName}`.toLowerCase().includes(search.toLowerCase()) : true));

  function setTabAndUrl(t: (typeof ORDER_TABS)[number]['id']) {
    setTab(t);
    const next = new URLSearchParams(window.location.search);
    next.set('tab', t);
    window.history.replaceState({}, '', `/admin?${next.toString()}`);
  }

  return (
    <section className="flex flex-col gap-gutter-lg">
      <PageHeader title="Orders Management" subtitle="Track order statuses, inspect buyer and seller details, and verify delivery or digital access.">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-tint text-electric-blue px-3 py-1.5 font-label tabular-nums">
          <Icon name="receipt_long" className="text-[16px]" />
          <span className="text-label-md">{orders.length} {orders.length === 1 ? 'Order Shown' : 'Orders Shown'}</span>
        </span>
      </PageHeader>

      <section aria-label="Order filters" className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
        <div role="tablist" aria-label="Order status tabs" className="flex flex-wrap items-center gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          {ORDER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTabAndUrl(t.id)}
              className={`rounded-full px-3.5 py-1.5 font-label text-label-md transition-colors duration-state-change ease-state-change ${
                tab === t.id ? 'bg-electric-blue text-light-on-primary' : 'bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <SearchField value={search} onChange={setSearch} placeholder="Search order ID, product, buyer, or seller..." />
      </section>

      <section aria-label="Orders list" className="grid grid-cols-1 gap-gutter-md">
        {req.loading ? (
          <SkeletonRowList count={4} />
        ) : orders.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <Icon name="receipt_long" className="text-[32px] text-light-on-surface-variant" />
            <p className="font-body text-body-md text-light-on-surface-variant">No orders in this view.</p>
          </div>
        ) : (
          orders.map((o) => {
            const st = ORDER_STATUS_LABEL[o.status] ?? { label: o.status, tone: 'neutral' as 'info' };
            return (
              <button
                key={o.reference}
                type="button"
                onClick={() => setWorkspace(o)}
                className="text-left rounded-lg bg-light-surface-container-lowest border border-light-outline-variant hover:border-electric-blue p-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md transition-colors"
              >
                <div className="flex items-start gap-gutter-md min-w-0">
                  <img
                    src={o.imageUrl ?? ''}
                    alt={o.listingTitle}
                    className="w-14 h-14 rounded object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low"
                    onError={(e) => { (e.currentTarget.style.display = 'none'); }}
                  />
                  <div className="min-w-0 flex flex-col gap-gutter-xs">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <span className="font-mono text-mono-sm text-electric-blue tabular-nums">#{o.reference}</span>
                      <StatusBadge tone={st.tone as 'info' | 'success' | 'warning' | 'error'}>{st.label}</StatusBadge>
                    </div>
                    <h2 className="font-title text-title-md text-light-primary">{o.listingTitle}</h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">Buyer: {o.buyerName || '—'} • Seller: {o.sellerName}</p>
                  </div>
                </div>
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-gutter-xs shrink-0">
                  <span className="font-headline text-label-lg text-light-primary tabular-nums">{formatNaira(o.price)}</span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">{o.createdAt.slice(0, 10)}</span>
                </div>
              </button>
            );
          })
        )}
      </section>

      {workspace && <OrderWorkspaceModal order={workspace} onClose={() => setWorkspace(null)} onAction={act} />}
    </section>
  );
}

function OrderWorkspaceModal({ order, onClose, onAction }: { order: AdminOrder; onClose: () => void; onAction: (ref: string, step: 'mark-paid' | 'handed-over' | 'renew-link') => void }) {
  const { toast } = useToast();
  const st = ORDER_STATUS_LABEL[order.status] ?? { label: order.status, tone: 'info' as const };
  const isWaiting = order.status === 'sent';
  const isExpired = isWaiting && order.linkExpiresAt && new Date(order.linkExpiresAt).getTime() <= Date.now();

  function paymentText(): string {
    if (order.status === 'sent') return isExpired ? 'Payment link expired (unpaid)' : 'Awaiting checkout payment';
    if (order.status === 'marked_paid') return 'Payment confirmed';
    if (order.status === 'handed_over') return 'Paid and handed over';
    if (order.status === 'access_released') return 'Paid and access released';
    if (order.status === 'completed') return 'Paid and completed';
    return order.status;
  }

  function historyText(): string {
    const parts: string[] = [`${order.createdAt.slice(0, 16)} — Order created`];
    if (order.status !== 'sent') parts.push(`Payment verified — seller notified`);
    if (order.linkExpiresAt) parts.push(`Payment link expires ${order.linkExpiresAt.slice(0, 16)}`);
    if (order.status === 'completed') parts.push('Order completed');
    return parts.join(' • ');
  }

  return (
    <Modal
      title="Order Workspace"
      subtitle={`#${order.reference}`}
      wide
      onClose={onClose}
      footer={
        <>
          <Btn variant="secondary" onClick={onClose}>Close</Btn>
          {isWaiting && (
            <Btn variant="primary" onClick={() => { onAction(order.reference, 'mark-paid'); toast('Order marked as paid. The buyer was notified.'); }}>Mark as Paid</Btn>
          )}
          {isWaiting && (
            <Btn variant="secondary" onClick={() => { onAction(order.reference, 'renew-link'); toast('A new payment link was sent to the seller.'); }}>Send Seller a New Link</Btn>
          )}
          {order.status === 'marked_paid' && order.listingType === 'physical' && (
            <Btn variant="secondary" onClick={() => { onAction(order.reference, 'handed-over'); toast('Order marked as delivered.'); }}>Mark as Delivered</Btn>
          )}
        </>
      }
    >
      <div className="flex items-start gap-gutter-md pb-gutter-md border-b border-light-outline-variant">
        <img
          src={order.imageUrl ?? ''}
          alt={order.listingTitle}
          className="w-20 h-20 rounded object-cover border border-light-outline-variant shrink-0 bg-light-surface-container-low"
          onError={(e) => { (e.currentTarget.style.display = 'none'); }}
        />
        <div className="min-w-0 flex-1 flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-primary">{order.listingTitle}</h3>
            <StatusBadge tone={st.tone as 'info' | 'success' | 'warning' | 'error'}>{st.label}</StatusBadge>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">{order.listingType === 'physical' ? 'Physical Product' : TYPE_LABELS[order.listingType as 'digital' | 'course']}</p>
          <p className="font-body text-body-sm text-light-on-surface tabular-nums">Unit: {formatNaira(order.price)} • Total: <strong className="text-electric-blue">{formatNaira(order.price)}</strong></p>
        </div>
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        <div className="rounded bg-light-surface-container-low p-gutter-sm">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Buyer Information</dt>
          <dd className="font-label text-label-md text-light-primary">{order.buyerName || '—'}</dd>
          <dd className="font-body text-body-sm text-light-on-surface-variant tabular-nums">WhatsApp: {order.buyerPhone || '—'}</dd>
        </div>
        <div className="rounded bg-light-surface-container-low p-gutter-sm">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Seller Information</dt>
          <dd className="font-label text-label-md text-light-primary">{order.sellerName}</dd>
          <dd className="font-body text-body-sm text-light-on-surface-variant tabular-nums">WhatsApp: {order.sellerWhatsapp || '—'}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Delivery / Collection / Digital Access</dt>
          <dd className="font-body text-body-md text-light-on-surface">{order.pickup ?? (order.listingType === 'physical' ? 'No pickup location set.' : 'Digital delivery — instant access link.')}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Payment Status</dt>
          <dd className="font-body text-body-md text-light-on-surface">{paymentText()}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Order Timeline</dt>
          <dd className="font-body text-body-sm text-light-on-surface-variant">{historyText()}</dd>
        </div>
        {order.stockWarning && (
          <div className="sm:col-span-2">
            <dt className="font-label text-label-sm text-light-on-surface-variant">Stock Warning</dt>
            <dd className="font-body text-body-md text-light-error">The seller flagged low or uncertain stock for this item.</dd>
          </div>
        )}
      </dl>
    </Modal>
  );
}

// ---- Reports & moderation ----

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
  const { toast, toasts } = useToast();
  const [status, setStatus] = useState<'open' | 'dismissed' | 'actioned'>('open');
  const req = useApi<{ reports: AdminReport[] }>(`/api/admin/reports?status=${status}`);
  const [reviewing, setReviewing] = useState<AdminReport | null>(null);
  const [confirming, setConfirming] = useState<{ report: AdminReport; action: 'dismiss' | 'warn' | 'hide' } | null>(null);
  const [note, setNote] = useState('');

  async function act(id: string, action: 'dismiss' | 'warn' | 'hide', note?: string) {
    const res = await postJson(`/api/admin/reports/${encodeURIComponent(id)}/action`, { action, note });
    if (!res.ok) return toast(res.data.error ?? 'Could not save. Try again.', 'error');
    setReviewing(null);
    setConfirming(null);
    setNote('');
    toast(action === 'dismiss' ? 'Report dismissed.' : action === 'warn' ? 'Seller warned by email.' : 'Product hidden from the marketplace.');
    req.reload();
  }

  return (
    <section className="flex flex-col gap-gutter-lg">
      {toasts}
      <PageHeader title="Reports & Moderation" subtitle="Review buyer reports, inspect evidence, and take moderation action on flagged listings or sellers." />

      <section aria-label="Report filters" className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
        <div role="tablist" aria-label="Report status tabs" className="flex flex-wrap items-center gap-gutter-sm border-b border-light-outline-variant pb-gutter-sm">
          {([
            { id: 'open', label: 'Open' },
            { id: 'dismissed', label: 'Dismissed' },
            { id: 'actioned', label: 'Actioned' },
          ] as const).map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={status === s.id}
              onClick={() => setStatus(s.id)}
              className={`rounded-full px-3.5 py-1.5 font-label text-label-md transition-colors duration-state-change ease-state-change ${
                status === s.id ? 'bg-electric-blue text-light-on-primary' : 'bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Submitted reports" className="grid grid-cols-1 gap-gutter-md">
        {req.loading ? (
          <SkeletonRowList count={3} />
        ) : (req.data?.reports ?? []).length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <Icon name="flag" className="text-[32px] text-light-on-surface-variant" />
            <p className="font-body text-body-md text-light-on-surface-variant">No reports in this view.</p>
          </div>
        ) : (
          (req.data?.reports ?? []).map((r) => {
            const statusLabel = r.listingStatus === 'approved' ? 'Live' : r.listingStatus === 'removed' ? 'Removed' : r.listingStatus;
            return (
              <article key={r.id} className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
                <div className="min-w-0 flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <h2 className="font-title text-title-md text-light-primary">{r.listingTitle}</h2>
                    <StatusBadge tone={status === 'open' ? 'error' : 'neutral'}>{status === 'open' ? 'Open' : status === 'dismissed' ? 'Dismissed' : 'Actioned'}</StatusBadge>
                    <StatusBadge tone="neutral">{r.reason}</StatusBadge>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">Reported by {r.reporterEmail ?? 'a signed-in buyer'} • {r.createdAt.slice(0, 10)}</p>
                  {r.details && <p className="font-body text-body-sm text-light-on-surface">“{r.details}”</p>}
                  <p className="font-body text-body-sm text-light-on-surface-variant">Product status: {statusLabel}</p>
                </div>
                <div className="flex items-center shrink-0">
                  <Btn variant="primary" onClick={() => setReviewing(r)}>{status === 'open' ? 'Review Report' : 'Inspect'}</Btn>
                </div>
              </article>
            );
          })
        )}
      </section>

      {reviewing && (
        <Modal
          title="Report Details"
          subtitle={`Reported by ${reviewing.reporterEmail ?? 'a signed-in buyer'} • ${reviewing.createdAt.slice(0, 16).replace('T', ' ')}`}
          onClose={() => setReviewing(null)}
          footer={
            <>
              <Btn variant="secondary" onClick={() => setReviewing(null)}>Close</Btn>
              <Btn variant="secondary" onClick={() => setConfirming({ report: reviewing, action: 'dismiss' })}>Dismiss Report</Btn>
              <Btn variant="warn" onClick={() => { setConfirming({ report: reviewing, action: 'warn' }); setNote(''); }}>Warn Seller</Btn>
              <Btn variant="danger" onClick={() => setConfirming({ report: reviewing, action: 'hide' })}>Hide Product</Btn>
            </>
          }
        >
          <div className="min-w-0">
            <h3 className="font-title text-title-md text-light-primary">{reviewing.listingTitle}</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant">Product status: {reviewing.listingStatus}</p>
            <div className="mt-gutter-sm">
              <StatusBadge tone={status === 'open' ? 'error' : 'neutral'}>{status === 'open' ? 'Open' : status === 'dismissed' ? 'Dismissed' : 'Actioned'}</StatusBadge>
            </div>
          </div>
          <div className="rounded bg-light-surface-container-low p-gutter-sm">
            <p className="font-label text-label-sm text-light-on-surface-variant">Reason: <span className="text-light-primary">{reviewing.reason}</span></p>
            {reviewing.details && <p className="font-body text-body-md text-light-on-surface mt-1">{reviewing.details}</p>}
          </div>
        </Modal>
      )}

      {confirming && (
        <Modal
          title="Confirm Moderation Action"
          onClose={() => setConfirming(null)}
          footer={
            <>
              <Btn variant="secondary" onClick={() => setConfirming(null)}>Cancel</Btn>
              <Btn
                variant={confirming.action === 'hide' ? 'danger' : confirming.action === 'warn' ? 'warn' : 'primary'}
                onClick={() => act(confirming.report.id, confirming.action, confirming.action === 'warn' ? note : undefined)}
              >
                Confirm
              </Btn>
            </>
          }
        >
          <p className="font-body text-body-md text-light-on-surface">
            Proceed with "{confirming.action === 'dismiss' ? 'Dismiss Report' : confirming.action === 'warn' ? 'Warn Seller' : 'Hide Product'}"?{' '}
            {confirming.action === 'dismiss' && 'The product stays live and the report is closed.'}
            {confirming.action === 'warn' && 'The seller is emailed a moderation warning and the report is marked actioned. No listing action is taken.'}
            {confirming.action === 'hide' && 'The reported product is taken off the marketplace and the report is marked actioned.'}
          </p>
          {confirming.action === 'warn' && (
            <label className="block font-label text-label-md text-light-on-surface">
              Optional note to include in the warning email
              <textarea
                className="field mt-1"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add context for the seller (optional)."
              />
            </label>
          )}
        </Modal>
      )}
    </section>
  );
}

// ---- Settings ----

function SettingsView() {
  const { toast, toasts } = useToast();
  const { session } = useSession();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function change(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 12) return setError('New password must be at least 12 characters.');
    if (newPassword !== confirmPassword) return setError('The new password and confirmation do not match.');
    setBusy(true);
    try {
      const res = await postJson('/api/admin/change-password', { currentPassword, newPassword });
      if (res.status === 401) {
        toast('Your session has expired. Please sign in again.', 'error');
        window.location.href = '/admin/login';
        return;
      }
      if (!res.ok) throw new Error(res.data.error ?? 'Could not change your password.');
      toast('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const initials = (session?.name || session?.email || 'A').slice(0, 2).toUpperCase();

  return (
    <section className="flex flex-col gap-gutter-lg max-w-3xl">
      {toasts}
      <PageHeader title="Settings" subtitle="Manage your administrator account credentials and session." />

      <section aria-label="Admin account information" className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center gap-gutter-md">
        <div className="w-12 h-12 rounded-full bg-electric-blue text-light-on-primary flex items-center justify-center font-title shrink-0">
          <span className="text-title-md">{initials}</span>
        </div>
        <div className="min-w-0">
          <h2 className="font-title text-title-md text-light-primary">{session?.name || 'Admin'}</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">Super Admin • {session?.email}</p>
        </div>
      </section>

      <section aria-label="Change password" className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex flex-col gap-gutter-md">
        <div className="pb-gutter-sm border-b border-light-outline-variant">
          <h2 className="font-title text-title-lg text-light-primary">Change Password</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">Use at least 12 characters.</p>
        </div>
        {error && <p role="alert" className="rounded-md bg-light-error-container p-3 font-body text-body-sm text-light-on-error-container">{error}</p>}
        <form onSubmit={change} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-md text-light-on-surface" htmlFor="cur-pass">Current Password</label>
            <input id="cur-pass" type="password" required className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} autoComplete="current-password" />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-md text-light-on-surface" htmlFor="new-pass">New Password</label>
            <input id="new-pass" type="password" required className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label className="font-label text-label-md text-light-on-surface" htmlFor="conf-pass">Confirm New Password</label>
            <input id="conf-pass" type="password" required className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md text-light-on-surface focus:border-electric-blue focus:outline-none focus:ring-2 focus:ring-electric-blue/20" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={busy} className="rounded bg-electric-blue hover:bg-electric-blue-hover text-light-on-primary px-gutter-md py-gutter-sm font-label transition-colors disabled:opacity-50">
              <span className="text-label-lg">Update Password</span>
            </button>
          </div>
        </form>
      </section>

      <section aria-label="Account session" className="rounded-lg bg-light-surface-container-lowest border border-light-outline-variant p-gutter-md flex items-center justify-between gap-gutter-md">
        <div className="min-w-0">
          <h2 className="font-title text-title-md text-light-primary">Sign Out</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">End your current FUSTECHHub Admin session on this device.</p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            window.location.href = '/';
          }}
          className="inline-flex items-center gap-gutter-sm rounded border border-light-error text-light-error hover:bg-light-error-container px-gutter-md py-gutter-sm font-label shrink-0"
        >
          <Icon name="logout" className="text-[18px]" />
          <span className="text-label-lg">Log Out</span>
        </button>
      </section>
    </section>
  );
}