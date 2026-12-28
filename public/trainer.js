// Pagina del trainer: sola lettura. I dati delle persone vengono ripuliti prima di essere mostrati.
const view = $('view'), H24 = 864e5;
const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
const num = (v, label) => el('div', {}, el('b', { className: 'num', textContent: v }), el('small', { textContent: label }));
const setT = (e, s) => e.u === 'kg' || (e.u === 'rip' && s.w) ? `${kg(s.w)} kg × ${s.r}` : `${s.r} ${{ rip: 'rip.', sec: 's', min: 'min' }[e.u]}`;
const bar = (label, v, max, text) => el('div', { className: 'bar' }, el('span', { textContent: label }), el('div', {}, el('i', { style: `width:${Math.max(0, Math.min(100, v / (max || 1) * 100))}%` })), el('span', { textContent: text }));
const ago = (t) => { const a = new Date(), b = new Date(t); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); const n = Math.round((a - b) / H24); return n <= 0 ? 'oggi' : n === 1 ? 'ieri' : `${n} giorni fa`; };

function chart(pts, unit) {
  if (pts.length < 2) return el('p', { className: 'mut', textContent: 'Servono almeno due registrazioni per il grafico.' });
  const W = 340, H = 180, l = 44, r = 12, t = 14, b = 26; let lo = Math.min(...pts.map((p) => p.y)), hi = Math.max(...pts.map((p) => p.y));
  const pad = (hi - lo) * .15 || Math.max(1, hi * .05); lo = Math.max(0, lo - pad); hi += pad;
  const X = (v) => l + (v - pts[0].x) / ((pts.at(-1).x - pts[0].x) || 1) * (W - l - r), Y = (v) => t + (hi - v) / (hi - lo) * (H - t - b);
  const box = el('div'); // solo numeri già controllati
  box.innerHTML = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Da ${kg(pts[0].y)} a ${kg(pts.at(-1).y)} ${unit}">${[0, .5, 1].map((k) => { const v = lo + (hi - lo) * k; return `<path class="g" d="M${l} ${Y(v)}H${W - r}"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end">${kg(v)}</text>`; }).join('')}<path class="l" d="M${pts.map((p) => X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join('L')}"/>${pts.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="4"/>`).join('')}<text x="${l}" y="${H - 6}">${day(pts[0].x)}</text><text x="${W - r}" y="${H - 6}" text-anchor="end">${day(pts.at(-1).x)}</text></svg>`;
  return box;
}

let pbox = null;
// ---- allenamento in diretta
const nowTag = (t) => el('span', { className: 'tagn', textContent: t });
let liveTimer, liveIds = '';
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function live(id) {
  const box = el('div'), here = '#l-' + id, h = el('h1', { textContent: 'In diretta' }), sub = el('p', { className: 'mut' }), rest = el('b', { className: 'num' }), restBox = el('div', { className: 'why lrest', hidden: true }, el('small', { textContent: 'Sta recuperando' }), rest);
  let s = null, seen = false, got = 0, ago = 0;
  view.replaceChildren(el('div', { className: 'blue' }, el('a', { className: 'lnk wh', href: '#', textContent: 'Tutte le persone' }), h, sub, el('div', { className: 'row mt' }, el('a', { className: 'btn go', href: '#m-' + id, textContent: 'Messaggi' }), el('a', { className: 'btn', href: '#c-' + id, textContent: 'Andamento' }))), restBox, box); scrollTo(0, 0);
  const draw = () => {
    const it = s.items[s.cur], done = s.items.filter((i) => i.skip || work(i).length >= i.tgt.sets).length;
    if (!it) return box.replaceChildren(el('p', { className: 'mut mt', textContent: 'Sta scegliendo il primo esercizio.' }));
    const e = BY[it.ex], w = work(it), fin = it.skip || w.length >= it.tgt.sets;
    box.replaceChildren(el('h2', { textContent: e.n }), el('p', { className: 'mut', textContent: it.skip ? 'Saltato' : fin ? `Finito: ${plural(w.length, 'serie', 'serie')}` : `Serie ${w.length + 1} di ${it.tgt.sets}${s.next ? `, obiettivo ${setT(e, s.next)}` : ''}` }), it.pain ? el('p', { className: 'why warn', textContent: 'Ha segnalato fastidio su questo esercizio.' }) : '',
      w.length ? el('table', { className: 'sets' }, ...w.map((x, i) => el('tr', {}, el('td', { textContent: i + 1 }), el('td', {}, el('b', { textContent: setT(e, x) })), el('td', { textContent: x.rir == null ? '' : `margine ${x.rir >= 4 ? '4+' : x.rir}` })))) : '', it.note ? el('p', { className: 'mut', textContent: it.note }) : '',
      el('h2', { textContent: `Seduta: ${done} di ${plural(s.items.length, 'esercizio', 'esercizi')}` }), ...s.items.map((i, k) => { const x = BY[i.ex], n = work(i); return el('div', { className: 'lit' + (k === s.cur ? ' on' : '') }, el('span', {}, el('b', { className: 'un', textContent: x.n }), el('small', { className: 'bl', textContent: n.map((v) => setT(x, v)).join(', ') || 'Da fare' }), i.pain ? el('small', { className: 'bl warn', textContent: 'Fastidio segnalato' }) : null), el('span', { className: i.skip ? 'mut' : n.length >= i.tgt.sets ? 'yes' : '', textContent: i.skip ? 'Saltato' : `${n.length}/${i.tgt.sets}` })); }));
  };
  const tick = () => {
    if (!s) return; const left = Math.ceil((s.rest - Date.now()) / 1000); restBox.hidden = !(left > 0); if (left > 0) rest.textContent = clock(left);
    const old = Math.round(ago + (Date.now() - got) / 1000); sub.textContent = `${s.title}, iniziato da ${plural(Math.max(0, Math.floor((Date.now() - s.start) / 6e4)), 'minuto', 'minuti')}. ${old < 90 ? 'Aggiornato ora.' : `Ultimo segnale ${plural(Math.floor(old / 60), 'minuto', 'minuti')} fa: può essere senza rete o in pausa.`}`;
  };
  const beat = setInterval(() => (location.hash === here ? tick() : clearInterval(beat)), 1000);
  const poll = async () => {
    clearTimeout(liveTimer); if (location.hash !== here) return;
    if (!document.hidden) {
      const d = await api('/api/clients?live=' + id); if (location.hash !== here) return;
      const r = d?.live[0], v = r && cleanLive(r.session);
      if (v) { h.textContent = r.username; got = Date.now(); ago = r.ago; const same = JSON.stringify(v) === JSON.stringify(s); s = v; seen = true; if (!same) draw(); tick(); }
      else if (d) { s = null; restBox.hidden = true; sub.textContent = ''; box.replaceChildren(el('p', { className: 'why', textContent: seen ? 'Allenamento finito. Lo trovi in Andamento, sotto Sedute.' : 'In questo momento non si sta allenando.' })); }
    }
    liveTimer = setTimeout(poll, s ? 5000 : 15000);
  };
  document.onvisibilitychange = () => { if (!document.hidden && location.hash === here) poll(); };
  poll();
}
// Nell'elenco controlla ogni 20 secondi se qualcuno ha iniziato o finito
setInterval(async () => { if (document.hidden || location.hash.length > 1 || !view.querySelector('.blue')) return; const d = await api('/api/clients?live=all'); if (d && location.hash.length < 2 && d.live.map((x) => x.id).join() !== liveIds) list(); }, 20000);
const badge = (n) => n ? el('span', { className: 'tagn', textContent: plural(n, 'messaggio nuovo', 'messaggi nuovi') }) : null;
// Mese con i giorni di allenamento: toccando un giorno si apre la sua seduta
function calendar(ss, p) {
  const box = el('div'), key = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, by = {}; let off = 0;
  for (const s of ss) (by[key(s.start)] ||= []).push(s);
  const draw = () => {
    const n = new Date(), m = new Date(n.getFullYear(), n.getMonth() + off, 1), grid = el('div'), go = (v, t, l, dis) => el('button', { className: 'mini', textContent: t, ariaLabel: l, disabled: dis, onclick: () => { off += v; draw(); } });
    grid.innerHTML = monthGrid(m, (k) => ({ done: by[k]?.length }), p?.days); // solo numeri e date
    grid.onclick = (e) => { const s = by[e.target.closest('[data-v]')?.dataset.v]?.[0]; if (!s) return; const d = $('s-' + s.id); if (d) { d.open = true; d.scrollIntoView({ block: 'start' }); } };
    box.replaceChildren(el('div', { className: 'top' }, go(-1, '‹', 'Mese precedente'), el('b', { textContent: m.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }) }), go(1, '›', 'Mese successivo', off >= 0)), grid);
  };
  draw(); return box;
}
// Confronto fra quello che la scheda prevedeva quel giorno e quello che è stato fatto
function vsPlan(s) {
  if (!s.day) return null;
  const did = s.items.filter((i) => work(i).length).map((i) => i.ex), miss = s.cp.filter((x) => !did.includes(x)), more = did.filter((x) => !s.cp.includes(x)), names = (l) => l.map((x) => BY[x].n).join(', ');
  return el('p', { className: 'why' }, `Dalla scheda: ${s.cp.length - miss.length} di ${plural(s.cp.length, 'esercizio', 'esercizi')}.`, miss.length ? el('span', { className: 'bl', textContent: `Non fatti: ${names(miss)}.` }) : null, more.length ? el('span', { className: 'bl', textContent: `Fatti in più o al loro posto: ${names(more)}.` }) : null);
}
async function list() {
  const [d, news, lv] = await Promise.all([api('/api/clients'), Chat.count(), api('/api/clients?live=all')]); if (!d || location.hash.length > 2) return;
  liveIds = lv?.live.map((x) => x.id).join() || ''; const on = Object.fromEntries((lv?.live || []).map((x) => [x.id, cleanLive(x.session)]));
  if (news) Push.badge(news.mine + Object.values(news.clients).reduce((a, b) => a + b, 0));
  const now = Date.now(), w = weekStart(now);
  const rows = d.clients.map((c) => {
    const s = c.sessions.filter((x) => +x.start > 0).sort((a, b) => b.start - a.start), idle = s[0] ? (now - s[0].start) / H24 : null;
    return { ...c, s, on: on[c.id], news: news?.clients[c.id] || 0, week: s.filter((x) => weekStart(x.start) === w).length, pain: s.some((x) => x.pain && now - x.start < 14 * H24), idle };
  }).sort((a, b) => (!!b.on - !!a.on) || (!!b.news - !!a.news) || (b.pain - a.pain) || ((b.idle ?? 999) > 9) - ((a.idle ?? 999) > 9) || a.username.localeCompare(b.username));
  view.replaceChildren(el('div', { className: 'blue' }, el('h1', { textContent: 'Le persone che segui' }), el('p', { className: 'mut', textContent: rows.length ? `${plural(rows.length, 'persona', 'persone')}, ${rows.filter((r) => r.week).length} si ${rows.filter((r) => r.week).length === 1 ? 'è allenata' : 'sono allenate'} questa settimana` : 'Nessuno associato' })),
    ...(rows.length ? rows.map((c) => el('a', { className: 'cl', href: (c.on ? '#l-' : '#c-') + c.id }, el('span', {}, el('span', { className: 'un', textContent: c.username }), c.on ? el('span', { className: 'bl' }, nowTag(`Si allena ora${c.on.items[c.on.cur] ? ': ' + BY[c.on.items[c.on.cur].ex].n : ''}`)) : null, badge(c.news), el('small', { className: 'bl', textContent: c.s[0] ? `Ultimo allenamento ${ago(c.s[0].start)}` : 'Nessun allenamento negli ultimi 60 giorni' }),
      c.pain && el('small', { className: 'bl warn', textContent: 'Fastidio segnalato negli ultimi 14 giorni' }), c.idle > 9 && el('small', { className: 'bl warn', textContent: `Fermo da ${Math.floor(c.idle)} giorni` })),
      el('span', { className: 'ld' }, el('b', { className: 'num', textContent: c.days ? `${c.week} di ${+c.days || '?'}` : String(c.week) }), el('small', { textContent: 'questa settimana' })))) : [el('p', { className: 'why', textContent: 'Quando l\'admin ti associa una persona, la trovi qui con il suo andamento.' })]), pbox ||= Push.box());
}

function talk(id) {
  const c = Chat.open(id, () => Chat.count().then((n) => n && Push.badge(n.mine + Object.values(n.clients).reduce((a, b) => a + b, 0)))), h = el('h1', { textContent: 'Messaggi' });
  view.replaceChildren(el('div', { className: 'blue' }, el('a', { className: 'lnk wh', href: '#c-' + id, textContent: 'Andamento' }), h), c.node); c.start();
  api('/api/clients').then((d) => { const p = d?.clients.find((x) => x.id === id); if (p) h.textContent = p.username; });
}

async function client(id) {
  view.replaceChildren(el('p', { className: 'boot', textContent: 'Carico' }));
  const [d, lv] = await Promise.all([api('/api/clients?id=' + encodeURIComponent(id)), api('/api/clients?live=' + id)]); if (!d) { location.hash = ''; return; }
  const pg = cleanProg(d.program), now = Date.now(), p = cleanPro(d.profile), ss = d.sessions.map(cleanSes).filter(Boolean).sort((a, b) => b.start - a.start), body = d.body.map(cleanBody).filter((b) => b?.kg).sort((a, b) => a.t - b.t);
  const gains = EX.filter((e) => e.u === 'kg').map((e) => { const h = exHistory(e.id, ss); return h.length > 2 ? Math.max(...h[0].sets.map(e1)) / Math.max(...h.at(-1).sets.map(e1)) - 1 : null; }).filter((x) => x != null && isFinite(x));
  const gain = gains.length ? Math.round(gains.reduce((a, b) => a + b) / gains.length * 100) : null;
  const weeks = [...Array(8)].map((_, i) => weekStart(weekStart(now) - (7 - i) * 7 * H24 + 12 * 36e5)), per = weeks.map((w) => ss.filter((s) => weekStart(s.start) === w).length), top = Math.max(p?.days || 1, ...per);
  const pains = ss.filter((s) => now - s.start < 30 * H24).flatMap((s) => s.items.filter((i) => i.pain).map((i) => `${BY[i.ex].n}, ${day(s.start)}`));
  const ws = weekSets(ss, now), exs = EX.filter((e) => exHistory(e.id, ss).length).sort((a, b) => exHistory(b.id, ss).length - exHistory(a.id, ss).length);
  const slot = el('div'), sel = el('select', { className: 'in', ariaLabel: 'Esercizio' }, ...exs.map((e) => el('option', { value: e.id, textContent: e.n })));
  const show = () => { const e = BY[sel.value]; if (!e) return; const h = exHistory(e.id, ss), best = record(e.id, ss); slot.replaceChildren(chart([...h].reverse().map((x) => ({ x: x.t, y: Math.max(...x.sets.map((s) => e.u === 'kg' ? e1(s) : s.r)) })), e.u === 'kg' ? 'kg' : ''), el('p', { className: 'mut', textContent: `${e.u === 'kg' ? 'Massimale stimato. ' : ''}Record ${setT(e, best)}, ${plural(h.length, 'seduta', 'sedute')}.` })); };
  sel.onchange = show; show();
  const table = (it) => { const e = BY[it.ex]; return el('div', {}, el('h3', { className: 'mt', textContent: e.n }), it.pain && el('small', { className: 'bl warn', textContent: 'Fastidio segnalato' }), el('table', { className: 'sets' }, ...it.sets.map((x, i) => el('tr', {}, el('td', { textContent: i + 1 }), el('td', {}, el('b', { textContent: setT(e, x) })), el('td', { textContent: x.rir == null ? '' : `margine ${x.rir >= 4 ? '4+' : x.rir}` })))), it.note && el('p', { className: 'mut', textContent: it.note })); };
  view.replaceChildren(el('div', { className: 'blue' }, el('a', { className: 'lnk wh', href: '#', textContent: 'Tutte le persone' }), el('h1', { textContent: d.username }), el('p', { className: 'mut', textContent: p ? `${GO[p.goal]}, ${LV[p.level].toLowerCase()}, ${p.days} giorni a settimana, ${kg(p.kg)} kg` : 'Non ha ancora compilato il profilo' }), el('div', { className: 'row mt' }, el('a', { className: 'btn go', href: '#p-' + id, textContent: 'Scheda' }), el('a', { className: 'btn go', href: '#m-' + id, textContent: 'Messaggi' }))),
    lv?.live.length ? el('p', {}, el('a', { className: 'btn go', href: '#l-' + id, textContent: 'Si sta allenando: guarda in diretta' })) : '',
    el('p', { className: 'why', textContent: pg?.days.length ? `Scheda: ${pg.days.map((x) => x.name).join(', ')}. Ultima modifica ${day(pg.at)}.${drafts[id]?.dirty ? ' Hai modifiche non salvate.' : ''}` : `Nessuna scheda: usa gli allenamenti automatici.${drafts[id]?.dirty ? ' Hai una bozza non salvata.' : ''}` }),
    el('div', { className: 'big' }, num(ss.filter((s) => now - s.start < 28 * H24).length, 'allenamenti in 4 settimane'), num(ss[0] ? ago(ss[0].start) : '–', 'ultimo allenamento'), num(gain == null ? '–' : `${gain >= 0 ? '+' : ''}${gain}%`, gain == null ? 'forza: servono 3 sedute' : 'forza dalla prima volta')),
    pains.length ? el('div', { className: 'why' }, el('b', { className: 'warn', textContent: 'Fastidi negli ultimi 30 giorni' }), ...pains.slice(0, 8).map((x) => el('div', { textContent: x }))) : '',
    p?.lim.length ? el('p', { className: 'why', textContent: 'Zone delicate: ' + p.lim.map((x) => LIM[x].toLowerCase()).join(', ') + '.' }) : '',
    el('h2', { textContent: 'Calendario' }), calendar(ss, p),
    el('h2', { textContent: 'Allenamenti per settimana' }), ...weeks.map((w, i) => bar(i === 7 ? 'Questa' : day(w), per[i], top, p ? `${per[i]} di ${p.days}` : String(per[i]))),
    ...(p ? [el('h2', { textContent: 'Serie di questa settimana' }), ...Object.entries(MUS).map(([m, n]) => { const t = weekTarget(m, p); return bar(n, ws[m], t, `${kg(ws[m])} di ${t}`); })] : []),
    el('h2', { textContent: 'Progressi per esercizio' }), ...(exs.length ? [sel, slot] : [el('p', { className: 'mut', textContent: 'Ancora nessun esercizio registrato.' })]),
    ...(body.length ? [el('h2', { textContent: 'Peso corporeo' }), chart(body.map((b) => ({ x: b.t, y: b.kg })), 'kg'), el('details', { className: 'err' }, el('summary', {}, el('span', { className: 'un', textContent: 'Storico pesate' }), el('small', { textContent: plural(body.length, 'pesata', 'pesate') })), ...[...body].reverse().map((b, i, a) => { const p = a[i + 1], d = p ? Math.round((b.kg - p.kg) * 10) / 10 : null; return el('p', {}, el('b', { className: 'inl', textContent: `${kg(b.kg)} kg` }), `, ${day(b.t, { day: 'numeric', month: 'short', year: 'numeric' })}${d ? ` (${d > 0 ? '+' : '−'}${kg(Math.abs(d))})` : ''}`); }))] : []),
    el('h2', { textContent: 'Sedute' }), ...(ss.length ? ss.slice(0, 60).map((s) => el('details', { className: 'err', id: 's-' + s.id }, el('summary', {}, el('span', { className: 'un', textContent: `${day(s.start, { weekday: 'short', day: 'numeric', month: 'short' })}: ${s.title}` }), el('small', { textContent: `${plural(s.items.length, 'esercizio', 'esercizi')}, ${nSets(s)} serie, ${Math.round(volume(s)).toLocaleString('it-IT')} kg sollevati` })), vsPlan(s), ...s.items.map(table))) : [el('p', { className: 'mut', textContent: 'Nessuna seduta.' })]));
  scrollTo(0, 0);
}
const go = () => { const l = /^#l-([0-9a-f]{24})$/.exec(location.hash); if (l) return live(l[1]); const g = /^#p-([0-9a-f]{24})$/.exec(location.hash); if (g) return program(g[1]); const t = /^#m-([0-9a-f]{24})$/.exec(location.hash); if (t) return talk(t[1]); const m = /^#c-([0-9a-f]{24})$/.exec(location.hash); return m ? client(m[1]) : list(); };
(async () => { if (await enter('trainer')) { addEventListener('hashchange', go); go(); Push.sync(); Push.ask('Ti avviso quando ti scrive una persona che segui.'); } })();
