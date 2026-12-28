let me;
$('pf').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!(await api('/api/password', 'POST', { old: $('old').value, next: $('new1').value }))) return;
  localStorage.setItem('pt-auth', me.id);
  if (me.must) return location.replace({ admin: '/admin.html', trainer: '/trainer.html' }[me.role] || '/');
  e.target.reset(); toast('Password cambiata. Gli altri dispositivi dovranno rientrare.');
});
(async () => {
  me = await enter(); if (!me) return;
  $('who').textContent = `${me.username}, ${{ admin: 'admin', trainer: 'trainer', user: me.trainer ? 'seguito da ' + me.trainer : 'utente' }[me.role]}`;
  $('un').value = me.username; $('pw').hidden = false; $('must').hidden = !me.must; $('nav').hidden = false; $('back').hidden = me.must;
  $('back').href = { admin: '/admin.html', trainer: '/trainer.html' }[me.role] || '/';
})();
