const ROLE = { user: 'Utente', trainer: 'Trainer', admin: 'Admin' }, DAY = 864e5, IDLE = 14, FREE = 1024 ** 3;
const ACT = { create: 'Account creato', disable: 'Disattivato', enable: 'Riattivato', rename: 'Nome utente cambiato', reset: 'Nuova password provvisoria', revoke: 'Disconnesso ovunque', role: 'Ruolo cambiato', trainer: 'Trainer assegnato', delete: 'Account eliminato' };
let me, all = [], stats, sort = ['username', 1], picked = new Set();
const options = (s, list, v = '') => { s.replaceChildren(...list.map(([k, t]) => el('option', { value: k, textContent: t }))); s.value = list.some(([k]) => k === v) ? v : list[0][0]; };
const trainers = () => [['', 'Nessuno'], ...all.filter((u) => u.role === 'trainer').map((u) => [u.id, u.username])];
const nameOf = (id) => all.find((u) => u.id === id)?.username || '';
const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;
const when = (t) => (t ? day(t, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'mai');
const dt = (t) => (t ? day(t, { day: 'numeric', month: 'short', year: 'numeric' }) : 'mai');
const idle = (u) => u.active && !u.must_change && Date.now() - Math.max(+new Date(u.last_session || 0), +new Date(u.created)) > IDLE * DAY && u.role === 'user';
const state = (u) => (!u.active ? 'off' : u.must_change ? 'new' : 'on');
const STATE = { on: ['Attivo', 'g'], new: ['Primo accesso da fare', 'y'], off: ['Disattivato', 'r'] };
const tag = ([t, c]) => el('span', { className: 'tag ' + c, textContent: t });
const td = (label, text, cls = 'sm') => { const c = el('td', { className: cls, textContent: text ?? '' }); if (label) c.dataset.l = label; return c; };
const cell = (...kids) => el('td', {}, ...kids);
const table = (t, heads, rows, empty) => t.replaceChildren(el('thead', {}, el('tr', {}, ...heads.map((h) => (typeof h === 'string' ? el('th', { scope: 'col', textContent: h }) : h)))), el('tbody', {}, ...(rows.length ? rows : [el('tr', {}, el('td', { className: 'none', colSpan: heads.length, textContent: empty }))])));

// CSV per Excel italiano. Le celle che inizierebbero una formula vengono neutralizzate.
function csv(name, heads, rows) {
  const c = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + [heads, ...rows].map((r) => r.map(c).join(';')).join('\r\n')], { type: 'text/csv' })), download: `${name}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// La password provvisoria si vede una volta sola
const showTemp = (r) => dialog(r.username, ['Password provvisoria. Copiala ora: non sarà più visibile. Al primo accesso andrà cambiata.', el('p', { className: 'temp', textContent: r.password })],
  [['Copia accesso', 'go', async () => { try { await navigator.clipboard.writeText(`${location.origin}\nUtente: ${r.username}\nPassword provvisoria: ${r.password}`); toast('Copiato'); } catch { showTemp(r); toast('Copia non riuscita: seleziona la password'); } }], ['Chiudi', '', null]]);
const field = (id, label, node) => { node.id = id; node.className = 'in'; return el('p', {}, el('label', { htmlFor: id, textContent: label }), node); };
const patch = async (body, msg) => { const r = await api('/api/users', 'PATCH', body); if (r) { if (msg) toast(typeof msg === 'function' ? msg(r) : msg); await load(); } return r; };
const confirmTo = (title, text, label, fn) => dialog(title, [text], [[label, 'red', fn], ['Annulla', '', null]]);

function create() {
  const name = el('input', { placeholder: 'es. marco.rossi', autocapitalize: 'none', spellcheck: false, autocomplete: 'off' }), role = el('select'), tr = el('select'), w = field('nt', 'Trainer', tr), err = el('p', { className: 'warn', role: 'alert' });
  options(role, Object.entries(ROLE)); options(tr, trainers()); 
  const f = el('form', {}, field('nu', 'Nome utente', name), field('nr', 'Ruolo', role), w, err, el('button', { className: 'btn go', textContent: 'Crea utente' }));
  f.onsubmit = async (e) => {
    e.preventDefault(); const u = name.value.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(u)) { err.textContent = 'Da 3 a 32 caratteri: lettere, numeri, punto, trattino.'; return name.focus(); }
    if (all.some((x) => x.username === u)) { err.textContent = 'Questo nome utente esiste già.'; return name.focus(); }
    f.lastChild.disabled = true; const r = await api('/api/users', 'POST', { username: u, role: role.value, trainer_id: tr.value || null }); f.lastChild.disabled = false;
    if (r) { showTemp(r); load(); }
  };
  dialog('Nuovo utente', [f], [['Annulla', '', null]]); name.focus();
}
function rename(u) {
  const name = el('input', { value: u.username, maxLength: 32, autocapitalize: 'none', spellcheck: false, autocomplete: 'off' }), err = el('p', { className: 'warn', role: 'alert' });
  const f = el('form', {}, field('rn', 'Nuovo nome utente', name), err, el('button', { className: 'btn go', textContent: 'Salva nome' }));
  f.onsubmit = async (e) => {
    e.preventDefault(); const v = name.value.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(v)) { err.textContent = 'Da 3 a 32 caratteri: lettere, numeri, punto, trattino.'; return name.focus(); }
    if (all.some((x) => x.id !== u.id && x.username === v)) { err.textContent = 'Questo nome utente esiste già.'; return name.focus(); }
    f.lastChild.disabled = true; const r = await patch({ id: u.id, username: v }, `Dal prossimo accesso il nome è ${v}`); f.lastChild.disabled = false;
    if (r) { $('dlg').close(); if (u.id === me.id) { me.username = v; $('who').textContent = v; } }
  };
  dialog('Cambia nome utente', ['La password e i dati restano gli stessi.', f], [['Annulla', '', null]]); name.select();
}
const facts = (l) => el('dl', { className: 'facts' }, ...l.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
async function manage(u) {
  const own = u.id === me.id, role = el('select'), tr = el('select'), w = field('mt', 'Trainer', tr), last = el('div', {}, el('p', { className: 'mut', textContent: 'Carico' }));
  options(role, Object.entries(ROLE), u.role); options(tr, trainers().filter(([k]) => k !== u.id), u.trainer_id || '');
  const mine = all.filter((x) => x.trainer_id === u.id);
  const info = facts([['Stato', STATE[state(u)][0]], ['Ruolo', ROLE[u.role]], ['Trainer', nameOf(u.trainer_id) || 'nessuno'], ...(u.role === 'trainer' ? [['Segue', mine.map((x) => x.username).join(', ') || 'nessuno']] : []), ['Allenamenti', String(u.sessions)], ['Ultimo allenamento', dt(u.last_session)], ['Ultimo accesso', when(u.last_login)], ['Notifiche', u.devices ? `attive su ${n(u.devices, 'dispositivo', 'dispositivi')}` : 'non attive'], ['Creato il', dt(u.created)]]);
  const testPush = ['Invia notifica di prova', '', async () => {
    if (!u.devices) return dialog('Notifiche non attive', [`${own ? 'Non le hai' : u.username + ' non le ha'} ancora attivate su nessun telefono. Si attivano dal telefono: all'apertura dell'app, oppure in Coach con "Attiva le notifiche".`], [['Chiudi', '', null]]);
    const r = await api('/api/users', 'PATCH', { id: u.id, test: true }); if (r) { toast(r.sent ? `Inviata a ${n(r.sent, 'dispositivo', 'dispositivi')} su ${r.devices}` : 'Non inviata: il telefono non è più raggiungibile. Va riattivata da lì.'); load(); }
  }];
  dialog(u.username, [info, ...(own ? [w, 'Questo è il tuo account: ruolo e stato può cambiarli solo un altro admin.'] : [field('mr', 'Ruolo', role), w, ...(mine.length ? ['Se cambi ruolo, le persone che segue restano senza trainer.'] : [])])], own ? [testPush, ['Salva trainer', 'go', () => patch({ id: u.id, role: 'admin', trainer_id: tr.value || null }, 'Salvato')], ['Cambia nome utente', '', () => rename(u)], ['Chiudi', '', null]] : [
    ['Salva ruolo e trainer', 'go', () => patch({ id: u.id, role: role.value, trainer_id: tr.value || null }, 'Salvato')],
    testPush, ['Cambia nome utente', '', () => rename(u)],
    ['Nuova password provvisoria', '', () => confirmTo(`Nuova password per ${u.username}?`, 'Quella attuale smette subito di funzionare e viene disconnesso da tutti i dispositivi.', 'Genera password', async () => { const r = await patch({ id: u.id, reset: true }); if (r) showTemp(r); })],
    ['Disconnetti da tutti i dispositivi', '', () => patch({ id: u.id, revoke: true }, `${u.username} dovrà rientrare con la sua password`)],
    [u.active ? 'Disattiva account' : 'Riattiva account', '', () => patch({ id: u.id, active: !u.active }, u.active ? 'Account disattivato' : 'Account riattivato')],
    ['Elimina utente e allenamenti', 'red', () => confirmTo(`Eliminare ${u.username}?`, `${u.sessions === 1 ? 'Il suo allenamento verrà cancellato' : `I suoi ${u.sessions} allenamenti verranno cancellati`} dal database e non si potranno recuperare. Spariscono anche i suoi messaggi. Se vuoi solo bloccare l'accesso, disattiva l'account.`, 'Elimina', async () => { if (await api('/api/users', 'DELETE', { id: u.id })) { toast('Utente eliminato'); load(); } })],
    ['Chiudi', '', null]]);
  $('sb').append(el('h4', { textContent: 'Ultimi accessi' }), last);
  const d = await api('/api/access?user=' + u.id);
  last.replaceChildren(...(d?.rows.length ? d.rows.slice(0, 6).map((r) => el('div', { className: 'it' }, el('small', { textContent: `${when(r.at)}, ${device(r.agent)}` }), tag(r.ok ? ['Entrato', 'g'] : ['Rifiutato', 'r']))) : [el('p', { className: 'mut', textContent: 'Nessun accesso negli ultimi 90 giorni.' })]));
}

// ---- utenti
const FILT = [['', 'Tutti gli stati'], ['on', 'Attivi'], ['new', 'Primo accesso da fare'], ['off', 'Disattivati'], ['idle', `Fermi da ${IDLE} giorni`]];
function shown() {
  const q = $('q').value.trim().toLowerCase(), r = $('fr').value, s = $('fs').value, t = $('ft').value, [k, d] = sort;
  const val = (u) => (k === 'trainer' ? nameOf(u.trainer_id) : k === 'state' ? state(u) : k === 'last_login' ? +new Date(u.last_login || 0) : u[k] ?? 0);
  return all.filter((u) => u.username.includes(q) && (!r || u.role === r) && (!s || (s === 'idle' ? idle(u) : state(u) === s)) && (!t || (t === '-' ? u.role === 'user' && !u.trainer_id : u.trainer_id === t)))
    .sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * d || a.username.localeCompare(b.username); });
}
function draw() {
  const l = shown(), can = l.filter((u) => u.id !== me.id);
  const head = (k, t) => { const h = el('th', { scope: 'col' }, el('button', { textContent: t + (sort[0] === k ? (sort[1] > 0 ? ' ↑' : ' ↓') : ''), onclick: () => { sort = [k, sort[0] === k ? -sort[1] : 1]; draw(); } })); if (sort[0] === k) h.ariaSort = sort[1] > 0 ? 'ascending' : 'descending'; return h; };
  const every = el('input', { type: 'checkbox', ariaLabel: 'Seleziona tutti', checked: can.length > 0 && can.every((u) => picked.has(u.id)), onchange: () => { can.forEach((u) => (every.checked ? picked.add(u.id) : picked.delete(u.id))); draw(); } });
  table($('ut'), [el('th', { className: 'ck' }, every), head('username', 'Nome'), head('state', 'Stato'), head('role', 'Ruolo'), head('trainer', 'Trainer'), head('sessions', 'Allenamenti'), head('last_session', 'Ultimo allenamento'), head('last_login', 'Ultimo accesso')], l.map((u) => {
    const c = el('input', { type: 'checkbox', ariaLabel: 'Seleziona ' + u.username, checked: picked.has(u.id), disabled: u.id === me.id, onchange: () => { c.checked ? picked.add(u.id) : picked.delete(u.id); draw(); } });
    return el('tr', {}, el('td', { className: 'ck' }, c), cell(el('button', { className: 'nm', textContent: u.username, ariaLabel: 'Apri ' + u.username, onclick: () => manage(u) })), cell(tag(STATE[state(u)])),
      td('', ROLE[u.role]), td('Trainer', nameOf(u.trainer_id) || (u.role === 'user' ? 'nessuno' : '')), td('Allenamenti', u.sessions), td('Ultimo allenamento', dt(u.last_session)), td('Ultimo accesso', dt(u.last_login)));
  }), all.length ? 'Nessun utente con questi filtri.' : 'Nessun utente.');
  $('cnt').textContent = l.length === all.length ? n(all.length, 'utente', 'utenti') : `${l.length} di ${n(all.length, 'utente', 'utenti')}`;
  $('bulk').hidden = !picked.size; $('bn').textContent = n(picked.size, 'selezionato', 'selezionati');
}
$('bulk').onclick = (e) => {
  const a = e.target.dataset.b, ids = [...picked], done = () => picked.clear(); if (!a) return;
  if (a === 'no') { done(); return draw(); }
  if (a === 'tr') { const s = el('select'); options(s, trainers()); return dialog(`Trainer per ${n(ids.length, 'utente', 'utenti')}`, [field('bt', 'Trainer', s)], [['Assegna', 'go', () => { const v = s.value || null; done(); return patch({ ids, trainer_id: v }, (r) => n(r.n, 'utente aggiornato', 'utenti aggiornati')); }], ['Annulla', '', null]]); }
  const on = a === 'on', go = () => { done(); return patch({ ids, active: on }, (r) => n(r.n, on ? 'account riattivato' : 'account disattivato', on ? 'account riattivati' : 'account disattivati')); };
  return on ? go() : confirmTo(`Disattivare ${n(ids.length, 'account', 'account')}?`, 'Vengono disconnessi subito. Gli allenamenti restano e puoi riattivarli quando vuoi.', 'Disattiva', go);
};

// ---- panoramica
const goUsers = (s, t = '') => { $('q').value = ''; $('fr').value = ''; $('fs').value = s; $('ft').value = t; tab('users'); };
function home() {
  if (!stats) return;
  const act = all.filter((u) => u.active), seen = act.filter((u) => u.last_login && Date.now() - new Date(u.last_login) < 7 * DAY).length;
  $('kpi').replaceChildren(...[[act.length, `account attivi su ${all.length}`], [seen, 'entrati negli ultimi 7 giorni'], [stats.week, 'allenamenti negli ultimi 7 giorni'], [stats.failed, 'accessi rifiutati nelle ultime 24 ore', stats.failed >= 10]].map(([v, t, w]) => el('div', {}, el('span', { className: 'num' + (w ? ' warn' : ''), textContent: v }), el('small', { textContent: t }))));
  const top = Math.max(1, ...stats.days.map((d) => d.ok + d.ko));
  const bar = (v, c) => { if (!v) return null; const i = el('i', { className: c }); i.style.height = `${(v / top) * 120}px`; return i; };
  $('chart').replaceChildren(el('div', { className: 'dcols', role: 'img', ariaLabel: 'Accessi per giorno: ' + stats.days.map((d) => `${d.day}, ${d.ok} riusciti e ${d.ko} rifiutati`).join('; ') },
    ...stats.days.map((d) => el('div', { className: 'dc', title: `${day(d.day + 'T12:00')}: ${d.ok} riusciti, ${d.ko} rifiutati` }, d.ok + d.ko ? el('b', { textContent: d.ok + d.ko }) : null, bar(d.ko, 'r'), bar(d.ok, 'a'))),
    ...stats.days.map((d, i) => el('small', { textContent: i % 2 ? '' : +d.day.slice(8) }))));
  const li = (t, v, fn) => el('button', { className: 'it', onclick: fn }, el('span', { textContent: t }), el('b', { textContent: v }));
  const c = (f) => all.filter(f).length, fresh = c((u) => state(u) === 'new'), still = c(idle), alone = c((u) => u.active && u.role === 'user' && !u.trainer_id), has = trainers().length > 1;
  const l = [stats.tickets && li('Segnalazioni aperte', stats.tickets, () => { $('td').value = '0'; tab('tickets'); }), stats.failed >= 10 && li('Molti accessi rifiutati oggi', stats.failed, () => { $('ao').value = '0'; tab('access'); }), fresh && li('Non hanno ancora fatto il primo accesso', fresh, () => goUsers('new')), still && li(`Senza allenamenti da ${IDLE} giorni`, still, () => goUsers('idle')), has && alone && li('Utenti senza trainer', alone, () => goUsers('', '-')), act.filter((u) => u.role === 'admin').length < 2 && li('Un solo admin: se perde la password nessuno può reimpostarla', '', () => tab('users')), stats.seed && el('div', { className: 'it' }, el('span', { textContent: 'ADMIN_USER o ADMIN_PASSWORD sono ancora su Vercel: ora puoi toglierle' }))].filter(Boolean);
  $('todo').replaceChildren(...(l.length ? l : [el('p', { className: 'mut', textContent: 'Niente da segnalare.' })]));
  const tr = all.filter((u) => u.role === 'trainer');
  $('load').replaceChildren(...(tr.length ? tr.map((t) => { const p = all.filter((u) => u.trainer_id === t.id); return li(t.username + (t.active ? '' : ' (disattivato)'), `${n(p.length, 'persona', 'persone')}${p.filter(idle).length ? `, ${n(p.filter(idle).length, 'ferma', 'ferme')}` : ''}`, () => goUsers('', t.id)); }) : [el('p', { className: 'mut', textContent: 'Nessun trainer. Crea un utente con ruolo Trainer per assegnargli le persone.' })]));
  const mb = stats.bytes / 1048576, pc = Math.min(100, (stats.bytes / FREE) * 100), m = el('span', { className: 'meter' }, el('i')); m.firstChild.style.width = Math.max(1, pc) + '%';
  $('sys').replaceChildren(el('div', {}, el('dt', { textContent: 'Database' }), el('dd', {}, `${mb.toLocaleString('it-IT', { maximumFractionDigits: 1 })} MB, ${pc.toLocaleString('it-IT', { maximumFractionDigits: 1 })}% di 1 GB del piano gratuito Neon`, m)), el('div', {}, el('dt', { textContent: 'Messaggi con i trainer, ultimi 7 giorni' }), el('dd', { textContent: String(stats.msgs) })));
}

// ---- registri
const device = (a) => /iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) ? 'iPad' : /Android/.test(a) ? 'Android' : /Macintosh/.test(a) ? 'Mac' : /Windows/.test(a) ? 'Windows' : 'altro dispositivo';
const who = (r) => r.username || 'Utente inesistente';
function feed(url, t, more, heads, row, empty) {
  let rows = [], run = 0;
  const get = async (reset) => {
    const mine = ++run; if (reset) rows = [];
    const d = await api(url({ before: rows.at(-1)?.id })); if (!d || mine !== run) return;
    rows.push(...d.rows); table($(t), heads, rows.map(row), empty); $(more).hidden = !d.more;
  };
  $(more).onclick = () => get(); return get;
}
// ---- segnalazioni
let tk = [];
async function tickets(reset) {
  if (reset) tk = [];
  const d = await api('/api/feedback' + qs({ all: 1, done: $('td').value, before: tk.at(-1)?.id })); if (!d) return;
  tk.push(...d.rows); $('tmore').hidden = !d.more;
  $('tl').replaceChildren(...(tk.length ? tk.map((r) => el('div', { className: 'card' }, el('div', { className: 'it' }, el('b', { textContent: r.username }), tag(r.done ? ['Chiusa', 'g'] : ['Aperta', 'y'])), el('small', { textContent: `${r.kind[0].toUpperCase() + r.kind.slice(1)}, ${ROLE[r.role].toLowerCase()}, ${when(r.at)}, ${device(r.agent)}` }), el('p', { className: 'pre', textContent: r.body }), r.reply ? el('p', { className: 'why pre', textContent: 'Risposta: ' + r.reply }) : null,
    el('div', { className: 'tools' }, el('button', { className: 'b', textContent: r.reply ? 'Modifica risposta' : 'Rispondi', onclick: () => answer(r) }), el('button', { className: 'b', textContent: r.done ? 'Riapri' : 'Chiudi', ariaLabel: (r.done ? 'Riapri' : 'Chiudi') + ' la segnalazione di ' + r.username, onclick: () => setT(r, { done: !r.done }) })))) : [el('div', { className: 'card' }, el('p', { className: 'mut', textContent: $('td').value === '0' ? 'Nessuna segnalazione aperta.' : 'Nessuna segnalazione.' }))]));
}
async function setT(r, o) { if (await api('/api/feedback', 'PATCH', { id: r.id, done: r.done, ...o })) { toast('Salvato'); await tickets(true); load(); return true; } return false; }
function answer(r) {
  const t = el('textarea', { rows: 5, maxLength: 2000, value: r.reply || '' }), send = (done) => async () => { const v = t.value.trim(); if (!v || !(await setT(r, { reply: v, done }))) { answer({ ...r, reply: v }); if (!v) toast('Scrivi la risposta'); } };
  dialog(`Rispondi a ${r.username}`, [el('p', { className: 'why pre', textContent: r.body }), field('tr', 'Risposta', t)], [['Invia e chiudi la segnalazione', 'go', send(true)], ['Invia e lascia aperta', '', send(false)], ['Annulla', '', null]]);
}
$('td').onchange = () => tickets(true); $('tmore').onclick = () => tickets();
const qs = (o) => '?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v));
const accUrl = (o) => '/api/access' + qs({ ok: $('ao').value, user: $('au').value, ...o });
const access = feed(accUrl, 'at', 'amore', ['Utente', 'Esito', 'Quando', 'Dispositivo', 'Indirizzo IP'], (r) => el('tr', {}, cell(el('span', { className: 'nm', textContent: who(r) })), cell(tag(r.ok ? ['Entrato', 'g'] : ['Rifiutato', 'r'])), td('', when(r.at)), td('Da', device(r.agent)), td('IP', r.ip)), 'Nessun accesso con questi filtri.');
const audit = feed((o) => '/api/audit' + qs(o), 'gt', 'gmore', ['Account', 'Modifica', 'Dettaglio', 'Fatta da', 'Quando'], (r) => el('tr', {}, cell(el('span', { className: 'nm', textContent: r.target })), cell(tag([ACT[r.action] || r.action, { delete: 'r', disable: 'r', create: 'g', enable: 'g' }[r.action] || ''])), td('', r.detail), td('Da', r.actor), td('', when(r.at))), 'Nessuna modifica registrata finora.');
$('ao').onchange = $('au').onchange = () => access(true);
$('acsv').onclick = async () => { const d = await api(accUrl({ all: 1 })); if (d) csv('accessi', ['Quando', 'Utente', 'Esito', 'Dispositivo', 'IP'], d.rows.map((r) => [when(r.at), who(r), r.ok ? 'Entrato' : 'Rifiutato', device(r.agent), r.ip])); };
$('gcsv').onclick = async () => { const d = await api('/api/audit?all=1'); if (d) csv('modifiche', ['Quando', 'Fatta da', 'Modifica', 'Account', 'Dettaglio'], d.rows.map((r) => [when(r.at), r.actor, ACT[r.action] || r.action, r.target, r.detail])); };
$('ucsv').onclick = () => csv('utenti', ['Nome', 'Stato', 'Ruolo', 'Trainer', 'Allenamenti', 'Ultimo allenamento', 'Ultimo accesso', 'Creato il'], shown().map((u) => [u.username, STATE[state(u)][0], ROLE[u.role], nameOf(u.trainer_id), u.sessions, dt(u.last_session), when(u.last_login), dt(u.created)]));

async function load() {
  const [d, s] = await Promise.all([api('/api/users'), api('/api/stats')]); if (!d) return;
  all = d.users; if (s) stats = s; picked = new Set([...picked].filter((id) => all.some((u) => u.id === id)));
  options($('ft'), [['', 'Tutti i trainer'], ['-', 'Senza trainer'], ...trainers().slice(1)], $('ft').value);
  options($('au'), [['', 'Tutti gli utenti'], ...all.map((u) => [u.id, u.username])], $('au').value);
  const nb = $('nav').querySelector('[data-t=tickets]'); nb.querySelector('.bdg')?.remove(); if (stats?.tickets) nb.append(el('span', { className: 'bdg', textContent: stats.tickets }));
  draw(); home(); if (!$('audit').hidden) audit(true);
}
function tab(t) {
  for (const b of $('nav').children) { if (b.dataset.t === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); $(b.dataset.t).hidden = b.dataset.t !== t; }
  history.replaceState(null, '', '#' + t); scrollTo(0, 0);
  if (t === 'users') draw(); if (t === 'access') access(true); if (t === 'audit') audit(true); if (t === 'tickets') tickets(true);
}
$('nav').onclick = (e) => { const b = e.target.closest('button'); if (b) tab(b.dataset.t); };
$('add').onclick = create; $('q').oninput = $('fr').onchange = $('fs').onchange = $('ft').onchange = draw;
(async () => {
  me = await enter('admin'); if (!me) return; $('who').textContent = me.username;
  options($('fr'), [['', 'Tutti i ruoli'], ...Object.entries(ROLE)]); options($('fs'), FILT); options($('ao'), [['', 'Tutti gli esiti'], ['1', 'Entrati'], ['0', 'Rifiutati']]);
  options($('td'), [['', 'Tutte'], ['0', 'Aperte'], ['1', 'Chiuse']], '0'); $('pbox').append(Push.box()); Push.sync();
  const route = () => { const h = location.hash.slice(1); tab(['home', 'users', 'access', 'audit', 'tickets'].includes(h) ? h : 'home'); };
  await load(); route(); Push.ask('Ti avviso quando arriva una nuova segnalazione.'); addEventListener('hashchange', route);
})();
