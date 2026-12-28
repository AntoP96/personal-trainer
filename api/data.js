import { json, readJson, route } from '../lib/auth.js';
import { query } from '../lib/db.js';

const PATH = /^(profile|lists\/(sessions|body)\/[A-Za-z0-9_-]{1,64})$/, PAGE = 200, QUOTA = 20 * 1024 * 1024; // spazio per persona: anni di allenamenti

// Ogni utente legge e scrive solo i propri documenti: l'identità viene dalla sessione, mai dalla richiesta.
export const GET = route(async (request, user) => {
  const since = Number(new URL(request.url).searchParams.get('since')) || 0;
  const { rows } = await query('SELECT path, body, rev FROM pt_docs WHERE user_id = $1 AND rev > $2 ORDER BY rev LIMIT $3', [user.id, since, PAGE]);
  return json({ user: user.id, docs: rows.map((r) => ({ path: r.path, body: r.body })), rev: rows.length ? Number(rows.at(-1).rev) : since, more: rows.length === PAGE });
}, 'user');

export const PUT = route(async (request, user) => {
  const b = await readJson(request, 256 * 1024);
  if (!b || typeof b.path !== 'string' || !PATH.test(b.path) || !b.body || typeof b.body !== 'object' || Array.isArray(b.body)) return json({ error: 'invalidData' }, 400);
  if (b.user !== user.id) return json({ error: 'otherUserSession' }, 409);
  const body = JSON.stringify(b.body);
  const { rowCount } = await query(`INSERT INTO pt_docs (user_id, path, body, rev) SELECT $1, $2, $3::jsonb, nextval('pt_rev')
    WHERE (SELECT COALESCE(sum(pg_column_size(body) + 200), 0) FROM pt_docs WHERE user_id = $1 AND path <> $2) + $4::int <= ${QUOTA}
    ON CONFLICT (user_id, path) DO UPDATE SET body = EXCLUDED.body, rev = EXCLUDED.rev, at = now()`, [user.id, b.path, body, Buffer.byteLength(body)]);
  if (!rowCount) return json({ error: 'storageFull' }, 507);
  return json({ ok: true });
}, 'user');
