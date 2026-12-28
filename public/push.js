// Notifiche dei messaggi. Su iPhone esistono solo nell'app aggiunta alla schermata Home (iOS 16.4 o successivo).
const Push = (() => {
  const mk = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const can = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const ios = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const home = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const reg = async () => { await navigator.serviceWorker.register('/sw.js'); return navigator.serviceWorker.ready; };
  const current = async () => (can ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null);
  async function call(method, body) {
    let r, d; try { r = await fetch('/api/push', method === 'GET' ? {} : { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); d = await r.json(); } catch { throw new Error('Nessuna connessione'); }
    if (!r.ok) throw new Error(d.error || 'Operazione non riuscita'); return d;
  }
  const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  async function subscribe() {
    const { key } = await call('GET'), r = await reg(), want = bytes(key); let s = await r.pushManager.getSubscription();
    const has = s?.options.applicationServerKey && new Uint8Array(s.options.applicationServerKey);
    if (s && has && String(has) !== String(want)) { await s.unsubscribe(); s = null; }
    return s || r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: want });
  }
  // A ogni apertura rinnova l'iscrizione, che il telefono può cambiare da solo
  async function sync() { try { if (await current() && Notification.permission === 'granted') await call('POST', (await subscribe()).toJSON()); } catch { /* alla prossima apertura */ } }
  async function off() { try { const s = await current(); if (!s) return; await call('DELETE', { endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } catch { /* niente da togliere */ } }

  function box() {
    const node = mk('div', { className: 'push' }); let said = '';
    const show = async () => {
      const text = (t) => mk('p', { className: 'mut', textContent: t }), msg = said ? mk('p', { role: 'status', textContent: said }) : null;
      if (!can) return node.replaceChildren(text(ios && !home ? 'Per ricevere le notifiche apri il sito in Safari, tocca Condividi e Aggiungi alla schermata Home, poi entra da lì.' : 'Questo browser non supporta le notifiche.'));
      if (Notification.permission === 'denied') return node.replaceChildren(text(ios ? 'Notifiche bloccate. Per riattivarle: Impostazioni, Notifiche, Forentra.' : /Android/.test(navigator.userAgent) ? 'Notifiche bloccate. Per riattivarle: tieni premuta l\'icona dell\'app, Informazioni app, Notifiche. Se usi Chrome senza installare l\'app: menu, Impostazioni, Impostazioni sito, Notifiche.' : 'Notifiche bloccate: riattivale nelle impostazioni del browser per questo sito.'));
      const on = Notification.permission === 'granted' && await current(), b = mk('button', { className: on ? 'lnk' : 'btn', textContent: on ? 'Disattiva' : 'Attiva le notifiche' });
      b.onclick = async () => {
        b.disabled = true; said = '';
        try {
          if (on) await off();
          else if (await Notification.requestPermission() === 'granted') { const r = await call('POST', { ...(await subscribe()).toJSON(), test: true }); said = r.sent ? 'Ti ho mandato una notifica di prova.' : 'Notifiche attivate, ma la prova non è partita. Disattiva e riprova.'; }
        } catch (e) { said = e.message === 'Nessuna connessione' ? 'Serve la connessione. Riprova.' : 'Non sono riuscito ad attivarle. Riprova.'; }
        show();
      };
      node.replaceChildren(...[on ? mk('div', { className: 'top' }, text('Notifiche attive su questo dispositivo'), b) : b, msg].filter(Boolean));
    };
    show(); return node;
  }
  const badge = (n) => { try { (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {}); } catch { /* non supportato */ } };
  return { box, sync, off, badge };
})();
