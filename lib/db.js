import pg from 'pg';

let pool, ready;

// Crea le tabelle alla prima richiesta: non servono migrazioni a mano.
const SCHEMA = `
  SELECT pg_advisory_xact_lock(726001);
  CREATE SEQUENCE IF NOT EXISTS pt_rev;
  CREATE TABLE IF NOT EXISTS pt_users (
    id text PRIMARY KEY, username text UNIQUE NOT NULL, hash text NOT NULL,
    role text NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'trainer', 'user')),
    trainer_id text REFERENCES pt_users(id) ON DELETE SET NULL, active boolean NOT NULL DEFAULT true,
    must_change boolean NOT NULL DEFAULT false, ver int NOT NULL DEFAULT 1,
    created timestamptz NOT NULL DEFAULT now(), last_login timestamptz);
  CREATE TABLE IF NOT EXISTS pt_docs (
    user_id text NOT NULL REFERENCES pt_users(id) ON DELETE CASCADE,
    path text NOT NULL, body jsonb NOT NULL, rev bigint NOT NULL, PRIMARY KEY (user_id, path));
  CREATE INDEX IF NOT EXISTS pt_docs_rev ON pt_docs (user_id, rev);
  CREATE INDEX IF NOT EXISTS pt_users_trainer ON pt_users (trainer_id);
  CREATE TABLE IF NOT EXISTS pt_access (
    id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), ok boolean NOT NULL,
    user_id text REFERENCES pt_users(id) ON DELETE CASCADE, ip text NOT NULL, agent text NOT NULL);
  CREATE INDEX IF NOT EXISTS pt_access_at ON pt_access (at);
  CREATE TABLE IF NOT EXISTS pt_limits (key text PRIMARY KEY, n int NOT NULL, until timestamptz NOT NULL);
`;

export async function query(text, values) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL mancante');
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000 });
    pool.on('error', (e) => console.error('connessione persa', e.message));
  }
  ready ||= pool.query(SCHEMA).catch((e) => { ready = null; throw e; });
  await ready;
  return pool.query(text, values);
}

// Conta un tentativo e dice se si è ancora sotto il limite. Il conteggio è atomico.
export async function allowed(key, max, minutes) {
  const { rows } = await query(`
    INSERT INTO pt_limits (key, n, until) VALUES ($1, 1, now() + make_interval(mins => $2))
    ON CONFLICT (key) DO UPDATE SET
      n = CASE WHEN pt_limits.until < now() THEN 1 ELSE pt_limits.n + 1 END,
      until = CASE WHEN pt_limits.until < now() THEN EXCLUDED.until ELSE pt_limits.until END
    RETURNING n`, [key, minutes]);
  return rows[0].n <= max;
}
