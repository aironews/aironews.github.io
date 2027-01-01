// Prove degli account: unire i dati di due dispositivi senza perdere niente e senza far tornare ciò che hai tolto.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const leggi = f => { try { return fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8'); } catch { return ''; } };

const vuoti = () => ({ ev: [], segui: [], evita: [], fonti: [], parole: [] });
const notizia = id => ({ id, url: 'https://esempio.it/' + id, titolo: 'Titolo ' + id, testo: '', fonte: 'Prova', lingua: 'it', data: 1, temi: [], tema: 'altro', testate: 1, articoli: [] });
const gesto = (id, k = 'apri', q = 1) => ({ id, k, s: 1, q, c: [], t: [], w: [], f: [] });
// Il "cloud" finto: un testo per ogni utente, come nel servizio vero
let cloud;
function dispositivo() {
  const memoria = {}, parti = {};
  const parte = id => (parti[id] ??= { open: false, textContent: '', dataset: {}, close() { this.open = false; } });
  const c = vm.createContext({
    JSON, Date, setTimeout: () => 0, clearTimeout() {}, document: { hidden: false },
    load: (k, d) => (k in memoria ? JSON.parse(memoria[k]) : d), localStorage: { removeItem: k => { delete memoria[k]; } },
    $: parte, leggiParole() {}, mostra() {}, mostraConto() {}, lasciaFilo() {},
  });
  vm.runInContext(`let pref = null, salvate = [], gusti = ${JSON.stringify(vuoti())};
    const save = (k, v) => { scrivi(k, JSON.stringify(v)); };`, Object.assign(c, { scrivi: (k, v) => { memoria[k] = v; } }));
  vm.runInContext(`${leggi('account.js')}
    mostraConto = () => {}; ricomincia = () => {};
    this.D = { sincronizza, clicEntra: () => { servizio = finto; return entra(); }, entra: u => { utente = u; servizio = finto; }, utente: () => utente,
      get pref() { return pref; }, set pref(x) { pref = x; }, get salvate() { return salvate; }, set salvate(x) { salvate = x; }, get gusti() { return gusti; } };`,
  Object.assign(c, { finto: {
    aggiorna: async (uid, f) => { c.D.durante?.(); const nuovo = f(cloud[uid] ?? null); if (nuovo !== null) { cloud[uid] = nuovo; cloud.scritture++; } },
    esci: async () => {}, entra: async () => { if (c.D.rifiuta) throw { code: 'auth/popup-closed-by-user' }; return { user: { uid: 'anna', email: 'anna@esempio.it' } }; },
  } }));
  c.D.memoria = memoria; c.D.parte = parte;
  return c.D;
}
const ids = l => Array.from(l, x => x.id).sort();
const anna = { uid: 'anna' }, bea = { uid: 'bea' };
let A, B;
beforeEach(() => { assert.ok(leggi('account.js'), 'gli account non esistono ancora'); cloud = { scritture: 0 }; A = dispositivo(); B = dispositivo(); A.entra(anna); B.entra(anna); });

