import { json, readJson, route } from '../lib/auth.js';
import { allowed, query } from '../lib/db.js';
import { notify, okEndpoint, originOf, vapid } from '../lib/push.js';

// Dispositivi che ricevono le notifiche. Ogni persona gestisce solo i propri.
export const GET = route(async () => json({ key: (await vapid()).publicKey }), 'user');

export const POST = route(async (request, me) => {
  const b = await readJson(request, 4096), b64 = (s, n) => typeof s === 'string' && /^[\w-]+=*$/.test(s) && Buffer.from(s, 'base64url').length === n;
  if (!okEndpoint(b?.endpoint) || !b64(b.keys?.p256dh, 65) || !b64(b.keys?.auth, 16)) return json({ error: 'Questo dispositivo non può ricevere notifiche' }, 400);
  if (!(await allowed('n:' + me.id, 30, 60))) return json({ error: 'Troppe richieste: riprova più tardi' }, 429);
  await query(`INSERT INTO pt_push (endpoint, user_id, p256dh, auth) VALUES ($1, $2, $3, $4)
    ON CONFLICT (endpoint) DO UPDATE SET user_id = $2, p256dh = $3, auth = $4`, [b.endpoint, me.id, b.keys.p256dh, b.keys.auth]);
  // Al massimo 10 dispositivi a testa: restano i più recenti
  await query('DELETE FROM pt_push WHERE user_id = $1 AND endpoint NOT IN (SELECT endpoint FROM pt_push WHERE user_id = $1 ORDER BY created DESC LIMIT 10)', [me.id]);
  const sent = b.test === true ? await notify(me.id, originOf(request), { title: 'Notifiche attive', body: 'Ti avviso qui quando arriva un messaggio.', url: '/', tag: 'prova' }, b.endpoint) : null;
  return json({ ok: true, sent });
}, 'user');

export const DELETE = route(async (request, me) => {
  const b = await readJson(request, 4096);
  if (typeof b?.endpoint !== 'string') return json({ error: 'Richiesta non valida' }, 400);
  await query('DELETE FROM pt_push WHERE endpoint = $1 AND user_id = $2', [b.endpoint, me.id]);
  return json({ ok: true });
}, 'user');
