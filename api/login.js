import { USERNAME, cleanName, clearCookie, configured, currentUser, hashPassword, json, newId, okPassword, readJson, route, session, sessionCookie, verifyPassword } from '../lib/auth.js';
import { allowed, query } from '../lib/db.js';
import { okLang } from '../lib/lang.js';

const me = (u) => ({ logged: true, id: u.id, username: u.username, role: u.role, trainer: u.trainer || null, must: u.must_change, lang: u.lang });

export const GET = route(async (request) => {
  const u = await currentUser(request);
  return json(u ? me(u) : { logged: false });
});

export const POST = route(async (request) => {
  if (!configured()) return json({ error: 'missingSecret' }, 503);
  const b = await readJson(request, 4096);
  if (!b || typeof b.user !== 'string' || typeof b.password !== 'string') return json({ error: 'invalidRequest' }, 400);
  const name = cleanName(b.user).slice(0, 64);
  const ip = (request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for') || 'locale').split(',')[0].trim().slice(0, 64);
  // Il freno è sull'IP. Quello sul nome ferma chi prova da molti IP, ma non chi è già entrato da qui: altrimenti chiunque potrebbe chiudere fuori il proprietario
  const known = async () => (await query('SELECT 1 FROM pt_access a JOIN pt_users u ON u.id = a.user_id WHERE u.username = $1 AND a.ip = $2 AND a.ok LIMIT 1', [name, ip])).rowCount > 0;
  if (!(await allowed('ip:' + ip, 15, 15)) || (!(await allowed('u:' + name, 100, 15)) && !(await known()))) return json({ error: 'tooManyAttempts' }, 429);

  const { ADMIN_USER, ADMIN_PASSWORD } = process.env;
  if (ADMIN_USER && ADMIN_PASSWORD && name === cleanName(ADMIN_USER) && b.password === ADMIN_PASSWORD) {
    if (!okPassword(ADMIN_PASSWORD) || !USERNAME.test(name)) return json({ error: 'badAdminEnv' }, 503);
    // Solo se non esiste ancora nessuno
    await query("INSERT INTO pt_users (id, username, hash, role) SELECT $1, $2, $3, 'admin' WHERE NOT EXISTS (SELECT 1 FROM pt_users) ON CONFLICT DO NOTHING", [newId(), name, await hashPassword(ADMIN_PASSWORD)]);
  }
  const { rows: [u] } = await query('SELECT u.*, t.username AS trainer FROM pt_users u LEFT JOIN pt_users t ON t.id = u.trainer_id WHERE u.username = $1 AND u.active', [name]);
  const match = await verifyPassword(b.password, u?.hash), expired = match && u.must_change && u.temp_until && u.temp_until < new Date(), good = match && !expired;
  // Registro accessi: il nome digitato non si salva se l'utente non esiste, potrebbe essere una password scritta nel campo sbagliato
  await query('INSERT INTO pt_access (ok, user_id, ip, agent) VALUES ($1, $2, $3, $4)', [good, u?.id ?? null, ip, (request.headers.get('user-agent') || '').slice(0, 300)]);
  if (expired) return json({ error: 'tempPasswordExpired' }, 401);
  if (!good) return json({ error: 'badCredentials' }, 401);
  // Vale la lingua scelta ora nella pagina di accesso, poi quella salvata, poi quella del dispositivo
  u.lang = [b.lang, u.lang, b.dev].find(okLang) ?? null;
  await query('UPDATE pt_users SET last_login = now(), lang = $2 WHERE id = $1', [u.id, u.lang]);
  await query("DELETE FROM pt_access WHERE at < now() - interval '90 days'");
  await query("DELETE FROM pt_msgs WHERE at < now() - interval '30 days'");
  await query('DELETE FROM pt_revoked WHERE until < now()');
  await query('DELETE FROM pt_limits WHERE key = $1 OR until < now()', ['u:' + name]);
  // Toglie solo questo tentativo: azzerare il conteggio darebbe tentativi infiniti a chi ha già un account
  await query('UPDATE pt_limits SET n = n - 1 WHERE key = $1', ['ip:' + ip]);
  return json(me(u), 200, { 'Set-Cookie': sessionCookie(u) });
});

// Lingua della persona: vale su tutti i suoi dispositivi e per le notifiche
export const PATCH = route(async (request, user) => {
  const b = await readJson(request, 4096);
  if (!okLang(b?.lang)) return json({ error: 'invalidLang' }, 400);
  await query('UPDATE pt_users SET lang = $2 WHERE id = $1', [user.id, b.lang]);
  return json({ ok: true });
}, 'account');

// Annulla la sessione anche sul server: un cookie copiato smette di valere
export async function DELETE(request) {
  const m = session(request);
  if (m) await query('INSERT INTO pt_revoked (id, until) VALUES ($1, to_timestamp($2::float8 / 1000)) ON CONFLICT DO NOTHING', [`${m[1]}.${m[3]}`, +m[3]]).catch((e) => console.error('uscita', e.message));
  return json({ ok: true }, 200, { 'Set-Cookie': clearCookie() });
}
