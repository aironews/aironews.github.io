// Prove del "filo": le notizie collegate proposte dopo la lettura.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const leggi = f => { try { return fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8'); } catch { return ''; } };

const n = (id, titolo, altro = {}) => ({ id, titolo, testo: '', url: id, fonte: 'Prova', lingua: 'it', data: Date.now() - 36e5, temi: [], testate: 1, ricerca: false, img: '', articoli: [], ...altro });
const chip = [n('a', 'Nvidia presenta Rubin, il chip per i data center'), n('b', 'Nvidia rinvia Rubin, il chip slitta a marzo'), n('c', 'Il chip Rubin di Nvidia costa il doppio'), n('d', 'Rubin, il chip Nvidia arriva in Europa')];
const altre = Array.from({ length: 40 }, (_, i) => n('x' + i, `Ricetta numero ${i} della nonna con ingrediente${i}`));
let F;
beforeEach(() => {
  const app = leggi('app.js'), norm = app.slice(app.indexOf('const norm'), app.indexOf('function quando'));
  const c = vm.createContext({ Date, Math, dati: { notizie: [...chip, ...altre] }, pref: null, save() {}, linguaOk: () => true, combacia: () => false });
  vm.runInContext(`${norm}\n${leggi('gusti.js')}\n${leggi('filo.js')}\nthis.F = { impara, leggiFilo: typeof seguiFilo === 'function' ? seguiFilo : null, prossime: typeof prossime === 'function' ? prossime : null, stato: () => filo };`, c);
  F = c.F;
  assert.ok(F.leggiFilo && F.prossime, 'il filo non esiste ancora');
});
const apri = x => { F.impara(x, 'apri'); F.leggiFilo(x); };
const ids = () => Array.from(F.prossime(), x => x.id).sort();

test('dopo una lettura propone le notizie sulla stessa storia', () => { apri(chip[0]); assert.deepEqual(ids(), ['b', 'c', 'd']); });
test('dà al filo il nome dell’interesse in comune', () => { apri(chip[0]); assert.ok(['chip', 'nvidia'].includes(F.stato().chiave)); });
test('non ripropone quello che hai già letto', () => { apri(chip[0]); apri(chip[1]); assert.deepEqual(ids(), ['c', 'd']); });
test('leggere una proposta allunga lo stesso filo', () => { apri(chip[0]); apri(chip[1]); assert.equal(F.stato().letti.length, 2); });
test('una notizia estranea non cancella il filo se non ha collegamenti', () => { apri(chip[0]); apri(altre[3]); assert.equal(F.stato().ultima.id, 'a'); });
test('quando le hai lette tutte il filo finisce', () => { chip.forEach(apri); assert.deepEqual(ids(), []); assert.equal(F.stato().letti.length, 4); });
test('dopo una settimana il filo non viene più proposto', () => { apri(chip[0]); F.stato().q -= 8 * 864e5; assert.deepEqual(ids(), []); });
test('le notizie scartate con “Meno così” non tornano nel filo', () => { F.impara(chip[2], 'no'); apri(chip[0]); assert.deepEqual(ids(), ['b', 'd']); });
