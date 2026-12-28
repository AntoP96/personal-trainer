// Controlla le traduzioni: stesse chiavi e stessi {{parametri}} nelle 4 lingue, chiavi usate nel codice esistenti, testi per ogni esercizio.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';

const pub = new URL('../public/', import.meta.url), read = (f) => readFileSync(new URL(f, pub), 'utf8');
const flat = (v, p = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flat(x, p ? `${p}.${k}` : k)) : [[p, v]]);
const dict = Object.fromEntries(['en', 'it', 'fr', 'sq'].map((l) => [l, JSON.parse(read(`translations/${l}.json`)).translations]));
const en = new Map(flat(dict.en)), params = (s) => [...new Set(s.match(/\{\{\w+\}\}/g))].sort().join();
for (const l in dict) {
  const m = new Map(flat(dict[l]));
  assert.deepEqual([...m.keys()].sort(), [...en.keys()].sort(), `chiavi diverse in ${l}`);
  // I testi finiscono anche dentro l'HTML senza passare da esc()
  for (const [k, v] of m) { assert.ok(v && !/[<"&]/.test(v), `testo non valido ${l} ${k}`); assert.equal(params(v), params(en.get(k)), `parametri diversi ${l} ${k}`); }
}

let used = 0;
const known = (k, f) => { used++; assert.ok(en.has(k), `${f}: manca la chiave ${k}`); };
for (const f of readdirSync(pub).filter((x) => /\.(js|html)$/.test(x))) {
  const s = read(f);
  for (const [, k] of s.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)) known(k, f);
  for (const [, k, o] of s.matchAll(/\btx\('([\w.]+)'([,)])/g)) { known(k, f); assert.equal(o === ',', params(en.get(k)) !== '', `${f}: parametri di ${k}`); }
  for (const [, n, ids] of s.matchAll(/txEnum\('(\w+)', ?\[([^\]]*)\]/g)) for (const [, id] of ids.matchAll(/'(\w+)'/g)) known(`enums.${n}.${id}`, f);
}
for (const d of ['../api/', '../lib/']) for (const f of readdirSync(new URL(d, pub))) for (const [, k] of read(d + f).matchAll(/(?:error: |bad\()'([^']+)'/g)) known('apiErrors.' + k, f);

// Il catalogo si carica con ogni lingua e ogni esercizio ha i suoi testi
for (const l in dict) {
  const c = vm.createContext({}), tx = (p) => p.split('.').reduce((o, k) => o?.[k], dict[l]);
  Object.assign(c, { tx, txEnum: (n, ids) => Object.fromEntries(ids.map((k) => [k, tx(`enums.${n}.${k}`)])) });
  const ids = vm.runInContext(read('data.js') + read('poses.js') + ';JSON.stringify({ex:EX.map(e=>[e.id,e.n,e.set,e.bad.t,e.st.length,e.er.length,e.ph.length]),ss:SUPER.map(s=>[s.id,s.n,s.y])})', c);
  const { ex, ss } = JSON.parse(ids);
  assert.ok([...ex, ...ss].every((r) => r.every(Boolean)), `catalogo incompleto in ${l}`);
  assert.deepEqual(ex.map((e) => e[0]).sort(), Object.keys(dict[l].exercises).sort()); assert.deepEqual(ss.map((e) => e[0]).sort(), Object.keys(dict[l].supersets).sort());
}
const { LANGS } = await import('../lib/lang.js');
assert.deepEqual(LANGS, Object.keys(dict));
console.log(`traduzioni a posto: ${en.size} testi, ${used} usi nel codice`);
