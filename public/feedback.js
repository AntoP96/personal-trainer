const KIND = txEnum('TicketKind', ['problema', 'idea', 'altro']), HINT = txEnum('TicketHint', ['problema', 'idea', 'altro']);
let kind = 'problema';
$('kinds').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.k; for (const x of $('kinds').children) x.setAttribute('aria-pressed', x === b); $('ft').placeholder = HINT[kind]; };
async function mine() {
  const d = await api('/api/feedback'); if (!d) return;
  $('mine').replaceChildren(...(d.rows.length ? d.rows.map((r) => el('div', { className: 'err' }, el('small', { className: 'bl', textContent: `${day(r.at, { day: 'numeric', month: 'short', year: 'numeric' })}, ${KIND[r.kind].toLowerCase()}, ${r.done ? tx('pages.feedback.closed') : tx('pages.feedback.open')}` }), el('div', { className: 'pre', textContent: r.body }), r.reply ? el('div', { className: 'why' }, el('b', { className: 'inl', textContent: `${tx('shared.reply')} ` }), el('span', { className: 'pre', textContent: r.reply })) : null)) : [el('p', { className: 'mut', textContent: tx('pages.feedback.youHaventSentAnyYet') })]));
}
$('ff').onsubmit = async (e) => {
  e.preventDefault(); if ($('ft').value.trim().length < 5) return toast(tx('pages.feedback.writeAtLeastAFew'));
  $('send').disabled = true; const r = await api('/api/feedback', 'POST', { kind, text: $('ft').value }); $('send').disabled = false;
  if (r) { $('ft').value = ''; toast(tx('pages.feedback.sentToTheAdministratorsThank')); mine(); }
};
(async () => { const me = await enter(); if (!me) return; if (me.must) return location.replace('/account.html'); if (me.role !== 'user' && location.hash === '#trainer') { $('back').href = '/trainer.html'; $('back').textContent = tx('shared.peopleYouCoach'); } mine(); })();
