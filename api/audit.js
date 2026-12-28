import { json, route } from '../lib/auth.js';
import { query } from '../lib/db.js';

// Registro delle modifiche fatte dagli admin. Dall'app si può solo leggere. Si conserva un anno.
export const GET = route(async (request) => {
  const p = new URL(request.url).searchParams, before = Number(p.get('before')) || Number.MAX_SAFE_INTEGER, n = p.get('all') ? 5000 : 50;
  if (!p.get('before')) await query("DELETE FROM pt_audit WHERE at < now() - interval '1 year'");
  const { rows } = await query('SELECT id, at, actor, action, target, detail FROM pt_audit WHERE id < $1 AND ($2::text IS NULL OR target = $2) ORDER BY id DESC LIMIT $3', [before, p.get('target') || null, n + 1]);
  return json({ rows: rows.slice(0, n).map((r) => ({ ...r, id: Number(r.id) })), more: rows.length > n });
}, 'admin');
