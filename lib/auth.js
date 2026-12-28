import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from './db.js';

const derive = promisify(scrypt);
const COOKIE = 'pt_session', DAYS = 180, COST = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export const USERNAME = /^[a-z0-9._-]{3,32}$/;
export const cleanName = (v) => String(v ?? '').trim().toLowerCase();
export const okPassword = (v) => typeof v === 'string' && v.length >= 10 && v.length <= 200;
export const newId = () => randomBytes(12).toString('hex');
export const tempPassword = () => randomBytes(9).toString('base64url');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('base64url')}.${(await derive(password, salt, 64, COST)).toString('base64url')}`;
}
// Con un utente inesistente calcola comunque, così il tempo di risposta non rivela chi esiste
export async function verifyPassword(password, stored) {
  const [salt, key] = (stored || `${'A'.repeat(22)}.${'A'.repeat(86)}`).split('.');
  const want = Buffer.from(key, 'base64url'), got = await derive(String(password).slice(0, 200), Buffer.from(salt, 'base64url'), 64, COST);
  return want.length === got.length && timingSafeEqual(want, got) && !!stored;
}

export const configured = () => (process.env.SESSION_SECRET || '').length >= 32;
const sign = (v) => createHmac('sha256', process.env.SESSION_SECRET).update(v).digest();
const cookie = (v, age) => `${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
export const clearCookie = () => cookie('', 0);
export function sessionCookie(user) {
  const v = `${user.id}.${user.ver}.${Date.now() + DAYS * 864e5}`;
  return cookie(`${v}.${sign(v).toString('base64url')}`, DAYS * 86400);
}

// Sessione firmata e non scaduta: [tutto, id, ver, scadenza, firma]
export function session(request) {
  if (!configured()) return null;
  const raw = (request.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
  const m = /^([0-9a-f]{24})\.(\d+)\.(\d{13})\.([\w-]{43})$/.exec(raw || '');
  return m && +m[3] >= Date.now() && timingSafeEqual(Buffer.from(m[4], 'base64url'), sign(`${m[1]}.${m[2]}.${m[3]}`)) ? m : null;
}

// Utente della richiesta, o null. Rilegge il database: disattivare un account o cambiare password vale subito.
export async function currentUser(request) {
  const m = session(request);
  if (!m) return null;
  const { rows } = await query('SELECT u.id, u.username, u.hash, u.role, u.must_change, u.ver, u.lang, t.username AS trainer FROM pt_users u LEFT JOIN pt_users t ON t.id = u.trainer_id WHERE u.id = $1 AND u.ver = $2 AND u.active AND NOT EXISTS (SELECT 1 FROM pt_revoked r WHERE r.id = $3)', [m[1], +m[2], `${m[1]}.${m[3]}`]);
  return rows[0] || null;
}

export const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

// Postgres rifiuta in jsonb il carattere nullo e le emoji tagliate a metà
const safe = (_, v) => (typeof v === 'string' ? v.replaceAll('\0', '').toWellFormed() : v);
// Legge un corpo JSON con limite di dimensione
export async function readJson(request, max) {
  if (!(request.headers.get('content-type') || '').includes('application/json')) return null;
  const text = await request.text();
  if (Buffer.byteLength(text) > max) return null;
  try { const v = JSON.parse(text, safe); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; }
}

// Avvolge una funzione API. need: 'account' accesso, 'user' accesso con password definitiva, oppure il ruolo richiesto
export const route = (fn, need) => async (request) => {
  try {
    const user = need ? await currentUser(request) : null;
    if (need && !user) return json({ error: 'loginRequired' }, 401);
    if (need && need !== 'account' && user.must_change) return json({ error: 'passwordChangeRequired', must: true }, 403);
    if ((need === 'admin' || need === 'trainer') && user.role !== need) return json({ error: 'forbidden' }, 403);
    return await fn(request, user);
  } catch (e) {
    console.error(e);
    return json({ error: 'unavailable' }, 503);
  }
};
