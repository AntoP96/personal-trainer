// Lingua dell'app. I testi sono in translations/<lingua>.json: tx('pages.today.startWorkout') restituisce quello della lingua attiva.
// Caricato nell'head: traduce la pagina e solo dopo carica, in ordine, gli script elencati in data-load.
const LANGS = { en: 'English', it: 'Italiano', fr: 'Français', sq: 'Shqip' };
const getLang = () => { try { return localStorage.getItem('pt-lang'); } catch { return null; } };
const setLang = (l) => { try { localStorage.setItem('pt-lang', l); } catch { /* memoria non disponibile */ } return getLang() === l; };
const LANG = [getLang(), ...(navigator.languages || []).map((l) => l.slice(0, 2).toLowerCase())].find((l) => Object.hasOwn(LANGS, l)) || 'en';
// Chrome non conosce l'albanese e userebbe la lingua del telefono: numeri e ore come in francese, date scritte qui
const LOC = { en: 'en-GB', it: 'it-IT', fr: 'fr-FR', sq: 'fr-FR' }[LANG];
const SQ = { m: 'janar shkurt mars prill maj qershor korrik gusht shtator tetor nëntor dhjetor', ms: 'jan shk mar pri maj qer korr gush sht tet nën dhj', w: 'e diel,e hënë,e martë,e mërkurë,e enjte,e premte,e shtunë', ws: 'die,hën,mar,mër,enj,pre,sht' };
function dateTxt(t, o = {}) {
  const d = new Date(t);
  if (LANG !== 'sq' || !(o.month || o.weekday)) return d.toLocaleDateString(LOC, o);
  const day = [o.day && d.getDate(), o.month && (o.month === 'long' ? SQ.m : SQ.ms).split(' ')[d.getMonth()], o.year && (o.year === '2-digit' ? String(d.getFullYear()).slice(2) : d.getFullYear())].filter(Boolean).join(' ');
  return [o.weekday && (o.weekday === 'long' ? SQ.w : SQ.ws).split(',')[d.getDay()], day, o.hour && d.toLocaleTimeString(LOC, { hour: o.hour, minute: o.minute })].filter(Boolean).join(', ');
}
const CSVSEP = LANG === 'en' ? ',' : ';'; // il separatore che Excel si aspetta
const dec = (n) => (LANG === 'en' ? String(n) : String(n).replace('.', ','));
let DICT = {};
const txRaw = (path) => path.split('.').reduce((o, k) => o?.[k], DICT);
// Restituisce il testo, oppure il gruppo di testi se la chiave ne contiene più di uno. Una chiave mancante resta visibile.
const tx = (path, params) => { const v = txRaw(path) ?? path; return params ? v.replace(/\{\{(\w+)\}\}/g, (m, k) => params[k] ?? m) : v; };
const txEnum = (name, ids) => Object.fromEntries(ids.map((k) => [k, tx(`enums.${name}.${k}`)]));
const errTxt = (code) => txRaw('apiErrors.' + code) || tx('apiErrors.generic');

// Lingua salvata sul profilo: se è diversa da quella in uso ricarica la pagina, se manca salva quella in uso
const sendLang = async (lang) => { const r = await fetch('/api/login', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lang }) }); if (!r.ok) throw new Error('lang'); };
function useLang(l) {
  if (!l) return void sendLang(LANG).catch(() => {});
  if (l !== LANG && Object.hasOwn(LANGS, l) && setLang(l)) location.reload();
}
async function saveLang(l) { await sendLang(l); setLang(l); location.reload(); }
function langSelect(s, onpick) { for (const [k, l] of Object.entries(LANGS)) s.append(new Option(l, k, false, k === LANG)); s.onchange = () => onpick(s.value); }

{
  const files = (document.currentScript.dataset.load || '').split(' ').filter(Boolean), root = document.documentElement;
  root.lang = LANG; root.style.visibility = 'hidden';
  const get = (l) => fetch(`/translations/${l}.json`).then((r) => { if (!r.ok) throw new Error(l); return r.json(); });
  const dom = new Promise((ok) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', ok) : ok()));
  Promise.all([get(LANG).catch(() => get('en')), dom]).then(([d]) => {
    DICT = d.translations;
    for (const n of document.querySelectorAll('[data-i18n]')) n.textContent = tx(n.dataset.i18n);
    for (const a of ['placeholder', 'aria-label', 'content']) for (const n of document.querySelectorAll(`[data-i18n-${a}]`)) n.setAttribute(a, tx(n.getAttribute(`data-i18n-${a}`)));
    for (const f of files) document.body.append(Object.assign(document.createElement('script'), { src: `/${f}.js`, async: false }));
  }).catch(() => dom.then(() => { if (files.length) document.querySelector('main').textContent = 'No connection. Reopen the page when you are online.'; })).finally(() => { root.style.visibility = ''; });
}
