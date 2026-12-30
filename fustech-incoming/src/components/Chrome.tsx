import type { FormEvent, ReactNode } from 'react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Icon } from './Icon';
import { isSeller, useSession } from '../lib/session';

export const FUSTECHHUB_URL = 'https://fustechhub.com.ng';

const NAV = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/shop', label: 'Shop', icon: 'shopping_bag', end: false },
  { to: '/wishlist', label: 'Wishlist', icon: 'favorite', end: false },
  { to: '/orders', label: 'My Orders', icon: 'receipt_long', end: false },
] as const;

function SiteHeader() {
  const navigate = useNavigate();
  const { session } = useSession();
  const [q, setQ] = useState('');
  const [logoFailed, setLogoFailed] = useState(false);
  const seller = isSeller(session);
  const profileTo = session ? '/account' : '/login';
  const profileLabel = session ? 'My account' : 'Sign in';

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const term = q.trim();
    navigate(term ? `/shop?q=${encodeURIComponent(term)}` : '/shop');
  }

  return (
    <header className="sticky top-0 z-40 bg-hero-top text-white">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-5 py-3 md:gap-4 md:px-8">
        <Link to="/" className="flex shrink-0 items-center gap-2 font-headline text-[17px] font-semibold">
          {logoFailed ? (
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-electric-blue text-sm font-bold">FH</span>
          ) : (
            <img src="/logo.png" alt="FUSTECHHub Marketplace" width={32} height={32} className="h-8 w-8 rounded-lg object-contain" onError={() => setLogoFailed(true)} />
          )}
          <span className="hidden sm:inline">FUSTECHHub Marketplace</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-[120ms] ${
                  isActive ? 'bg-sky-bright/20 text-sky-bright' : 'text-white/80 hover:text-white'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <a href={FUSTECHHUB_URL} className="rounded-full px-4 py-2 text-sm font-semibold text-white/80 hover:text-white">
            FUSTECHHub
          </a>
        </nav>

        <form role="search" onSubmit={onSearch} className="ml-auto hidden max-w-md flex-1 md:block">
          <label className="sr-only" htmlFor="site-search">Search marketplace</label>
          <input
            id="site-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products, food, services and more..."
            className="w-full rounded-full bg-white/10 px-4 py-2 text-sm text-white placeholder:text-white/60 focus:bg-white/20 focus:outline-none focus:ring-2 focus:ring-sky-bright/50"
          />
        </form>

        <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
          <Link to="/shop" aria-label="Search" className="grid h-10 w-10 place-items-center rounded-full bg-white/10 md:hidden">
            <Icon name="search" className="text-[20px]" />
          </Link>
          {seller && (
            <Link to="/dashboard" className="rounded-full bg-electric-blue px-4 py-2 text-sm font-semibold hover:bg-electric-blue-hover">
              Dashboard
            </Link>
          )}
          <Link to={profileTo} aria-label={profileLabel} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20">
            <Icon name="person" className="text-[20px]" />
          </Link>
        </div>
      </div>
    </header>
  );
}

function BottomNav() {
  return (
    <nav
      aria-label="Main mobile"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant bg-surface-lowest pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-5">
        {NAV.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold ${
                  isActive ? 'text-electric-blue' : 'text-on-surface-variant'
                }`
              }
            >
              <Icon name={item.icon} className="text-[22px]" />
              {item.label}
            </NavLink>
          </li>
        ))}
        <li>
          <a href={FUSTECHHUB_URL} className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold text-on-surface-variant">
            <Icon name="hub" className="text-[22px]" />
            FUSTECHHub
          </a>
        </li>
      </ul>
    </nav>
  );
}

function Footer() {
  const links = [
    { to: '/faq', label: 'FAQ' },
    { to: '/contact', label: 'Contact' },
    { to: '/help-support', label: 'Help & Support' },
    { to: '/terms', label: 'Terms of Use' },
    { to: '/privacy', label: 'Privacy Policy' },
  ];
  return (
    <footer className="border-t border-outline-variant bg-surface-lowest">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-5 text-on-surface-variant md:px-8">
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium">
          {links.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="text-on-surface-variant transition-colors duration-[120ms] hover:text-electric-blue"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="max-w-3xl text-[11px] leading-relaxed text-on-surface-variant">
          FUSTECHHub Marketplace is an independent student marketplace and is not officially affiliated with
          FUSTECH or LASU.
        </p>
      </div>
    </footer>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-5 pb-28 pt-6 md:px-8 md:pb-16">{children}</main>
      <Footer />
      <BottomNav />
    </div>
  );
}