test('quello che salvi su un dispositivo arriva sull’altro', async () => {
  A.pref = { motivo: 'studio' }; A.salvate = [notizia('a')]; A.gusti.fonti.push('BBC'); await A.sincronizza();
  await B.sincronizza();
  assert.equal(B.pref.motivo, 'studio'); assert.deepEqual(ids(B.salvate), ['a']); assert.deepEqual(Array.from(B.gusti.fonti), ['BBC']);
});
test('alla prima unione restano le notizie di tutti e due', async () => { A.salvate = [notizia('a')]; B.salvate = [notizia('b')]; await A.sincronizza(); await B.sincronizza(); await A.sincronizza(); assert.deepEqual(ids(A.salvate), ['a', 'b']); assert.deepEqual(ids(B.salvate), ['a', 'b']); });
test('ciò che togli da una parte non torna indietro dall’altra', async () => {
  A.salvate = [notizia('a'), notizia('b')]; A.gusti.segui.push('musica'); await A.sincronizza(); await B.sincronizza();
  B.salvate = B.salvate.filter(x => x.id !== 'a'); B.gusti.segui = []; await B.sincronizza(); await A.sincronizza();
  assert.deepEqual(ids(A.salvate), ['b']); assert.equal(A.gusti.segui.length, 0);
});
test('“Dimentica le letture” vale su tutti i dispositivi', async () => { A.gusti.ev.push(gesto('x')); await A.sincronizza(); await B.sincronizza(); assert.equal(B.gusti.ev.length, 1); B.gusti.ev = []; await B.sincronizza(); await A.sincronizza(); assert.equal(A.gusti.ev.length, 0); });
test('le preferenze cambiate per ultime vincono, le altre non le sovrascrivono', async () => {
  A.pref = { motivo: 'studio' }; await A.sincronizza(); await B.sincronizza();
  B.pref = { motivo: 'lavoro' }; await B.sincronizza(); await A.sincronizza(); assert.equal(A.pref.motivo, 'lavoro');
});
test('chi entra da un dispositivo nuovo ritrova le preferenze dell’account', async () => { A.pref = { motivo: 'studio' }; await A.sincronizza(); B.pref = { motivo: 'curiosita' }; await B.sincronizza(); assert.equal(B.pref.motivo, 'studio'); });
test('un gesto fatto durante il salvataggio non va perso', async () => { A.salvate = [notizia('a')]; await A.sincronizza(); A.durante = () => { A.salvate = [notizia('b'), ...A.salvate]; A.durante = null; }; await A.sincronizza(); assert.deepEqual(ids(A.salvate), ['a', 'b']); await A.sincronizza(); await B.sincronizza(); assert.deepEqual(ids(B.salvate), ['a', 'b']); });
test('se non cambia niente non scrive', async () => { A.salvate = [notizia('a')]; await A.sincronizza(); await B.sincronizza(); await A.sincronizza(); assert.equal(cloud.scritture, 1); });
test('i dati di una persona non finiscono nell’account di un’altra', async () => { A.salvate = [notizia('a')]; await A.sincronizza(); A.entra(bea); await A.sincronizza(); assert.deepEqual(ids(A.salvate), []); assert.ok(!cloud.bea.includes('Titolo a')); });
test('se l’account è stato cancellato altrove non lo ricrea e pulisce il dispositivo', async () => { A.salvate = [notizia('a')]; await A.sincronizza(); await B.sincronizza(); delete cloud.anna; await B.sincronizza(); assert.equal(cloud.anna, undefined); assert.equal(B.salvate.length, 0); assert.equal(B.utente(), null); });
test('dati rovinati nel cloud non cancellano quelli del dispositivo', async () => { cloud.anna = '{rotto'; A.salvate = [notizia('a')]; await A.sincronizza(); assert.deepEqual(ids(A.salvate), ['a']); assert.equal(cloud.anna, '{rotto'); });
test('dal cloud entrano solo link normali', async () => { cloud.anna = JSON.stringify({ v: 1, pref: null, salvate: [{ ...notizia('a'), url: 'javascript:alert(1)' }, notizia('b')], gusti: vuoti(), giorni: [] }); await A.sincronizza(); assert.deepEqual(ids(A.salvate), ['b']); });
test('resta sotto la dimensione massima del servizio', async () => { A.salvate = Array.from({ length: 3000 }, (_, i) => ({ ...notizia('n' + i), testo: 'è'.repeat(220) })); await A.sincronizza(); assert.ok(Buffer.byteLength(cloud.anna) < 900000); assert.equal(A.salvate.length, 3000); });
test('dopo l’accesso la finestra si chiude e si torna alle notizie', async () => { const C = dispositivo(); C.parte('conto').open = true; await C.clicEntra(); assert.equal(C.parte('conto').open, false); assert.equal(C.utente().uid, 'anna'); assert.ok(cloud.anna); });
test('se l’accesso non riesce la finestra resta aperta', async () => { const C = dispositivo(); C.parte('conto').open = true; C.rifiuta = true; await C.clicEntra(); assert.equal(C.parte('conto').open, true); assert.equal(C.utente(), null); });
test('chi entra dal quiz non lo rivede mentre arrivano le sue scelte', async () => {
  A.pref = { motivo: 'studio' }; await A.sincronizza();
  const C = dispositivo(); C.parte('conto').open = C.parte('quiz').open = true; let apertaDurante; C.durante = () => { apertaDurante = C.parte('conto').open; };
  await C.clicEntra(); assert.equal(apertaDurante, true); assert.equal(C.pref.motivo, 'studio'); assert.equal(C.parte('conto').open, false);
});
test('se dopo l’accesso il salvataggio non riesce lo dice nella pagina, senza finestre', async () => { const C = dispositivo(); C.parte('conto').open = true; C.durante = () => { throw new Error('rete'); }; await C.clicEntra(); assert.equal(C.parte('conto').open, false); assert.match(C.parte('avviso').textContent, /Non riesco a salvare/); });
test('chi entra dal quiz va alle notizie anche se l’account è nuovo o senza risposte', async () => { const C = dispositivo(); C.parte('conto').open = C.parte('quiz').open = true; await C.clicEntra(); assert.equal(C.parte('quiz').open, false); assert.equal(C.parte('conto').open, false); assert.match(C.parte('avviso').textContent, /interessi/); assert.ok(C.memoria.conto); });
test('chi entra dal quiz va alle notizie anche se l’account non si riesce a leggere', async () => { const C = dispositivo(); C.parte('conto').open = C.parte('quiz').open = true; C.durante = () => { throw new Error('rete'); }; await C.clicEntra(); assert.equal(C.parte('quiz').open, false); assert.ok(C.memoria.conto, 'alla riapertura deve ricordare che sei entrato'); C.durante = null; await C.sincronizza(); assert.ok(cloud.anna); assert.equal(C.utente().uid, 'anna'); });
test('un dispositivo senza risposte non cancella quelle dell’account', async () => { A.pref = { motivo: 'studio' }; await A.sincronizza(); A.pref = null; await A.sincronizza(); assert.equal(A.pref.motivo, 'studio'); assert.equal(JSON.parse(cloud.anna).pref.motivo, 'studio'); });
