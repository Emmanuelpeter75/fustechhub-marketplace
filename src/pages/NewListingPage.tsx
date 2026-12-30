import { HelpIcon } from '../components/HelpIcon';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CATEGORIES, TYPE_LABELS, type ListingType } from '../data/catalog';
import { ErrorBlock, LoadingBlock, SkeletonRowList } from '../components/DataState';
import { useToast } from '../components/Toast';
import { useApi, postJson } from '../lib/api';
import { useSession } from '../lib/session';

interface Location {
  id: string;
  campus: string;
  name: string;
}

interface MyListing {
  id: string;
  title: string;
  type: string;
  price: number;
  status: string;
  rejectionReason: string | null;
}

// The listing detail returned by GET /api/seller/listings/:id, used to pre-fill the edit form.
interface EditListing {
  id: string;
  type: string;
  title: string;
  description: string;
  price: number;
  slashPrice: number | null;
  categorySlug: string | null;
  pickupLocationId: string | null;
  condition: string | null;
  stock: number | null;
  accessLink: string | null;
  instructor: string | null;
  format: string | null;
  outline: string[];
  photoIds: string[];
}

const MAX_PHOTOS = 3;

// Seller listing form. Physical products need a pickup location and a category.
// Digital products and courses need a private access link. New listings wait for admin approval;
// edits take effect right away. Supports both creating (/sell/listing/new) and editing
// (/sell/listing/edit/:id). The product type cannot be changed when editing.
export default function NewListingPage() {
  const { loading, session } = useSession();
  const { toast, toasts } = useToast();
  const params = useParams<{ id?: string }>();
  const editId = params?.id ?? null;

  const locations = useApi<{ locations: Location[] }>(session?.vendor?.status === 'approved' ? '/api/seller/pickup-locations' : null);
  const mine = useApi<{ listings: MyListing[] }>(session?.vendor?.status === 'approved' ? '/api/seller/listings' : null);
  const edit = useApi<{ listing: EditListing }>(editId ? `/api/seller/listings/${encodeURIComponent(editId)}` : null);

  const [type, setType] = useState<ListingType>('physical');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [slashPrice, setSlashPrice] = useState('');
  const [category, setCategory] = useState('');
  const [pickupLocationId, setPickupLocationId] = useState('');
  const [condition, setCondition] = useState<'New' | 'Used'>('New');
  const [accessLink, setAccessLink] = useState('');
  const [instructor, setInstructor] = useState('');
  const [format, setFormat] = useState('');
  const [fileType, setFileType] = useState('');
  const [outline, setOutline] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [existingPhotoIds, setExistingPhotoIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Pre-fill the form when the listing to edit loads.
  useEffect(() => {
    const l = edit.data?.listing;
    if (!l) return;
    setType(l.type as ListingType);
    setTitle(l.title);
    setDescription(l.description);
    setPrice(String(l.price));
    setSlashPrice(l.slashPrice != null ? String(l.slashPrice) : '');
    setCategory(l.categorySlug ?? '');
    setPickupLocationId(l.pickupLocationId ?? '');
    setCondition((l.condition ?? 'New') as 'New' | 'Used');
    setAccessLink(l.accessLink ?? '');
    setInstructor(l.instructor ?? '');
    setFormat(l.format ?? '');
    setFileType(l.format ?? '');
    setOutline((l.outline ?? []).join('\n'));
    setExistingPhotoIds(l.photoIds);
    setFiles([]);
  }, [edit.data]);

  if (loading) return <LoadingBlock />;
  if (!session || !session.vendor) {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <p className="text-on-surface-variant">Sign in as a seller to add products.</p>
        <Link to="/login/seller" className="btn-primary">Sign in</Link>
      </div>
    );
  }
  if (session.vendor.status !== 'approved') {
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <p className="text-on-surface-variant">You can add products once your store is approved.</p>
        <Link to="/dashboard" className="btn-secondary">Back to dashboard</Link>
      </div>
    );
  }

  if (editId) {
    if (edit.loading) return <LoadingBlock label="Loading listing…" />;
    if (edit.notFound) {
      return (
        <div className="mx-auto max-w-md space-y-4 text-center">
          <p className="text-on-surface-variant">That product could not be found.</p>
          <Link to="/dashboard" className="btn-secondary">Back to dashboard</Link>
        </div>
      );
    }
    if (edit.error && !edit.data) return <ErrorBlock />;
  }

  const isBusiness = session.vendor.kind === 'business';
  const availableTypes: ListingType[] = isBusiness ? ['physical'] : ['physical', 'digital', 'course'];

  async function uploadPhotos(): Promise<string[]> {
    const photoIds: string[] = [];
    for (const file of files) {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/seller/photos', { method: 'POST', body: form });
      const json = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !json.id) throw new Error(json.error ?? 'A photo could not be uploaded.');
      photoIds.push(json.id);
    }
    return photoIds;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const priceNum = Number(price);
    if (!price || Number.isNaN(priceNum) || priceNum < 100 || priceNum > 5_000_000) {
      return setError('Enter a price in naira between 100 and 5,000,000.');
    }

    // Slash price is optional. When provided, it must be a valid number higher than the selling price.
    let slashPriceNum: number | undefined;
    if (slashPrice.trim() !== '') {
      slashPriceNum = Number(slashPrice);
      if (Number.isNaN(slashPriceNum) || slashPriceNum < 1 || slashPriceNum > 10_000_000) {
        return setError('Slash price must be between 1 and 10,000,000 naira.');
      }
      if (slashPriceNum <= priceNum) {
        return setError('Slash price must be higher than the selling price.');
      }
    }

    // Validate photo count up front, so we don't start "uploading" then fail on the count.
    if (!editId && (files.length < 1 || files.length > MAX_PHOTOS)) {
      return setError('Add 1 to 3 photos.');
    }

    // Disable the button and show feedback for the whole process (upload + save).
    setBusy(true);
    try {
      // New listings require 1 to 3 photos. Edits keep the existing photos unless new ones are
      // uploaded, in which case the new set replaces them.
      let photoIds: string[];
      if (editId) {
        photoIds = files.length > 0 ? await uploadPhotos() : existingPhotoIds;
      } else {
        photoIds = await uploadPhotos();
      }

      const url = editId ? `/api/seller/listings/${encodeURIComponent(editId)}` : '/api/seller/listings';
      // For digital products the saved format is the selected type, or the custom text for
      // "Other". Stock is no longer collected, so it is not sent.
      const savedFormat = type === 'digital' ? (fileType === 'Other' ? format : fileType) : format;
      const res = await postJson(url, {
        type, title, description, price: priceNum, slashPrice: slashPriceNum, categorySlug: category, pickupLocationId,
        condition, accessLink, instructor, format: savedFormat,
        outline: type === 'course' ? outline.split('\n').map((s) => s.trim()).filter(Boolean) : undefined,
        photoIds,
      });
      if (res.status === 401) {
        toast('Your session has expired. Please sign in again.', 'error');
        window.location.href = '/login/seller';
        return;
      }
      if (!res.ok) throw new Error(res.data.error ?? 'The listing could not be saved.');
      if (editId) {
        // Editing returns the product to Pending Approval; it is not public until re-approved.
        toast('Changes saved. The product is back in the admin review queue and will go public once approved.', 'success');
      } else {
        toast('Listing sent for admin approval. It goes public once approved.');
        setTitle(''); setDescription(''); setPrice(''); setSlashPrice(''); setAccessLink(''); setInstructor(''); setFiles([]);
      }
      mine.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const isEdit = Boolean(editId);

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header>
        <h1 className="flex items-center gap-2 font-headline text-[26px] font-semibold md:text-[32px]">{isEdit ? 'Edit product' : 'Add a product'}<HelpIcon to="seller-listing-approval" label="How listing approval works" /></h1>
        {isEdit && (
          <Link to="/dashboard" className="mt-1 inline-block text-sm font-semibold text-electric-blue">Back to dashboard</Link>
        )}
      </header>
      {toasts}
      {error && <p role="alert" className="rounded-md bg-error-container p-3 text-sm text-[#93000A]">{error}</p>}

      <form onSubmit={submit} className="card space-y-4 p-6">
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">Product type</legend>
          <div className="flex flex-wrap gap-2">
            {availableTypes.map((t) => (
              <label
                key={t}
                className={`chip cursor-pointer ${isEdit ? 'pointer-events-none opacity-60' : ''} ${type === t ? 'chip-active' : ''}`}
              >
                <input
                  type="radio"
                  name="type"
                  value={t}
                  checked={type === t}
                  onChange={() => setType(t)}
                  disabled={isEdit}
                  className="sr-only"
                />
                {TYPE_LABELS[t]}
              </label>
            ))}
          </div>
          {isEdit && <p className="text-xs text-on-surface-variant">The product type can't be changed. Create a new listing to switch type.</p>}
        </fieldset>

        <label className="block text-sm font-semibold">{type === 'physical' ? 'Product Name' : 'Title'}<input className="field mt-1" value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
        <label className="block text-sm font-semibold">Description<textarea className="field mt-1" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} required /></label>
        <label className="block text-sm font-semibold">Price (₦)<input type="number" min={100} className="field mt-1" value={price} onChange={(e) => setPrice(e.target.value)} required /></label>
        <label className="block text-sm font-semibold">Slash Price (₦) <span className="font-normal text-on-surface-variant">(optional)</span>
          <input type="number" min={1} className="field mt-1" value={slashPrice} onChange={(e) => setSlashPrice(e.target.value)} placeholder="Original price (must be higher than selling price)" />
          <span className="mt-1 block text-xs font-normal text-on-surface-variant">Shown with a strikethrough to display a discount. Leave blank if not discounted.</span>
        </label>

        {type === 'physical' && (
          <>
            <label className="block text-sm font-semibold">
              Category
              <select className="field mt-1" value={category} onChange={(e) => setCategory(e.target.value)} required>
                <option value="" disabled>Choose a category</option>
                {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Pickup location
              <select className="field mt-1" value={pickupLocationId} onChange={(e) => setPickupLocationId(e.target.value)} required>
                <option value="" disabled>Choose where buyers collect it</option>
                {(locations.data?.locations ?? []).map((l) => <option key={l.id} value={l.id}>{l.campus}: {l.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Condition
              <select className="field mt-1" value={condition} onChange={(e) => setCondition(e.target.value as 'New' | 'Used')}>
                <option value="New">New</option>
                <option value="Used">Used</option>
              </select>
            </label>
          </>
        )}

        {type !== 'physical' && (
          <div className="space-y-2">
            <label className="flex items-center gap-1 block text-sm font-semibold">
              Private access link (cloud storage link)
              <HelpIcon to="digital-products" label="Digital access links" />
              <input type="url" className="field mt-1" value={accessLink} onChange={(e) => setAccessLink(e.target.value)} required />
              <span className="mt-1 block text-xs font-normal text-on-surface-variant">Kept private. Buyers receive it after you mark their order as paid.</span>
            </label>
            <p className="rounded-md bg-surface-low px-3 py-2 text-xs leading-relaxed text-on-surface-variant">
              Upload your digital product to Google Drive or another cloud storage service, then paste the shareable link here. Ensure buyers can access the file after purchase.
            </p>
          </div>
        )}
        {type === 'digital' && (
          <div className="space-y-2">
            <label className="block text-sm font-semibold">
              File type
              <select className="field mt-1" value={fileType} onChange={(e) => { setFileType(e.target.value); if (e.target.value !== 'Other') setFormat(e.target.value); }}>
                <option value="" disabled>Choose a file type</option>
                <option value="PDF">PDF</option>
                <option value="MP4">MP4</option>
                <option value="ZIP">ZIP</option>
                <option value="DOCX">DOCX</option>
                <option value="Other">Other</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-on-surface-variant">Helps buyers know what they are getting.</span>
            </label>
            {fileType === 'Other' && (
              <label className="block text-sm font-semibold">
                Specify file type
                <input className="field mt-1" placeholder="e.g. EPUB, MP3" value={format} onChange={(e) => setFormat(e.target.value)} />
              </label>
            )}
          </div>
        )}
        {type === 'course' && (
          <>
            <label className="block text-sm font-semibold">Instructor<input className="field mt-1" value={instructor} onChange={(e) => setInstructor(e.target.value)} /></label>
            <label className="block text-sm font-semibold">
              Course outline
              <textarea
                className="field mt-1"
                rows={4}
                placeholder={'One topic per line, e.g.\nIntroduction\nCore concepts\nPractice exercises'}
                value={outline}
                onChange={(e) => setOutline(e.target.value)}
              />
              <span className="mt-1 block text-xs font-normal text-on-surface-variant">One topic per line, up to 12 items. Shown on the listing page.</span>
            </label>
          </>
        )}

        <label className="block text-sm font-semibold">
          {isEdit ? 'Replace photos' : `Photos (1 to ${MAX_PHOTOS})`}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="field mt-1" onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS))} />
        </label>
        {files.length > 0 && <p className="text-xs text-on-surface-variant">{files.length} of {MAX_PHOTOS} selected</p>}
        {isEdit && existingPhotoIds.length > 0 && files.length === 0 && (
          <p className="text-xs text-on-surface-variant">{existingPhotoIds.length} existing photo(s) are kept. Upload new ones to replace them.</p>
        )}

        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? (isEdit ? 'Saving…' : 'Submitting…') : (isEdit ? 'Save changes' : 'Send for approval')}
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="font-headline text-[20px] font-semibold">My products</h2>
        {mine.loading && <SkeletonRowList count={3} />}
        {mine.error && <ErrorBlock />}
        {(mine.data?.listings ?? []).length === 0 && !mine.loading && <p className="text-on-surface-variant">No products yet.</p>}
        <ul className="space-y-3">
          {(mine.data?.listings ?? []).map((l) => (
            <li key={l.id} className="card flex flex-wrap items-center justify-between gap-2 p-4">
              <div>
                <p className="font-semibold">{l.title}</p>
                <p className="text-sm text-on-surface-variant">{TYPE_LABELS[l.type as ListingType]}</p>
                {l.rejectionReason && <p className="text-sm text-error">Reason: {l.rejectionReason}</p>}
              </div>
              <span className="rounded-full bg-sky-tint px-3 py-1 text-xs font-semibold capitalize">{l.status}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
