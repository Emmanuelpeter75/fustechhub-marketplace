import type { DbLike } from './queries';

const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

export interface PickupLocation {
  id: string;
  campus: string;
  name: string;
  active: boolean;
}

export async function listLocations(db: DbLike, activeOnly: boolean): Promise<PickupLocation[]> {
  const { rows } = await db.execute({
    sql: `SELECT id, campus, name, active FROM pickup_locations ${activeOnly ? 'WHERE active = 1' : ''} ORDER BY campus, name`,
    args: [],
  });
  return rows.map((r) => ({ id: str(r.id), campus: str(r.campus), name: str(r.name), active: Number(r.active) === 1 }));
}

type Fail = { ok: false; status: 400 | 404; message: string };

export async function addLocation(db: DbLike, adminId: string, input: unknown): Promise<{ ok: true; id: string } | Fail> {
  const b = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const campus = str(b.campus).trim();
  const name = str(b.name).trim();
  if (campus.length < 2 || campus.length > 40) return { ok: false, status: 400, message: 'Enter the campus name (2 to 40 characters).' };
  if (name.length < 3 || name.length > 160) return { ok: false, status: 400, message: 'Enter the location, for example "7 block chemistry laboratory beside the VC office" (3 to 160 characters).' };
  const id = crypto.randomUUID();
  await db.batch(
    [
      { sql: 'INSERT INTO pickup_locations (id, campus, name) VALUES (?, ?, ?)', args: [id, campus, name] },
      { sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), adminId, 'location_added', 'location', id, `${campus}: ${name}`] },
    ],
    'write',
  );
  return { ok: true, id };
}

// Turning a location off hides it from sellers. Existing listings and orders keep their location.
export async function setLocationActive(db: DbLike, adminId: string, id: string, active: boolean): Promise<{ ok: true } | Fail> {
  const { rows } = await db.execute({ sql: 'SELECT id FROM pickup_locations WHERE id = ?', args: [id] });
  if (!rows[0]) return { ok: false, status: 404, message: 'Location not found.' };
  await db.batch(
    [
      { sql: 'UPDATE pickup_locations SET active = ? WHERE id = ?', args: [active ? 1 : 0, id] },
      { sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), adminId, active ? 'location_enabled' : 'location_disabled', 'location', id, null] },
    ],
    'write',
  );
  return { ok: true };
}
