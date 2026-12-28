// Scheda di una persona, modificabile dal suo trainer. La bozza resta in memoria finché non si salva.
const drafts = {};
const uid = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const itemOf = (e, t = {}) => ({ ex: e.id, sets: t.sets ?? (e.q === 'cardio' ? 1 : 3), lo: t.lo ?? (e.u === 'sec' ? 20 : e.u === 'min' ? 15 : 8), hi: t.hi ?? (e.u === 'sec' ? 45 : e.u === 'min' ? 15 : 12), rest: t.rest ?? (e.q === 'cardio' ? 0 : e.c ? 120 : 75), w: null, note: '', link: false });
const isDirty = () => Object.values(drafts).some((d) => d.dirty);
addEventListener('beforeunload', (e) => { if (isDirty()) e.preventDefault(); });

// Bozza di partenza: le sedute che l'app proporrebbe a quella persona, da rifinire a mano
function autoDays(p, ss) {
  const now = Date.now(), used = [], f = p.days <= 2 ? ['full', 'full'] : p.days === 3 ? ['full', 'full', 'full'] : p.days === 4 ? ['upper', 'lower', 'upper', 'lower'] : ['push', 'pull', 'legs'];
  return f.map((focus, k) => {
    const items = plan({ ...p, off: [...p.off, ...used] }, [], now, { focus }).items; used.push(...items.map((i) => i.ex));
    return { id: uid() + k, name: f.filter((x) => x === focus).length > 1 ? `${FNAME[focus]} ${'ABC'[f.slice(0, k).filter((x) => x === focus).length]}` : FNAME[focus], items: items.map((i) => itemOf(BY[i.ex], i.tgt)) };
  }).filter((d) => d.items.length);
}

