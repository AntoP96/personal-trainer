const $ = (id) => document.getElementById(id);
let me, tt;
const toast = (m) => { $('toast').textContent = m; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 4000); };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
async function api(url, method = 'GET', body) {
  let r, d;
  try { r = await fetch(url, { method, ...(body ? { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) }); d = await r.json(); } catch { toast('Nessuna connessione'); return null; }
  if (r.status === 401) { localStorage.removeItem('pt-auth'); location.replace('/login.html'); return null; }
  if (!r.ok) { toast(d.error || 'Operazione non riuscita'); return null; }
  return d;
}
function dialog(title, text, actions) {
  const d = $('dlg');
  d.replaceChildren(el('div', { className: 'top' }, el('h3', { textContent: title })), el('div', { id: 'sb' }, ...text.map((t) => typeof t === 'string' ? el('p', { textContent: t }) : t),
    ...actions.map(([label, cls, fn]) => el('p', {}, el('button', { className: 'btn ' + cls, textContent: label, onclick: async () => { d.close(); await fn?.(); } })))));
  if (!d.open) d.showModal();
}
// La password provvisoria si vede una volta sola
const showTemp = (r) => dialog(r.username, ['Password provvisoria. Copiala ora: non sarà più visibile. Al primo accesso la persona dovrà cambiarla.', el('p', { className: 'temp', textContent: r.password })],
  [['Copia accesso', 'go', async () => { try { await navigator.clipboard.writeText(`${location.origin}\nUtente: ${r.username}\nPassword provvisoria: ${r.password}`); toast('Copiato'); } catch { showTemp(r); toast('Copia non riuscita: seleziona la password'); } }], ['Chiudi', '', null]]);
async function users() {
  const d = await api('/api/users'); if (!d) return;
  $('list').replaceChildren(...d.users.map((u) => {
    const info = [u.admin ? 'amministratore' : !u.active ? 'disattivato' : u.must_change ? 'primo accesso da fare' : 'attivo', `${u.sessions} allenamenti`, u.last_login ? 'ultimo accesso ' + new Date(u.last_login).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }) : 'mai entrato'].join(', ');
    const row = el('div', { className: 'top err' }, el('span', {}, el('span', { className: 'un', textContent: u.username }), el('small', { textContent: info })));
    if (u.id !== me.id) row.append(el('button', { className: 'lnk', textContent: 'Gestisci', ariaLabel: 'Gestisci ' + u.username, onclick: () => dialog(u.username, [info], [
      ['Nuova password provvisoria', '', async () => { const r = await api('/api/users', 'PATCH', { id: u.id, reset: true }); if (r) { showTemp(r); users(); } }],
      [u.active ? 'Disattiva' : 'Riattiva', '', async () => { if (await api('/api/users', 'PATCH', { id: u.id, active: !u.active })) users(); }],
      ['Elimina utente e allenamenti', 'red', () => dialog('Eliminare ' + u.username + '?', ['I suoi allenamenti verranno cancellati dal database e non si potranno recuperare.'], [['Elimina', 'red', async () => { if (await api('/api/users', 'DELETE', { id: u.id })) { toast('Utente eliminato'); users(); } }], ['Annulla', '', null]])],
      ['Chiudi', '', null]]) }));
    return row;
  }));
}
$('pf').addEventListener('submit', async (e) => { e.preventDefault(); if (await api('/api/password', 'POST', { old: $('old').value, next: $('new1').value })) { localStorage.setItem('pt-auth', me.id); if (me.must) return location.replace('/'); e.target.reset(); toast('Password cambiata. Gli altri dispositivi dovranno rientrare.'); } });
$('nf').addEventListener('submit', async (e) => { e.preventDefault(); const r = await api('/api/users', 'POST', { username: $('nu').value }); if (r) { e.target.reset(); showTemp(r); users(); } });
(async () => {
  me = await api('/api/login'); if (!me) return;
  if (!me.logged) { localStorage.removeItem('pt-auth'); return location.replace('/login.html'); }
  $('who').textContent = me.username + (me.admin ? ', amministratore' : ''); $('un').value = me.username;
  $('pw').hidden = false; $('must').hidden = !me.must; $('back').hidden = me.must; $('ad').hidden = !me.admin || me.must;
  if (me.admin && !me.must) users();
})();
