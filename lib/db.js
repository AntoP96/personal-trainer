import pg from 'pg';

let pool, ready;

// Crea le tabelle alla prima richiesta: non servono migrazioni a mano. Se modifichi SCHEMA aumenta VERSION, altrimenti non viene eseguito.
const VERSION = 2;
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
  ALTER TABLE pt_docs ADD COLUMN IF NOT EXISTS at timestamptz NOT NULL DEFAULT now();
  CREATE INDEX IF NOT EXISTS pt_docs_rev ON pt_docs (user_id, rev);
  CREATE INDEX IF NOT EXISTS pt_users_trainer ON pt_users (trainer_id);
  CREATE TABLE IF NOT EXISTS pt_access (
    id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), ok boolean NOT NULL,
    user_id text REFERENCES pt_users(id) ON DELETE CASCADE, ip text NOT NULL, agent text NOT NULL);
  CREATE INDEX IF NOT EXISTS pt_access_at ON pt_access (at);
  CREATE TABLE IF NOT EXISTS pt_audit (
    id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), actor text NOT NULL,
    action text NOT NULL, target text NOT NULL, detail text NOT NULL DEFAULT '');
  CREATE TABLE IF NOT EXISTS pt_msgs (
    id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(),
    client_id text NOT NULL REFERENCES pt_users(id) ON DELETE CASCADE, trainer_id text NOT NULL REFERENCES pt_users(id) ON DELETE CASCADE,
    from_trainer boolean NOT NULL, body text NOT NULL, seen boolean NOT NULL DEFAULT false, key text NOT NULL,
    UNIQUE (client_id, trainer_id, from_trainer, key));
  CREATE INDEX IF NOT EXISTS pt_msgs_thread ON pt_msgs (client_id, trainer_id, id);
  CREATE INDEX IF NOT EXISTS pt_msgs_at ON pt_msgs (at);
  CREATE INDEX IF NOT EXISTS pt_msgs_new ON pt_msgs (trainer_id) WHERE NOT seen;
  CREATE TABLE IF NOT EXISTS pt_config (key text PRIMARY KEY, value jsonb NOT NULL);
  CREATE TABLE IF NOT EXISTS pt_push (
    endpoint text PRIMARY KEY, user_id text NOT NULL REFERENCES pt_users(id) ON DELETE CASCADE,
    p256dh text NOT NULL, auth text NOT NULL, created timestamptz NOT NULL DEFAULT now());
  CREATE INDEX IF NOT EXISTS pt_push_user ON pt_push (user_id);
  CREATE TABLE IF NOT EXISTS pt_tickets (
    id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), user_id text NOT NULL REFERENCES pt_users(id) ON DELETE CASCADE,
    kind text NOT NULL, body text NOT NULL, agent text NOT NULL, done boolean NOT NULL DEFAULT false, reply text);
  CREATE TABLE IF NOT EXISTS pt_limits (key text PRIMARY KEY, n int NOT NULL, until timestamptz NOT NULL);
  ALTER TABLE pt_users ADD COLUMN IF NOT EXISTS temp_until timestamptz;
  ALTER TABLE pt_users ADD COLUMN IF NOT EXISTS lang text;
  CREATE TABLE IF NOT EXISTS pt_revoked (id text PRIMARY KEY, until timestamptz NOT NULL);
  INSERT INTO pt_config (key, value) VALUES ('schema', '${VERSION}') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
`;
// ALTER TABLE blocca le tabelle anche quando non cambia nulla: si esegue solo se serve
async function migrate() {
  const { rows } = await pool.query("SELECT value FROM pt_config WHERE key = 'schema'").catch((e) => { if (e.code === '42P01') return { rows: [] }; throw e; });
  if (!(rows[0]?.value >= VERSION)) await pool.query(SCHEMA);
}

async function db() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL mancante');
  if (!pool) {
    pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 8000 });
    pool.on('error', (e) => console.error('connessione persa', e.message));
  }
  ready ||= migrate().catch((e) => { ready = null; throw e; });
  await ready;
  return pool;
}
export const query = async (text, values) => (await db()).query(text, values);

// Più comandi insieme: riescono tutti o nessuno.
export async function tx(fn) {
  const c = await (await db()).connect();
  try { await c.query('BEGIN'); const r = await fn((t, v) => c.query(t, v)); await c.query('COMMIT'); return r; }
  catch (e) { await c.query('ROLLBACK').catch(() => {}); throw e; } finally { c.release(); }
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
