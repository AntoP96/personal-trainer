const f = document.getElementById('f'), err = document.getElementById('err'), go = document.getElementById('go');
f.addEventListener('submit', async (e) => {
  e.preventDefault();
  err.textContent = ''; go.disabled = true; go.textContent = 'Accesso in corso';
  try {
    const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ user: f.username.value, password: f.password.value }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { if (d.must) return location.replace('/account.html'); localStorage.setItem('pt-auth', d.id); localStorage.setItem('pt-me', JSON.stringify(d));
      location.replace({ admin: '/admin.html', trainer: '/trainer.html' }[d.role] || '/'); return; }
    err.textContent = d.error || 'Accesso non riuscito. Riprova.';
  } catch { err.textContent = 'Nessuna connessione. Riprova quando sei online.'; }
  go.disabled = false; go.textContent = 'Accedi';
});
