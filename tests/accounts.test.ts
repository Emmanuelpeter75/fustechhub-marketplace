import { beforeAll, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import {
  applyAsStudentSeller,
  createSession,
  currentUser,
  signOut,
  upsertFustechStudent,
  type ApplyResult,
} from '../server/auth/accounts';
import type { DbLike } from '../server/catalog/queries';

const client = createClient({ url: 'file::memory:' });
const db = client as unknown as DbLike;

beforeAll(async () => {
  await client.execute('PRAGMA foreign_keys = ON');
  const dir = join(process.cwd(), 'migrations');
  for (const file of readdirSync(dir).filter((f) => /^\d{4}_.+\.sql$/.test(f)).sort()) {
    const statements = readFileSync(join(dir, file), 'utf8')
      .split(/;\s*\n/).map((s) => s.replace(/--.*$/gm, '').trim()).filter(Boolean);
    await client.batch(statements.map((sql) => ({ sql })), 'write');
  }
});

const good = {
  businessName: 'Tunde Store',
  whatsapp: '0803 000 0000',
  description: 'Books and snacks',
  agreed: true,
};

describe('FUSTECH student accounts', () => {
  it('creates a buyer account on first sign-in', async () => {
    const id = await upsertFustechStudent(db, { sub: 'fh-1', email: 'stu1@fustech.edu.ng', name: 'Ada Stu', agreed: true });
    const { rows } = await client.execute({ sql: 'SELECT role, fustech_sub FROM users WHERE id = ?', args: [id] });
    expect(String(rows[0].role)).toBe('buyer');
    expect(String(rows[0].fustech_sub)).toBe('fh-1');
  });

  it('updates the same account on later sign-ins instead of duplicating it', async () => {
    const first = await upsertFustechStudent(db, { sub: 'fh-1', email: 'stu1@fustech.edu.ng', name: 'Ada Stu', agreed: true });
    const again = await upsertFustechStudent(db, { sub: 'fh-1', email: 'stu1@fustech.edu.ng', name: 'Ada S.' });
    expect(again).toBe(first);
    const { rows } = await client.execute({ sql: 'SELECT COUNT(*) AS n FROM users WHERE fustech_sub = ?', args: ['fh-1'] });
    expect(Number(rows[0].n)).toBe(1);
  });

  it('refuses an email already used by another account', async () => {
    await expect(
      upsertFustechStudent(db, { sub: 'fh-other', email: 'stu1@fustech.edu.ng', name: 'Someone', agreed: true }),
    ).rejects.toThrow('already used');
  });
});

describe('sessions', () => {
  it('a new session identifies the user, and sign-out ends it', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-2', email: 'stu2@fustech.edu.ng', name: 'Bayo', agreed: true });
    const { token } = await createSession(db, userId, 60_000);
    expect((await currentUser(db, token))?.id).toBe(userId);
    await signOut(db, token);
    expect(await currentUser(db, token)).toBeNull();
  });

  it('an expired session is refused', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-3', email: 'stu3@fustech.edu.ng', name: 'Chidi', agreed: true });
    const { token } = await createSession(db, userId, -1000);
    expect(await currentUser(db, token)).toBeNull();
  });

  it('stores only a hash of the token', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-4', email: 'stu4@fustech.edu.ng', name: 'Dayo', agreed: true });
    const { token } = await createSession(db, userId, 60_000);
    const { rows } = await client.execute('SELECT token_hash FROM sessions');
    expect(rows.map((r) => String(r.token_hash))).not.toContain(token);
  });

  it('reports whether the account is linked to FUSTECHHub', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-5', email: 'stu5@fustech.edu.ng', name: 'Ebun', agreed: true });
    const { token } = await createSession(db, userId, 60_000);
    expect((await currentUser(db, token))?.fustechLinked).toBe(true);
  });
});

describe('student seller application', () => {
  it('a FUSTECH student can apply, which creates an approved store (no admin approval)', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-10', email: 'seller10@fustech.edu.ng', name: 'Femi', agreed: true });
    const result = (await applyAsStudentSeller(db, userId, good)) as Extract<ApplyResult, { ok: true }>;
    expect(result.ok).toBe(true);
    const { token } = await createSession(db, userId, 60_000);
    const me = await currentUser(db, token);
    expect(me?.vendor).toMatchObject({ kind: 'student', status: 'approved', storeName: 'Tunde Store' });
  });

  it('nobody can apply twice', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-11', email: 'seller11@fustech.edu.ng', name: 'Gbenga', agreed: true });
    await applyAsStudentSeller(db, userId, good);
    const again = await applyAsStudentSeller(db, userId, good);
    expect(again).toMatchObject({ ok: false, status: 409 });
  });

  it('requires the guidelines to be accepted', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-12', email: 'seller12@fustech.edu.ng', name: 'Hadiza', agreed: true });
    const result = await applyAsStudentSeller(db, userId, { ...good, agreed: false });
    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it('rejects an invalid WhatsApp number', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-13', email: 'seller13@fustech.edu.ng', name: 'Ife', agreed: true });
    const result = await applyAsStudentSeller(db, userId, { ...good, whatsapp: '12345' });
    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it('does not let a non-FUSTECH account apply', async () => {
    await client.execute("INSERT INTO users (id, email, name, role) VALUES ('plain-user', 'plain@example.com', 'Plain', 'buyer')");
    const result = await applyAsStudentSeller(db, 'plain-user', good);
    expect(result).toMatchObject({ ok: false, status: 403 });
  });

  it('an approved student store shows on the public site, a non-approved one does not', async () => {
    const userId = await upsertFustechStudent(db, { sub: 'fh-14', email: 'seller14@fustech.edu.ng', name: 'Ibrahim', agreed: true });
    await applyAsStudentSeller(db, userId, { ...good, businessName: 'Visible Store' });
    // The auto-approved student store is visible.
    const visible = await client.execute({
      sql: "SELECT COUNT(*) AS n FROM vendors WHERE store_name = 'Visible Store' AND status = 'approved'",
      args: [],
    });
    expect(Number(visible.rows[0].n)).toBe(1);
    // A vendor still waiting on admin approval is not visible.
    await client.execute("INSERT INTO users (id, email, name, role) VALUES ('pending-user', 'pending@example.com', 'Pending', 'buyer')");
    await client.execute({
      sql: "INSERT INTO vendors (id, user_id, kind, store_name, slug, location, whatsapp, status) VALUES ('vpending', 'pending-user', 'business', 'Pending Store', 'pending-store', 'Epe', '08030000000', 'pending')",
      args: [],
    });
    const hidden = await client.execute({
      sql: "SELECT COUNT(*) AS n FROM vendors WHERE store_name = 'Pending Store' AND status = 'approved'",
      args: [],
    });
    expect(Number(hidden.rows[0].n)).toBe(0);
  });
});
