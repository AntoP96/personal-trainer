import { USERNAME, cleanName, clearCookie, configured, currentUser, hashPassword, json, newId, okPassword, readJson, route, sessionCookie, verifyPassword } from '../lib/auth.js';
import { allowed, query } from '../lib/db.js';

const me = (u) => ({ logged: true, id: u.id, username: u.username, admin: u.admin, must: u.must_change, coach: !!process.env.ANTHROPIC_API_KEY });

export const GET = route(async (request) => {
  const u = await currentUser(request);
  return json(u ? me(u) : { logged: false });
});

export const POST = route(async (request) => {
  if (!configured()) return json({ error: 'Manca SESSION_SECRET (almeno 32 caratteri) su Vercel.' }, 503);
  const b = await readJson(request, 4096);
  if (!b || typeof b.user !== 'string' || typeof b.password !== 'string') return json({ error: 'Richiesta non valida' }, 400);
  const name = cleanName(b.user).slice(0, 64);
  const ip = (request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for') || 'locale').split(',')[0].trim().slice(0, 64);
  if (!(await allowed('ip:' + ip, 15, 15)) || !(await allowed('u:' + name, 30, 15))) return json({ error: 'Troppi tentativi. Riprova tra 15 minuti.' }, 429);

  const { ADMIN_USER, ADMIN_PASSWORD } = process.env;
  if (ADMIN_USER && ADMIN_PASSWORD && name === cleanName(ADMIN_USER) && b.password === ADMIN_PASSWORD) {
    if (!okPassword(ADMIN_PASSWORD) || !USERNAME.test(name)) return json({ error: 'ADMIN_PASSWORD deve avere almeno 10 caratteri e ADMIN_USER solo lettere, numeri, punto, trattino.' }, 503);
    // Solo se non esiste ancora nessuno
    await query('INSERT INTO pt_users (id, username, hash, admin) SELECT $1, $2, $3, true WHERE NOT EXISTS (SELECT 1 FROM pt_users) ON CONFLICT DO NOTHING', [newId(), name, await hashPassword(ADMIN_PASSWORD)]);
  }
  const { rows: [u] } = await query('SELECT * FROM pt_users WHERE username = $1 AND active', [name]);
  if (!(await verifyPassword(b.password, u?.hash))) return json({ error: 'Utente o password non corretti' }, 401);
  await query('UPDATE pt_users SET last_login = now() WHERE id = $1', [u.id]);
  await query('DELETE FROM pt_limits WHERE key = ANY($1) OR until < now()', [['ip:' + ip, 'u:' + name]]);
  return json(me(u), 200, { 'Set-Cookie': sessionCookie(u) });
});

export async function DELETE() {
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
}
