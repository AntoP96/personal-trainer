// Avvio: chi ha già fatto l'accesso entra subito, anche senza rete. Il server controlla ogni richiesta di dati.
(async () => {
  const toLogin = () => { localStorage.removeItem('pt-auth'); location.replace('/login.html'); };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  if (!localStorage.getItem('pt-auth')) {
    const s = await fetch('/api/login').then((r) => r.json()).catch(() => null);
    if (!s?.logged) return toLogin();
    if (s.must) return location.replace('/account.html');
    localStorage.setItem('pt-auth', s.id); localStorage.setItem('pt-me', JSON.stringify(s)); useLang(s.lang);
  } else {
    // Aggiorna ruolo e trainer senza far aspettare
    fetch('/api/login').then((r) => r.ok && r.json()).then((s) => { if (s?.logged && s.id === localStorage.getItem('pt-auth')) { localStorage.setItem('pt-me', JSON.stringify(s)); useLang(s.lang); } }).catch(() => {});
  }
  for (const f of ['claude-shim', 'data', 'engine', 'poses', 'figure', 'store', 'push', 'chat', 'app']) {
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = `/${f}.js`; s.onload = ok; s.onerror = no; document.body.append(s); });
  }
})().catch(() => { document.getElementById('app').innerHTML = `<p class="boot">${tx('pages.app.iCantLoadTheApp')}</p>`; });
