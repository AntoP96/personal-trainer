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

async function list() {
  const d = await api('/api/clients'); if (!d) return;
  const now = Date.now(), w = weekStart(now);
  const rows = d.clients.map((c) => {
    const s = c.sessions.filter((x) => +x.start > 0).sort((a, b) => b.start - a.start), idle = s[0] ? (now - s[0].start) / H24 : null;
    return { ...c, s, week: s.filter((x) => weekStart(x.start) === w).length, pain: s.some((x) => x.pain && now - x.start < 14 * H24), idle };
  }).sort((a, b) => (b.pain - a.pain) || ((b.idle ?? 999) > 9) - ((a.idle ?? 999) > 9) || a.username.localeCompare(b.username));
  view.replaceChildren(el('div', { className: 'blue' }, el('h1', { textContent: 'Le persone che segui' }), el('p', { className: 'mut', textContent: rows.length ? `${plural(rows.length, 'persona', 'persone')}, ${rows.filter((r) => r.week).length} si ${rows.filter((r) => r.week).length === 1 ? 'è allenata' : 'sono allenate'} questa settimana` : 'Nessuno associato' })),
    ...(rows.length ? rows.map((c) => el('a', { className: 'cl', href: '#c-' + c.id }, el('span', {}, el('span', { className: 'un', textContent: c.username }), el('small', { className: 'bl', textContent: c.s[0] ? `Ultimo allenamento ${ago(c.s[0].start)}` : 'Nessun allenamento negli ultimi 60 giorni' }),
      c.pain && el('small', { className: 'bl warn', textContent: 'Fastidio segnalato negli ultimi 14 giorni' }), c.idle > 9 && el('small', { className: 'bl warn', textContent: `Fermo da ${Math.floor(c.idle)} giorni` })),
      el('span', { className: 'ld' }, el('b', { className: 'num', textContent: c.days ? `${c.week} di ${+c.days || '?'}` : String(c.week) }), el('small', { textContent: 'questa settimana' })))) : [el('p', { className: 'why', textContent: 'Quando l\'admin ti associa una persona, la trovi qui con il suo andamento.' })]));
}

