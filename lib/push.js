import webpush from 'web-push';
import { query } from './db.js';
import { noteText } from './lang.js';

// Solo i servizi di notifica veri: il server non deve poter chiamare indirizzi scelti da un utente.
const HOSTS = /^(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.notify\.windows\.com)$/;
export const okEndpoint = (s) => { try { const u = new URL(s); return s.length < 1000 && u.protocol === 'https:' && !u.port && !u.username && HOSTS.test(u.hostname); } catch { return false; } };

let keys;
// Le chiavi si creano da sole la prima volta e restano nel database: nessuna variabile da impostare.
export async function vapid() {
  if (keys) return keys;
  const get = async () => (await query("SELECT value FROM pt_config WHERE key = 'vapid'")).rows[0]?.value;
  let v = await get();
  if (!v) { await query("INSERT INTO pt_config (key, value) VALUES ('vapid', $1) ON CONFLICT DO NOTHING", [webpush.generateVAPIDKeys()]); v = await get(); }
  return keys = v;
}

const unreadOf = async (id) => (await query(`SELECT count(*)::int AS n FROM pt_msgs m JOIN pt_users u ON u.id = m.client_id AND u.trainer_id = m.trainer_id AND u.active
  WHERE NOT m.seen AND m.at > now() - interval '30 days' AND ((m.client_id = $1 AND m.from_trainer) OR (m.trainer_id = $1 AND NOT m.from_trainer))`, [id])).rows[0].n;

// Manda la notifica a tutti i dispositivi della persona, nella sua lingua: title e body di note sono [chiave, parametri] oppure testo già pronto. Un errore qui non deve mai bloccare chi scrive.
export async function notify(userId, origin, note, only) {
  try {
    const { rows } = await query('SELECT p.endpoint, p.p256dh, p.auth, u.lang FROM pt_push p JOIN pt_users u ON u.id = p.user_id AND u.active WHERE p.user_id = $1 AND ($2::text IS NULL OR p.endpoint = $2)', [userId, only ?? null]);
    if (!rows.length) return 0;
    const k = await vapid(), body = JSON.stringify({ ...note, title: noteText(rows[0].lang, note.title), body: noteText(rows[0].lang, note.body), n: await unreadOf(userId) });
    const sent = await Promise.all(rows.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body,
          { vapidDetails: { subject: origin, ...k }, TTL: 86400, urgency: 'high', timeout: 4000 });
        return 1;
      } catch (e) {
        if (e.statusCode === 404 || e.statusCode === 410) await query('DELETE FROM pt_push WHERE endpoint = $1', [s.endpoint]);
        else console.error('notifica non inviata', e.statusCode || e.message, String(e.body || '').slice(0, 200));
        return 0;
      }
    }));
    return sent.reduce((a, b) => a + b, 0);
  } catch (e) { console.error('notifiche', e.message); return 0; }
}
export const originOf = (request) => { const u = new URL(request.url); return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || u.host}`; };
