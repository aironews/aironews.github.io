// Prove di "La tua settimana": poche notizie scelte fra quelle degli ultimi sette giorni.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const leggi = f => { try { return fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8'); } catch { return ''; } };

const G = 864e5;
const n = (id, titolo, altro = {}) => ({ id, titolo, testo: '', url: id, fonte: 'Fonte ' + id, lingua: 'it', data: Date.now() - G / 2, temi: [], testate: 1, ricerca: false, img: '', articoli: [], ...altro });
const giochi = Array.from({ length: 6 }, (_, i) => n('g' + i, `Videogiochi: titolo${i} racconta${i} mondi${i}`));
const varie = Array.from({ length: 30 }, (_, i) => n('v' + i, `Ricetta${i} della nonna${i} con ingrediente${i}`));
let R, notizie, pref;
const prepara = () => {
  const app = leggi('app.js'), norm = app.slice(app.indexOf('const norm'), app.indexOf('function quando'));
  const c = vm.createContext({ Date, Math, dati: { notizie }, pref, save() {}, linguaOk: () => true, combacia: () => false, puntiQuiz: x => x.quiz || 0 });
  vm.runInContext(`${norm}\n${leggi('gusti.js')}\n${leggi('recap.js')}\nthis.R = { impara, motivi, gusti: () => gusti, scegli: typeof scegliSettimana === 'function' ? scegliSettimana : null, letture: typeof lettureSettimana === 'function' ? lettureSettimana : null, periodo: typeof periodo === 'function' ? periodo : null };`, c);
  R = c.R;
  assert.ok(R.scegli && R.letture && R.periodo, 'la pagina della settimana non esiste ancora');
};
beforeEach(() => { notizie = [...giochi, ...varie]; pref = null; });
const ids = () => Array.from(R.scegli(), x => x.id);

test('propone cinque notizie', () => { prepara(); assert.equal(ids().length, 5); });
test('lascia fuori quelle più vecchie di sette giorni', () => { notizie = [n('nuova', 'Notizia fresca'), n('vecchia', 'Notizia passata', { data: Date.now() - 8 * G })]; prepara(); assert.deepEqual(ids(), ['nuova']); });
test('le notizie riprese da più testate vengono prima', () => { notizie.push(n('grande', 'Fatto importante ovunque', { testate: 4 })); prepara(); assert.equal(ids()[0], 'grande'); });
test('segue i tuoi interessi senza occupare tutta la pagina', () => { prepara(); giochi.slice(0, 3).forEach(x => R.impara(x, 'piace')); const g = ids().filter(x => x[0] === 'g').length; assert.ok(g >= 2 && g <= 4, `${g} di videogiochi`); });
test('quando ti conosce ne aggiunge una fuori dai tuoi temi', () => { prepara(); giochi.slice(0, 3).forEach(x => R.impara(x, 'piace')); const l = ids(); assert.equal(l.length, 6); assert.equal(l[5][0], 'v'); assert.match(R.motivi.get(l[5]), /fuori dai tuoi soliti temi/); });
test('non mostra due volte la stessa storia', () => { notizie = [n('a', 'Nvidia presenta Rubin nuovo processore grafico', { testate: 3 }), n('b', 'Rubin: Nvidia svela nuovo processore grafico', { testate: 2 }), ...varie]; prepara(); const l = ids(); assert.ok(l.includes('a') && !l.includes('b')); });
test('le notizie scartate non tornano', () => { notizie.push(n('grande', 'Fatto importante ovunque', { testate: 4 })); prepara(); R.impara(notizie.at(-1), 'no'); assert.ok(!ids().includes('grande')); });
test('gli studi scientifici solo a chi li preferisce', () => { const studio = n('s', 'Studio molto citato', { ricerca: true, testate: 4 }); notizie.push(studio); prepara(); assert.ok(!ids().includes('s')); pref = { livello: 'esperto' }; prepara(); assert.ok(ids().includes('s')); });
test('conta le letture vere della settimana e il tema più letto', () => {
  prepara(); R.impara(giochi[0], 'apri'); R.impara(giochi[1], 'apri'); R.impara(varie[0], 'apri', 0.3); R.impara(giochi[2], 'apri'); R.gusti().ev.at(-1).q -= 8 * G;
  const l = R.letture(); assert.equal(l.quante, 2); assert.equal(l.tema, 'Videogiochi');
});
test('scrive il periodo, anche a cavallo di due mesi', () => { prepara(); assert.equal(R.periodo(new Date(2026, 11, 28)), 'Dal 22 al 28 dicembre'); assert.equal(R.periodo(new Date(2027, 0, 3)), 'Dal 28 dicembre al 3 gennaio'); });
test('una notizia già letta lascia il posto a una nuova', () => { prepara(); const [prima] = ids(); R.impara(notizie.find(x => x.id === prima), 'apri'); assert.ok(!ids().slice(0, 5).includes(prima)); });
test('un fatto ripreso da tre testate entra anche se non risponde al quiz', () => { varie.slice(0, 10).forEach(x => { x.quiz = 3; }); notizie.push(n('grande', 'Fatto importante ovunque', { testate: 3 })); prepara(); const l = ids(); varie.forEach(x => { delete x.quiz; }); assert.equal(l[0], 'grande'); });
