import { json, readJson, route } from '../lib/auth.js';
import { query } from '../lib/db.js';

const PATH = /^(profile|lists\/(sessions|body)\/[A-Za-z0-9_-]{1,64})$/, PAGE = 200;

// Ogni utente legge e scrive solo i propri documenti: l'identità viene dalla sessione, mai dalla richiesta.
export const GET = route(async (request, user) => {
  const since = Number(new URL(request.url).searchParams.get('since')) || 0;
  const { rows } = await query('SELECT path, body, rev FROM pt_docs WHERE user_id = $1 AND rev > $2 ORDER BY rev LIMIT $3', [user.id, since, PAGE]);
  return json({ user: user.id, docs: rows.map((r) => ({ path: r.path, body: r.body })), rev: rows.length ? Number(rows.at(-1).rev) : since, more: rows.length === PAGE });
}, 'user');

export const PUT = route(async (request, user) => {
  const b = await readJson(request, 256 * 1024);
  if (!b || !PATH.test(b.path) || !b.body || typeof b.body !== 'object' || Array.isArray(b.body)) return json({ error: 'Dati non validi' }, 400);
  if (b.user !== user.id) return json({ error: 'Sessione di un altro utente' }, 409);
  await query(`INSERT INTO pt_docs (user_id, path, body, rev) VALUES ($1, $2, $3, nextval('pt_rev'))
    ON CONFLICT (user_id, path) DO UPDATE SET body = EXCLUDED.body, rev = EXCLUDED.rev, at = now()`, [user.id, b.path, JSON.stringify(b.body)]);
  return json({ ok: true });
}, 'user');
