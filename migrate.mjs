// Applies pending migrations from migrations/ to the Turso database, in order.
// Usage: pnpm db:migrate
// Reads TURSO_DATABASE_URL and TURSO_AUTH_TOKEN from .dev.vars, or from the environment.
// Talks to Turso's HTTP API directly, so a failing statement is reported with the server's own message.
// The token is never printed.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function readDevVars() {
  const file = join(root, '.dev.vars');
  if (!existsSync(file)) return {};
  const out = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

const vars = { ...readDevVars(), ...process.env };
const url = (vars.TURSO_DATABASE_URL || '').trim();
const token = (vars.TURSO_AUTH_TOKEN || '').trim();

if (!url.startsWith('libsql://')) {
  console.error('TURSO_DATABASE_URL must start with libsql://. Check .dev.vars.');
  process.exit(1);
}
if (!token) {
  console.error('TURSO_AUTH_TOKEN is missing. Add it to .dev.vars.');
  process.exit(1);
}

const host = url.replace(/^libsql:\/\//, '').replace(/\/+$/, '');
const endpoint = `https://${host}/v2/pipeline`;

// Runs a list of SQL statements in one request. Stops and reports at the first failing statement.
async function run(sqls) {
  const body = {
    requests: [...sqls.map((sql) => ({ type: 'execute', stmt: { sql } })), { type: 'close' }],
  };
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Turso returned HTTP ${res.status}: ${text.split(token).join('[token]').slice(0, 300)}`);
  }
  const json = JSON.parse(text);
  for (let i = 0; i < sqls.length; i++) {
    const r = json.results[i];
    if (r && r.type === 'error') {
      throw new Error(`Statement failed: ${r.error?.message ?? 'unknown error'}\n  SQL: ${sqls[i].slice(0, 160).replace(/\s+/g, ' ')}`);
    }
  }
  return json.results.slice(0, sqls.length).map((r) => (r.response ? r.response.result : null));
}

async function main() {
  await run(['CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))']);

  const [listing] = await run(['SELECT name FROM schema_migrations']);
  const applied = new Set((listing?.rows ?? []).map((row) => String(row[0].value)));

  const files = readdirSync(join(root, 'migrations'))
    .filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/.test(f))
    .sort();

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = readFileSync(join(root, 'migrations', file), 'utf8');
    const statements = sql
      .split(/;\s*\n/)
      .map((s) => s.replace(/--.*$/gm, '').trim())
      .filter((s) => s.length > 0);
    // One transaction per migration: all of it applies, or none of it does.
    try {
      await run(['BEGIN', ...statements, `INSERT INTO schema_migrations (name) VALUES ('${file}')`, 'COMMIT']);
    } catch (err) {
      try {
        await run(['ROLLBACK']);
      } catch {
        // Nothing open to roll back.
      }
      throw new Error(`${file}: ${err.message}`);
    }
    console.log(`Applied ${file}`);
    count++;
  }

  console.log(count === 0 ? 'Database is up to date.' : `Done. Applied ${count} migration(s).`);
}

main().catch((err) => {
  console.error(`Migration stopped. ${err.message}`);
  process.exit(1);
});
