import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ListingCard } from '../components/ListingCard';
import { OrderButton } from '../components/OrderButton';
import { WishlistButton } from '../components/WishlistButton';
import { Icon } from '../components/Icon';
import { VendorBadge } from '../components/ui';
import { ErrorBlock, SkeletonDetail } from '../components/DataState';
import { TYPE_LABELS, categoryBySlug } from '../data/catalog';
import { formatNaira } from '../lib/format';
import { useApi, type ApiListing, type ApiListingDetail } from '../lib/api';
import { useSession } from '../lib/session';
import NotFoundPage from './NotFoundPage';
import ReportListing from './ReportListing';

// Maps a saved digital file type to a recognisable Material Symbols icon so the
// "What you receive" tag shows a proper document/archive icon instead of a generic
// "FILE" glyph. Unknown/custom types fall back to a generic drive-file icon.
function fileTypeIcon(format: string): string {
  const f = format.trim().toLowerCase();
  if (f === 'pdf') return 'picture_as_pdf';
  if (f === 'doc' || f === 'docx') return 'description';
  if (f === 'zip') return 'folder_zip';
  if (f === 'mp4' || f === 'mp3' || f === 'mov') return 'video_file';
  return 'insert_drive_file';
}

export default function ListingPage() {
  const { id = '' } = useParams();
  const req = useApi<{ listing: ApiListingDetail }>(id ? `/api/listings/${encodeURIComponent(id)}` : null);
  // Hooks must run in the same order on every render, so this is declared before any early return.
  const [phone, setPhone] = useState('');
  const { session } = useSession();

  if (req.loading) return <SkeletonDetail />;
  if (req.notFound) return <NotFoundPage />;
  if (req.error || !req.data) return <ErrorBlock />;

  const listing = req.data.listing;
  const category = categoryBySlug(listing.categorySlug);
  // A seller viewing their own product must not be able to order it.
  const isOwnProduct = !!session?.vendor && session.vendor.slug === listing.vendor.slug;

  return (
    <div className="space-y-10">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-on-surface-variant">
        <Link to="/shop" className="hover:text-electric-blue">Shop</Link>
        {category && (
          <>
            <Icon name="chevron_right" className="text-[16px]" />
            <Link to={`/shop?cat=${category.slug}`} className="hover:text-electric-blue">{category.label}</Link>
          </>
        )}
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        <div className={`flex aspect-[4/3] items-center justify-center rounded-3xl ${category?.tone ?? 'bg-sky-tint'}`}>
          {listing.imagePaths[0] ? (
            <img src={listing.imagePaths[0]} alt={listing.title} className="h-full w-full rounded-3xl object-cover" />
          ) : (
            <Icon name={category?.icon ?? (listing.type === 'course' ? 'play_lesson' : 'download')} className="text-[96px] text-navy-deep/40" />
          )}
        </div>

        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-surface-low px-3 py-1 text-xs font-semibold">{TYPE_LABELS[listing.type]}</span>
            <VendorBadge vendor={listing.vendor} />
          </div>
          <h1 className="font-headline text-[26px] font-semibold leading-tight md:text-[32px]">{listing.title}</h1>
          <div className="flex items-baseline gap-2">
            {listing.slashPrice != null && (
              <span className="font-headline text-[22px] font-medium text-on-surface-variant line-through tabular-nums">{formatNaira(listing.slashPrice)}</span>
            )}
            <span className="font-headline text-[28px] font-bold tabular-nums text-electric-blue">{formatNaira(listing.price)}</span>
          </div>

          {listing.type === 'physical' && listing.condition && (
            <p className="text-sm text-on-surface-variant">Condition: {listing.condition}.</p>
          )}

          <div className="card space-y-3 p-5">
            <Link to={`/stores/${listing.vendor.slug}`} className="flex items-center gap-3 hover:text-electric-blue">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sky-tint font-semibold text-navy-deep">
                {listing.vendor.name.charAt(0)}
              </span>
              <span>
                <span className="block font-semibold">{listing.vendor.name}</span>
                <span className="text-sm text-on-surface-variant">{listing.location ?? 'FUSTECH Epe'}</span>
              </span>
            </Link>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="sm:flex-1 space-y-2">
              {isOwnProduct ? (
                <div className="flex items-center gap-2 rounded-md border border-outline-variant bg-surface-lowest px-4 py-3">
                  <Icon name="verified_user" className="text-[18px] text-on-surface-variant" />
                  <span className="font-semibold">Your Product</span>
                  <span className="text-sm text-on-surface-variant">— you can't order your own listing.</span>
                </div>
              ) : (
                <>
                  <label className="block text-sm font-semibold">Your WhatsApp number<input type="tel" className="field mt-1" placeholder="0803 000 0000" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
                  <OrderButton listingId={listing.id} type={listing.type} phone={phone} />
                </>
              )}
            </div>
            <div className="flex gap-3">
              <WishlistButton listingId={listing.id} className="static h-12 w-12 border border-outline-variant" />
            </div>
          </div>
          <p className="text-sm text-on-surface-variant">
            You pay the seller directly on WhatsApp. FUSTECHHub does not process payments.
          </p>
        </div>
      </div>

      <section aria-labelledby="about" className="grid gap-8 md:grid-cols-3">
        <div className="space-y-4 md:col-span-2">
          <h2 id="about" className="section-title">About this listing</h2>
          <p className="leading-relaxed text-on-surface-variant">{listing.description}</p>
          {listing.instructor && <p className="text-sm"><span className="font-semibold">Instructor:</span> {listing.instructor}</p>}
        </div>
        <div className="space-y-6">
          {listing.type !== 'physical' && (
            <div>
              <h3 className="mb-2 font-headline text-[18px] font-semibold">What you receive</h3>
              <p className="text-sm text-on-surface-variant">The file or course access link is sent by the seller after purchase.</p>
              {listing.type === 'digital' && listing.format && (
                <p className="mt-3">
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-tint px-2.5 py-1 text-[12px] font-semibold text-navy-deep">
                    <Icon name={fileTypeIcon(listing.format)} className="text-[14px]" />
                    File type: {listing.format}
                  </span>
                </p>
              )}
            </div>
          )}
          {listing.outline && listing.outline.length > 0 && (
            <div>
              <h3 className="mb-2 font-headline text-[18px] font-semibold">Course outline</h3>
              <ol className="list-decimal space-y-2 pl-5 text-sm">
                {listing.outline.map((o) => <li key={o}>{o}</li>)}
              </ol>
            </div>
          )}
        </div>
      </section>

      <div className="pt-2"><ReportListing listingId={listing.id} /></div>

      <SimilarListings listing={listing} />
    </div>
  );
}

function SimilarListings({ listing }: { listing: ApiListing }) {
  const path = listing.categorySlug
    ? `/api/listings?cat=${encodeURIComponent(listing.categorySlug)}&limit=8`
    : `/api/listings?type=${listing.type}&limit=8`;
  const req = useApi<{ listings: ApiListing[] }>(path);
  const similar = (req.data?.listings ?? []).filter((l) => l.id !== listing.id).slice(0, 4);
  if (similar.length === 0) return null;
  return (
    <section aria-labelledby="similar">
      <h2 id="similar" className="section-title">Similar listings</h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {similar.map((l) => <ListingCard key={l.id} listing={l} />)}
      </div>
    </section>
  );
}
