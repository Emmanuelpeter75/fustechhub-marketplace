import { sendEmail, type EmailEnv } from './resend';
import type { DbLike } from '../catalog/queries';

// Sends an email and never lets a mail failure break the action that caused it.
// Returns whether the email was actually accepted by the provider, so callers can
// report real success/failure instead of assuming the send worked.
export async function notify(env: EmailEnv, to: string, msg: { subject: string; html: string; text: string }): Promise<boolean> {
  if (!to) return false;
  try {
    const result = await sendEmail(env, { to, ...msg });
    return result.sent;
  } catch (err) {
    console.warn('[email] could not send', err instanceof Error ? err.message : 'unknown error');
    return false;
  }
}

// The seller's account (email and name) for a store.
export async function sellerForVendor(db: DbLike, vendorId: string): Promise<{ email: string; name: string } | null> {
  const { rows } = await db.execute({
    sql: 'SELECT u.email, v.store_name FROM vendors v JOIN users u ON u.id = v.user_id WHERE v.id = ?',
    args: [vendorId],
  });
  return rows[0] ? { email: String(rows[0].email), name: String(rows[0].store_name) } : null;
}

export async function sellerForListing(db: DbLike, listingId: string): Promise<{ email: string; name: string; title: string } | null> {
  const { rows } = await db.execute({
    sql: 'SELECT u.email, v.store_name, l.title FROM listings l JOIN vendors v ON v.id = l.vendor_id JOIN users u ON u.id = v.user_id WHERE l.id = ?',
    args: [listingId],
  });
  return rows[0] ? { email: String(rows[0].email), name: String(rows[0].store_name), title: String(rows[0].title) } : null;
}