async function client(id) {
  view.replaceChildren(el('p', { className: 'boot', textContent: 'Carico' }));
  const d = await api('/api/clients?id=' + encodeURIComponent(id)); if (!d) { location.hash = ''; return; }
  const now = Date.now(), p = cleanPro(d.profile), ss = d.sessions.map(cleanSes).filter(Boolean).sort((a, b) => b.start - a.start), body = d.body.map(cleanBody).filter((b) => b?.kg).sort((a, b) => a.t - b.t);
  const gains = EX.filter((e) => e.u === 'kg').map((e) => { const h = exHistory(e.id, ss); return h.length > 2 ? Math.max(...h[0].sets.map(e1)) / Math.max(...h.at(-1).sets.map(e1)) - 1 : null; }).filter((x) => x != null && isFinite(x));
  const gain = gains.length ? Math.round(gains.reduce((a, b) => a + b) / gains.length * 100) : null;
  const weeks = [...Array(8)].map((_, i) => weekStart(weekStart(now) - (7 - i) * 7 * H24 + 12 * 36e5)), per = weeks.map((w) => ss.filter((s) => weekStart(s.start) === w).length), top = Math.max(p?.days || 1, ...per);
  const pains = ss.filter((s) => now - s.start < 30 * H24).flatMap((s) => s.items.filter((i) => i.pain).map((i) => `${BY[i.ex].n}, ${day(s.start)}`));
  const ws = weekSets(ss, now), exs = EX.filter((e) => exHistory(e.id, ss).length).sort((a, b) => exHistory(b.id, ss).length - exHistory(a.id, ss).length);
  const slot = el('div'), sel = el('select', { className: 'in', ariaLabel: 'Esercizio' }, ...exs.map((e) => el('option', { value: e.id, textContent: e.n })));
  const show = () => { const e = BY[sel.value]; if (!e) return; const h = exHistory(e.id, ss), best = record(e.id, ss); slot.replaceChildren(chart([...h].reverse().map((x) => ({ x: x.t, y: Math.max(...x.sets.map((s) => e.u === 'kg' ? e1(s) : s.r)) })), e.u === 'kg' ? 'kg' : ''), el('p', { className: 'mut', textContent: `${e.u === 'kg' ? 'Massimale stimato. ' : ''}Record ${setT(e, best)}, ${plural(h.length, 'seduta', 'sedute')}.` })); };
  sel.onchange = show; show();
  const table = (it) => { const e = BY[it.ex]; return el('div', {}, el('h3', { className: 'mt', textContent: e.n }), it.pain && el('small', { className: 'bl warn', textContent: 'Fastidio segnalato' }), el('table', { className: 'sets' }, ...it.sets.map((x, i) => el('tr', {}, el('td', { textContent: i + 1 }), el('td', {}, el('b', { textContent: setT(e, x) })), el('td', { textContent: x.rir == null ? '' : `margine ${x.rir >= 4 ? '4+' : x.rir}` })))), it.note && el('p', { className: 'mut', textContent: it.note })); };
  view.replaceChildren(el('div', { className: 'blue' }, el('a', { className: 'lnk wh', href: '#', textContent: 'Tutte le persone' }), el('h1', { textContent: d.username }), el('p', { className: 'mut', textContent: p ? `${GO[p.goal]}, ${LV[p.level].toLowerCase()}, ${p.days} giorni a settimana, ${kg(p.kg)} kg` : 'Non ha ancora compilato il profilo' })),
    el('div', { className: 'big' }, num(ss.filter((s) => now - s.start < 28 * H24).length, 'allenamenti in 4 settimane'), num(ss[0] ? ago(ss[0].start) : '–', 'ultimo allenamento'), num(gain == null ? '–' : `${gain >= 0 ? '+' : ''}${gain}%`, gain == null ? 'forza: servono 3 sedute' : 'forza dalla prima volta')),
    pains.length ? el('div', { className: 'why' }, el('b', { className: 'warn', textContent: 'Fastidi negli ultimi 30 giorni' }), ...pains.slice(0, 8).map((x) => el('div', { textContent: x }))) : '',
    p?.lim.length ? el('p', { className: 'why', textContent: 'Zone delicate: ' + p.lim.map((x) => LIM[x].toLowerCase()).join(', ') + '.' }) : '',
    el('h2', { textContent: 'Allenamenti per settimana' }), ...weeks.map((w, i) => bar(i === 7 ? 'Questa' : day(w), per[i], top, p ? `${per[i]} di ${p.days}` : String(per[i]))),
    ...(p ? [el('h2', { textContent: 'Serie di questa settimana' }), ...Object.entries(MUS).map(([m, n]) => { const t = weekTarget(m, p); return bar(n, ws[m], t, `${kg(ws[m])} di ${t}`); })] : []),
    el('h2', { textContent: 'Progressi per esercizio' }), ...(exs.length ? [sel, slot] : [el('p', { className: 'mut', textContent: 'Ancora nessun esercizio registrato.' })]),
    ...(body.length ? [el('h2', { textContent: 'Peso corporeo' }), chart(body.map((b) => ({ x: b.t, y: b.kg })), 'kg')] : []),
    el('h2', { textContent: 'Sedute' }), ...(ss.length ? ss.slice(0, 60).map((s) => el('details', { className: 'err' }, el('summary', {}, el('span', { className: 'un', textContent: `${day(s.start, { weekday: 'short', day: 'numeric', month: 'short' })}: ${s.title}` }), el('small', { textContent: `${plural(s.items.length, 'esercizio', 'esercizi')}, ${nSets(s)} serie, ${Math.round(volume(s)).toLocaleString('it-IT')} kg sollevati` })), ...s.items.map(table))) : [el('p', { className: 'mut', textContent: 'Nessuna seduta.' })]));
  scrollTo(0, 0);
}
const go = () => { const m = /^#c-([0-9a-f]{24})$/.exec(location.hash); return m ? client(m[1]) : list(); };
(async () => { if (await enter('trainer')) { addEventListener('hashchange', go); go(); } })();
