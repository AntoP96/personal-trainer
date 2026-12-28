import { json, readJson, route } from '../lib/auth.js';
import { allowed, query } from '../lib/db.js';
import { notify, originOf } from '../lib/push.js';

const KINDS = ['problema', 'idea', 'altro'];
const text = (v, max) => (typeof v === 'string' ? v.replaceAll('\0', '').trim().slice(0, max) : '');

// Ognuno vede le proprie segnalazioni. Solo gli admin, con all=1, le vedono tutte.
export const GET = route(async (request, me) => {
  const p = new URL(request.url).searchParams;
  if (!p.get('all')) {
    const { rows } = await query('SELECT id, at, kind, body, done, reply FROM pt_tickets WHERE user_id = $1 ORDER BY id DESC LIMIT 50', [me.id]);
    return json({ rows: rows.map((r) => ({ ...r, id: Number(r.id) })) });
  }
  if (me.role !== 'admin') return json({ error: 'Non hai i permessi per questa pagina' }, 403);
  const done = { 1: true, 0: false }[p.get('done')] ?? null, before = Number(p.get('before')) || Number.MAX_SAFE_INTEGER;
  const { rows } = await query(`SELECT t.id, t.at, t.kind, t.body, t.done, t.reply, t.agent, u.username, u.role FROM pt_tickets t JOIN pt_users u ON u.id = t.user_id
    WHERE t.id < $1 AND ($2::boolean IS NULL OR t.done = $2) ORDER BY t.id DESC LIMIT 51`, [before, done]);
  return json({ rows: rows.slice(0, 50).map((r) => ({ ...r, id: Number(r.id) })), more: rows.length > 50 });
}, 'user');

export const POST = route(async (request, me) => {
  const b = await readJson(request, 16384), body = text(b?.text, 2000);
  if (!KINDS.includes(b?.kind) || body.length < 5) return json({ error: 'Scegli il tipo e scrivi almeno qualche parola' }, 400);
  if (!(await allowed('f:' + me.id, 10, 60))) return json({ error: 'Hai inviato molte segnalazioni: riprova tra un\'ora' }, 429);
  await query('INSERT INTO pt_tickets (user_id, kind, body, agent) VALUES ($1, $2, $3, $4)', [me.id, b.kind, body, (request.headers.get('user-agent') || '').slice(0, 300)]);
  const { rows } = await query("SELECT id FROM pt_users WHERE role = 'admin' AND active AND id <> $1", [me.id]);
  await Promise.all(rows.map((a) => notify(a.id, originOf(request), { title: 'Nuova segnalazione', body: `Da ${me.username}: ${b.kind}`, url: '/admin.html#tickets', tag: 'segnalazioni' })));
  return json({ ok: true }, 201);
}, 'user');

export const PATCH = route(async (request) => {
  const b = await readJson(request, 16384);
  if (!b || !Number.isSafeInteger(b.id) || typeof b.done !== 'boolean') return json({ error: 'Richiesta non valida' }, 400);
  const reply = b.reply == null ? null : text(b.reply, 2000);
  const { rows: [t] } = await query('UPDATE pt_tickets SET done = $2, reply = COALESCE($3, reply) WHERE id = $1 RETURNING user_id', [b.id, b.done, reply]);
  if (!t) return json({ error: 'Segnalazione non trovata' }, 404);
  if (reply) await notify(t.user_id, originOf(request), { title: 'Risposta alla tua segnalazione', body: 'Tocca per leggerla', url: '/feedback.html', tag: 'segnalazioni' });
  return json({ ok: true });
}, 'admin');
