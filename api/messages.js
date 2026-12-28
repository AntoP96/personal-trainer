import { json, readJson, route } from '../lib/auth.js';
import { allowed, query } from '../lib/db.js';
import { notify, originOf } from '../lib/push.js';

// Messaggi fra una persona e il suo trainer. Nessun ruolo, admin compreso, ha una pagina per aprire le conversazioni altrui.
// Un admin può però reimpostare una password ed entrare come quella persona: resta scritto nel registro delle modifiche.
// Se il trainer cambia si apre una conversazione nuova: il nuovo non vede quella precedente.
// I messaggi durano 30 giorni: quelli più vecchi non si vedono più e si cancellano al primo invio o accesso successivo.
const KEEP = "at > now() - interval '30 days'";
async function thread(me, other) {
  if (other) {
    const { rows: [c] } = await query('SELECT id, username FROM pt_users WHERE id = $1 AND trainer_id = $2 AND active', [other, me.id]);
    return c && { client: c.id, trainer: me.id, coach: true, peer: c.username };
  }
  const { rows: [t] } = await query('SELECT t.id, t.username FROM pt_users u JOIN pt_users t ON t.id = u.trainer_id WHERE u.id = $1', [me.id]);
  return t && { client: me.id, trainer: t.id, coach: false, peer: t.username };
}

export const GET = route(async (request, me) => {
  const p = new URL(request.url).searchParams;
  if (p.get('count')) {
    const { rows } = await query(`SELECT CASE WHEN m.client_id = $1 THEN '' ELSE m.client_id END AS who, count(*)::int AS n FROM pt_msgs m
      JOIN pt_users u ON u.id = m.client_id AND u.trainer_id = m.trainer_id AND u.active
      WHERE NOT m.seen AND m.${KEEP} AND ((m.client_id = $1 AND m.from_trainer) OR (m.trainer_id = $1 AND NOT m.from_trainer)) GROUP BY 1`, [me.id]);
    const by = Object.fromEntries(rows.map((r) => [r.who, r.n]));
    return json({ mine: by[''] || 0, clients: Object.fromEntries(Object.entries(by).filter(([k]) => k)) });
  }
  const t = await thread(me, p.get('with'));
  if (!t) return p.get('with') ? json({ error: 'personNotFound' }, 404) : json({ peer: null, rows: [], more: false });
  const before = Number(p.get('before')) || Number.MAX_SAFE_INTEGER;
  const { rows } = await query(`SELECT id, at, from_trainer, body, seen FROM pt_msgs WHERE client_id = $1 AND trainer_id = $2 AND id < $3 AND ${KEEP} ORDER BY id DESC LIMIT 51`, [t.client, t.trainer, before]);
  const list = rows.slice(0, 50).reverse().map((r) => ({ id: Number(r.id), at: r.at, mine: r.from_trainer === t.coach, text: r.body, seen: r.seen }));
  // Segna come letti solo i messaggi appena consegnati, non quelli arrivati nel frattempo
  const got = list.filter((m) => !m.mine && !m.seen).map((m) => m.id);
  if (got.length) await query('UPDATE pt_msgs SET seen = true WHERE id = ANY($1)', [got]);
  return json({ peer: t.peer, rows: list, more: rows.length > 50 });
}, 'user');

export const POST = route(async (request, me) => {
  const b = await readJson(request, 16384), text = typeof b?.text === 'string' ? b.text.replaceAll('\0', '').trim() : '';
  if (!text || text.length > 2000) return json({ error: 'messageLength' }, 400);
  if (typeof b.key !== 'string' || !/^[\w-]{8,40}$/.test(b.key) || (b.with != null && typeof b.with !== 'string')) return json({ error: 'invalidRequest' }, 400);
  if (!(await allowed('m:' + me.id, 60, 10))) return json({ error: 'tooManyMessages' }, 429);
  const t = await thread(me, b.with);
  if (!t) return json({ error: b.with ? 'personNotFound' : 'noTrainer' }, 404);
  await query(`DELETE FROM pt_msgs WHERE NOT (${KEEP})`);
  // La chiave evita i doppioni quando il telefono riprova dopo aver perso la rete
  const { rowCount } = await query('INSERT INTO pt_msgs (client_id, trainer_id, from_trainer, body, key) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING', [t.client, t.trainer, t.coach, text, b.key]);
  // Nella notifica c'è solo chi scrive, non il testo: si legge anche a telefono bloccato
  if (rowCount) await notify(t.coach ? t.client : t.trainer, originOf(request), { title: me.username, body: ['newMessage'], url: t.coach ? '/#co' : '/trainer.html#m-' + t.client, tag: 'm-' + t.client });
  return json({ ok: true }, 201);
}, 'user');
