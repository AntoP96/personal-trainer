const ROLE = { user: 'Utente', trainer: 'Trainer', admin: 'Admin' };
let me, all = [], last = 0;
const options = (s, list, v) => { s.replaceChildren(...list.map(([k, t]) => el('option', { value: k, textContent: t }))); s.value = v; };
const trainers = () => [['', 'Nessuno'], ...all.filter((u) => u.role === 'trainer').map((u) => [u.id, u.username])];
const nameOf = (id) => all.find((u) => u.id === id)?.username;

// La password provvisoria si vede una volta sola
const showTemp = (r) => dialog(r.username, ['Password provvisoria. Copiala ora: non sarà più visibile. Al primo accesso andrà cambiata.', el('p', { className: 'temp', textContent: r.password })],
  [['Copia accesso', 'go', async () => { try { await navigator.clipboard.writeText(`${location.origin}\nUtente: ${r.username}\nPassword provvisoria: ${r.password}`); toast('Copiato'); } catch { showTemp(r); toast('Copia non riuscita: seleziona la password'); } }], ['Chiudi', '', null]]);

function manage(u, info) {
  const role = el('select', { className: 'in', id: 'mr' }), tr = el('select', { className: 'in', id: 'mt' }), wrap = el('p', {}, el('label', { htmlFor: 'mt', textContent: 'Trainer' }), tr);
  options(role, Object.entries(ROLE), u.role); options(tr, trainers().filter(([k]) => k !== u.id), u.trainer_id || '');
  const show = () => { wrap.hidden = role.value !== 'user'; }; role.onchange = show; show();
  const mine = all.filter((x) => x.trainer_id === u.id).length;
  dialog(u.username, [info, el('p', {}, el('label', { htmlFor: 'mr', textContent: 'Ruolo' }), role), wrap, mine ? `Segue ${mine === 1 ? '1 persona' : mine + ' persone'}. Se cambi ruolo, le associazioni si sciolgono.` : ''].filter(Boolean), [
    ['Salva ruolo e trainer', 'go', async () => { if (await api('/api/users', 'PATCH', { id: u.id, role: role.value, trainer_id: tr.value || null })) { toast('Salvato'); load(); } }],
    ['Nuova password provvisoria', '', async () => { const r = await api('/api/users', 'PATCH', { id: u.id, reset: true }); if (r) { showTemp(r); load(); } }],
    [u.active ? 'Disattiva' : 'Riattiva', '', async () => { if (await api('/api/users', 'PATCH', { id: u.id, active: !u.active })) load(); }],
    ['Elimina utente e allenamenti', 'red', () => dialog(`Eliminare ${u.username}?`, ['I suoi allenamenti verranno cancellati dal database e non si potranno recuperare.'], [['Elimina', 'red', async () => { if (await api('/api/users', 'DELETE', { id: u.id })) { toast('Utente eliminato'); load(); } }], ['Annulla', '', null]])],
    ['Chiudi', '', null]]);
}
function draw() {
  const q = $('q').value.trim().toLowerCase(), l = all.filter((u) => u.username.includes(q));
  $('cnt').textContent = all.length === 1 ? '1 utente' : `${all.length} utenti`; $('q').hidden = all.length < 8;
  $('list').replaceChildren(...l.map((u) => {
    const who = [ROLE[u.role], u.role === 'user' && (u.trainer_id ? 'seguito da ' + nameOf(u.trainer_id) : 'senza trainer'), !u.active ? 'disattivato' : u.must_change && 'primo accesso da fare'].filter(Boolean).join(', ');
    const use = `${u.sessions === 1 ? '1 allenamento' : u.sessions + ' allenamenti'}, ${u.last_login ? 'ultimo accesso ' + day(u.last_login) : 'mai entrato'}`;
    return el('div', { className: 'top err' }, el('span', {}, el('span', { className: 'un' + (u.active ? '' : ' offu'), textContent: u.username }), el('small', { className: 'bl', textContent: who }), el('small', { className: 'bl', textContent: use })),
      u.id !== me.id && el('button', { className: 'lnk', textContent: 'Gestisci', ariaLabel: 'Gestisci ' + u.username, onclick: () => manage(u, `${who}. ${use}.`) }));
  }));
}
async function load() {
  const d = await api('/api/users'); if (!d) return;
  all = d.users; draw(); const v = $('nt').value; options($('nt'), trainers(), trainers().some(([k]) => k === v) ? v : '');
}
const device = (a) => /iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) ? 'iPad' : /Android/.test(a) ? 'Android' : /Macintosh/.test(a) ? 'Mac' : /Windows/.test(a) ? 'Windows' : 'altro dispositivo';
async function log(reset) {
  if (reset) { last = 0; $('log').replaceChildren(); }
  const d = await api('/api/access' + (last ? '?before=' + last : '')); if (!d) return;
  $('log').append(...d.rows.map((r) => el('div', { className: 'top err' }, el('span', {}, el('span', { className: 'un', textContent: r.username || 'Utente inesistente' }), el('small', { className: 'bl', textContent: `${day(r.at, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}, ${device(r.agent)}, ${r.ip}` })), el('span', { className: r.ok ? 'yes' : 'warn', textContent: r.ok ? 'Entrato' : 'Rifiutato' }))));
  if (!$('log').children.length) $('log').append(el('p', { className: 'mut', textContent: 'Nessun accesso registrato.' }));
  last = d.rows.at(-1)?.id || last; $('more').hidden = !d.more;
}
const tab = (a) => { $('users').hidden = a; $('access').hidden = !a; $('t-u').setAttribute('aria-pressed', !a); $('t-a').setAttribute('aria-pressed', a); if (a) log(true); };
$('t-u').onclick = () => tab(false); $('t-a').onclick = () => tab(true); $('more').onclick = () => log(); $('q').oninput = draw;
$('nr').onchange = () => { $('ntw').hidden = $('nr').value !== 'user'; };
$('nf').addEventListener('submit', async (e) => { e.preventDefault(); const r = await api('/api/users', 'POST', { username: $('nu').value, role: $('nr').value, trainer_id: $('nr').value === 'user' ? $('nt').value || null : null }); if (r) { $('nu').value = ''; showTemp(r); load(); } });
(async () => { me = await enter('admin'); if (!me) return; $('who').textContent = me.username; options($('nr'), Object.entries(ROLE), 'user'); load(); })();
