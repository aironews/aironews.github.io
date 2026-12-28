// Prove del server. Si avviano con: npm test
// Lavorano su una copia temporanea, cosi' non toccano l'archivio vero.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), net = require('node:net'), { spawn } = require('node:child_process');
const APP = path.join(__dirname, '..'), PORTA = 4329;
let dir, server;

const articolo = (titolo, testo) => ({ titolo, testo, url: 'https://esempio.it/' + encodeURIComponent(titolo), data: Date.now() - 36e5, fonte: 'Agenda Digitale', tipo: 'testata', lingua: 'it', img: '' });
const grezza = riga => new Promise(ok => {
  let risposta = '';
  const c = net.connect(PORTA, '127.0.0.1', () => c.write(`${riga} HTTP/1.1\r\nHost: localhost:${PORTA}\r\nConnection: close\r\n\r\n`));
  c.on('data', d => { risposta += d; }); c.on('error', e => ok(e.code)); c.on('close', () => ok(risposta));
});

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'segnale-'));
  for (const f of ['server.js', 'ai.js', 'package.json']) fs.copyFileSync(path.join(APP, f), path.join(dir, f));
  fs.cpSync(path.join(APP, 'public'), path.join(dir, 'public'), { recursive: true });
  fs.symlinkSync(path.join(APP, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  fs.mkdirSync(path.join(dir, 'data'));
  fs.writeFileSync(path.join(dir, 'data', 'archivio.json'), JSON.stringify([
    articolo('Bonus ai nuovi clienti della banca', 'Un premio ai correntisti.'), articolo('La scuola prova l’AI in classe', 'Il progetto parte a gennaio.')]));
  server = spawn(process.execPath, ['server.js'], { cwd: dir, env: { ...process.env, PORT: String(PORTA), SEGNALE_AI_KEY: '' }, stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise((ok, no) => { server.stdout.once('data', ok); server.once('exit', c => no(new Error('il server non parte: ' + c))); });
});
after(async () => {
  const chiuso = new Promise(ok => server.once('exit', ok)); server.kill(); await chiuso;
  fs.unlinkSync(path.join(dir, 'node_modules')); // solo il collegamento, non la cartella vera
  fs.rmSync(dir, { recursive: true, force: true });
});

test('la pagina si apre con le protezioni attive', async () => {
  const r = await fetch(`http://127.0.0.1:${PORTA}/`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
});
test('i file del server non sono scaricabili', async () => {
  for (const p of ['/server.js', '/data/archivio.json', '/%2e%2e/ai.js']) assert.match(await grezza(`GET ${p}`), /404/, p);
});
test('un indirizzo malformato riceve un errore e non spegne l’app', async () => {
  assert.match(await grezza('GET //'), /400/);
  assert.equal((await fetch(`http://127.0.0.1:${PORTA}/`)).status, 200);
});
test('anche le risposte con i dati vietano al browser di indovinare il tipo di file', async () => {
  assert.equal((await fetch(`http://127.0.0.1:${PORTA}/api/notizie`)).headers.get('x-content-type-options'), 'nosniff');
});
test('la preposizione "ai" non basta per essere una notizia sull’AI', async () => {
  const titoli = (await (await fetch(`http://127.0.0.1:${PORTA}/api/notizie`)).json()).notizie.map(n => n.titolo);
  assert.ok(titoli.includes('La scuola prova l’AI in classe'));
  assert.ok(!titoli.includes('Bonus ai nuovi clienti della banca'));
});
test('la pagina si presenta da sola ai motori di ricerca e a chi la condivide', () => {
  const html = fs.readFileSync(path.join(APP, 'public', 'index.html'), 'utf8');
  assert.match(html, /<meta name="description" content="[^"]{50,}"/);
  assert.match(html, /<meta property="og:title"/);
  assert.match(html, /<noscript>/);
});
