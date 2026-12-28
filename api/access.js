import { json, route } from '../lib/auth.js';
import { query } from '../lib/db.js';

// Registro accessi, solo per l'admin. Si conserva 90 giorni.
export const GET = route(async (request) => {
  const before = Number(new URL(request.url).searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
  const { rows } = await query(`SELECT a.id, a.at, a.ok, a.ip, a.agent, u.username FROM pt_access a
    LEFT JOIN pt_users u ON u.id = a.user_id WHERE a.id < $1 ORDER BY a.id DESC LIMIT 51`, [before]);
  return json({ rows: rows.slice(0, 50).map((r) => ({ ...r, id: Number(r.id) })), more: rows.length > 50 });
}, 'admin');
