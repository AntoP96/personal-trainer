const HINT = { problema: 'Cosa stavi facendo e cosa è successo?', idea: 'Cosa ti piacerebbe trovare nell\'app?', altro: 'Scrivi qui' };
let kind = 'problema';
$('kinds').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.k; for (const x of $('kinds').children) x.setAttribute('aria-pressed', x === b); $('ft').placeholder = HINT[kind]; };
async function mine() {
  const d = await api('/api/feedback'); if (!d) return;
  $('mine').replaceChildren(...(d.rows.length ? d.rows.map((r) => el('div', { className: 'err' }, el('small', { className: 'bl', textContent: `${day(r.at, { day: 'numeric', month: 'short', year: 'numeric' })}, ${r.kind}, ${r.done ? 'chiusa' : 'aperta'}` }), el('div', { className: 'pre', textContent: r.body }), r.reply ? el('div', { className: 'why' }, el('b', { className: 'inl', textContent: 'Risposta: ' }), el('span', { className: 'pre', textContent: r.reply })) : null)) : [el('p', { className: 'mut', textContent: 'Non ne hai ancora inviate.' })]));
}
$('ff').onsubmit = async (e) => {
  e.preventDefault(); if ($('ft').value.trim().length < 5) return toast('Scrivi almeno qualche parola');
  $('send').disabled = true; const r = await api('/api/feedback', 'POST', { kind, text: $('ft').value }); $('send').disabled = false;
  if (r) { $('ft').value = ''; toast('Inviata agli amministratori. Grazie!'); mine(); }
};
(async () => { const me = await enter(); if (!me) return; if (me.must) return location.replace('/account.html'); if (me.role !== 'user' && document.referrer.includes('/trainer')) { $('back').href = '/trainer.html'; $('back').textContent = 'Le persone che segui'; } mine(); })();
