import type { Client } from '@libsql/client';

// True when a listing is visible to buyers: approved, not sold out, from an approved seller.
export async function isPublicListing(client: Client, id: string): Promise<boolean> {
  const { rows } = await client.execute({
    sql: `SELECT COUNT(*) AS n FROM listings l JOIN vendors v ON v.id = l.vendor_id
          WHERE l.id = ? AND l.status = 'approved' AND l.sold_out = 0 AND v.status = 'approved'`,
    args: [id],
  });
  return Number(rows[0].n) === 1;
}
