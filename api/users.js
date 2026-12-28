import { USERNAME, cleanName, hashPassword, json, newId, readJson, route, tempPassword } from '../lib/auth.js';
import { query } from '../lib/db.js';

const ROLES = ['admin', 'trainer', 'user'];
const okTrainer = async (id) => id === null || (typeof id === 'string' && (await query("SELECT 1 FROM pt_users WHERE id = $1 AND role = 'trainer'", [id])).rowCount === 1);

// Gestione utenti, solo per l'admin. Mostra quanti allenamenti ha ciascuno, non il contenuto.
export const GET = route(async () => {
  const { rows } = await query(`SELECT u.id, u.username, u.role, u.trainer_id, u.active, u.must_change, u.last_login,
    (SELECT count(*)::int FROM pt_docs d WHERE d.user_id = u.id AND d.path LIKE 'lists/sessions/%' AND NOT d.body ? 'del') AS sessions
    FROM pt_users u ORDER BY u.username`);
  return json({ users: rows });
}, 'admin');

export const POST = route(async (request) => {
  const b = await readJson(request, 4096), name = cleanName(b?.username), role = b?.role ?? 'user', trainer = role === 'user' ? b?.trainer_id ?? null : null;
  if (!USERNAME.test(name)) return json({ error: 'Nome utente: da 3 a 32 caratteri, solo lettere, numeri, punto, trattino' }, 400);
  if (!ROLES.includes(role) || !(await okTrainer(trainer))) return json({ error: 'Ruolo o trainer non valido' }, 400);
  const password = tempPassword();
  const { rowCount } = await query('INSERT INTO pt_users (id, username, hash, role, trainer_id, must_change) VALUES ($1, $2, $3, $4, $5, true) ON CONFLICT (username) DO NOTHING', [newId(), name, await hashPassword(password), role, trainer]);
  return rowCount ? json({ username: name, password }, 201) : json({ error: 'Questo nome utente esiste già' }, 409);
}, 'admin');

export const PATCH = route(async (request, admin) => {
  const b = await readJson(request, 4096);
  if (!b || typeof b.id !== 'string') return json({ error: 'Richiesta non valida' }, 400);
  if (b.id === admin.id) return json({ error: 'Non puoi modificare il tuo account da qui' }, 400);
  if (b.reset === true) {
    const password = tempPassword();
    const { rows: [u] } = await query('UPDATE pt_users SET hash = $2, ver = ver + 1, must_change = true WHERE id = $1 RETURNING username', [b.id, await hashPassword(password)]);
    return u ? json({ username: u.username, password }) : json({ error: 'Utente non trovato' }, 404);
  }
  if (typeof b.active === 'boolean') {
    await query('UPDATE pt_users SET active = $2, ver = ver + 1 WHERE id = $1', [b.id, b.active]);
    return json({ ok: true });
  }
  if (ROLES.includes(b.role)) {
    const trainer = b.role === 'user' ? b.trainer_id ?? null : null;
    if (trainer === b.id || !(await okTrainer(trainer))) return json({ error: 'Trainer non valido' }, 400);
    // Chi smette di essere trainer perde anche le persone associate
    await query(`WITH u AS (UPDATE pt_users SET role = $2, trainer_id = $3 WHERE id = $1 RETURNING id)
      UPDATE pt_users SET trainer_id = NULL WHERE trainer_id = $1 AND $2 <> 'trainer' AND EXISTS (SELECT 1 FROM u)`, [b.id, b.role, trainer]);
    return json({ ok: true });
  }
  return json({ error: 'Richiesta non valida' }, 400);
}, 'admin');

export const DELETE = route(async (request, admin) => {
  const b = await readJson(request, 4096);
  if (!b || typeof b.id !== 'string' || b.id === admin.id) return json({ error: 'Non puoi eliminare questo account' }, 400);
  await query('DELETE FROM pt_users WHERE id = $1', [b.id]); // elimina anche i suoi allenamenti e accessi
  return json({ ok: true });
}, 'admin');
