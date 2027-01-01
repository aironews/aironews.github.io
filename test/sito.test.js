// Prove della versione da pubblicare online (cartella "sito"), senza usare la rete.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const APP = path.join(__dirname, '..');
let dir, sito, html, dati;
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sito-')); sito = path.join(dir, 'sito');
  for (const f of ['server.js', 'ai.js', 'package.json']) fs.copyFileSync(path.join(APP, f), path.join(dir, f));
  fs.cpSync(path.join(APP, 'public'), path.join(dir, 'public'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'public', 'config.js'), 'const FIREBASE = null;\n');
  fs.symlinkSync(path.join(APP, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  fs.mkdirSync(path.join(dir, 'data'));
  fs.writeFileSync(path.join(dir, 'data', 'archivio.json'), JSON.stringify([{ titolo: 'La scuola prova l’AI in classe', testo: 'Parte a gennaio.', url: 'https://esempio.it/a', data: Date.now() - 36e5, fonte: 'AI4Business', tipo: 'testata', lingua: 'it', img: 'https://esempio.it/foto.jpg' }]));
  const { scriviSito } = require(path.join(dir, 'server.js'));
  assert.equal(typeof scriviSito, 'function', 'manca la versione pubblicabile');
  scriviSito(sito);
  html = fs.readFileSync(path.join(sito, 'index.html'), 'utf8');
  dati = JSON.parse(fs.readFileSync(path.join(sito, 'api', 'notizie'), 'utf8'));
});
after(() => { fs.unlinkSync(path.join(dir, 'node_modules')); fs.rmSync(dir, { recursive: true, force: true }); });

test('contiene le notizie', () => assert.equal(dati.notizie[0].titolo, 'La scuola prova l’AI in classe'));
test('non usa le foto delle testate', () => { assert.equal(dati.notizie[0].img, ''); assert.doesNotMatch(html, /img-src[^";]*https:/); });
test('le funzioni AI a pagamento sono spente', () => assert.deepEqual(dati.ai, { attiva: false }));
test('la pagina ha le protezioni anche senza il server', () => assert.match(html, /http-equiv="Content-Security-Policy" content="default-src 'self'/));
test('tutti i file richiamati dalla pagina esistono, con percorsi relativi', () => {
  const file = [...html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|woff2))"/g)].map(m => m[1]);
  assert.ok(file.length >= 7);
  for (const f of file) { assert.ok(!f.startsWith('/'), f); assert.ok(fs.existsSync(path.join(sito, f)), f); }
});
const CONFIG = "const FIREBASE = {\n  apiKey: 'x',\n  authDomain: 'prova.firebaseapp.com',\n};\n";
test('senza un progetto collegato gli account restano spenti e la pagina parla solo con il sito', () => { assert.doesNotMatch(html, /googleapis|gstatic/); assert.ok(!fs.existsSync(path.join(sito, 'privacy.html'))); });
test('gli account non si pubblicano senza un’informativa completa', () => {
  const { scriviSito } = require(path.join(dir, 'server.js')), altro = path.join(dir, 'altro'), config = path.join(dir, 'public', 'config.js'), privacy = path.join(dir, 'public', 'privacy.html');
  const testo = fs.readFileSync(privacy, 'utf8');
  fs.writeFileSync(config, CONFIG); fs.writeFileSync(privacy, 'DA COMPLETARE');
  assert.throws(() => scriviSito(altro), /privacy/);
  fs.writeFileSync(privacy, testo.replace(/\[DA COMPLETARE[^\]]*\]/, 'Prova')); scriviSito(altro);
  assert.match(fs.readFileSync(path.join(altro, 'index.html'), 'utf8'), /frame-src https:\/\/prova\.firebaseapp\.com/);
  assert.ok(fs.existsSync(path.join(altro, 'privacy.html')));
});
test('conserva l’archivio per l’aggiornamento successivo', () => assert.equal(JSON.parse(fs.readFileSync(path.join(sito, 'archivio.json'), 'utf8')).length, 1));
test('scarica ogni foto una volta: prima dal sito già online, poi da Wikimedia, e non si ferma se una manca', async () => {
  const { scaricaFoto } = require(path.join(dir, 'server.js')), { FOTO } = require(path.join(dir, 'public', 'foto.js'));
  const tutte = Object.values(FOTO).flat(), chieste = [], jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(2000)]);
  const esito = await scaricaFoto(sito, 'https://mio.esempio', async u => {
    chieste.push(u);
    if (u === `https://mio.esempio/foto/${tutte[0].f}`) return new Response(jpg);
    if (u.startsWith('https://mio.esempio/')) return new Response('no', { status: 404 });
    if (u === tutte[1].u) return new Response('<html>errore', { status: 200 });
    return new Response(jpg);
  }, 0);
  assert.ok(!chieste.includes(tutte[0].u), 'la prima era già online');
  assert.deepEqual(esito.mancano, [tutte[1].f]);
  assert.ok(fs.existsSync(path.join(sito, 'foto', tutte[0].f))); assert.ok(!fs.existsSync(path.join(sito, 'foto', tutte[1].f)));
});
test('i crediti delle foto sono raggiungibili dalla pagina', () => { assert.match(html, /href="crediti\.html"/); assert.ok(fs.existsSync(path.join(sito, 'crediti.html'))); assert.ok(fs.existsSync(path.join(sito, 'crediti.js'))); assert.doesNotMatch(html, /Le illustrazioni sono nostre/); });
