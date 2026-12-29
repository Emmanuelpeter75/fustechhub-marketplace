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

type Fail = { ok: false; status: 400 | 404 | 409; message: string };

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

// Updates a location's campus and name. Listings and orders keep pointing at the same id.
export async function editLocation(db: DbLike, adminId: string, id: string, input: unknown): Promise<{ ok: true } | Fail> {
  const b = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const campus = str(b.campus).trim();
  const name = str(b.name).trim();
  if (campus.length < 2 || campus.length > 40) return { ok: false, status: 400, message: 'Enter the campus name (2 to 40 characters).' };
  if (name.length < 3 || name.length > 160) return { ok: false, status: 400, message: 'Enter the location (3 to 160 characters).' };
  const { rows } = await db.execute({ sql: 'SELECT id FROM pickup_locations WHERE id = ?', args: [id] });
  if (!rows[0]) return { ok: false, status: 404, message: 'Location not found.' };
  await db.batch(
    [
      { sql: 'UPDATE pickup_locations SET campus = ?, name = ? WHERE id = ?', args: [campus, name, id] },
      { sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), adminId, 'location_edited', 'location', id, `${campus}: ${name}`] },
    ],
    'write',
  );
  return { ok: true };
}

// Removes a location. Refused while listings still use it, so existing products keep a valid
// pickup point (the listings table FK-references pickup_locations).
export async function removeLocation(db: DbLike, adminId: string, id: string): Promise<{ ok: true } | Fail> {
  const { rows } = await db.execute({ sql: 'SELECT id FROM pickup_locations WHERE id = ?', args: [id] });
  if (!rows[0]) return { ok: false, status: 404, message: 'Location not found.' };
  const { rows: used } = await db.execute({ sql: 'SELECT COUNT(*) AS n FROM listings WHERE pickup_location_id = ?', args: [id] });
  if (Number(used[0].n) > 0) return { ok: false, status: 409, message: 'This location is used by listings. Remove those listings first.' };
  await db.batch(
    [
      { sql: 'DELETE FROM pickup_locations WHERE id = ?', args: [id] },
      { sql: 'INSERT INTO audit_log (id, actor_user_id, action, target_type, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)', args: [crypto.randomUUID(), adminId, 'location_removed', 'location', id, null] },
    ],
    'write',
  );
  return { ok: true };
}
