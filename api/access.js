import { json, route } from '../lib/auth.js';
import { query } from '../lib/db.js';

// Registro accessi, solo per l'admin. Si conserva 90 giorni.
export const GET = route(async (request) => {
  const p = new URL(request.url).searchParams, before = Number(p.get('before')) || Number.MAX_SAFE_INTEGER;
  const ok = { 1: true, 0: false }[p.get('ok')] ?? null, n = p.get('all') ? 5000 : 50;
  const { rows } = await query(`SELECT a.id, a.at, a.ok, a.ip, a.agent, u.username FROM pt_access a
    LEFT JOIN pt_users u ON u.id = a.user_id
    WHERE a.id < $1 AND ($2::boolean IS NULL OR a.ok = $2) AND ($3::text IS NULL OR a.user_id = $3) ORDER BY a.id DESC LIMIT $4`, [before, ok, p.get('user') || null, n + 1]);
  return json({ rows: rows.slice(0, n).map((r) => ({ ...r, id: Number(r.id) })), more: rows.length > n });
}, 'admin');
