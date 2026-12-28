import { USERNAME, cleanName, hashPassword, json, newId, readJson, route, tempPassword } from '../lib/auth.js';
import { query, tx } from '../lib/db.js';
import { notify, originOf } from '../lib/push.js';

const ROLES = ['admin', 'trainer', 'user'], LABEL = { admin: 'Admin', trainer: 'Trainer', user: 'Utente' };
const okTrainer = async (q, id) => id === null || (typeof id === 'string' && (await q("SELECT 1 FROM pt_users WHERE id = $1 AND role = 'trainer'", [id])).rowCount === 1);
const nameOf = async (q, id) => (id ? (await q('SELECT username FROM pt_users WHERE id = $1', [id])).rows[0]?.username : null) || 'nessuno';
const bad = (error, status = 400) => json({ error }, status);
// Ogni modifica finisce nel registro, nella stessa transazione: o entrambe o nessuna.
const audit = (q, admin, action, target, detail = '') => q('INSERT INTO pt_audit (actor, action, target, detail) VALUES ($1, $2, $3, $4)', [admin.username, action, target, detail]);

// Gestione utenti, solo per l'admin. Mostra quanti allenamenti ha ciascuno e quando, non il contenuto.
export const GET = route(async () => {
  const { rows } = await query(`SELECT u.id, u.username, u.role, u.trainer_id, u.active, u.must_change, u.last_login, u.created,
      COALESCE(s.n, 0) AS sessions, s.last AS last_session,
      (SELECT count(*)::int FROM pt_push p WHERE p.user_id = u.id) AS devices
    FROM pt_users u LEFT JOIN (SELECT user_id, count(*)::int AS n,
        max(CASE WHEN body->'done' = 'true'::jsonb AND jsonb_typeof(body->'start') = 'number' THEN (body->>'start')::numeric END)::float8 AS last
      FROM pt_docs WHERE path LIKE 'lists/sessions/%' AND NOT body ? 'del' GROUP BY user_id) s ON s.user_id = u.id
    ORDER BY u.username`);
  return json({ users: rows });
}, 'admin');

export const POST = route(async (request, admin) => {
  const b = await readJson(request, 4096), name = cleanName(b?.username), role = b?.role ?? 'user', trainer = b?.trainer_id ?? null;
  if (!USERNAME.test(name)) return bad('Nome utente: da 3 a 32 caratteri, solo lettere, numeri, punto, trattino');
  if (!ROLES.includes(role) || !(await okTrainer(query, trainer))) return bad('Ruolo o trainer non valido');
  const password = tempPassword(), hash = await hashPassword(password);
  const made = await tx(async (q) => {
    const { rowCount } = await q('INSERT INTO pt_users (id, username, hash, role, trainer_id, must_change) VALUES ($1, $2, $3, $4, $5, true) ON CONFLICT (username) DO NOTHING', [newId(), name, hash, role, trainer]);
    if (rowCount) await audit(q, admin, 'create', name, `ruolo ${LABEL[role]}${trainer ? ', trainer ' + (await nameOf(q, trainer)) : ''}`);
    return rowCount;
  });
  return made ? json({ username: name, password }, 201) : bad('Questo nome utente esiste già', 409);
}, 'admin');

