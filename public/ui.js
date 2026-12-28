// Funzioni comuni alle pagine account, admin e trainer. I testi passano sempre da textContent.
const $ = (id) => document.getElementById(id);
let toastTimer;
const toast = (m) => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), 4000); };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null && k !== false)); return n; };
const day = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('it-IT', o);

async function api(url, method = 'GET', body) {
  let r, d;
  try { r = await fetch(url, { method, ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) }); d = await r.json(); } catch { toast('Nessuna connessione'); return null; }
  if (r.status === 401) { localStorage.removeItem('pt-auth'); location.replace('/login.html'); return null; }
  if (r.status === 403 && d.must) { location.replace('/account.html'); return null; }
  if (!r.ok) { toast(d.error || 'Operazione non riuscita'); return null; }
  return d;
}
function dialog(title, content, actions) {
  const d = $('dlg');
  d.replaceChildren(el('div', { className: 'top' }, el('h3', { textContent: title })), el('div', { id: 'sb' }, ...content.map((t) => typeof t === 'string' ? el('p', { textContent: t }) : t),
    ...actions.map(([label, cls, fn]) => el('p', {}, el('button', { className: 'btn ' + cls, textContent: label, onclick: async () => { d.close(); await fn?.(); } })))));
  if (!d.open) d.showModal();
}
// Apre la pagina solo a chi ha il ruolo giusto. Il server ricontrolla ogni richiesta.
async function enter(role) {
  const me = await api('/api/login');
  if (!me) return null;
  if (!me.logged) { localStorage.removeItem('pt-auth'); location.replace('/login.html'); return null; }
  localStorage.setItem('pt-me', JSON.stringify(me));
  if (me.must && role) { location.replace('/account.html'); return null; }
  if (role && me.role !== role) { location.replace('/'); return null; }
  if (!me.must) localStorage.setItem('pt-auth', me.id);
  return me;
}
async function logout() {
  let dirty = 0;
  try { dirty = Object.keys(JSON.parse(localStorage.getItem('pt-v1'))?.dirty || {}).length; } catch { /* nessun dato locale */ }
  if (dirty) return toast('Hai allenamenti non ancora salvati online: apri l\'app con la rete attiva, poi esci.');
  try { const s = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription(); if (s) { await fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: s.endpoint }) }); await s.unsubscribe(); } } catch { /* nessuna notifica attiva */ }
  if (await api('/api/login', 'DELETE')) { for (const k of ['pt-auth', 'pt-v1', 'pt-me']) localStorage.removeItem(k); location.replace('/login.html'); }
}
$('out')?.addEventListener('click', logout);
