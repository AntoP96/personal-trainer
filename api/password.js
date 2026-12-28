import { hashPassword, json, okPassword, readJson, route, sessionCookie, verifyPassword } from '../lib/auth.js';
import { allowed, query } from '../lib/db.js';

// Cambio della propria password: chiude le sessioni sugli altri dispositivi
export const POST = route(async (request, user) => {
  const b = await readJson(request, 4096);
  if (!b || !okPassword(b.next)) return json({ error: 'La nuova password deve avere almeno 10 caratteri' }, 400);
  if (!(await allowed('p:' + user.id, 10, 15))) return json({ error: 'Troppi tentativi. Riprova tra 15 minuti.' }, 429);
  if (!(await verifyPassword(b.old, user.hash))) return json({ error: 'La password attuale non è corretta' }, 400);
  if (b.old === b.next) return json({ error: 'Scegli una password diversa da quella attuale' }, 400);
  const { rows: [u] } = await query('UPDATE pt_users SET hash = $2, ver = ver + 1, must_change = false WHERE id = $1 RETURNING id, ver', [user.id, await hashPassword(b.next)]);
  await query('DELETE FROM pt_push WHERE user_id = $1', [user.id]); // questo dispositivo si iscrive di nuovo alla prossima apertura
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(u) });
}, 'account');
