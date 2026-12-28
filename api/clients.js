import { json, readJson, route } from '../lib/auth.js';
import { query } from '../lib/db.js';
import { notify, originOf } from '../lib/push.js';

// Il trainer legge solo le persone associate a lui: il controllo sta nella query, non nella pagina.
export const GET = route(async (request, me) => {
  const params = new URL(request.url).searchParams, id = params.get('id'), live = params.get('live');
  // Sedute in corso adesso: iniziate da meno di 6 ore, non concluse e con un salvataggio recente
  if (live) {
    const { rows } = await query(`SELECT DISTINCT ON (u.username) u.id, u.username, d.body, extract(epoch FROM now() - d.at)::float8 AS ago FROM pt_users u JOIN pt_docs d ON d.user_id = u.id
      WHERE u.trainer_id = $1 AND u.active AND ($2 = 'all' OR u.id = $2) AND d.path LIKE 'lists/sessions/%' AND d.body->'done' = 'false'::jsonb AND d.at > now() - interval '2 hours'
        AND jsonb_typeof(d.body->'start') = 'number' AND (d.body->>'start')::numeric > extract(epoch FROM now() - interval '6 hours') * 1000 ORDER BY u.username, d.at DESC`, [me.id, live]);
    return json({ live: rows.map((r) => ({ id: r.id, username: r.username, ago: r.ago, session: r.body })) });
  }
  if (!id) {
    const { rows } = await query(`SELECT u.id, u.username, u.last_login, p.body AS profile,
      COALESCE((SELECT jsonb_agg(jsonb_build_object('start', d.body->'start', 'pain', jsonb_path_exists(d.body, '$.items[*] ? (@.pain == true)')))
        FROM pt_docs d WHERE d.user_id = u.id AND d.path LIKE 'lists/sessions/%' AND d.body->'done' = 'true'::jsonb
        AND jsonb_typeof(d.body->'start') = 'number' AND (d.body->>'start')::numeric > extract(epoch FROM now() - interval '60 days') * 1000), '[]') AS sessions
      FROM pt_users u LEFT JOIN pt_docs p ON p.user_id = u.id AND p.path = 'profile'
      WHERE u.trainer_id = $1 AND u.active ORDER BY u.username`, [me.id]);
    return json({ clients: rows.map((r) => ({ id: r.id, username: r.username, last_login: r.last_login, days: r.profile?.days ?? null, goal: r.profile?.goal ?? null, sessions: r.sessions })) });
  }
  const { rows: [c] } = await query('SELECT id, username FROM pt_users WHERE id = $1 AND trainer_id = $2 AND active', [id, me.id]);
  if (!c) return json({ error: 'Persona non trovata' }, 404);
  const { rows } = await query(`(SELECT path, body FROM pt_docs WHERE user_id = $1 AND path LIKE 'lists/sessions/%' AND body->'done' = 'true'::jsonb ORDER BY body->'start' DESC LIMIT 200)
    UNION ALL (SELECT path, body FROM pt_docs WHERE user_id = $1 AND (path IN ('profile', 'program') OR path LIKE 'lists/body/%') AND NOT body ? 'del' LIMIT 500)`, [c.id]);
  const pick = (p) => rows.filter((r) => r.path.startsWith(p)).map((r) => r.body);
  return json({ id: c.id, username: c.username, profile: pick('profile')[0] ?? null, program: pick('program')[0] ?? null, sessions: pick('lists/sessions/'), body: pick('lists/body/') });
}, 'trainer');

// Controlla la scheda e tiene solo i campi previsti. L'app scarta poi gli esercizi che non conosce.
function clean(p) {
  const num = (v, min, max) => (typeof v === 'number' && isFinite(v) && v >= min && v <= max ? Math.round(v * 100) / 100 : NaN), int = (v, a, b) => Math.round(num(v, a, b));
  const id = (v) => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v), str = (v, n) => (typeof v === 'string' ? v.replaceAll('\0', '').trim().slice(0, n) : '');
  if (!p || typeof p !== 'object' || !Array.isArray(p.days) || p.days.length > 7 || !Array.isArray(p.off) || p.off.length > 100 || !p.off.every(id)) return null;
  const days = [];
  for (const d of p.days) {
    if (!d || !id(d.id) || !Array.isArray(d.items) || !d.items.length || d.items.length > 20) return null;
    const items = [];
    for (const i of d.items) {
      if (!i || !id(i.ex)) return null;
      const x = { ex: i.ex, sets: int(i.sets, 1, 10), lo: int(i.lo, 1, 600), hi: int(i.hi, 1, 600), rest: int(i.rest, 0, 600), w: i.w == null ? null : num(i.w, 0, 999), note: str(i.note, 300), ...(id(i.ss) ? { ss: i.ss } : {}) };
      if ([x.sets, x.lo, x.hi, x.rest, x.w ?? 0].some(Number.isNaN) || x.lo > x.hi) return null;
      items.push(x);
    }
    if (new Set(items.map((i) => i.ex)).size !== items.length) return null;
    days.push({ id: d.id, name: str(d.name, 40) || 'Allenamento', items });
  }
  if (new Set(days.map((d) => d.id)).size !== days.length) return null;
  return { note: str(p.note, 600), off: [...new Set(p.off)], days };
}
const save = (id, body, me) => query(`INSERT INTO pt_docs (user_id, path, body, rev) SELECT id, 'program', $2, nextval('pt_rev') FROM pt_users WHERE id = $1 AND trainer_id = $3 AND active
  ON CONFLICT (user_id, path) DO UPDATE SET body = EXCLUDED.body, rev = EXCLUDED.rev`, [id, JSON.stringify(body), me.id]);

// Scheda della persona: la scrive solo il suo trainer. La persona la riceve ma non può modificarla.
export const PUT = route(async (request, me) => {
  const b = await readJson(request, 128 * 1024), p = clean(b?.program);
  if (typeof b?.id !== 'string' || !p) return json({ error: 'Scheda non valida: controlla serie, ripetizioni e recuperi' }, 400);
  const program = { ...p, by: me.username, at: Date.now() };
  if (!(await save(b.id, program, me)).rowCount) return json({ error: 'Persona non trovata' }, 404);
  await notify(b.id, originOf(request), { title: me.username, body: 'Ha aggiornato la tua scheda', url: '/', tag: 'scheda' });
  return json({ ok: true, program });
}, 'trainer');

export const DELETE = route(async (request, me) => {
  const b = await readJson(request, 4096);
  if (typeof b?.id !== 'string' || !(await save(b.id, { del: Date.now() }, me)).rowCount) return json({ error: 'Persona non trovata' }, 404);
  return json({ ok: true });
}, 'trainer');
