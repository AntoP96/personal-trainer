// Notifiche dei messaggi. Su iPhone esistono solo nell'app aggiunta alla schermata Home (iOS 16.4 o successivo).
const Push = (() => {
  const mk = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const home = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const reg = async () => { await navigator.serviceWorker.register('/sw.js'); return navigator.serviceWorker.ready; };
  const current = async () => (can ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null);
  // Scelta della persona su questo dispositivo: resta anche dopo l'uscita, così al rientro si riattivano da sole
  const slot = () => 'pt-push-' + localStorage.getItem('pt-auth');
  const choice = (v) => { try { if (v) localStorage.setItem(slot(), v); return localStorage.getItem(slot()); } catch { return null; } };
  const state = async () => (!can ? 'none' : Notification.permission === 'denied' ? 'denied' : choice() !== 'off' && await current() ? 'on' : 'off');
  async function call(method, body) {
    let r, d; try { r = await fetch('/api/push', method === 'GET' ? {} : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); d = await r.json(); } catch { throw new Error('offline'); }
    if (!r.ok) throw new Error(d.error); return d;
  }
  const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  async function subscribe() {
    const { key } = await call('GET'), r = await reg(), want = bytes(key); let s = await r.pushManager.getSubscription();
    const has = s?.options.applicationServerKey && new Uint8Array(s.options.applicationServerKey);
    if (s && has && String(has) !== String(want)) { await s.unsubscribe(); s = null; }
    return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
  }
  // A ogni apertura rinnova l'iscrizione, che si perde uscendo o può cambiare da sola
  async function sync() {
    try {
      if (!can || Notification.permission !== 'granted' || choice() === 'off' || !(choice() === 'on' || await current())) return;
      await call('POST', (await subscribe()).toJSON()); choice('on'); dispatchEvent(new Event('pt-push'));
    } catch { /* alla prossima apertura */ }
  }
  async function off() { try { const s = await current(); if (!s) return; await call('DELETE', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } catch { /* niente da togliere */ } }

  // Da chiamare dopo un tocco: il telefono mostra la sua richiesta solo così
  async function turnOn() {
    try {
      if (await Notification.requestPermission() !== 'granted') return '';
      const r = await call('POST', { ...(await subscribe()).toJSON(), test: true }); choice('on');
      return r.sent ? tx('pages.push.iveSentYouATest') : tx('pages.push.notificationsAreOnButThe');
    } catch (e) { return e.message === 'offline' ? tx('shared.youNeedAConnectionTry') : tx('pages.push.iCouldntTurnThemOn'); }
  }
  // All'apertura le propone una volta. Con "Non ora" lo richiede dopo 14 giorni, mai se sono già state negate.
  async function ask(why) {
    if (choice() === 'off' || await state() === 'on') return;
    const install = ios && !home && !can; let last = 0; try { last = +localStorage.getItem('pt-ask') || 0; } catch { /* memoria non disponibile */ }
    if ((!install && (!can || Notification.permission !== 'default')) || Date.now() - last < 14 * 864e5 || document.querySelector('dialog[open]')) return;
    const later = mk('button', { className: 'btn', textContent: install ? tx('pages.push.gotIt') : tx('pages.push.notNow') }), go = mk('button', { className: 'btn go', textContent: tx('pages.push.turnOnNotifications') }), text = mk('p', { role: 'status', textContent: install ? tx('pages.push.onIphoneNotificationsOnlyReach') : why });
    const d = mk('dialog', { className: 'ask' }, mk('h2', { textContent: install ? tx('pages.push.addForentraToYourHome') : tx('pages.push.doYouWantToGet') }), text, install ? null : go, later);
    d.setAttribute('aria-label', tx('shared.notifications'));
    d.onclose = () => { try { localStorage.setItem('pt-ask', Date.now()); } catch { /* lo richiederà */ } d.remove(); };
    later.onclick = () => d.close();
    go.onclick = async () => { go.disabled = true; const m = await turnOn(); dispatchEvent(new Event('pt-push')); if (!m) return d.close(); text.textContent = m; go.remove(); later.textContent = tx('shared.close'); };
    document.body.append(d); d.showModal();
  }

  function box() {
    const node = mk('div', { className: 'push' }); let said = '';
    const show = async () => {
      if (!node.isConnected) said = '';
      const text = (t) => mk('p', { className: 'mut', textContent: t }), msg = said ? mk('p', { role: 'status', textContent: said }) : null;
      if (!can) return node.replaceChildren(text(ios && !home ? tx('pages.push.toGetNotificationsOpenThe') : tx('pages.push.thisBrowserDoesntSupportNotifications')));
      if (Notification.permission === 'denied') return node.replaceChildren(text(ios ? tx('pages.push.notificationsBlockedToTurnThem') : /Android/.test(navigator.userAgent) ? tx('pages.push.notificationsBlockedToTurnThemBack') : tx('pages.push.notificationsBlockedTurnThemBack')));
      const on = await state() === 'on', b = mk('button', { className: on ? 'lnk' : 'btn', textContent: on ? tx('pages.push.turnOff') : tx('pages.push.turnOnNotifications') });
      b.onclick = async () => {
        b.disabled = true; said = '';
        if (on) { choice('off'); await off(); } else said = await turnOn();
        dispatchEvent(new Event('pt-push'));
      };
      node.replaceChildren(...[on ? mk('div', { className: 'top' }, text(tx('pages.push.notificationsAreOnForThis')), b) : b, msg].filter(Boolean));
    };
    addEventListener('pt-push', show); show(); return node;
  }
  const badge = (n) => { try { (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {}); } catch { /* non supportato */ } };
  return { box, ask, sync, off, state, badge };
})();
