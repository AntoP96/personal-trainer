const f = document.getElementById('f'), err = document.getElementById('err'), go = document.getElementById('go');
// Scelta esplicita: al prossimo accesso si salva sul profilo
langSelect(document.getElementById('lang'), (l) => { sessionStorage.setItem('pt-pick', l); if (setLang(l)) location.reload(); });
f.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.textContent = ''; go.disabled = true; go.textContent = tx('pages.login.signingIn');
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: f.username.value, password: f.password.value, lang: sessionStorage.getItem('pt-pick'), dev: LANG }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { sessionStorage.removeItem('pt-pick'); setLang(d.lang); if (d.must) return location.replace('/account.html'); localStorage.setItem('pt-auth', d.id); localStorage.setItem('pt-me', JSON.stringify(d));
      location.replace({ admin: '/admin.html', trainer: '/trainer.html' }[d.role] || '/'); return; }
    err.textContent = errTxt(d.error);
  } catch { err.textContent = tx('pages.login.noConnectionTryAgainWhen'); }
  go.disabled = false; go.textContent = tx('pages.login.signIn');
});
