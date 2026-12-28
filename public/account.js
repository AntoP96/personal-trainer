let me;
langSelect($('lang'), (l) => saveLang(l).catch(() => { $('lang').value = LANG; toast(tx('shared.youNeedAConnectionTry')); }));
$('pf').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!(await api('/api/password', 'POST', { old: $('old').value, next: $('new1').value }))) return;
  localStorage.setItem('pt-auth', me.id);
  if (me.must) return location.replace({ admin: '/admin.html', trainer: '/trainer.html' }[me.role] || '/');
  e.target.reset(); toast(tx('pages.account.passwordChangedYourOtherDevices'));
});
(async () => {
  me = await enter(); if (!me) return;
  $('who').textContent = `${me.username}, ${{ admin: 'admin', trainer: 'trainer', user: me.trainer ? `${tx('pages.account.coachedBy')} ` + me.trainer : tx('shared.user') }[me.role]}`;
  $('un').value = me.username; $('pw').hidden = false; $('must').hidden = !me.must; $('nav').hidden = false; $('back').hidden = me.must;
  const to = location.hash !== '#app' && { admin: ['/admin.html', tx('pages.account.backToThePanel')], trainer: ['/trainer.html', tx('shared.peopleYouCoach')] }[me.role];
  if (to) [$('back').href, $('back').textContent] = to;
})();
