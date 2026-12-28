// Conversazione con il trainer. La stessa scheda serve all'app (Coach) e alla pagina del trainer.
const Chat = (() => {
  const mk = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  async function call(url, body) {
    let r, d;
    try { r = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); d = await r.json(); } catch { throw new Error(tx('shared.noConnection')); }
    if (r.status === 401) { localStorage.removeItem('pt-auth'); location.replace('/login.html'); }
    if (r.status === 403 && d.must) location.replace('/account.html');
    if (!r.ok) throw new Error(errTxt(d.error));
    return d;
  }
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

  // other: id della persona seguita, oppure niente per parlare con il proprio trainer
  function open(other, onRead) {
    const msgs = new Map(), log = mk('div', { className: 'chat', role: 'log', ariaLive: 'polite' }), more = mk('button', { className: 'btn', textContent: tx('pages.chat.earlierMessages'), hidden: true });
    const box = mk('textarea', { className: 'in', rows: 2, maxLength: 2000, placeholder: tx('pages.chat.writeAMessage'), ariaLabel: tx('shared.message') }), go = mk('button', { className: 'btn go fix', textContent: tx('shared.send') });
    const form = mk('form', { className: 'row send', hidden: true }, box, go), err = mk('p', { className: 'warn', role: 'alert' }), title = mk('p', { className: 'mut', textContent: tx('pages.chat.loading') });
    const node = mk('div', {}, title, more, log, err, form);
    let timer, hot = Date.now(), key = null, busy = false, first = true, older = false;
    const bottom = () => { if (node.isConnected) form.scrollIntoView({ block: 'end' }); };
    function draw() {
      const l = [...msgs.values()].sort((a, b) => a.id - b.id), out = []; let prev;
      const lastMine = l.filter((m) => m.mine).at(-1);
      for (const m of l) {
        if (!prev || !sameDay(prev.at, m.at)) out.push(mk('p', { className: 'when', textContent: sameDay(m.at, Date.now()) ? tx('shared.today') : dateTxt(m.at, { weekday: 'short', day: 'numeric', month: 'short' }) }));
        const hour = new Date(m.at).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' });
        out.push(mk('div', { className: 'msg' + (m.mine ? ' me' : '') }, mk('span', { textContent: m.text }), mk('small', { textContent: hour + (m === lastMine && m.seen ? tx('pages.chat.read') : '') }))); prev = m;
      }
      log.replaceChildren(...out);
    }
    async function load(before) {
      const q = new URLSearchParams(); if (other) q.set('with', other); if (before) q.set('before', before);
      const d = await call('/api/messages?' + q), size = msgs.size, old = [...msgs.values()].some((m) => m.mine && !m.seen);
      if (!d.peer) { title.textContent = tx('pages.chat.youDontHaveATrainer'); form.hidden = true; msgs.clear(); draw(); return; }
      const news = d.rows.some((m) => !msgs.has(m.id) && !m.mine);
      for (const m of d.rows) msgs.set(m.id, m);
      title.textContent = other ? tx('pages.chat.messagesAreDeletedAfter30') : tx('pages.chat.yourTrainerIsMessagesAre', { name: d.peer }) + (msgs.size ? '' : ` ${tx('pages.chat.writeToThemWheneverYou')}`); form.hidden = false;
      if (before || !older) { more.hidden = !d.more; if (before) older = true; }
      if (msgs.size !== size || old) draw();
      if (news) { hot = Date.now(); onRead?.(); }
      if (!before && msgs.size !== size && (first || news)) bottom(); first = false;
    }
    // Controlla spesso solo mentre la chat è viva e sullo schermo, così il database può riposare
    async function poll() {
      clearTimeout(timer); if (!node.isConnected) return;
      if (!document.hidden && !busy) { busy = true; try { await load(); if (!key) err.textContent = ''; } catch (e) { err.textContent = first ? e.message : ''; if (first) title.textContent = ''; } busy = false; }
      timer = setTimeout(poll, Date.now() - hot < 120000 ? 5000 : 30000);
    }
    more.onclick = async () => { more.disabled = true; const h = document.documentElement.scrollHeight; try { await load(Math.min(...msgs.keys())); scrollBy(0, document.documentElement.scrollHeight - h); } catch (e) { err.textContent = e.message; } more.disabled = false; };
    box.oninput = () => { key = null; hot = Date.now(); };
    form.onsubmit = async (e) => {
      e.preventDefault(); e.stopPropagation(); const text = box.value.trim(); if (!text || go.disabled) return;
      key ||= Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12); go.disabled = true; err.textContent = ''; hot = Date.now();
      try { await call('/api/messages', { with: other || null, text, key }); key = null; if (box.value.trim() === text) box.value = ''; await load().catch(() => {}); bottom(); }
      catch (x) { err.textContent = x.message + tx('pages.chat.yourMessageIsStillHere'); }
      go.disabled = false;
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden && node.isConnected) { hot = Date.now(); poll(); } });
    return { node, start() { hot = Date.now(); poll(); bottom(); } };
  }
  return { open, count: () => call('/api/messages?count=1').catch(() => null) };
})();