export const PATCH = route(async (request, admin) => {
  const b = await readJson(request, 16384);
  const ids = Array.isArray(b?.ids) ? [...new Set(b.ids)] : [b?.id];
  if (!b || !ids.length || ids.length > 200 || !ids.every((x) => typeof x === 'string')) return bad('Richiesta non valida');
  const many = Array.isArray(b.ids);
  // Notifica di prova: dice quanti dispositivi l'hanno accettata
  if (!many && b.test === true) {
    const { rows: [d] } = await query('SELECT count(*)::int AS n FROM pt_push p JOIN pt_users u ON u.id = p.user_id AND u.active WHERE p.user_id = $1', [b.id]);
    const sent = d.n ? await notify(b.id, originOf(request), { title: 'Notifica di prova', body: `Inviata da ${admin.username}. Se la leggi, funziona tutto.`, url: '/', tag: 'prova' }) : 0;
    return json({ ok: true, devices: d.n, sent });
  }
  // Cambia il nome con cui si accede. Password, dati e sessioni aperte restano gli stessi.
  if (!many && 'username' in b) {
    const name = cleanName(b.username);
    if (!USERNAME.test(name)) return bad('Nome utente: da 3 a 32 caratteri, solo lettere, numeri, punto, trattino');
    try {
      const r = await tx(async (q) => {
        const { rows: [old] } = await q('SELECT username FROM pt_users WHERE id = $1 FOR UPDATE', [b.id]);
        if (!old || old.username === name) return old;
        await q('UPDATE pt_users SET username = $2 WHERE id = $1', [b.id, name]);
        await audit(q, { username: b.id === admin.id ? name : admin.username }, 'rename', name, `prima ${old.username}`);
        return old;
      });
      return r ? json({ ok: true, username: name }) : bad('Utente non trovato', 404);
    } catch (e) { if (e.code === '23505') return bad('Questo nome utente esiste già', 409); throw e; }
  }
  // Sul proprio account l'admin può cambiare solo nome e trainer
  const own = !many && b.role === 'admin' && !('active' in b || 'reset' in b || 'revoke' in b);
  if (ids.includes(admin.id) && !own) return bad('Del tuo account puoi cambiare solo nome e trainer');

  if (typeof b.active === 'boolean') {
    const n = await tx(async (q) => {
      const { rows } = await q('UPDATE pt_users SET active = $2, ver = ver + 1 WHERE id = ANY($1) AND active <> $2 RETURNING username', [ids, b.active]);
      if (!b.active) await q('DELETE FROM pt_push WHERE user_id = ANY($1)', [ids]);
      for (const r of rows) await audit(q, admin, b.active ? 'enable' : 'disable', r.username);
      return rows.length;
    });
    return json({ ok: true, n });
  }
  // Assegna lo stesso trainer a più persone. Nessuno può seguire sé stesso.
  if (many && 'trainer_id' in b) {
    if (!(await okTrainer(query, b.trainer_id))) return bad('Trainer non valido');
    const n = await tx(async (q) => {
      const to = await nameOf(q, b.trainer_id);
      const { rows } = await q("UPDATE pt_users SET trainer_id = $2 WHERE id = ANY($1) AND id IS DISTINCT FROM $2 AND trainer_id IS DISTINCT FROM $2 RETURNING username", [ids, b.trainer_id]);
      for (const r of rows) await audit(q, admin, 'trainer', r.username, to);
      return rows.length;
    });
    return json({ ok: true, n });
  }
  if (many) return bad('Richiesta non valida');

  if (b.reset === true) {
    const password = tempPassword(), hash = await hashPassword(password);
    const u = await tx(async (q) => {
      const { rows: [r] } = await q('UPDATE pt_users SET hash = $2, ver = ver + 1, must_change = true WHERE id = $1 RETURNING username', [b.id, hash]);
      await q('DELETE FROM pt_push WHERE user_id = $1', [b.id]);
      if (r) await audit(q, admin, 'reset', r.username);
      return r;
    });
    return u ? json({ username: u.username, password }) : bad('Utente non trovato', 404);
  }
  // Chiude le sessioni aperte su tutti i dispositivi, la password resta la stessa
  if (b.revoke === true) {
    const u = await tx(async (q) => {
      const { rows: [r] } = await q('UPDATE pt_users SET ver = ver + 1 WHERE id = $1 RETURNING username', [b.id]);
      await q('DELETE FROM pt_push WHERE user_id = $1', [b.id]);
      if (r) await audit(q, admin, 'revoke', r.username);
      return r;
    });
    return u ? json({ ok: true }) : bad('Utente non trovato', 404);
  }
  if (ROLES.includes(b.role)) {
    const trainer = b.trainer_id ?? null;
    if (trainer === b.id || !(await okTrainer(query, trainer))) return bad('Trainer non valido');
    const u = await tx(async (q) => {
      const { rows: [old] } = await q('SELECT username, role, trainer_id FROM pt_users WHERE id = $1 FOR UPDATE', [b.id]);
      if (!old) return null;
      await q('UPDATE pt_users SET role = $2, trainer_id = $3 WHERE id = $1', [b.id, b.role, trainer]);
      // Chi smette di essere trainer perde anche le persone associate
      if (b.role !== 'trainer') await q('UPDATE pt_users SET trainer_id = NULL WHERE trainer_id = $1', [b.id]);
      if (old.role !== b.role) await audit(q, admin, 'role', old.username, `da ${LABEL[old.role]} a ${LABEL[b.role]}`);
      if (old.trainer_id !== trainer) await audit(q, admin, 'trainer', old.username, await nameOf(q, trainer));
      return old;
    });
    return u ? json({ ok: true }) : bad('Utente non trovato', 404);
  }
  return bad('Richiesta non valida');
}, 'admin');

export const DELETE = route(async (request, admin) => {
  const b = await readJson(request, 4096);
  if (!b || typeof b.id !== 'string' || b.id === admin.id) return bad('Non puoi eliminare questo account');
  await tx(async (q) => {
    const { rows: [u] } = await q('DELETE FROM pt_users WHERE id = $1 RETURNING username, role', [b.id]); // elimina anche i suoi allenamenti e accessi
    if (u) await audit(q, admin, 'delete', u.username, `ruolo ${LABEL[u.role]}`);
  });
  return json({ ok: true });
}, 'admin');
