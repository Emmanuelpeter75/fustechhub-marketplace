import type { DbLike } from './queries';
import { randomString } from '../lib/encoding';
import { hashToken } from '../auth/accounts';

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
type Fail = { ok: false; status: 400 | 404 | 409; message: string };

export interface SellerProfile {
  kind: 'student' | 'business';
  storeName: string;
  whatsapp: string;
  description: string | null;
  location: string | null;
  lineOfBusiness: string | null;
  email: string | null;
  pendingEmail: string | null;
}

export async function getSellerProfile(db: DbLike, vendorId: string, userId: string): Promise<SellerProfile | null> {
  const { rows } = await db.execute({
    sql: `SELECT v.kind, v.store_name, v.whatsapp, v.description, v.location, bp.line_of_business,
                 u.email, u.pending_email
          FROM vendors v JOIN users u ON u.id = v.user_id
          LEFT JOIN business_profiles bp ON bp.vendor_id = v.id
          WHERE v.id = ? AND v.user_id = ?`,
    args: [vendorId, userId],
  });
  const r = rows[0];
  if (!r) return null;
  const kind = str(r.kind) as 'student' | 'business';
  return {
    kind,
    storeName: str(r.store_name),
    whatsapp: str(r.whatsapp),
    description: str(r.description) || null,
    location: kind === 'business' ? str(r.location) || null : null,
    lineOfBusiness: kind === 'business' ? str(r.line_of_business) || null : null,
    email: kind === 'business' ? str(r.email) : null,
    pendingEmail: kind === 'business' ? str(r.pending_email) || null : null,
  };
}

// Updates the seller's store details right away, with no admin re-approval.
// A business vendor changing their sign-in email is the one exception: the new address must be
// confirmed first (reusing the same verification link flow as signup), and the old email keeps
// working in the meantime, so the vendor is never locked out mid-change.
export async function updateSellerProfile(
  db: DbLike,
  vendorId: string,
  userId: string,
  kind: 'student' | 'business',
  input: unknown,
  sendVerification: (email: string, verifyUrl: string) => Promise<void>,
  verifyUrlFor: (userId: string, token: string) => string,
): Promise<{ ok: true; emailChangeRequested: boolean } | Fail> {
  const b = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const storeName = str(b.storeName).trim();
  const whatsapp = str(b.whatsapp).replace(/[\s()-]/g, '');
  const description = str(b.description).trim();

  if (storeName.length < 2 || storeName.length > 80) return { ok: false, status: 400, message: 'Business name must be 2 to 80 characters.' };
  if (!/^(\+?234|0)\d{9,10}$/.test(whatsapp)) return { ok: false, status: 400, message: 'Enter a valid Nigerian WhatsApp number.' };
  if (description.length > 500) return { ok: false, status: 400, message: 'Description must be 500 characters or fewer.' };

  const statements: { sql: string; args: (string | number | null)[] }[] = [
    { sql: "UPDATE vendors SET store_name = ?, whatsapp = ?, description = ?, updated_at = datetime('now') WHERE id = ?", args: [storeName, whatsapp, description || null, vendorId] },
  ];

  let emailChangeRequested = false;
  if (kind === 'business') {
    const location = str(b.location).trim();
    const category = str(b.category).trim();
    if (location.length < 3 || location.length > 120) return { ok: false, status: 400, message: 'Enter the business location.' };
    const { rows: cat } = await db.execute({ sql: 'SELECT slug FROM categories WHERE slug = ? AND active = 1', args: [category] });
    if (!cat[0]) return { ok: false, status: 400, message: 'Choose a line of business from the list.' };
    statements.push({ sql: "UPDATE vendors SET location = ? WHERE id = ?", args: [location, vendorId] });
    statements.push({ sql: 'UPDATE business_profiles SET line_of_business = ? WHERE vendor_id = ?', args: [category, vendorId] });

    const newEmail = str(b.email).trim().toLowerCase();
    if (newEmail) {
      const { rows: current } = await db.execute({ sql: 'SELECT email FROM users WHERE id = ?', args: [userId] });
      if (newEmail !== str(current[0]?.email).toLowerCase()) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) return { ok: false, status: 400, message: 'Enter a valid email address.' };
        const { rows: taken } = await db.execute({ sql: 'SELECT id FROM users WHERE email = ? AND id != ?', args: [newEmail, userId] });
        if (taken[0]) return { ok: false, status: 409, message: 'That email is already used by another account.' };
        const token = randomString(24);
        const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        statements.push({
          sql: 'UPDATE users SET pending_email = ?, email_verify_hash = ?, email_verify_expires_at = ? WHERE id = ?',
          args: [newEmail, await hashToken(token), expires, userId],
        });
        emailChangeRequested = true;
        // Sent after the write succeeds, below.
        await db.batch(statements, 'write');
        await sendVerification(newEmail, verifyUrlFor(userId, token));
        return { ok: true, emailChangeRequested };
      }
    }
  }

  await db.batch(statements, 'write');
  return { ok: true, emailChangeRequested };
}
