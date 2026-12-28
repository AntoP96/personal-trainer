import { json, route } from '../lib/auth.js';
import { query } from '../lib/db.js';

// Numeri della panoramica admin: conteggi, mai il contenuto degli allenamenti.
export const GET = route(async () => {
  const [days, one] = await Promise.all([
    query(`SELECT to_char(g, 'YYYY-MM-DD') AS day, count(a.id) FILTER (WHERE a.ok)::int AS ok, count(a.id) FILTER (WHERE NOT a.ok)::int AS ko
      FROM generate_series((now() AT TIME ZONE 'Europe/Rome')::date - 13, (now() AT TIME ZONE 'Europe/Rome')::date, interval '1 day') g
      LEFT JOIN pt_access a ON (a.at AT TIME ZONE 'Europe/Rome')::date = g::date GROUP BY g ORDER BY g`),
    query(`SELECT pg_database_size(current_database())::float8 AS bytes,
      (SELECT count(*)::int FROM pt_tickets WHERE NOT done) AS tickets,
      (SELECT count(*)::int FROM pt_msgs WHERE at > now() - interval '7 days') AS msgs,
      (SELECT count(*)::int FROM pt_access WHERE NOT ok AND at > now() - interval '1 day') AS failed,
      (SELECT count(*)::int FROM pt_docs WHERE path LIKE 'lists/sessions/%' AND body->'done' = 'true'::jsonb AND jsonb_typeof(body->'start') = 'number'
        AND (body->>'start')::numeric > extract(epoch FROM now() - interval '7 days') * 1000) AS week`),
  ]);
  return json({ days: days.rows, ...one.rows[0], seed: !!(process.env.ADMIN_USER || process.env.ADMIN_PASSWORD) });
}, 'admin');
