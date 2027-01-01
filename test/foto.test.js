// Prove dell'abbinamento fra notizie e foto libere.
const { test } = require('node:test');
const assert = require('node:assert');
const { FOTO, SOGGETTI, PER_TEMA, soggettoDi, assegnaFoto } = require('../public/foto.js');
const n = (titolo, tema = 'altro', testo = '') => ({ id: titolo, titolo, testo, tema });

test('la foto segue l’azienda, la persona o l’oggetto nominati nel titolo', () => {
  const casi = [['Nvidia presenta un nuovo chip', 'nvidia'], ['Sam Altman says AGI is near', 'openai'], ['Waymo expands its robotaxis', 'auto'], ['Una Smart TV da 75 pollici in offerta', 'shopping'],
    ['CT scans on asymptomatic patients are not the best use of resources', 'medico'], ['AI is coming up with math that even experts find strange', 'matematica'], ['Centinaia di giochi pubblicati su Steam', 'videogiochi']];
  for (const [t, s] of casi) assert.equal(soggettoDi(n(t)), s, t);
});
test('conta prima il titolo e poi il testo', () => { assert.equal(soggettoDi(n('OpenAI cambia i prezzi', 'aziende', 'Google risponde')), 'openai'); assert.equal(soggettoDi(n('Una giornata particolare', 'aziende', 'La scelta di Nvidia')), 'nvidia'); });
test('le parole brevi non scattano dentro altre parole', () => { assert.equal(soggettoDi(n('Metadata schema overview')), null); assert.equal(soggettoDi(n('Pineapple harvest')), null); });
test('senza un soggetto riconosciuto usa una foto dell’argomento', () => { const x = n('Una giornata particolare', 'regole'); const f = assegnaFoto([x]).get(x.id); assert.ok(PER_TEMA.regole.some(k => FOTO[k].includes(f))); });
test('la stessa foto non torna nelle notizie vicine', () => {
  const lista = Array.from({ length: 24 }, (_, i) => n(`Notizia qualsiasi ${i}`, 'modelli')), m = assegnaFoto(lista), usate = lista.map(x => m.get(x.id).f);
  usate.forEach((f, i) => assert.ok(!usate.slice(Math.max(0, i - 5), i).includes(f), `ripetuta alla ${i}`));
});
test('una notizia mantiene la sua foto quando la pagina si ridisegna', () => { const a = n('OpenAI prima', 'aziende'), b = n('OpenAI seconda', 'aziende'); const uno = assegnaFoto([a, b]).get(b.id); assert.equal(assegnaFoto([b]).get(b.id), uno); });
test('ogni foto ha autore, licenza libera e pagina di origine', () => {
  const nomi = new Set();
  for (const [k, l] of Object.entries(FOTO)) { assert.ok(l.length, k); for (const f of l) { assert.match(f.f, /^[a-z0-9-]+\.jpg$/); assert.ok(!nomi.has(f.f), f.f); nomi.add(f.f); assert.ok(f.a, f.f); assert.match(f.l, /^(CC0|Public domain|CC BY(-SA)? [234]\.\d)/i); assert.match(f.p, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/); assert.match(f.u, /^https:\/\/(thumb|upload)\.wikimedia\.org\//); } }
  for (const [k] of SOGGETTI) assert.ok(FOTO[k], k);
  for (const l of Object.values(PER_TEMA)) for (const k of l) assert.ok(FOTO[k], k);
});
