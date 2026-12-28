const ROLE = txEnum('Role', ['user', 'trainer', 'admin']), DAY = 864e5, IDLE = 14, FREE = 1024 ** 3;
const ACT = txEnum('AuditAction', ['create', 'disable', 'enable', 'rename', 'reset', 'revoke', 'role', 'trainer', 'delete']);
let me, all = [], stats, sort = ['username', 1], picked = new Set();
const options = (s, list, v = '') => { s.replaceChildren(...list.map(([k, t]) => el('option', { value: k, textContent: t }))); s.value = list.some(([k]) => k === v) ? v : list[0][0]; };
const trainers = () => [['', tx('shared.none')], ...all.filter((u) => u.role === 'trainer').map((u) => [u.id, u.username])];
const nameOf = (id) => all.find((u) => u.id === id)?.username || '';
const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;
const when = (t) => (t ? day(t, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : tx('pages.admin.never'));
const dt = (t) => (t ? day(t, { day: 'numeric', month: 'short', year: 'numeric' }) : tx('pages.admin.never'));
const idle = (u) => u.active && !u.must_change && Date.now() - Math.max(+new Date(u.last_session || 0), +new Date(u.created)) > IDLE * DAY && u.role === 'user';
// Il dettaglio è salvato in italiano dal server: qui diventa la lingua di chi legge
const detailTxt = (s) => {
  let m; const role = (r) => ROLE[{ Utente: 'user', Trainer: 'trainer', Admin: 'admin' }[r]] || r;
  if ((m = /^ruolo (\w+)(?:, trainer (.+))?$/.exec(s))) return m[2] ? tx('pages.admin.roleTrainer', { role: role(m[1]), trainer: m[2] }) : tx('pages.admin.role', { role: role(m[1]) });
  if ((m = /^prima (.+)$/.exec(s))) return tx('pages.admin.previously', { name: m[1] });
  if ((m = /^da (\S+) a (\S+)$/.exec(s))) return tx('pages.admin.fromTo', { from: role(m[1]), to: role(m[2]) });
  return s === 'nessuno' ? tx('pages.admin.none') : s;
};
const state = (u) => (!u.active ? 'off' : u.must_change ? 'new' : 'on');
const STATE = { on: [tx('pages.admin.active'), 'g'], new: [tx('pages.admin.firstSignInPending'), 'y'], off: [tx('pages.admin.deactivated'), 'r'] };
const tag = ([t, c]) => el('span', { className: 'tag ' + c, textContent: t });
const td = (label, text, cls = 'sm') => { const c = el('td', { className: cls, textContent: text ?? '' }); if (label) c.dataset.l = label; return c; };
const cell = (...kids) => el('td', {}, ...kids);
const table = (t, heads, rows, empty) => t.replaceChildren(el('thead', {}, el('tr', {}, ...heads.map((h) => (typeof h === 'string' ? el('th', { scope: 'col', textContent: h }) : h)))), el('tbody', {}, ...(rows.length ? rows : [el('tr', {}, el('td', { className: 'none', colSpan: heads.length, textContent: empty }))])));

// CSV per Excel. Le celle che inizierebbero una formula vengono neutralizzate.
function csv(name, heads, rows) {
  const c = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + [heads, ...rows].map((r) => r.map(c).join(CSVSEP)).join('\r\n')], { type: 'text/csv' })), download: `${name}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// La password provvisoria si vede una volta sola
const showTemp = (r) => dialog(r.username, [tx('pages.admin.temporaryPasswordCopyItNow'), el('p', { className: 'temp', textContent: r.password })],
  [[tx('pages.admin.copySignInDetails'), 'go', async () => { try { await navigator.clipboard.writeText([location.origin, tx('pages.admin.user', { name: r.username }), tx('pages.admin.temporaryPassword', { password: r.password })].join('\n')); toast(tx('pages.admin.copied')); } catch { showTemp(r); toast(tx('pages.admin.copyFailedSelectThePassword')); } }], [tx('shared.close'), '', null]]);
const field = (id, label, node) => { node.id = id; node.className = 'in'; return el('p', {}, el('label', { htmlFor: id, textContent: label }), node); };
const patch = async (body, msg) => { const r = await api('/api/users', 'PATCH', body); if (r) { if (msg) toast(typeof msg === 'function' ? msg(r) : msg); await load(); } return r; };
const confirmTo = (title, text, label, fn) => dialog(title, [text], [[label, 'red', fn], [tx('shared.cancel'), '', null]]);

function create() {
  const name = el('input', { placeholder: tx('pages.admin.eGJohnSmith'), autocapitalize: 'none', spellcheck: false, autocomplete: 'off' }), role = el('select'), tr = el('select'), w = field('nt', tx('shared.trainer'), tr), err = el('p', { className: 'warn', role: 'alert' });
  options(role, Object.entries(ROLE)); options(tr, trainers()); 
  const f = el('form', {}, field('nu', tx('pages.admin.username'), name), field('nr', tx('pages.admin.role2'), role), w, err, el('button', { className: 'btn go', textContent: tx('pages.admin.createUser') }));
  f.onsubmit = async (e) => {
    e.preventDefault(); const u = name.value.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(u)) { err.textContent = tx('pages.admin.n3To32CharactersLetters'); return name.focus(); }
    if (all.some((x) => x.username === u)) { err.textContent = tx('pages.admin.thisUsernameAlreadyExists'); return name.focus(); }
    f.lastChild.disabled = true; const r = await api('/api/users', 'POST', { username: u, role: role.value, trainer_id: tr.value || null }); f.lastChild.disabled = false;
    if (r) { showTemp(r); load(); }
  };
  dialog(tx('pages.admin.newUser'), [f], [[tx('shared.cancel'), '', null]]); name.focus();
}
function rename(u) {
  const name = el('input', { value: u.username, maxLength: 32, autocapitalize: 'none', spellcheck: false, autocomplete: 'off' }), err = el('p', { className: 'warn', role: 'alert' });
  const f = el('form', {}, field('rn', tx('pages.admin.newUsername'), name), err, el('button', { className: 'btn go', textContent: tx('pages.admin.saveName') }));
  f.onsubmit = async (e) => {
    e.preventDefault(); const v = name.value.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(v)) { err.textContent = tx('pages.admin.n3To32CharactersLetters'); return name.focus(); }
    if (all.some((x) => x.id !== u.id && x.username === v)) { err.textContent = tx('pages.admin.thisUsernameAlreadyExists'); return name.focus(); }
    f.lastChild.disabled = true; const r = await patch({ id: u.id, username: v }, tx('pages.admin.fromTheNextSignIn', { name: v })); f.lastChild.disabled = false;
    if (r) { $('dlg').close(); if (u.id === me.id) { me.username = v; $('who').textContent = v; } }
  };
  dialog(tx('pages.admin.changeUsername'), [tx('pages.admin.passwordAndDataStayThe'), f], [[tx('shared.cancel'), '', null]]); name.select();
}
const facts = (l) => el('dl', { className: 'facts' }, ...l.flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })]));
async function manage(u) {
  const own = u.id === me.id, role = el('select'), tr = el('select'), w = field('mt', tx('shared.trainer'), tr), last = el('div', {}, el('p', { className: 'mut', textContent: tx('shared.energised') }));
  options(role, Object.entries(ROLE), u.role); options(tr, trainers().filter(([k]) => k !== u.id), u.trainer_id || '');
  const mine = all.filter((x) => x.trainer_id === u.id);
  const info = facts([[tx('pages.admin.status'), STATE[state(u)][0]], [tx('pages.admin.role2'), ROLE[u.role]], [tx('shared.trainer'), nameOf(u.trainer_id) || tx('pages.admin.none')], ...(u.role === 'trainer' ? [[tx('pages.admin.coaches'), mine.map((x) => x.username).join(', ') || tx('pages.admin.none')]] : []), [tx('pages.admin.workouts'), String(u.sessions)], [tx('pages.admin.lastWorkout'), dt(u.last_session)], [tx('pages.admin.lastSignIn'), when(u.last_login)], [tx('shared.notifications'), u.devices ? tx('pages.admin.onFor', { devices: n(u.devices, tx('pages.admin.device'), tx('pages.admin.devices')) }) : tx('pages.admin.off')], [tx('pages.admin.createdOn'), dt(u.created)]]);
  const testPush = [tx('pages.admin.sendTestNotification'), '', async () => {
    if (!u.devices) return dialog(tx('pages.admin.notificationsAreOff'), [`${tx('pages.admin.turnedThemOnForAny', { subject: own ? tx('pages.admin.youHavent') : u.username + ` ${tx('pages.admin.hasnt')}` })}`], [[tx('shared.close'), '', null]]);
    const r = await api('/api/users', 'PATCH', { id: u.id, test: true }); if (r) { toast(r.sent ? tx('pages.admin.sentToOf', { devices: n(r.sent, tx('pages.admin.device'), tx('pages.admin.devices')), total: r.devices }) : tx('pages.admin.notSentThePhoneCant')); load(); }
  }];
  dialog(u.username, [info, ...(own ? [w, tx('pages.admin.thisIsYourAccountOnly')] : [field('mr', tx('pages.admin.role2'), role), w, ...(mine.length ? [tx('pages.admin.ifYouChangeTheRole')] : [])])], own ? [testPush, [tx('pages.admin.saveTrainer'), 'go', () => patch({ id: u.id, role: 'admin', trainer_id: tr.value || null }, tx('pages.admin.saved'))], [tx('pages.admin.changeUsername'), '', () => rename(u)], [tx('shared.close'), '', null]] : [
    [tx('pages.admin.saveRoleAndTrainer'), 'go', () => patch({ id: u.id, role: role.value, trainer_id: tr.value || null }, tx('pages.admin.saved'))],
    testPush, [tx('pages.admin.changeUsername'), '', () => rename(u)],
    [tx('pages.admin.newTemporaryPassword'), '', () => confirmTo(tx('pages.admin.newPasswordFor', { name: u.username }), tx('pages.admin.theCurrentOneStopsWorking'), tx('pages.admin.generatePassword'), async () => { const r = await patch({ id: u.id, reset: true }); if (r) showTemp(r); })],
    [tx('pages.admin.logOutOfAllDevices'), '', () => patch({ id: u.id, revoke: true }, tx('pages.admin.willHaveToSignIn', { name: u.username }))],
    [u.active ? tx('pages.admin.deactivateAccount') : tx('pages.admin.reactivateAccount'), '', () => patch({ id: u.id, active: !u.active }, u.active ? tx('pages.admin.accountDeactivated') : tx('pages.admin.accountReactivated'))],
    [tx('pages.admin.deleteUserAndWorkouts'), 'red', () => confirmTo(tx('shared.delete2', { name: u.username }), `${tx('pages.admin.fromTheDatabaseAndCannot', { workouts: u.sessions === 1 ? tx('pages.admin.theirWorkoutWillBeDeleted') : tx('pages.admin.theirWorkoutsWillBeDeleted', { count: u.sessions }) })}`, tx('shared.delete'), async () => { if (await api('/api/users', 'DELETE', { id: u.id })) { toast(tx('pages.admin.userDeleted')); load(); } })],
    [tx('shared.close'), '', null]]);
  $('sb').append(el('h4', { textContent: tx('pages.admin.recentSignIns') }), last);
  const d = await api('/api/access?user=' + u.id);
  last.replaceChildren(...(d?.rows.length ? d.rows.slice(0, 6).map((r) => el('div', { className: 'it' }, el('small', { textContent: `${when(r.at)}, ${device(r.agent)}` }), tag(r.ok ? [tx('pages.admin.signedIn'), 'g'] : [tx('pages.admin.refused'), 'r']))) : [el('p', { className: 'mut', textContent: tx('pages.admin.noSignInsInThe') })]));
}

// ---- utenti
const FILT = [['', tx('pages.admin.allStatuses')], ['on', tx('pages.admin.active2')], ['new', tx('pages.admin.firstSignInPending')], ['off', tx('pages.admin.deactivated2')], ['idle', tx('pages.admin.inactiveForDays', { days: IDLE })]];
function shown() {
  const q = $('q').value.trim().toLowerCase(), r = $('fr').value, s = $('fs').value, t = $('ft').value, [k, d] = sort;
  const val = (u) => (k === 'trainer' ? nameOf(u.trainer_id) : k === 'state' ? state(u) : k === 'last_login' ? +new Date(u.last_login || 0) : u[k] ?? 0);
  return all.filter((u) => u.username.includes(q) && (!r || u.role === r) && (!s || (s === 'idle' ? idle(u) : state(u) === s)) && (!t || (t === '-' ? u.role === 'user' && !u.trainer_id : u.trainer_id === t)))
    .sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * d || a.username.localeCompare(b.username); });
}
function draw() {
  const l = shown(), can = l.filter((u) => u.id !== me.id);
  const head = (k, t) => { const h = el('th', { scope: 'col' }, el('button', { textContent: t + (sort[0] === k ? (sort[1] > 0 ? ' ↑' : ' ↓') : ''), onclick: () => { sort = [k, sort[0] === k ? -sort[1] : 1]; draw(); } })); if (sort[0] === k) h.ariaSort = sort[1] > 0 ? 'ascending' : 'descending'; return h; };
  const every = el('input', { type: 'checkbox', ariaLabel: tx('pages.admin.selectAll'), checked: can.length > 0 && can.every((u) => picked.has(u.id)), onchange: () => { can.forEach((u) => (every.checked ? picked.add(u.id) : picked.delete(u.id))); draw(); } });
  table($('ut'), [el('th', { className: 'ck' }, every), head('username', tx('pages.admin.name')), head('state', tx('pages.admin.status')), head('role', tx('pages.admin.role2')), head('trainer', tx('shared.trainer')), head('sessions', tx('pages.admin.workouts')), head('last_session', tx('pages.admin.lastWorkout')), head('last_login', tx('pages.admin.lastSignIn'))], l.map((u) => {
    const c = el('input', { type: 'checkbox', ariaLabel: `${tx('pages.admin.select')} ` + u.username, checked: picked.has(u.id), disabled: u.id === me.id, onchange: () => { c.checked ? picked.add(u.id) : picked.delete(u.id); draw(); } });
    return el('tr', {}, el('td', { className: 'ck' }, c), cell(el('button', { className: 'nm', textContent: u.username, ariaLabel: `${tx('pages.admin.open')} ` + u.username, onclick: () => manage(u) })), cell(tag(STATE[state(u)])),
      td('', ROLE[u.role]), td(tx('shared.trainer'), nameOf(u.trainer_id) || (u.role === 'user' ? tx('pages.admin.none') : '')), td(tx('pages.admin.workouts'), u.sessions), td(tx('pages.admin.lastWorkout'), dt(u.last_session)), td(tx('pages.admin.lastSignIn'), dt(u.last_login)));
  }), all.length ? tx('pages.admin.noUsersWithTheseFilters') : tx('pages.admin.noUsers'));
  $('cnt').textContent = l.length === all.length ? n(all.length, tx('shared.user'), tx('pages.admin.users')) : tx('shared.of', { done: l.length, total: n(all.length, tx('shared.user'), tx('pages.admin.users')) });
  $('bulk').hidden = !picked.size; $('bn').textContent = n(picked.size, tx('pages.admin.selected'), tx('pages.admin.selected2'));
}
$('bulk').onclick = (e) => {
  const a = e.target.dataset.b, ids = [...picked], done = () => picked.clear(); if (!a) return;
  if (a === 'no') { done(); return draw(); }
  if (a === 'tr') { const s = el('select'); options(s, trainers()); return dialog(tx('pages.admin.trainerFor', { users: n(ids.length, tx('shared.user'), tx('pages.admin.users')) }), [field('bt', tx('shared.trainer'), s)], [[tx('pages.admin.assign'), 'go', () => { const v = s.value || null; done(); return patch({ ids, trainer_id: v }, (r) => n(r.n, tx('pages.admin.userUpdated'), tx('pages.admin.usersUpdated'))); }], [tx('shared.cancel'), '', null]]); }
  const on = a === 'on', go = () => { done(); return patch({ ids, active: on }, (r) => n(r.n, on ? tx('pages.admin.accountReactivated2') : tx('pages.admin.accountDeactivated2'), on ? tx('pages.admin.accountsReactivated') : tx('pages.admin.accountsDeactivated'))); };
  return on ? go() : confirmTo(tx('pages.admin.deactivate', { accounts: n(ids.length, 'account', 'account') }), tx('pages.admin.theyAreLoggedOutRight'), tx('pages.admin.deactivateAccount'), go);
};

// ---- panoramica
const goUsers = (s, t = '') => { $('q').value = ''; $('fr').value = ''; $('fs').value = s; $('ft').value = t; tab('users'); };
function home() {
  if (!stats) return;
  const act = all.filter((u) => u.active), seen = act.filter((u) => u.last_login && Date.now() - new Date(u.last_login) < 7 * DAY).length;
  $('kpi').replaceChildren(...[[act.length, tx('pages.admin.activeAccountsOf', { total: all.length })], [seen, tx('pages.admin.signedInOverTheLast')], [stats.week, tx('pages.admin.workoutsInTheLast7')], [stats.failed, tx('pages.admin.signInsRefusedInThe'), stats.failed >= 10]].map(([v, t, w]) => el('div', {}, el('span', { className: 'num' + (w ? ' warn' : ''), textContent: v }), el('small', { textContent: t }))));
  const top = Math.max(1, ...stats.days.map((d) => d.ok + d.ko));
  const bar = (v, c) => { if (!v) return null; const i = el('i', { className: c }); i.style.height = `${(v / top) * 120}px`; return i; };
  $('chart').replaceChildren(el('div', { className: 'dcols', role: 'img', ariaLabel: `${tx('pages.admin.signInsPerDay')} ` + stats.days.map((d) => tx('pages.admin.successfulAndRefused', { day: d.day, ok: d.ok, failed: d.ko })).join('; ') },
    ...stats.days.map((d) => el('div', { className: 'dc', title: tx('pages.admin.successfulRefused', { day: day(d.day + 'T12:00'), ok: d.ok, failed: d.ko }) }, d.ok + d.ko ? el('b', { textContent: d.ok + d.ko }) : null, bar(d.ko, 'r'), bar(d.ok, 'a'))),
    ...stats.days.map((d, i) => el('small', { textContent: i % 2 ? '' : +d.day.slice(8) }))));
  const li = (t, v, fn) => el('button', { className: 'it', onclick: fn }, el('span', { textContent: t }), el('b', { textContent: v }));
  const c = (f) => all.filter(f).length, fresh = c((u) => state(u) === 'new'), still = c(idle), alone = c((u) => u.active && u.role === 'user' && !u.trainer_id), has = trainers().length > 1;
  const l = [stats.tickets && li(tx('pages.admin.openReports'), stats.tickets, () => { $('td').value = '0'; tab('tickets'); }), stats.failed >= 10 && li(tx('pages.admin.manySignInsRefusedToday'), stats.failed, () => { $('ao').value = '0'; tab('access'); }), fresh && li(tx('pages.admin.haventSignedInForThe'), fresh, () => goUsers('new')), still && li(tx('pages.admin.noWorkoutsForDays', { days: IDLE }), still, () => goUsers('idle')), has && alone && li(tx('pages.admin.usersWithoutATrainer'), alone, () => goUsers('', '-')), act.filter((u) => u.role === 'admin').length < 2 && li(tx('pages.admin.onlyOneAdminIfThey'), '', () => tab('users')), stats.seed && el('div', { className: 'it' }, el('span', { textContent: tx('pages.admin.adminUserOrAdminPassword') }))].filter(Boolean);
  $('todo').replaceChildren(...(l.length ? l : [el('p', { className: 'mut', textContent: tx('pages.admin.nothingToReport') })]));
  const tr = all.filter((u) => u.role === 'trainer');
  $('load').replaceChildren(...(tr.length ? tr.map((t) => { const p = all.filter((u) => u.trainer_id === t.id); return li(t.username + (t.active ? '' : ` ${tx('pages.admin.deactivated3')}`), `${n(p.length, tx('shared.person'), tx('shared.people'))}${p.filter(idle).length ? `, ${n(p.filter(idle).length, tx('pages.admin.inactive'), tx('pages.admin.inactive2'))}` : ''}`, () => goUsers('', t.id)); }) : [el('p', { className: 'mut', textContent: tx('pages.admin.noTrainersCreateAUser') })]));
  const mb = stats.bytes / 1048576, pc = Math.min(100, (stats.bytes / FREE) * 100), m = el('span', { className: 'meter' }, el('i')); m.firstChild.style.width = Math.max(1, pc) + '%';
  $('sys').replaceChildren(el('div', {}, el('dt', { textContent: tx('pages.admin.database') }), el('dd', {}, `${tx('pages.admin.mbOfThe1Gb', { used: mb.toLocaleString(LOC, { maximumFractionDigits: 1 }), percent: pc.toLocaleString(LOC, { maximumFractionDigits: 1 }) })}`, m)), el('div', {}, el('dt', { textContent: tx('pages.admin.messagesWithTrainersLast7') }), el('dd', { textContent: String(stats.msgs) })));
}

// ---- registri
const device = (a) => /iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) ? 'iPad' : /Android/.test(a) ? 'Android' : /Macintosh/.test(a) ? 'Mac' : /Windows/.test(a) ? 'Windows' : tx('pages.admin.otherDevice');
const who = (r) => r.username || tx('pages.admin.unknownUser');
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
  $('tl').replaceChildren(...(tk.length ? tk.map((r) => el('div', { className: 'card' }, el('div', { className: 'it' }, el('b', { textContent: r.username }), tag(r.done ? [tx('pages.admin.closed'), 'g'] : [tx('pages.admin.open2'), 'y'])), el('small', { textContent: `${tx('enums.TicketKind.' + r.kind)}, ${ROLE[r.role].toLowerCase()}, ${when(r.at)}, ${device(r.agent)}` }), el('p', { className: 'pre', textContent: r.body }), r.reply ? el('p', { className: 'why pre', textContent: `${tx('shared.reply')} ` + r.reply }) : null,
    el('div', { className: 'tools' }, el('button', { className: 'b', textContent: r.reply ? tx('pages.admin.editReply') : tx('pages.admin.reply'), onclick: () => answer(r) }), el('button', { className: 'b', textContent: r.done ? tx('pages.admin.reopen') : tx('shared.close'), ariaLabel: (r.done ? tx('pages.admin.reopen') : tx('shared.close')) + ` ${tx('pages.admin.theReportBy')} ` + r.username, onclick: () => setT(r, { done: !r.done }) })))) : [el('div', { className: 'card' }, el('p', { className: 'mut', textContent: $('td').value === '0' ? tx('pages.admin.noOpenReports') : tx('pages.admin.noReports') }))]));
}
async function setT(r, o) { if (await api('/api/feedback', 'PATCH', { id: r.id, done: r.done, ...o })) { toast(tx('pages.admin.saved')); await tickets(true); load(); return true; } return false; }
function answer(r) {
  const t = el('textarea', { rows: 5, maxLength: 2000, value: r.reply || '' }), send = (done) => async () => { const v = t.value.trim(); if (!v || !(await setT(r, { reply: v, done }))) { answer({ ...r, reply: v }); if (!v) toast(tx('pages.admin.writeTheReply')); } };
  dialog(tx('pages.admin.replyTo', { name: r.username }), [el('p', { className: 'why pre', textContent: r.body }), field('tr', tx('pages.admin.reply2'), t)], [[tx('pages.admin.sendAndCloseTheReport'), 'go', send(true)], [tx('pages.admin.sendAndLeaveOpen'), '', send(false)], [tx('shared.cancel'), '', null]]);
}
$('td').onchange = () => tickets(true); $('tmore').onclick = () => tickets();
const qs = (o) => '?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v));
const accUrl = (o) => '/api/access' + qs({ ok: $('ao').value, user: $('au').value, ...o });
const access = feed(accUrl, 'at', 'amore', [tx('shared.user2'), tx('pages.admin.result'), tx('pages.admin.when'), tx('pages.admin.device2'), tx('pages.admin.ipAddress')], (r) => el('tr', {}, cell(el('span', { className: 'nm', textContent: who(r) })), cell(tag(r.ok ? [tx('pages.admin.signedIn'), 'g'] : [tx('pages.admin.refused'), 'r'])), td('', when(r.at)), td(tx('pages.admin.from'), device(r.agent)), td('IP', r.ip)), tx('pages.admin.noSignInsWithThese'));
const audit = feed((o) => '/api/audit' + qs(o), 'gt', 'gmore', [tx('shared.account'), tx('pages.admin.change'), tx('pages.admin.detail'), tx('pages.admin.madeBy'), tx('pages.admin.when')], (r) => el('tr', {}, cell(el('span', { className: 'nm', textContent: r.target })), cell(tag([ACT[r.action] || r.action, { delete: 'r', disable: 'r', create: 'g', enable: 'g' }[r.action] || ''])), td('', detailTxt(r.detail)), td(tx('pages.admin.from'), r.actor), td('', when(r.at))), tx('pages.admin.noChangesRecordedSoFar'));
$('ao').onchange = $('au').onchange = () => access(true);
$('acsv').onclick = async () => { const d = await api(accUrl({ all: 1 })); if (d) csv(tx('pages.admin.signIns'), [tx('pages.admin.when'), tx('shared.user2'), tx('pages.admin.result'), tx('pages.admin.device2'), 'IP'], d.rows.map((r) => [when(r.at), who(r), r.ok ? tx('pages.admin.signedIn') : tx('pages.admin.refused'), device(r.agent), r.ip])); };
$('gcsv').onclick = async () => { const d = await api('/api/audit?all=1'); if (d) csv(tx('pages.admin.changes'), [tx('pages.admin.when'), tx('pages.admin.madeBy'), tx('pages.admin.change'), tx('shared.account'), tx('pages.admin.detail')], d.rows.map((r) => [when(r.at), r.actor, ACT[r.action] || r.action, r.target, detailTxt(r.detail)])); };
$('ucsv').onclick = () => csv(tx('pages.admin.users'), [tx('pages.admin.name'), tx('pages.admin.status'), tx('pages.admin.role2'), tx('shared.trainer'), tx('pages.admin.workouts'), tx('pages.admin.lastWorkout'), tx('pages.admin.lastSignIn'), tx('pages.admin.createdOn')], shown().map((u) => [u.username, STATE[state(u)][0], ROLE[u.role], nameOf(u.trainer_id), u.sessions, dt(u.last_session), when(u.last_login), dt(u.created)]));

async function load() {
  const [d, s] = await Promise.all([api('/api/users'), api('/api/stats')]); if (!d) return;
  all = d.users; if (s) stats = s; picked = new Set([...picked].filter((id) => all.some((u) => u.id === id)));
  options($('ft'), [['', tx('pages.admin.allTrainers')], ['-', tx('pages.admin.noTrainer')], ...trainers().slice(1)], $('ft').value);
  options($('au'), [['', tx('pages.admin.allUsers')], ...all.map((u) => [u.id, u.username])], $('au').value);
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
  options($('fr'), [['', tx('pages.admin.allRoles')], ...Object.entries(ROLE)]); options($('fs'), FILT); options($('ao'), [['', tx('pages.admin.allResults')], ['1', tx('pages.admin.signedIn2')], ['0', tx('pages.admin.refused2')]]);
  options($('td'), [['', tx('pages.admin.all')], ['0', tx('pages.admin.open3')], ['1', tx('pages.admin.closed2')]], '0'); $('pbox').append(Push.box()); Push.sync();
  const route = () => { const h = location.hash.slice(1); tab(['home', 'users', 'access', 'audit', 'tickets'].includes(h) ? h : 'home'); };
  await load(); route(); Push.ask(tx('pages.admin.illLetYouKnowWhen')); addEventListener('hashchange', route);
})();
