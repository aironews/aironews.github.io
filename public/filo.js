// "Il filo": dopo una lettura propone le notizie collegate, e alla visita dopo permette di riprendere.
// Tutto nel browser, senza AI: due notizie sono collegate se hanno in comune interessi e parole rare.

// chiave = interesse in comune; letti = notizie aperte; ultima = l'ultima letta; dove = scheda sotto cui compare
let filo = null;
const SOGLIA = 1.3, DURATA = 7 * GIORNO;

function legame(a, b, raro) {
  const x = leggiTratti(a), y = leggiTratti(b), c = x.c.filter(k => y.c.includes(k)), w = x.w.filter(k => y.w.includes(k) && !/^\d+$/.test(k));
  if (!c.length || (c.length < 2 && !w.length)) return 0;
  return c.reduce((s, k) => s + raro(`c:${k}`), 0) + w.reduce((s, k) => s + 0.8 * raro(`w:${k}`), 0);
}
const daProporre = n => linguaOk(n) && !n.ricerca && !haFatto(n.id, 'apri') && !haFatto(n.id, 'no');

function prossime() {
  if (!filo || Date.now() - filo.q > DURATA) return [];
  const raro = rarita(dati.notizie), lette = dati.notizie.filter(n => filo.letti.includes(n.id)), viste = new Set();
  return dati.notizie.filter(n => daProporre(n) && leggiTratti(n).c.includes(filo.chiave))
    .map(n => ({ n, p: Math.max(0, ...lette.map(l => legame(l, n, raro))) })).filter(x => x.p >= SOGLIA)
    .map(x => ({ ...x, p: x.p + (pref?.lingua === 'itprima' && x.n.lingua === 'it' ? 0.5 : 0) })).sort((a, b) => b.p - a.p || b.n.data - a.n.data).map(x => x.n)
    .filter(n => { const k = n.fonte + leggiTratti(n).w.slice(0, 3); return !viste.has(k) && viste.add(k); }); // stesso articolo ripubblicato
}

function seguiFilo(n, dove = n.id) {
  const raro = rarita(dati.notizie), { c } = leggiTratti(n);
  const continua = filo && c.includes(filo.chiave) && dati.notizie.some(l => filo.letti.includes(l.id) && (l.id === n.id || legame(l, n, raro) >= SOGLIA));
  if (continua) filo = { ...filo, letti: [...new Set([...filo.letti, n.id])], ultima: { id: n.id }, q: Date.now(), dove };
  else {
    const collegate = dati.notizie.filter(m => m.id !== n.id && daProporre(m) && legame(n, m, raro) >= SOGLIA);
    if (!collegate.length) return; // niente da proporre: resta il filo di prima
    const peso = k => raro(`c:${k}`) * collegate.filter(m => leggiTratti(m).c.includes(k)).length;
    filo = { chiave: [...c].sort((a, b) => peso(b) - peso(a))[0], letti: [n.id], ultima: { id: n.id }, q: Date.now(), dove };
  }
  save('filo', filo);
}
function lasciaFilo() { filo = null; save('filo', null); }

// --- Sotto la scheda appena letta ---
const nomeFilo = () => INTERESSI[filo.chiave][0];
const daLeggere = q => (q === 1 ? '1 notizia da leggere' : `${q} notizie da leggere`);
function bloccoFilo(n) {
  if (!filo || filo.dove !== n.id) return null;
  const altre = prossime(), lette = filo.letti.length;
  if (!altre.length && lette < 2) return null;
  const chiudi = el('button', { type: 'button', textContent: altre.length ? 'Lascia il filo' : 'Chiudi' });
  chiudi.onclick = () => { lasciaFilo(); ridisegna(n); [...document.querySelectorAll('article')].find(a => a.dataset.id === n.id)?.querySelector('h2 a').focus({ preventScroll: true }); };
  const box = el('section', { className: 'pannello filo', ariaLabel: 'Il filo' },
    el('h3', {}, altre.length ? `Continua il filo: ${nomeFilo()}` : `Filo completato: ${nomeFilo()}`),
    el('p', {}, altre.length ? `${lette === 1 ? 'Hai letto la prima' : `Ne hai lette ${lette}`}. ${daLeggere(altre.length)}.` : `Hai letto tutte e ${lette} le notizie collegate. Se ne arrivano altre, le ritrovi in “Per te”.`));
  if (altre.length) box.append(el('ul', {}, ...altre.slice(0, 3).map(m => {
    const a = link(m, titolo(m)), li = el('li', {}, a, el('span', {}, `${m.fonte}, ${quando(m.data)}${m.lingua === 'en' ? ', in inglese' : ''}`));
    a.lang = m.lingua; li.dataset.id = m.id;
    return li;
  })));
  box.append(chiudi);
  return box;
}
// --- Nel riquadro giallo, per riprendere alla visita dopo ---
function invitoFilo() {
  const altre = prossime();
  if (!altre.length) return null;
  const a = link(altre[0], ''); a.className = 'filo riprendi'; a.dataset.id = altre[0].id;
  const t = el('span', {}, titolo(altre[0])); t.lang = altre[0].lingua;
  a.append(el('b', {}, `Riprendi il filo: ${nomeFilo()}`), t, el('span', {}, daLeggere(altre.length)));
  return a;
}
