import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { SellCTA } from '../components/SellCTA';
import { ListingCarousel } from '../components/ListingCarousel';
import { ListingCard } from '../components/ListingCard';
import { ErrorBlock } from '../components/DataState';
import { CATEGORIES, FEATURED_HOME_LIMIT } from '../data/catalog';
import { useApi, type ApiListing } from '../lib/api';

export default function HomePage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  const featuredReq = useApi<{ listings: ApiListing[] }>('/api/listings/featured');
  const foodReq = useApi<{ listings: ApiListing[] }>('/api/listings?cat=food&limit=4');
  const digitalReq = useApi<{ listings: ApiListing[] }>('/api/listings?type=digital&limit=4');
  const courseReq = useApi<{ listings: ApiListing[] }>('/api/listings?type=course&limit=4');

  const featured = (featuredReq.data?.listings ?? []).slice(0, FEATURED_HOME_LIMIT);
  const food = foodReq.data?.listings ?? [];
  const digital = digitalReq.data?.listings ?? [];
  const courses = courseReq.data?.listings ?? [];

  function onSearch(event: FormEvent) {
    event.preventDefault();
    const term = q.trim();
    navigate(term ? `/shop?q=${encodeURIComponent(term)}` : '/shop');
  }

  return (
    <div className="space-y-12">
      <section className="rounded-3xl bg-hero-top p-8 text-white md:p-12">
        <p className="mb-2 text-sm font-semibold text-sky-bright">FUSTECH Campus Commerce Hub</p>
        <h1 className="max-w-2xl font-headline text-[32px] font-bold leading-tight md:text-[48px]">
          Everything You Need, Around Your Campus.
        </h1>
        <p className="mt-4 max-w-xl text-white/80">
          Discover products, food, digital resources and courses from student entrepreneurs and trusted businesses.
        </p>
        <form role="search" onSubmit={onSearch} className="mt-6 flex max-w-xl gap-2">
          <label className="sr-only" htmlFor="home-search">Search marketplace</label>
          <input
            id="home-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products, food, services and more..."
            className="field min-w-0 flex-1 bg-white text-on-surface"
          />
          <button type="submit" className="btn-primary shrink-0">Search</button>
        </form>
        <div className="mt-6 flex flex-col gap-3 md:flex-row md:flex-wrap">
          <Link to="/shop" className="btn-primary w-full md:w-auto"><Icon name="shopping_bag" className="text-[18px]" />Explore Marketplace</Link>
          <Link to="/shop?cat=food" className="btn-secondary w-full md:w-auto"><Icon name="restaurant" className="text-[18px]" />Order Food &amp; Grocery</Link>
          <SellCTA />
        </div>
      </section>

      <section aria-labelledby="cats" className="space-y-4">
        <h2 id="cats" className="section-title">Shop by Category</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} to={`/shop?cat=${c.slug}`} className="card flex items-center gap-3 p-4 transition-colors hover:bg-surface-low">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${c.tone}`}>
                <Icon name={c.icon} className="text-[20px]" />
              </span>
              <span className="text-sm font-semibold">{c.label}</span>
            </Link>
          ))}
          <Link to="/shop?type=digital" className="card flex items-center gap-3 p-4 transition-colors hover:bg-surface-low">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EEE9FB]"><Icon name="download" className="text-[20px]" /></span>
            <span className="text-sm font-semibold">Digital Products</span>
          </Link>
          <Link to="/shop?type=course" className="card flex items-center gap-3 p-4 transition-colors hover:bg-surface-low">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#EEE9FB]"><Icon name="play_lesson" className="text-[20px]" /></span>
            <span className="text-sm font-semibold">Online Courses</span>
          </Link>
        </div>
      </section>

      {featuredReq.loading || featuredReq.error ? (
        featuredReq.error ? <ErrorBlock /> : null
      ) : featured.length > 0 ? (
        <ListingCarousel id="featured" title="Featured" description="Top picks from FUSTECH student stores and verified campus partners." viewAllHref="/featured" listings={featured} />
      ) : null}

      {food.length > 0 && (
        <ListingCarousel id="food" title="Food & Grocery" description="Freshly made meals, snacks and groceries from campus sellers." viewAllHref="/shop?cat=food" listings={food} />
      )}

      <section aria-labelledby="sellers" className="space-y-4">
        <h2 id="sellers" className="section-title">Sellers on FUSTECHHub</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Link to="/stores?kind=student" className="card flex items-center gap-4 p-6">
            <Icon name="school" className="text-[32px] text-electric-blue" />
            <div>
              <p className="font-headline text-[18px] font-semibold">Student Vendors</p>
              <p className="text-on-surface-variant">Products, digital notes and courses from FUSTECH students.</p>
            </div>
          </Link>
          <Link to="/stores?kind=business" className="card flex items-center gap-4 p-6">
            <Icon name="verified" className="text-[32px] text-electric-blue" />
            <div>
              <p className="font-headline text-[18px] font-semibold">Verified Business Partners</p>
              <p className="text-on-surface-variant">Approved local businesses serving the campus.</p>
            </div>
          </Link>
        </div>
      </section>

      {digital.length > 0 && (
        <section aria-labelledby="digital" className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 id="digital" className="section-title mb-1">Digital Products</h2>
              <p className="text-on-surface-variant">Downloadable study guides and templates from student creators.</p>
            </div>
            <Link to="/shop?type=digital" className="shrink-0 text-sm font-semibold text-electric-blue">View all</Link>
          </div>
          {/* Responsive grid: one clean full-width card per row on the smallest phones
              (no horizontal cutoff, no cramping), two on small tablets, four on desktop
              — matching the carousel's desktop grid. */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {digital.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        </section>
      )}

      {courses.length > 0 && (
        <ListingCarousel id="courses" title="Online Courses" description="Practical skill courses from student creators." viewAllHref="/shop?type=course" listings={courses} />
      )}
    </div>
  );
}