async function program(id) {
  view.replaceChildren(el('p', { className: 'boot', textContent: 'Carico' }));
  const d = await api('/api/clients?id=' + encodeURIComponent(id)); if (!d) { location.hash = ''; return; }
  const p = cleanPro(d.profile), ss = d.sessions.map(cleanSes).filter(Boolean), saved = cleanProg(d.program);
  const toEdit = (g) => ({ note: g?.note || '', off: [...(g?.off || [])], days: (g?.days || []).map((x) => ({ ...x, items: x.items.map((i, k) => ({ ...i, link: !!i.ss && x.items[k + 1]?.ss === i.ss })) })), dirty: false, had: !!g });
  const g = drafts[id] ||= toEdit(saved), box = el('div'), state = el('small', { role: 'status' });
  const touch = () => { g.dirty = true; state.textContent = 'Modifiche non salvate'; };
  const field = (label, value, set, o = {}) => { const i = el('input', { className: 'in', value, inputMode: 'decimal', ...o }); i.oninput = () => { set(i.value); touch(); }; return el('label', { className: 'fx' }, el('span', { textContent: label }), i); };
  const numv = (s) => { const n = parseFloat(String(s).replace(',', '.')); return isFinite(n) ? n : NaN; };
  const icon = (text, label, fn, off) => el('button', { type: 'button', className: 'mini', textContent: text, ariaLabel: label, disabled: !!off, onclick: fn });
  const warn = (e) => {
    const l = [], h = exHistory(e.id, ss)[0], lim = p ? e.no.filter((x) => p.lim.includes(x)) : [];
    if (lim.length) l.push('zona delicata: ' + lim.map((x) => LIM[x].toLowerCase()).join(', '));
    if (h?.pain) l.push('fastidio segnalato il ' + day(h.t)); if (p && !p.eq.includes(e.q)) l.push('attrezzo che non ha'); if (p?.off.includes(e.id)) l.push('l\'ha escluso lui'); return l;
  };
  function pick(title, taken, done) {
    const q = el('input', { className: 'in', type: 'search', placeholder: 'Cerca esercizio, muscolo o attrezzo', ariaLabel: 'Cerca' }), out = el('div');
    const list = () => out.replaceChildren(...EX.filter((e) => !taken.includes(e.id) && q.value.toLowerCase().split(/\s+/).every((w) => `${e.n} ${MUS[e.m]} ${EQ[e.q]} ${e.k || ''}`.toLowerCase().includes(w))).map((e) => { const w = warn(e); return el('button', { className: 'pk', onclick: () => { $('dlg').close(); done(e); } }, el('b', { textContent: e.n }), el('small', { textContent: `${MUS[e.m]}, ${EQ[e.q].toLowerCase()}` }), w.length ? el('small', { className: 'warn', textContent: 'Attenzione, ' + w.join('; ') }) : null); }));
    q.oninput = list; list(); dialog(title, [q, out], [['Annulla', '', null]]);
  }
  function row(dd, it, k) {
    const e = BY[it.ex], n = dd.items.length, h = exHistory(it.ex, ss)[0], w = warn(e), cardio = e.q === 'cardio', unit = { kg: 'Rip.', rip: 'Rip.', sec: 'Secondi', min: 'Minuti' }[e.u];
    const move = (a) => () => { dd.items.splice(k, 1); dd.items.splice(k + a, 0, it); touch(); draw(); };
    const link = el('input', { type: 'checkbox', checked: it.link, onchange: () => { it.link = link.checked; touch(); draw(); } });
    return el('div', { className: 'pit' + (it.link || dd.items[k - 1]?.link ? ' ssl' : '') },
      el('div', { className: 'top' }, el('b', { textContent: e.n }), el('span', { className: 'mm' }, icon('↑', `Sposta su ${e.n}`, move(-1), !k), icon('↓', `Sposta giù ${e.n}`, move(1), k === n - 1), icon('×', `Togli ${e.n}`, () => { dd.items.splice(k, 1); touch(); draw(); }))),
      el('small', { className: 'bl', textContent: h ? `Ultima volta, ${day(h.t)}: ${h.sets.map((s) => setT(e, s)).join(', ')}` : 'Mai fatto' }), w.length ? el('small', { className: 'bl warn', textContent: 'Attenzione, ' + w.join('; ') }) : null,
      el('div', { className: 'fxs' }, ...(cardio ? [field('Minuti', it.hi, (v) => { it.lo = it.hi = Math.round(numv(v)); })] : [field('Serie', it.sets, (v) => { it.sets = Math.round(numv(v)); }), field(unit + ' da', it.lo, (v) => { it.lo = Math.round(numv(v)); }), field('a', it.hi, (v) => { it.hi = Math.round(numv(v)); }), field('Recupero s', it.rest, (v) => { it.rest = Math.round(numv(v)); })])),
      el('div', { className: 'fxs two' }, e.u === 'kg' || e.u === 'rip' ? field(e.per ? 'Carico, kg per mano' : e.u === 'rip' ? 'Peso extra, kg' : 'Carico, kg', it.w == null ? '' : kg(it.w), (v) => { it.w = v.trim() ? numv(v) : null; }, { placeholder: 'automatico' }) : null, field('Nota', it.note, (v) => { it.note = v; }, { inputMode: 'text', maxLength: 300, placeholder: 'es. presa stretta' })),
      k < n - 1 && !cardio && BY[dd.items[k + 1].ex].q !== 'cardio' ? el('label', { className: 'lk' }, link, 'In superserie con il successivo') : null);
  }
  function draw() {
    const note = el('textarea', { className: 'in', rows: 2, maxLength: 600, value: g.note, id: 'pnote', placeholder: 'es. Settimana di scarico: resta lontano dal limite' }); note.oninput = () => { g.note = note.value; touch(); };
    box.replaceChildren(
      !g.days.length ? el('div', { className: 'why' }, el('p', { textContent: 'Nessun giorno in scheda: finché è vuota usa gli allenamenti automatici.' }), p ? el('button', { className: 'btn', textContent: 'Parti da una bozza automatica', onclick: () => { g.days = autoDays({ ...p, off: [...p.off, ...g.off] }, ss); touch(); draw(); } }) : el('p', { textContent: 'La bozza automatica sarà disponibile quando avrà compilato il profilo.' })) : '',
      ...g.days.map((dd, k) => el('section', { className: 'pday' }, el('div', { className: 'top' }, el('input', { className: 'in nm2', value: dd.name, maxLength: 40, ariaLabel: `Nome del giorno ${k + 1}`, oninput: (e) => { dd.name = e.target.value; touch(); } }),
        el('span', { className: 'mm' }, icon('↑', `Sposta prima ${dd.name}`, () => { g.days.splice(k, 1); g.days.splice(k - 1, 0, dd); touch(); draw(); }, !k), icon('↓', `Sposta dopo ${dd.name}`, () => { g.days.splice(k, 1); g.days.splice(k + 1, 0, dd); touch(); draw(); }, k === g.days.length - 1))),
      el('p', { className: 'mut', textContent: dd.items.length ? `${plural(dd.items.length, 'esercizio', 'esercizi')}, circa ${estMins(dd.items.map((i) => ({ ex: i.ex, tgt: { sets: i.sets || 0, rest: i.link ? 10 : i.rest || 0, reps: i.hi || 0 } })))} minuti` : 'Aggiungi almeno un esercizio.' }),
      ...dd.items.map((it, i) => row(dd, it, i)),
      el('div', { className: 'row' }, el('button', { className: 'btn', textContent: 'Aggiungi esercizio', disabled: dd.items.length >= 20, onclick: () => pick('Aggiungi esercizio', [...dd.items.map((i) => i.ex), ...g.off], (e) => { dd.items.push(itemOf(e)); touch(); draw(); }) }), el('button', { className: 'btn', textContent: 'Duplica', disabled: g.days.length >= 7, onclick: () => { g.days.splice(k + 1, 0, { ...structuredClone(dd), id: uid(), name: (dd.name + ' copia').slice(0, 40) }); touch(); draw(); } })),
      el('button', { className: 'lnk red2', textContent: 'Elimina giorno', onclick: () => dialog(`Eliminare ${dd.name}?`, ['Le sedute già fatte restano nello storico.'], [['Elimina', 'red', () => { g.days = g.days.filter((x) => x !== dd); touch(); draw(); }], ['Annulla', '', null]]) }))),
      g.days.length < 7 ? el('p', {}, el('button', { className: 'btn', textContent: 'Aggiungi giorno', onclick: () => { g.days.push({ id: uid(), name: 'Giorno ' + 'ABCDEFG'[g.days.length], items: [] }); touch(); draw(); } })) : '',
      el('h2', { textContent: 'Nota generale' }), el('label', { htmlFor: 'pnote', className: 'mut', textContent: 'La legge ogni volta che apre la seduta.' }), note,
      el('h2', { textContent: 'Esercizi da evitare' }), el('p', { className: 'mut', textContent: 'L\'app non glieli propone più, nemmeno come alternativa.' }), ...g.off.map((x) => el('div', { className: 'it2' }, el('span', { textContent: BY[x].n }), icon('×', `Togli ${BY[x].n} dagli esclusi`, () => { g.off = g.off.filter((y) => y !== x); touch(); draw(); }))),
      el('button', { className: 'btn', textContent: 'Escludi un esercizio', onclick: () => pick('Escludi un esercizio', [...g.off, ...g.days.flatMap((x) => x.items.map((i) => i.ex))], (e) => { g.off.push(e.id); touch(); draw(); }) }),
      g.had ? el('p', { className: 'mt' }, el('button', { className: 'btn red', textContent: 'Elimina scheda', onclick: () => dialog('Eliminare la scheda?', [`${d.username} torna agli allenamenti automatici. Anche gli esercizi esclusi tornano disponibili. Lo storico resta.`], [['Elimina', 'red', async () => { if (await api('/api/clients', 'DELETE', { id })) { delete drafts[id]; toast('Scheda eliminata'); location.hash = '#c-' + id; } }], ['Annulla', '', null]]) })) : '');
  }
  const say = (m) => { toast(m); return null; };
  const save = async () => {
    for (const dd of g.days) {
      if (!dd.items.length) return say(`${dd.name || 'Un giorno'}: aggiungi almeno un esercizio o eliminalo`);
      for (const i of dd.items) {
        const n = `${dd.name}, ${BY[i.ex].n}: `, bad = (v, a, b) => !(v >= a && v <= b);
        if (bad(i.sets, 1, 10)) return say(n + 'serie da 1 a 10'); if (bad(i.lo, 1, 600) || bad(i.hi, 1, 600)) return say(n + 'controlla le ripetizioni'); if (i.lo > i.hi) return say(n + 'il minimo supera il massimo'); if (bad(i.rest, 0, 600)) return say(n + 'recupero da 0 a 600 secondi'); if (i.w != null && bad(i.w, 0, 999)) return say(n + 'controlla il carico');
      }
    }
    btn.disabled = true;
    const days = g.days.map((dd) => { let c = 0; return { id: dd.id, name: dd.name, items: dd.items.map((i, k) => { const prev = dd.items[k - 1]?.link, on = prev || (i.link && k < dd.items.length - 1); if (on && !prev) c++; return { ex: i.ex, sets: i.sets, lo: i.lo, hi: i.hi, rest: i.rest, w: i.w, note: i.note, ...(on ? { ss: 'g' + c } : {}) }; }) }; });
    const sent = JSON.stringify(g), r = await api('/api/clients', 'PUT', { id, program: { note: g.note, off: g.off, days } }); btn.disabled = false;
    if (!r) return;
    g.had = true; if (JSON.stringify({ ...g, had: JSON.parse(sent).had }) === sent) { g.dirty = false; state.textContent = 'Salvata'; } toast(`Scheda salvata: ${d.username} la trova alla prossima apertura`); draw();
  };
  const btn = el('button', { className: 'btn go fix', textContent: 'Salva scheda', onclick: save });
  view.replaceChildren(el('div', { className: 'blue' }, el('a', { className: 'lnk wh', href: '#c-' + id, textContent: 'Andamento' }), el('h1', { textContent: `Scheda di ${d.username}` }), el('p', { className: 'mut', textContent: 'Tu scegli esercizi, serie e ripetizioni. Dove lasci il carico vuoto, l\'app lo adatta dopo ogni seduta.' })), box, el('div', { className: 'savebar' }, state, btn));
  state.textContent = g.dirty ? 'Modifiche non salvate' : saved ? `Ultima modifica ${day(saved.at)}` : 'Non ancora salvata'; draw(); scrollTo(0, 0);
}
