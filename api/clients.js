import { json, route } from '../lib/auth.js';
import { query } from '../lib/db.js';

// Il trainer legge solo le persone associate a lui: il controllo sta nella query, non nella pagina.
export const GET = route(async (request, me) => {
  const id = new URL(request.url).searchParams.get('id');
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
    UNION ALL (SELECT path, body FROM pt_docs WHERE user_id = $1 AND (path = 'profile' OR path LIKE 'lists/body/%') AND NOT body ? 'del' LIMIT 500)`, [c.id]);
  const pick = (p) => rows.filter((r) => r.path.startsWith(p)).map((r) => r.body);
  return json({ id: c.id, username: c.username, profile: pick('profile')[0] ?? null, sessions: pick('lists/sessions/'), body: pick('lists/body/') });
}, 'trainer');
