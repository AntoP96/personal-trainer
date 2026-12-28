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

  // Da chiamare dopo un tocco: il telefono mostra la sua richiesta solo così
  async function turnOn() {
    try {
      if (await Notification.requestPermission() !== 'granted') return '';
      const r = await call('POST', { ...(await subscribe()).toJSON(), test: true });
      return r.sent ? 'Ti ho mandato una notifica di prova.' : 'Notifiche attivate, ma la prova non è partita. Disattiva e riprova.';
    } catch (e) { return e.message === 'Nessuna connessione' ? 'Serve la connessione. Riprova.' : 'Non sono riuscito ad attivarle. Riprova.'; }
  }
  // All'apertura le propone una volta. Con "Non ora" lo richiede dopo 14 giorni, mai se sono già state negate.
  function ask(why) {
    const install = ios && !home && !can; let last = 0; try { last = +localStorage.getItem('pt-ask') || 0; } catch { /* memoria non disponibile */ }
    if ((!install && (!can || Notification.permission !== 'default')) || Date.now() - last < 14 * 864e5 || document.querySelector('dialog[open]')) return;
    const later = mk('button', { className: 'btn', textContent: install ? 'Ho capito' : 'Non ora' }), go = mk('button', { className: 'btn go', textContent: 'Attiva le notifiche' }), text = mk('p', { role: 'status', textContent: install ? 'Su iPhone le notifiche arrivano solo nell\'app aggiunta alla schermata Home. In Safari tocca Condividi, poi Aggiungi alla schermata Home, ed entra da lì.' : why });
    const d = mk('dialog', { className: 'ask' }, mk('h2', { textContent: install ? 'Aggiungi FORENTRA alla Home' : 'Vuoi ricevere le notifiche?' }), text, install ? null : go, later);
    d.setAttribute('aria-label', 'Notifiche');
    d.onclose = () => { try { localStorage.setItem('pt-ask', Date.now()); } catch { /* lo richiederà */ } d.remove(); };
    later.onclick = () => d.close();
    go.onclick = async () => { go.disabled = true; const m = await turnOn(); dispatchEvent(new Event('pt-push')); if (!m) return d.close(); text.textContent = m; go.remove(); later.textContent = 'Chiudi'; };
    document.body.append(d); d.showModal();
  }

  function box() {
    const node = mk('div', { className: 'push' }); let said = '';
    const show = async () => {
      const text = (t) => mk('p', { className: 'mut', textContent: t }), msg = said ? mk('p', { role: 'status', textContent: said }) : null;
      if (!can) return node.replaceChildren(text(ios && !home ? 'Per ricevere le notifiche apri il sito in Safari, tocca Condividi e Aggiungi alla schermata Home, poi entra da lì.' : 'Questo browser non supporta le notifiche.'));
      if (Notification.permission === 'denied') return node.replaceChildren(text(ios ? 'Notifiche bloccate. Per riattivarle: Impostazioni, Notifiche, Forentra.' : /Android/.test(navigator.userAgent) ? 'Notifiche bloccate. Per riattivarle: tieni premuta l\'icona dell\'app, Informazioni app, Notifiche. Se usi Chrome senza installare l\'app: menu, Impostazioni, Impostazioni sito, Notifiche.' : 'Notifiche bloccate: riattivale nelle impostazioni del browser per questo sito.'));
      const on = Notification.permission === 'granted' && await current(), b = mk('button', { className: on ? 'lnk' : 'btn', textContent: on ? 'Disattiva' : 'Attiva le notifiche' });
      b.onclick = async () => {
        b.disabled = true; said = '';
        if (on) await off(); else said = await turnOn();
        show();
      };
      node.replaceChildren(...[on ? mk('div', { className: 'top' }, text('Notifiche attive su questo dispositivo'), b) : b, msg].filter(Boolean));
    };
    addEventListener('pt-push', show); show(); return node;
  }
  const badge = (n) => { try { (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {}); } catch { /* non supportato */ } };
  return { box, ask, sync, off, badge };
})();
