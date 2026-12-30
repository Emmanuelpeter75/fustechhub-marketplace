import type { DbLike } from '../catalog/queries';
import { hashPassword, verifyPassword } from './password';
import { randomString } from '../lib/encoding';
import { hashToken } from './accounts';

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));
type Fail = { ok: false; status: 400 | 403 | 404 | 409 | 503; message: string };

function slugify(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'store';
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  return `${base}-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

// Step 1 of business vendor sign-up: create the auth account only. The user is created with
// role business_vendor and an email verification hash. No vendor row and no business profile are
// created here — email verification alone grants no vendor privileges. The owner completes Step 2
// (business details) after verifying their email, which creates the vendor and puts it in review.
export async function registerBusinessAccount(
  db: DbLike,
  input: unknown,
): Promise<{ ok: true; userId: string; ownerName: string; verifyToken: string } | Fail> {
  const b = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const ownerName = str(b.ownerName).trim();
  const email = str(b.email).trim().toLowerCase();
  const password = str(b.password);

  if (ownerName.length < 2 || ownerName.length > 80) return { ok: false, status: 400, message: 'Full name must be 2 to 80 characters.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, status: 400, message: 'Enter a valid email address.' };
  if (password.length < 8 || password.length > 128) return { ok: false, status: 400, message: 'Password must be 8 to 128 characters.' };
  if (b.agreed !== true) return { ok: false, status: 400, message: 'Please accept the Terms of Use, Privacy Policy and Marketplace Rules to continue.' };

  // An email already registered as a business account means the user should sign in, not re-register.
  const { rows: taken } = await db.execute({ sql: 'SELECT id FROM users WHERE email = ?', args: [email] });
  if (taken[0]) return { ok: false, status: 409, message: 'This email is already registered. Sign in instead.' };

  const userId = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  // Sent to the vendor's email; admin review only happens once the business details are submitted.
  const verifyToken = randomString(24);
  const verifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await db.execute({
    sql: "INSERT INTO users (id, email, password_hash, name, role, email_verify_hash, email_verify_expires_at) VALUES (?, ?, ?, ?, 'business_vendor', ?, ?)",
    args: [userId, email, passwordHash, ownerName, await hashToken(verifyToken), verifyExpires],
  });
  return { ok: true, userId, ownerName, verifyToken };
}

// Step 2 of business vendor sign-up: complete the business profile for an already-verified account.
// Creates the vendor row (status pending) and the business profile. The account keeps the same auth
// identity across both steps. The owner's name was collected in Step 1 and is read from the
// authenticated user record here — it is not re-submitted in Step 2.
export async function completeBusinessProfile(
  db: DbLike,
  userId: string,
  input: unknown,
): Promise<{ ok: true; vendorId: string } | Fail> {
  const b = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const businessName = str(b.businessName).trim();
  const location = str(b.location).trim();
  const category = str(b.category).trim();
  const whatsapp = str(b.whatsapp).replace(/[\s()-]/g, '');
  const description = str(b.description).trim();

  // The account must exist, be verified, and not already have a vendor row (no duplicates).
  const { rows: user } = await db.execute({
    sql: "SELECT id, name, email_verified_at FROM users WHERE id = ? AND role = 'business_vendor'",
    args: [userId],
  });
  if (!user[0]) return { ok: false, status: 404, message: 'Account not found.' };
  if (!user[0].email_verified_at) return { ok: false, status: 403, message: 'Verify your email before completing your business profile.' };
  const ownerName = str(user[0].name);
  const { rows: existing } = await db.execute({ sql: 'SELECT id FROM vendors WHERE user_id = ?', args: [userId] });
  if (existing[0]) return { ok: false, status: 409, message: 'A vendor profile already exists for this account.' };

  if (businessName.length < 2 || businessName.length > 80) return { ok: false, status: 400, message: 'Business name must be 2 to 80 characters.' };
  if (ownerName.length < 2 || ownerName.length > 80) return { ok: false, status: 400, message: 'Owner name must be 2 to 80 characters.' };
  if (location.length < 3 || location.length > 120) return { ok: false, status: 400, message: 'Enter the business location.' };
  if (!/^(\+?234|0)\d{9,10}$/.test(whatsapp)) return { ok: false, status: 400, message: 'Enter a valid Nigerian WhatsApp number.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str(b.email).trim().toLowerCase()) && str(b.email).trim() !== '') {
    return { ok: false, status: 400, message: 'Enter a valid email address.' };
  }

  const { rows: cat } = await db.execute({ sql: 'SELECT slug FROM categories WHERE slug = ? AND active = 1', args: [category] });
  if (!cat[0]) return { ok: false, status: 400, message: 'Choose a line of business from the list.' };

  const vendorId = crypto.randomUUID();
  await db.batch(
    [
      {
        sql: `INSERT INTO vendors (id, user_id, kind, store_name, slug, owner_name, location, whatsapp, description, status)
              VALUES (?, ?, 'business', ?, ?, ?, ?, ?, ?, 'pending')`,
        args: [vendorId, userId, businessName, slugify(businessName), ownerName, location, whatsapp, description || null],
      },
      {
        sql: 'INSERT INTO business_profiles (vendor_id, line_of_business) VALUES (?, ?)',
        args: [vendorId, category],
      },
    ],
    'write',
  );
  return { ok: true, vendorId };
}

export async function listApplications(db: DbLike, status: string) {
  // A business vendor's application only appears once they have confirmed their email.
  const { rows } = await db.execute({
    sql: `SELECT v.id, v.kind, v.store_name, v.slug, v.owner_name, v.location, v.whatsapp, v.description,
                 v.status, v.rejection_reason, v.created_at, u.email, bp.line_of_business
          FROM vendors v
          JOIN users u ON u.id = v.user_id
          LEFT JOIN business_profiles bp ON bp.vendor_id = v.id
          WHERE v.status = ? AND (v.kind = 'student' OR u.email_verified_at IS NOT NULL)
          ORDER BY v.created_at ASC LIMIT 200`,
    args: [status],
  });
  return rows.map((r) => ({
    id: str(r.id),
    kind: str(r.kind),
    storeName: str(r.store_name),
    slug: str(r.slug),
    ownerName: str(r.owner_name) || null,
    location: str(r.location) || null,
    whatsapp: str(r.whatsapp),
    description: str(r.description) || null,
    status: str(r.status),
    rejectionReason: str(r.rejection_reason) || null,
    createdAt: str(r.created_at),
    email: str(r.email),
    lineOfBusiness: str(r.line_of_business) || null,
  }));
}

// Admin approves or rejects a store. A rejection needs a reason, which the seller will see.
export async function decideVendor(
  db: DbLike,
  adminId: string,
  vendorId: string,
  decision: 'approve' | 'reject',
  reason?: string,
): Promise<{ ok: true } | Fail> {
  const { rows } = await db.execute({ sql: 'SELECT status FROM vendors WHERE id = ?', args: [vendorId] });
  if (!rows[0]) return { ok: false, status: 404, message: 'Application not found.' };

  const cleanReason = (reason ?? '').trim();
  if (decision === 'reject' && (cleanReason.length < 3 || cleanReason.length > 300)) {
    return { ok: false, status: 400, message: 'Give a reason of 3 to 300 characters.' };
  }
  const newStatus = decision === 'approve' ? 'approved' : 'rejected';
  await db.batch(
    [
      {
        sql: "UPDATE vendors SET status = ?, rejection_reason = ?, updated_at = datetime('now') WHERE id = ?",
        args: [newStatus, decision === 'reject' ? cleanReason : null, vendorId],
      },
      {
        sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)',
        args: [crypto.randomUUID(), adminId, `vendor_${newStatus}`, 'vendor', vendorId, decision === 'reject' ? cleanReason : null],
      },
    ],
    'write',
  );
  return { ok: true };
}

function sameText(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.min(a.length, b.length); i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// The first admin is created once, with a setup token kept as a secret. After that, this does nothing.
export async function setupFirstAdmin(
  db: DbLike,
  expectedToken: string | undefined,
  input: unknown,
): Promise<{ ok: true } | Fail> {
  if (!expectedToken) return { ok: false, status: 503, message: 'Admin setup is not configured.' };
  const b = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  if (!sameText(str(b.setupToken), expectedToken)) return { ok: false, status: 400, message: 'Setup token is incorrect.' };

  const { rows: existing } = await db.execute({ sql: "SELECT COUNT(*) AS n FROM users WHERE role = 'admin'", args: [] });
  if (Number(existing[0].n) > 0) return { ok: false, status: 409, message: 'An admin already exists.' };

  const email = str(b.email).trim().toLowerCase();
  const password = str(b.password);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, status: 400, message: 'Enter a valid email address.' };
  if (password.length < 12) return { ok: false, status: 400, message: 'Admin password must be at least 12 characters.' };

  await db.execute({
    sql: "INSERT INTO users (id, email, password_hash, name, role) VALUES (?, ?, ?, 'Admin', 'admin')",
    args: [crypto.randomUUID(), email, await hashPassword(password)],
  });
  return { ok: true };
}

// Counts for the admin overview. Listing counts stay at zero until sellers can add listings.
export async function overviewCounts(db: DbLike) {
  const count = async (sql: string) => Number((await db.execute({ sql, args: [] })).rows[0].n);
  return {
    pendingApplications: await count("SELECT COUNT(*) AS n FROM vendors v JOIN users u ON u.id = v.user_id WHERE v.status = 'pending' AND (v.kind = 'student' OR u.email_verified_at IS NOT NULL)"),
    approvedStudents: await count("SELECT COUNT(*) AS n FROM vendors WHERE status = 'approved' AND kind = 'student'"),
    approvedBusinesses: await count("SELECT COUNT(*) AS n FROM vendors WHERE status = 'approved' AND kind = 'business'"),
    liveListings: await count("SELECT COUNT(*) AS n FROM listings WHERE status = 'approved' AND sold_out = 0"),
    featuredListings: await count("SELECT COUNT(*) AS n FROM listings WHERE status = 'approved' AND featured = 1"),
    buyers: await count("SELECT COUNT(*) AS n FROM users WHERE role = 'buyer'"),
    // Overview statistics required by the admin dashboard.
    pendingListings: await count("SELECT COUNT(*) AS n FROM listings WHERE status = 'pending'"),
    approvedSellers: await count("SELECT COUNT(*) AS n FROM vendors WHERE status = 'approved'"),
    totalListings: await count('SELECT COUNT(*) AS n FROM listings'),
    totalOrders: await count('SELECT COUNT(*) AS n FROM enquiries'),
    completedOrders: await count("SELECT COUNT(*) AS n FROM enquiries WHERE status = 'completed'"),
  };
}

type VerifyResult =
  | { ok: true; firstTime: true; email: string; ownerName: string }
  | { ok: true; firstTime: false }
  | Fail;

// Confirms a vendor's email, either the one they signed up with, or a new one they changed to.
// The admin alert for a brand-new application fires only here, once the email is confirmed.
export async function verifyVendorEmail(db: DbLike, userId: string, token: string): Promise<VerifyResult> {
  const { rows } = await db.execute({
    sql: 'SELECT email, pending_email, email_verify_hash, email_verify_expires_at, email_verified_at, name FROM users WHERE id = ?',
    args: [userId],
  });
  const u = rows[0];
  if (!u || !u.email_verify_hash || (await hashToken(token)) !== str(u.email_verify_hash)) {
    return { ok: false, status: 404, message: 'This verification link is not valid.' };
  }
  if (u.email_verify_expires_at && new Date(str(u.email_verify_expires_at)).getTime() <= Date.now()) {
    return { ok: false, status: 400, message: 'This verification link has expired. Request a new one.' };
  }

  const isFirstTime = !u.email_verified_at;
  const pendingEmail = str(u.pending_email);
  if (pendingEmail) {
    // An email change, not a first-time signup. The new address becomes the account's email.
    await db.execute({
      sql: "UPDATE users SET email = ?, pending_email = NULL, email_verify_hash = NULL, email_verify_expires_at = NULL, email_verified_at = datetime('now') WHERE id = ?",
      args: [pendingEmail, userId],
    });
    return { ok: true, firstTime: false };
  }

  await db.execute({
    sql: "UPDATE users SET email_verify_hash = NULL, email_verify_expires_at = NULL, email_verified_at = datetime('now') WHERE id = ?",
    args: [userId],
  });
  return { ok: true, firstTime: isFirstTime, email: str(u.email), ownerName: str(u.name) };
}

// Sends a fresh verification link to an account that has not yet confirmed its email.
export async function resendVerification(db: DbLike, email: string): Promise<{ userId: string; ownerName: string; token: string } | null> {
  const { rows } = await db.execute({
    sql: "SELECT id, name FROM users WHERE email = ? AND role = 'business_vendor' AND email_verified_at IS NULL",
    args: [email.trim().toLowerCase()],
  });
  if (!rows[0]) return null;
  const token = randomString(24);
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await db.execute({
    sql: 'UPDATE users SET email_verify_hash = ?, email_verify_expires_at = ? WHERE id = ?',
    args: [await hashToken(token), expires, str(rows[0].id)],
  });
  return { userId: str(rows[0].id), ownerName: str(rows[0].name), token };
}

// Always looks the same whether or not the email exists, so the response can't be used to find out
// which emails are registered.
export async function requestPasswordReset(db: DbLike, email: string): Promise<{ userId: string; ownerName: string; token: string } | null> {
  const { rows } = await db.execute({
    sql: "SELECT id, name FROM users WHERE email = ? AND role = 'business_vendor'",
    args: [email.trim().toLowerCase()],
  });
  if (!rows[0]) return null;
  const token = randomString(24);
  const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  await db.execute({
    sql: 'UPDATE users SET reset_hash = ?, reset_expires_at = ? WHERE id = ?',
    args: [await hashToken(token), expires, str(rows[0].id)],
  });
  return { userId: str(rows[0].id), ownerName: str(rows[0].name), token };
}

export async function resetPassword(db: DbLike, userId: string, token: string, newPassword: string): Promise<{ ok: true } | Fail> {
  if (newPassword.length < 8 || newPassword.length > 128) return { ok: false, status: 400, message: 'Password must be 8 to 128 characters.' };
  const { rows } = await db.execute({ sql: 'SELECT reset_hash, reset_expires_at, email FROM users WHERE id = ?', args: [userId] });
  const u = rows[0];
  if (!u || !u.reset_hash || (await hashToken(token)) !== str(u.reset_hash)) {
    return { ok: false, status: 404, message: 'This reset link is not valid.' };
  }
  if (u.reset_expires_at && new Date(str(u.reset_expires_at)).getTime() <= Date.now()) {
    return { ok: false, status: 400, message: 'This reset link has expired. Request a new one.' };
  }
  await db.batch(
    [
      { sql: "UPDATE users SET password_hash = ?, reset_hash = NULL, reset_expires_at = NULL WHERE id = ?", args: [await hashPassword(newPassword), userId] },
      { sql: 'DELETE FROM login_attempts WHERE key = ?', args: [`email:${str(u.email).trim().toLowerCase()}`] },
    ],
    'write',
  );
  return { ok: true };
}

// An admin changes their own password. Needs the current password to prove it's really them.
export async function changeAdminPassword(db: DbLike, adminId: string, currentPassword: string, newPassword: string): Promise<{ ok: true } | Fail> {
  if (newPassword.length < 12 || newPassword.length > 128) return { ok: false, status: 400, message: 'Password must be at least 12 characters.' };
  const { rows } = await db.execute({ sql: 'SELECT password_hash FROM users WHERE id = ?', args: [adminId] });
  const hash = rows[0] ? str(rows[0].password_hash) : '';
  if (!hash || !(await verifyPassword(currentPassword, hash))) {
    return { ok: false, status: 400, message: 'Your current password is incorrect.' };
  }
  await db.execute({ sql: 'UPDATE users SET password_hash = ? WHERE id = ?', args: [await hashPassword(newPassword), adminId] });
  return { ok: true };
}
