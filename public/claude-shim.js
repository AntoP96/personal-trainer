// Sostituisce i servizi che l'app usa dentro Claude (archivio, download, coach) con quelli di questo progetto.
(() => {
  const docs = new Map(), listeners = new Set();
  const uid = localStorage.getItem('pt-auth'), base = `data/users/${uid}/`;
  let rev = 0, first = false, pulling = null;
  const fail = (code) => Object.assign(new Error(code), { code });
  async function call(url, opt = {}) {
    let r;
    try { r = await fetch(url, { signal: AbortSignal.timeout(65000), ...opt }); } catch (e) { throw opt.signal?.aborted ? e : fail('unavailable'); }
    if (r.status === 401) { localStorage.removeItem('pt-auth'); location.replace('/login.html'); throw fail('revoked'); }
    if (r.status === 403) { location.replace('/account.html'); throw fail('revoked'); }
    if (!r.ok) throw fail({ 400: 'invalid_argument', 429: 'rate_limited', 501: 'not_granted' }[r.status] || 'unavailable');
    return r.json();
  }
  const send = (url, method, body, signal) => call(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), ...(signal ? { signal } : {}) });
  const snap = (id, v) => ({ id, exists: !!v, data: () => v, metadata: { fromCache: false, hasPendingWrites: false } });
  const pull = () => pulling ||= (async () => {
    try {
      let changed = !first, d;
      do { d = await call('/api/data?since=' + rev); if (d.user !== uid) { localStorage.removeItem('pt-auth'); location.replace('/'); return; } for (const x of d.docs) { docs.set(base + x.path, x.body); changed = true; } rev = d.rev; } while (d.more);
      first = true;
      if (changed) for (const f of listeners) f();
    } catch { /* senza rete: si riprova da solo */ } finally { pulling = null; }
  })();
  const listen = (f) => { listeners.add(f); if (first) queueMicrotask(f); else pull(); return () => listeners.delete(f); };
  const db = {
    doc: (path) => ({
      async set(body) { await send('/api/data', 'PUT', { user: uid, path: path.slice(base.length), body }); docs.set(path, body); },
      onSnapshot: (next) => listen(() => next(snap(path.split('/').pop(), docs.get(path)))),
    }),
    collection: (path) => ({
      onSnapshot: (next) => listen(() => next({ docs: [...docs].filter(([k]) => k.startsWith(path + '/')).map(([k, v]) => snap(k.split('/').pop(), v)), metadata: { fromCache: false } })),
    }),
  };
  addEventListener('online', pull);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pull(); });
  setInterval(() => { if (!document.hidden && !first) pull(); }, 15000);

  const downloads = {
    async save({ filename, data }) {
      const type = filename.endsWith('.json') ? 'application/json' : 'text/csv';
      const file = new File([data], filename, { type });
      if (matchMedia('(display-mode: standalone)').matches && navigator.canShare?.({ files: [file] })) {
        try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') throw fail('declined'); }
      }
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: filename });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    },
  };

  // Coach: gli strumenti (storico, crea seduta) girano nel telefono, la chiave API resta sul server.
  async function sample(input, { tools = [], signal, onText } = {}) {
    const messages = structuredClone(input), defs = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
    for (let i = 0; i < 6; i++) {
      const r = await send('/api/coach', 'POST', { messages, tools: defs }, signal);
      const text = r.content.filter((c) => c.type === 'text').map((c) => c.text).join('');
      if (r.stop_reason !== 'tool_use') { onText?.({ text, delta: text }); return { text, truncated: r.stop_reason === 'max_tokens' }; }
      messages.push({ role: 'assistant', content: r.content });
      const results = [];
      for (const c of r.content.filter((x) => x.type === 'tool_use')) {
        try { const out = await tools.find((t) => t.name === c.name).execute(c.input); results.push({ type: 'tool_result', tool_use_id: c.id, content: typeof out === 'string' ? out : JSON.stringify(out) }); }
        catch { results.push({ type: 'tool_result', tool_use_id: c.id, is_error: true, content: 'Strumento non riuscito' }); }
      }
      messages.push({ role: 'user', content: results });
    }
    throw fail('unavailable');
  }

  const services = { db, downloads, sample, user: { id: async () => uid } };
  window.claude = { use: async (n) => services[n] || null };
  window.PT = {
    info() { try { return JSON.parse(localStorage.getItem('pt-me')) || {}; } catch { return {}; } },
    panel() { return { admin: ['Pannello admin', '/admin.html'], trainer: ['Le persone che segui', '/trainer.html'] }[this.info().role]; },
    noauth: 'Dati salvati solo su questo dispositivo.',
    coach: 'Il coach non è attivo: aggiungi ANTHROPIC_API_KEY nelle variabili di Vercel. Il resto dell\'app funziona lo stesso.',
    async logout(pending) {
      const t = document.getElementById('toast'), say = (m) => { t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 4000); };
      if (pending) return say('Ci sono dati non ancora salvati online. Riprova tra poco, con la rete attiva.');
      try { await call('/api/login', { method: 'DELETE' }); } catch { return say('Serve la connessione per uscire.'); }
      for (const k of ['pt-auth', 'pt-v1', 'pt-me']) localStorage.removeItem(k); location.replace('/login.html');
    },
  };
})();
