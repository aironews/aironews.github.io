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
