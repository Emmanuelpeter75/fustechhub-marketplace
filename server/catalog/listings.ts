import type { DbLike } from './queries';

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

type Fail = { ok: false; status: 400 | 403 | 404; message: string };
export type ListingInput = Record<string, unknown>;

export interface SellerListing {
  id: string;
  title: string;
  type: string;
  price: number;
  slashPrice: number | null;
  status: string;
  rejectionReason: string | null;
  soldOut: boolean;
  createdAt: string;
}

function asInt(v: unknown): number | null {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isInteger(n) ? n : null;
}

// Creates a listing as pending. Nothing goes public until an admin approves it.
export async function createListing(
  db: DbLike,
  seller: { vendorId: string; kind: 'student' | 'business'; userId: string },
  input: unknown,
): Promise<{ ok: true; id: string } | Fail> {
  const b = (typeof input === 'object' && input !== null ? input : {}) as ListingInput;
  const type = str(b.type);
  const title = str(b.title).trim();
  const description = str(b.description).trim();
  const price = asInt(b.price);
  const slashPrice = b.slashPrice !== undefined && b.slashPrice !== null && b.slashPrice !== '' ? asInt(b.slashPrice) : null;
  const photoIds = Array.isArray(b.photoIds) ? b.photoIds.map(str) : [];

  if (type !== 'physical' && type !== 'digital' && type !== 'course') return { ok: false, status: 400, message: 'Choose a product type.' };
  if (seller.kind === 'business' && type !== 'physical') return { ok: false, status: 403, message: 'Business vendors can list physical products only.' };
  if (title.length < 3 || title.length > 120) return { ok: false, status: 400, message: 'Title must be 3 to 120 characters.' };
  if (description.length < 10 || description.length > 2000) return { ok: false, status: 400, message: 'Description must be 10 to 2000 characters.' };
  if (price === null || price < 100 || price > 5_000_000) return { ok: false, status: 400, message: 'Enter a price in naira between 100 and 5,000,000.' };
  if (slashPrice !== null && (slashPrice < 1 || slashPrice > 10_000_000)) return { ok: false, status: 400, message: 'Slash price must be between 1 and 10,000,000 naira.' };
  if (slashPrice !== null && slashPrice <= price) return { ok: false, status: 400, message: 'Slash price must be higher than the selling price.' };
  if (photoIds.length < 1 || photoIds.length > 3) return { ok: false, status: 400, message: 'Add 1 to 3 photos.' };

  // Every photo must be one this seller uploaded.
  const placeholders = photoIds.map(() => '?').join(', ');
  const { rows: photos } = await db.execute({
    sql: `SELECT id FROM storage_objects WHERE uploaded_by = ? AND id IN (${placeholders})`,
    args: [seller.userId, ...photoIds],
  });
  if (photos.length !== photoIds.length) return { ok: false, status: 400, message: 'One of the photos was not found. Upload the photos again.' };

  const listingId = crypto.randomUUID();
  const statements: { sql: string; args: (string | number | null)[] }[] = [];
  let categorySlug: string | null = null;
  let pickupId: string | null = null;

  if (type === 'physical') {
    categorySlug = str(b.categorySlug);
    const { rows: cat } = await db.execute({ sql: 'SELECT slug FROM categories WHERE slug = ? AND active = 1', args: [categorySlug] });
    if (!cat[0]) return { ok: false, status: 400, message: 'Choose a category.' };

    pickupId = str(b.pickupLocationId);
    const { rows: loc } = await db.execute({ sql: 'SELECT id FROM pickup_locations WHERE id = ? AND active = 1', args: [pickupId] });
    if (!loc[0]) return { ok: false, status: 400, message: 'Choose a pickup location from the list.' };

    const condition = str(b.condition);
    if (condition !== 'New' && condition !== 'Used') return { ok: false, status: 400, message: 'Choose New or Used.' };
    // Stock is optional: most student sellers list individual items, so no quantity is required.
    // When omitted, stock is null (no quantity recorded). Existing records keep their value.
    const stock = b.stock === undefined || b.stock === null || b.stock === '' ? null : asInt(b.stock);
    if (stock !== null && (stock < 0 || stock > 9999)) return { ok: false, status: 400, message: 'Stock quantity must be between 0 and 9999.' };

    statements.push({
      sql: `INSERT INTO listings (id, vendor_id, type, category_slug, title, description, price_naira, slash_price_naira, status, condition, stock, pickup_location_id)
            VALUES (?, ?, 'physical', ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      args: [listingId, seller.vendorId, categorySlug, title, description, price, slashPrice, condition, stock, pickupId],
    });
  } else {
    const link = str(b.accessLink).trim();
    if (!/^https:\/\/\S{4,}$/.test(link)) return { ok: false, status: 400, message: 'Enter the private access link (it must start with https://).' };
    statements.push({
      sql: `INSERT INTO listings (id, vendor_id, type, title, description, price_naira, slash_price_naira, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
      args: [listingId, seller.vendorId, type, title, description, price, slashPrice],
    });
    if (type === 'digital') {
      statements.push({ sql: 'INSERT INTO listing_digital (listing_id, access_link, format) VALUES (?, ?, ?)', args: [listingId, link, str(b.format) || null] });
    } else {
      const outline = Array.isArray(b.outline) ? b.outline.map(str).filter(Boolean).slice(0, 12) : [];
      statements.push({
        sql: 'INSERT INTO listing_courses (listing_id, instructor, access_link, outline) VALUES (?, ?, ?, ?)',
        args: [listingId, str(b.instructor) || null, link, outline.length ? JSON.stringify(outline) : null],
      });
    }
  }

  photoIds.forEach((photoId, i) => {
    statements.push({ sql: 'INSERT INTO listing_images (listing_id, storage_object_id, position) VALUES (?, ?, ?)', args: [listingId, photoId, i + 1] });
  });

  await db.batch(statements, 'write');
  return { ok: true, id: listingId };
}

export async function listSellerListings(db: DbLike, vendorId: string): Promise<SellerListing[]> {
  const { rows } = await db.execute({
    sql: `SELECT id, title, type, price_naira, slash_price_naira, status, rejection_reason, sold_out, created_at
          FROM listings WHERE vendor_id = ? AND status != 'removed' ORDER BY created_at DESC LIMIT 200`,
    args: [vendorId],
  });
  return rows.map((r) => ({
    id: str(r.id),
    title: str(r.title),
    type: str(r.type),
    price: Number(r.price_naira),
    slashPrice: r.slash_price_naira === null || r.slash_price_naira === undefined ? null : Number(r.slash_price_naira),
    status: str(r.status),
    rejectionReason: str(r.rejection_reason) || null,
    soldOut: Number(r.sold_out) === 1,
    createdAt: str(r.created_at),
  }));
}

export interface SellerListingDetail {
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

// One of the seller's own listings, with enough detail to pre-fill the edit form.
// The private access link is only ever shown to the seller who owns it.
export async function getSellerListing(db: DbLike, vendorId: string, listingId: string): Promise<SellerListingDetail | null> {
  const { rows } = await db.execute({
    sql: `SELECT id, type, title, description, price_naira, slash_price_naira, category_slug, pickup_location_id, condition, stock
          FROM listings WHERE id = ? AND vendor_id = ? AND status != 'removed'`,
    args: [listingId, vendorId],
  });
  const r = rows[0];
  if (!r) return null;
  const type = str(r.type);

  let accessLink: string | null = null;
  let instructor: string | null = null;
  let format: string | null = null;
  let outline: string[] = [];
  if (type === 'digital') {
    const { rows: d } = await db.execute({ sql: 'SELECT access_link, format FROM listing_digital WHERE listing_id = ?', args: [listingId] });
    accessLink = d[0] ? str(d[0].access_link) : null;
    format = d[0] ? (str(d[0].format) || null) : null;
  } else if (type === 'course') {
    const { rows: cr } = await db.execute({ sql: 'SELECT access_link, instructor, outline FROM listing_courses WHERE listing_id = ?', args: [listingId] });
    accessLink = cr[0] ? str(cr[0].access_link) : null;
    instructor = cr[0] ? str(cr[0].instructor) || null : null;
    const rawOutline = cr[0] ? str(cr[0].outline) : '';
    if (rawOutline) {
      try { outline = JSON.parse(rawOutline); } catch { outline = []; }
    }
  }

  const { rows: images } = await db.execute({
    sql: 'SELECT storage_object_id FROM listing_images WHERE listing_id = ? ORDER BY position',
    args: [listingId],
  });

  return {
    id: str(r.id),
    type,
    title: str(r.title),
    description: str(r.description),
    price: Number(r.price_naira),
    slashPrice: r.slash_price_naira === null || r.slash_price_naira === undefined ? null : Number(r.slash_price_naira),
    categorySlug: str(r.category_slug) || null,
    pickupLocationId: str(r.pickup_location_id) || null,
    condition: str(r.condition) || null,
    stock: r.stock === null ? null : Number(r.stock),
    accessLink,
    instructor,
    format,
    outline,
    photoIds: images.map((i) => str(i.storage_object_id)),
  };
}

// Edits one of the seller's own listings. Takes effect right away, with no admin re-approval
// and no admin email — only a brand-new listing (createListing, above) alerts the admin.
// The product type itself cannot be changed; the seller creates a new listing for that.
export async function updateListing(
  db: DbLike,
  seller: { vendorId: string; kind: 'student' | 'business'; userId: string },
  listingId: string,
  input: unknown,
): Promise<{ ok: true; status: 'pending' } | Fail> {
  const { rows: existingRows } = await db.execute({
    sql: "SELECT type FROM listings WHERE id = ? AND vendor_id = ? AND status != 'removed'",
    args: [listingId, seller.vendorId],
  });
  if (!existingRows[0]) return { ok: false, status: 404, message: 'Listing not found.' };
  const type = str(existingRows[0].type);

  const b = (typeof input === 'object' && input !== null ? input : {}) as ListingInput;
  const title = str(b.title).trim();
  const description = str(b.description).trim();
  const price = asInt(b.price);
  const slashPrice = b.slashPrice !== undefined && b.slashPrice !== null && b.slashPrice !== '' ? asInt(b.slashPrice) : null;
  const photoIdsProvided = Array.isArray(b.photoIds);
  const photoIds = photoIdsProvided ? (b.photoIds as unknown[]).map(str) : [];

  if (title.length < 3 || title.length > 120) return { ok: false, status: 400, message: 'Title must be 3 to 120 characters.' };
  if (description.length < 10 || description.length > 2000) return { ok: false, status: 400, message: 'Description must be 10 to 2000 characters.' };
  if (price === null || price < 100 || price > 5_000_000) return { ok: false, status: 400, message: 'Enter a price in naira between 100 and 5,000,000.' };
  if (slashPrice !== null && (slashPrice < 1 || slashPrice > 10_000_000)) return { ok: false, status: 400, message: 'Slash price must be between 1 and 10,000,000 naira.' };
  if (slashPrice !== null && slashPrice <= price) return { ok: false, status: 400, message: 'Slash price must be higher than the selling price.' };
  if (photoIdsProvided && (photoIds.length < 1 || photoIds.length > 3)) return { ok: false, status: 400, message: 'Keep 1 to 3 photos.' };

  if (photoIdsProvided) {
    const placeholders = photoIds.map(() => '?').join(', ');
    const { rows: photos } = await db.execute({
      sql: `SELECT id FROM storage_objects WHERE uploaded_by = ? AND id IN (${placeholders})`,
      args: [seller.userId, ...photoIds],
    });
    if (photos.length !== photoIds.length) return { ok: false, status: 400, message: 'One of the photos was not found. Upload the photos again.' };
  }

  const statements: { sql: string; args: (string | number | null)[] }[] = [];

  if (type === 'physical') {
    const categorySlug = str(b.categorySlug);
    const { rows: cat } = await db.execute({ sql: 'SELECT slug FROM categories WHERE slug = ? AND active = 1', args: [categorySlug] });
    if (!cat[0]) return { ok: false, status: 400, message: 'Choose a category.' };

    const pickupId = str(b.pickupLocationId);
    const { rows: loc } = await db.execute({ sql: 'SELECT id FROM pickup_locations WHERE id = ? AND active = 1', args: [pickupId] });
    if (!loc[0]) return { ok: false, status: 400, message: 'Choose a pickup location from the list.' };

    const condition = str(b.condition);
    if (condition !== 'New' && condition !== 'Used') return { ok: false, status: 400, message: 'Choose New or Used.' };
    // Stock is optional: most student sellers list individual items, so no quantity is required.
    // For edits, the field is gone from the form, so stock is only updated when the client
    // actually sends it — existing records keep their stored quantity.
    const stockProvided = b.stock !== undefined && b.stock !== null && b.stock !== '';
    if (stockProvided) {
      const stock = asInt(b.stock);
      if (stock === null || stock < 0 || stock > 9999) return { ok: false, status: 400, message: 'Stock quantity must be between 0 and 9999.' };
      statements.push({
        sql: `UPDATE listings SET title = ?, description = ?, price_naira = ?, slash_price_naira = ?, category_slug = ?, condition = ?, stock = ?, pickup_location_id = ?, updated_at = datetime('now') WHERE id = ?`,
        args: [title, description, price, slashPrice, categorySlug, condition, stock, pickupId, listingId],
      });
    } else {
      statements.push({
        sql: `UPDATE listings SET title = ?, description = ?, price_naira = ?, slash_price_naira = ?, category_slug = ?, condition = ?, pickup_location_id = ?, updated_at = datetime('now') WHERE id = ?`,
        args: [title, description, price, slashPrice, categorySlug, condition, pickupId, listingId],
      });
    }
  } else {
    const link = str(b.accessLink).trim();
    if (!/^https:\/\/\S{4,}$/.test(link)) return { ok: false, status: 400, message: 'Enter the private access link (it must start with https://).' };
    statements.push({
      sql: `UPDATE listings SET title = ?, description = ?, price_naira = ?, slash_price_naira = ?, updated_at = datetime('now') WHERE id = ?`,
      args: [title, description, price, slashPrice, listingId],
    });
    if (type === 'digital') {
      statements.push({ sql: 'UPDATE listing_digital SET access_link = ?, format = ? WHERE listing_id = ?', args: [link, str(b.format) || null, listingId] });
    } else {
      const outline = Array.isArray(b.outline) ? b.outline.map(str).filter(Boolean).slice(0, 12) : [];
      statements.push({
        sql: 'UPDATE listing_courses SET instructor = ?, access_link = ?, outline = ? WHERE listing_id = ?',
        args: [str(b.instructor) || null, link, outline.length ? JSON.stringify(outline) : null, listingId],
      });
    }
  }

  if (photoIdsProvided) {
    statements.push({ sql: 'DELETE FROM listing_images WHERE listing_id = ?', args: [listingId] });
    photoIds.forEach((photoId, i) => {
      statements.push({ sql: 'INSERT INTO listing_images (listing_id, storage_object_id, position) VALUES (?, ?, ?)', args: [listingId, photoId, i + 1] });
    });
  }

  // Editing an existing product (rejected or previously approved) must return it to the
  // admin review queue. The rejection reason is preserved so the seller can see what to
  // correct; reviewed_at/reviewed_by are cleared so it is treated as a fresh submission.
  // The product is not publicly visible while pending.
  statements.push({
    sql: "UPDATE listings SET status = 'pending', reviewed_at = NULL, reviewed_by = NULL, updated_at = datetime('now') WHERE id = ?",
    args: [listingId],
  });

  await db.batch(statements, 'write');
  return { ok: true, status: 'pending' as const };
}

// Soft-delete a listing: it disappears from the marketplace but the row is kept so
// past order history stays intact. Scoped to the owning vendor.
export async function deleteListing(
  db: DbLike,
  seller: { vendorId: string },
  listingId: string,
): Promise<{ ok: true } | Fail> {
  const { rows } = await db.execute({
    sql: "SELECT id FROM listings WHERE id = ? AND vendor_id = ? AND status != 'removed'",
    args: [listingId, seller.vendorId],
  });
  if (!rows[0]) return { ok: false, status: 404, message: 'Listing not found.' };
  await db.batch(
    [
      { sql: "UPDATE listings SET status = 'removed', updated_at = datetime('now') WHERE id = ?", args: [listingId] },
      { sql: 'DELETE FROM listing_images WHERE listing_id = ?', args: [listingId] },
      { sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), null, 'listing_deleted', 'listing', listingId, 'by seller'] },
    ],
    'write',
  );
  return { ok: true };
}
