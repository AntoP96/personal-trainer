import { USERNAME, cleanName, hashPassword, json, newId, readJson, route, tempPassword } from '../lib/auth.js';
import { query } from '../lib/db.js';

// Gestione utenti, solo per l'amministratore. Non mostra gli allenamenti degli altri.
export const GET = route(async () => {
  const { rows } = await query(`SELECT u.id, u.username, u.admin, u.active, u.must_change, u.last_login,
    (SELECT count(*)::int FROM pt_docs d WHERE d.user_id = u.id AND d.path LIKE 'lists/sessions/%' AND NOT d.body ? 'del') AS sessions
    FROM pt_users u ORDER BY u.created`);
  return json({ users: rows });
}, 'admin');

export const POST = route(async (request) => {
  const b = await readJson(request, 4096), name = cleanName(b?.username);
  if (!USERNAME.test(name)) return json({ error: 'Nome utente: da 3 a 32 caratteri, solo lettere, numeri, punto, trattino' }, 400);
  const password = tempPassword();
  const { rowCount } = await query('INSERT INTO pt_users (id, username, hash, must_change) VALUES ($1, $2, $3, true) ON CONFLICT (username) DO NOTHING', [newId(), name, await hashPassword(password)]);
  return rowCount ? json({ username: name, password }, 201) : json({ error: 'Questo nome utente esiste già' }, 409);
}, 'admin');

export const PATCH = route(async (request, admin) => {
  const b = await readJson(request, 4096);
  if (!b || typeof b.id !== 'string') return json({ error: 'Richiesta non valida' }, 400);
  if (b.id === admin.id) return json({ error: 'Sul tuo account usa Cambia password' }, 400);
  if (b.reset) {
    const password = tempPassword();
    const { rows: [u] } = await query('UPDATE pt_users SET hash = $2, ver = ver + 1, must_change = true WHERE id = $1 RETURNING username', [b.id, await hashPassword(password)]);
    return u ? json({ username: u.username, password }) : json({ error: 'Utente non trovato' }, 404);
  }
  if (typeof b.active !== 'boolean') return json({ error: 'Richiesta non valida' }, 400);
  await query('UPDATE pt_users SET active = $2, ver = ver + 1 WHERE id = $1', [b.id, b.active]);
  return json({ ok: true });
}, 'admin');

export const DELETE = route(async (request, admin) => {
  const b = await readJson(request, 4096);
  if (!b || typeof b.id !== 'string' || b.id === admin.id) return json({ error: 'Non puoi eliminare questo account' }, 400);
  await query('DELETE FROM pt_users WHERE id = $1', [b.id]); // elimina anche i suoi allenamenti
  return json({ ok: true });
}, 'admin');
