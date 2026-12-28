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
  view.replaceChildren(el('p', { className: 'boot', textContent: tx('shared.energised') }));
  const d = await api('/api/clients?id=' + encodeURIComponent(id)); if (!d) { location.hash = ''; return; }
  const p = cleanPro(d.profile), ss = d.sessions.map(cleanSes).filter(Boolean), saved = cleanProg(d.program);
  const toEdit = (g) => ({ note: g?.note || '', off: [...(g?.off || [])], days: (g?.days || []).map((x) => ({ ...x, items: x.items.map((i, k) => ({ ...i, link: !!i.ss && x.items[k + 1]?.ss === i.ss })) })), dirty: false, had: !!g });
  const g = drafts[id] ||= toEdit(saved), box = el('div'), state = el('small', { role: 'status' });
  const touch = () => { g.dirty = true; state.textContent = tx('pages.program.unsavedChanges'); };
  const field = (label, value, set, o = {}) => { const i = el('input', { className: 'in', value, inputMode: 'decimal', ...o }); i.oninput = () => { set(i.value); touch(); }; return el('label', { className: 'fx' }, el('span', { textContent: label }), i); };
  const numv = (s) => { const n = parseFloat(String(s).replace(',', '.')); return isFinite(n) ? n : NaN; };
  const icon = (text, label, fn, off) => el('button', { type: 'button', className: 'mini', textContent: text, ariaLabel: label, disabled: !!off, onclick: fn });
  const warn = (e) => {
    const l = [], h = exHistory(e.id, ss)[0], lim = p ? e.no.filter((x) => p.lim.includes(x)) : [];
    if (lim.length) l.push(`${tx('pages.program.sensitiveArea')} ` + lim.map((x) => LIM[x].toLowerCase()).join(', '));
    if (h?.pain) l.push(`${tx('pages.program.discomfortReportedOn')} ` + day(h.t)); if (p && !p.eq.includes(e.q)) l.push(tx('pages.program.equipmentTheyDontHave')); if (p?.off.includes(e.id)) l.push(tx('pages.program.theyExcludedIt')); return l;
  };
  function pick(title, taken, done) {
    const q = el('input', { className: 'in', type: 'search', placeholder: tx('pages.program.searchExerciseMuscleOrEquipment'), ariaLabel: tx('shared.search') }), out = el('div');
    const list = () => out.replaceChildren(...EX.filter((e) => !taken.includes(e.id) && q.value.toLowerCase().split(/\s+/).every((w) => `${e.n} ${MUS[e.m]} ${EQ[e.q]} ${e.k || ''}`.toLowerCase().includes(w))).map((e) => { const w = warn(e); return el('button', { className: 'pk', onclick: () => { $('dlg').close(); done(e); } }, el('b', { textContent: e.n }), el('small', { textContent: `${MUS[e.m]}, ${EQ[e.q].toLowerCase()}` }), w.length ? el('small', { className: 'warn', textContent: `${tx('pages.program.careful')} ` + w.join('; ') }) : null); }));
    q.oninput = list; list(); dialog(title, [q, out], [[tx('shared.cancel'), '', null]]);
  }
  function row(dd, it, k) {
    const e = BY[it.ex], n = dd.items.length, h = exHistory(it.ex, ss)[0], w = warn(e), cardio = e.q === 'cardio', unit = { kg: tx('pages.program.reps'), rip: tx('pages.program.reps'), sec: tx('pages.program.seconds'), min: tx('pages.program.minutes') }[e.u];
    const move = (a) => () => { dd.items.splice(k, 1); dd.items.splice(k + a, 0, it); touch(); draw(); };
    const link = el('input', { type: 'checkbox', checked: it.link, onchange: () => { it.link = link.checked; touch(); draw(); } });
    return el('div', { className: 'pit' + (it.link || dd.items[k - 1]?.link ? ' ssl' : '') },
      el('div', { className: 'top' }, el('b', { textContent: e.n }), el('span', { className: 'mm' }, icon('↑', tx('pages.program.moveUp', { exercise: e.n }), move(-1), !k), icon('↓', tx('pages.program.moveDown', { exercise: e.n }), move(1), k === n - 1), icon('×', tx('pages.program.remove', { exercise: e.n }), () => { dd.items.splice(k, 1); touch(); draw(); }))),
      el('small', { className: 'bl', textContent: h ? tx('pages.program.lastTime', { date: day(h.t), sets: h.sets.map((s) => setT(e, s)).join(', ') }) : tx('pages.program.neverDone') }), w.length ? el('small', { className: 'bl warn', textContent: `${tx('pages.program.careful')} ` + w.join('; ') }) : null,
      el('div', { className: 'fxs' }, ...(cardio ? [field(tx('pages.program.minutes'), it.hi, (v) => { it.lo = it.hi = Math.round(numv(v)); })] : [field(tx('shared.sets2'), it.sets, (v) => { it.sets = Math.round(numv(v)); }), field(unit + ` ${tx('pages.program.from')}`, it.lo, (v) => { it.lo = Math.round(numv(v)); }), field(tx('pages.program.to'), it.hi, (v) => { it.hi = Math.round(numv(v)); }), field(tx('pages.program.restS'), it.rest, (v) => { it.rest = Math.round(numv(v)); })])),
      el('div', { className: 'fxs two' }, e.u === 'kg' || e.u === 'rip' ? field(e.per ? tx('pages.program.weightKgPerHand') : e.u === 'rip' ? tx('pages.program.extraWeightKg') : tx('pages.program.weightKg'), it.w == null ? '' : kg(it.w), (v) => { it.w = v.trim() ? numv(v) : null; }, { placeholder: tx('pages.program.automatic') }) : null, field(tx('shared.note'), it.note, (v) => { it.note = v; }, { inputMode: 'text', maxLength: 300, placeholder: tx('pages.program.eGNarrowGrip') })),
      k < n - 1 && !cardio && BY[dd.items[k + 1].ex].q !== 'cardio' ? el('label', { className: 'lk' }, link, tx('pages.program.supersetWithTheNextOne')) : null);
  }
  function draw() {
    const note = el('textarea', { className: 'in', rows: 2, maxLength: 600, value: g.note, id: 'pnote', placeholder: tx('pages.program.eGDeloadWeekStay') }); note.oninput = () => { g.note = note.value; touch(); };
    box.replaceChildren(
      !g.days.length ? el('div', { className: 'why' }, el('p', { textContent: tx('pages.program.noDaysInTheProgramme') }), p ? el('button', { className: 'btn', textContent: tx('pages.program.startFromAnAutomaticDraft'), onclick: () => { g.days = autoDays({ ...p, off: [...p.off, ...g.off] }, ss); touch(); draw(); } }) : el('p', { textContent: tx('pages.program.theAutomaticDraftWillBe') })) : '',
      ...g.days.map((dd, k) => el('section', { className: 'pday' }, el('div', { className: 'top' }, el('input', { className: 'in nm2', value: dd.name, maxLength: 40, ariaLabel: tx('pages.program.nameOfDay', { index: k + 1 }), oninput: (e) => { dd.name = e.target.value; touch(); } }),
        el('span', { className: 'mm' }, icon('↑', tx('pages.program.moveEarlier', { name: dd.name }), () => { g.days.splice(k, 1); g.days.splice(k - 1, 0, dd); touch(); draw(); }, !k), icon('↓', tx('pages.program.moveLater', { name: dd.name }), () => { g.days.splice(k, 1); g.days.splice(k + 1, 0, dd); touch(); draw(); }, k === g.days.length - 1))),
      el('p', { className: 'mut', textContent: dd.items.length ? `${tx('pages.program.aboutMinutes', { exercises: plural(dd.items.length, tx('shared.exercise2'), tx('shared.exercises')), minutes: estMins(dd.items.map((i) => ({ ex: i.ex, tgt: { sets: i.sets || 0, rest: i.link ? 10 : i.rest || 0, reps: i.hi || 0 } }))) })}` : tx('pages.program.addAtLeastOneExercise') }),
      ...dd.items.map((it, i) => row(dd, it, i)),
      el('div', { className: 'row' }, el('button', { className: 'btn', textContent: tx('shared.addExercise'), disabled: dd.items.length >= 20, onclick: () => pick(tx('shared.addExercise'), [...dd.items.map((i) => i.ex), ...g.off], (e) => { dd.items.push(itemOf(e)); touch(); draw(); }) }), el('button', { className: 'btn', textContent: tx('pages.program.duplicate'), disabled: g.days.length >= 7, onclick: () => { g.days.splice(k + 1, 0, { ...structuredClone(dd), id: uid(), name: (dd.name + ` ${tx('pages.program.copy')}`).slice(0, 40) }); touch(); draw(); } })),
      el('button', { className: 'lnk red2', textContent: tx('pages.program.deleteDay'), onclick: () => dialog(tx('shared.delete2', { name: dd.name }), [tx('pages.program.completedSessionsStayInThe')], [[tx('shared.delete'), 'red', () => { g.days = g.days.filter((x) => x !== dd); touch(); draw(); }], [tx('shared.cancel'), '', null]]) }))),
      g.days.length < 7 ? el('p', {}, el('button', { className: 'btn', textContent: tx('pages.program.addDay'), onclick: () => { g.days.push({ id: uid(), name: `${tx('shared.day')} ` + 'ABCDEFG'[g.days.length], items: [] }); touch(); draw(); } })) : '',
      el('h2', { textContent: tx('pages.program.generalNote') }), el('label', { htmlFor: 'pnote', className: 'mut', textContent: tx('pages.program.theySeeItEveryTime') }), note,
      el('h2', { textContent: tx('pages.program.exercisesToAvoid') }), el('p', { className: 'mut', textContent: tx('pages.program.theAppNoLongerSuggests') }), ...g.off.map((x) => el('div', { className: 'it2' }, el('span', { textContent: BY[x].n }), icon('×', tx('pages.program.removeFromTheExcludedList', { exercise: BY[x].n }), () => { g.off = g.off.filter((y) => y !== x); touch(); draw(); }))),
      el('button', { className: 'btn', textContent: tx('pages.program.excludeAnExercise'), onclick: () => pick(tx('pages.program.excludeAnExercise'), [...g.off, ...g.days.flatMap((x) => x.items.map((i) => i.ex))], (e) => { g.off.push(e.id); touch(); draw(); }) }),
      g.had ? el('p', { className: 'mt' }, el('button', { className: 'btn red', textContent: tx('pages.program.deleteProgramme'), onclick: () => dialog(tx('pages.program.deleteTheProgramme'), [tx('pages.program.goesBackToAutomaticWorkouts', { name: d.username })], [[tx('shared.delete'), 'red', async () => { if (await api('/api/clients', 'DELETE', { id })) { delete drafts[id]; toast(tx('pages.program.programmeDeleted')); location.hash = '#c-' + id; } }], [tx('shared.cancel'), '', null]]) })) : '');
  }
  const say = (m) => { toast(m); return null; };
  const save = async () => {
    for (const dd of g.days) {
      if (!dd.items.length) return say(tx('pages.program.addAtLeastOneExerciseOr', { name: dd.name || tx('pages.program.aDay') }));
      for (const i of dd.items) {
        const n = `${dd.name}, ${BY[i.ex].n}: `, bad = (v, a, b) => !(v >= a && v <= b);
        if (bad(i.sets, 1, 10)) return say(n + tx('pages.program.setsFrom1To10')); if (bad(i.lo, 1, 600) || bad(i.hi, 1, 600)) return say(n + tx('pages.program.checkTheReps')); if (i.lo > i.hi) return say(n + tx('pages.program.theMinimumIsAboveThe')); if (bad(i.rest, 0, 600)) return say(n + tx('pages.program.restFrom0To600')); if (i.w != null && bad(i.w, 0, 999)) return say(n + tx('pages.program.checkTheWeight'));
      }
    }
    btn.disabled = true;
    const days = g.days.map((dd) => { let c = 0; return { id: dd.id, name: dd.name, items: dd.items.map((i, k) => { const prev = dd.items[k - 1]?.link, on = prev || (i.link && k < dd.items.length - 1); if (on && !prev) c++; return { ex: i.ex, sets: i.sets, lo: i.lo, hi: i.hi, rest: i.rest, w: i.w, note: i.note, ...(on ? { ss: 'g' + c } : {}) }; }) }; });
    const sent = JSON.stringify(g), r = await api('/api/clients', 'PUT', { id, program: { note: g.note, off: g.off, days } }); btn.disabled = false;
    if (!r) return;
    g.had = true; if (JSON.stringify({ ...g, had: JSON.parse(sent).had }) === sent) { g.dirty = false; state.textContent = tx('pages.program.saved'); } toast(tx('pages.program.programmeSavedWillSeeIt', { name: d.username })); draw();
  };
  const btn = el('button', { className: 'btn go fix', textContent: tx('pages.program.saveProgramme'), onclick: save });
  view.replaceChildren(el('div', { className: 'blue' }, el('a', { className: 'lnk wh', href: '#c-' + id, textContent: tx('shared.trend') }), el('h1', { textContent: tx('pages.program.sProgramme', { name: d.username }) }), el('p', { className: 'mut', textContent: tx('pages.program.youChooseExercisesSetsAnd') })), box, el('div', { className: 'savebar' }, state, btn));
  state.textContent = g.dirty ? tx('pages.program.unsavedChanges') : saved ? tx('pages.program.lastEdited', { date: day(saved.at) }) : tx('pages.program.notSavedYet'); draw(); scrollTo(0, 0);
}
