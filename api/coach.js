import { json, readJson, route } from '../lib/auth.js';
import { allowed } from '../lib/db.js';

export const POST = route(async (request, user) => {
  if (!process.env.ANTHROPIC_API_KEY) return json({ error: 'Coach non configurato' }, 501);
  const b = await readJson(request, 400 * 1024);
  if (!b || !Array.isArray(b.messages) || !b.messages.length || b.messages.length > 40) return json({ error: 'Richiesta non valida' }, 400);
  const max = Number(process.env.COACH_DAILY_LIMIT) || 60; // chiamate al giorno per utente
  if (!(await allowed('c:' + user.id, max, 1440))) return json({ error: 'Limite giornaliero del coach raggiunto' }, 429);
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(55000),
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6', max_tokens: 2000, messages: b.messages, tools: Array.isArray(b.tools) ? b.tools.slice(0, 5) : undefined }),
    });
    const d = await r.json();
    if (!r.ok) { console.error('Claude API', r.status, d?.error?.message); return json({ error: 'Il coach non risponde' }, r.status === 429 ? 429 : 502); }
    return json({ content: d.content, stop_reason: d.stop_reason });
  } catch (e) { console.error(e); return json({ error: 'Il coach non risponde' }, 502); }
}, 'user');
