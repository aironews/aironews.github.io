// AiroNews - raccoglie i feed, raggruppa le notizie, serve l'app. Le funzioni AI sono in ai.js.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const ai = require('./ai.js');

const PORT = Number(process.env.PORT) || 4310;
const HOST = process.env.HOST || '127.0.0.1'; // HOST=0.0.0.0 per aprirla dal telefono in casa
const REFRESH_MIN = 10;
const MAX_DAYS = 30;
const ARCHIVE = path.join(__dirname, 'data', 'archivio.json');
const PUBLIC = path.join(__dirname, 'public');

// tipo: testata = redazione indipendente, ufficiale = l'azienda parla di se', ricerca = articoli scientifici
// filtra: true = il feed parla anche d'altro, tieni solo le notizie sull'AI
const FEEDS = [
  { nome: 'TechCrunch', tipo: 'testata', lingua: 'en', url: 'https://techcrunch.com/category/artificial-intelligence/feed/' },
  { nome: 'Ars Technica', tipo: 'testata', lingua: 'en', url: 'https://arstechnica.com/ai/feed/' },
  { nome: 'MIT Technology Review', tipo: 'testata', lingua: 'en', url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed' },
  { nome: 'Wired', tipo: 'testata', lingua: 'en', url: 'https://www.wired.com/feed/tag/ai/latest/rss' },
  { nome: 'The Decoder', tipo: 'testata', lingua: 'en', url: 'https://the-decoder.com/feed/' },
  { nome: 'The Guardian', tipo: 'testata', lingua: 'en', url: 'https://www.theguardian.com/technology/artificialintelligenceai/rss' },
  { nome: 'BBC', tipo: 'testata', lingua: 'en', filtra: true, url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
  { nome: 'AI4Business', tipo: 'testata', lingua: 'it', url: 'https://www.ai4business.it/feed/' },
  { nome: 'Agenda Digitale', tipo: 'testata', lingua: 'it', filtra: true, url: 'https://www.agendadigitale.eu/feed/' },
  { nome: 'Hardware Upgrade', tipo: 'testata', lingua: 'it', filtra: true, url: 'https://feeds.hwupgrade.it/rss_news.xml' },
  // Videogiochi: teniamo solo gli articoli che parlano di AI
  { nome: 'Multiplayer.it', tipo: 'testata', lingua: 'it', filtra: true, url: 'https://multiplayer.it/feed/rss/news/' },
  { nome: 'GamesIndustry.biz', tipo: 'testata', lingua: 'en', filtra: true, url: 'https://www.gamesindustry.biz/feed' },
  { nome: 'Game Developer', tipo: 'testata', lingua: 'en', filtra: true, url: 'https://www.gamedeveloper.com/rss.xml' },
  { nome: 'PC Gamer', tipo: 'testata', lingua: 'en', filtra: true, url: 'https://www.pcgamer.com/rss/' },
  { nome: 'OpenAI', tipo: 'ufficiale', lingua: 'en', url: 'https://openai.com/news/rss.xml' },
  { nome: 'Google DeepMind', tipo: 'ufficiale', lingua: 'en', url: 'https://deepmind.google/blog/rss.xml' },
  { nome: 'Google AI', tipo: 'ufficiale', lingua: 'en', url: 'https://blog.google/technology/ai/rss/' },
  { nome: 'Hugging Face', tipo: 'ufficiale', lingua: 'en', url: 'https://huggingface.co/blog/feed.xml' },
  { nome: 'NVIDIA', tipo: 'ufficiale', lingua: 'en', filtra: true, url: 'https://blogs.nvidia.com/feed/' },
  { nome: 'arXiv', tipo: 'ricerca', lingua: 'en', max: 15, url: 'https://rss.arxiv.org/rss/cs.AI' },
];

const AI_RE = /\b(a\.?i\.?|ia|artificial intelligence|intelligenza artificiale|machine learning|deep learning|llms?|chatgpt|gpt|openai|anthropic|claude|gemini|copilot|chatbots?|generativ[aeio]|generative|agentic|mistral|deepseek|neural|reti neurali|nemotron)\b/i;
// In italiano "ai" minuscolo e' quasi sempre una preposizione ("ai nuovi clienti"): li' conta solo se maiuscolo
const parlaDiAI = (testo, lingua) => AI_RE.test(lingua === 'it' ? testo.replace(/\bai\b/g, ' ') : testo);
const RUMOR_RE = /\b(reportedly|rumou?rs?|rumored|leak(?:ed|s)?|sources say|indiscrezion[ei]|secondo fonti)\b/i;

const TEMI = {
  modelli: /\b(gpt-?\S*|claude|gemini|llama|mistral|deepseek|qwen|grok|llms?|modell[oi] (?:ai|ia|linguistic[oi]|di linguaggio|generativ[oi]|open|di intelligenza)|(?:language|foundation|frontier|open|reasoning) models?|open-weights?|benchmarks?)\b/i,
  prodotti: /\b(launch(?:es|ed)?|features?|apps?|updates?|rolls? out|assistants?|copilot|tools?|funzion[ei]|funzionalità|aggiornament[oi]|assistent[ei]|strument[oi]|browser)\b/i,
  ricerca: /\b(research(?:ers)?|study|paper|scientists?|science|dataset|ricerca|ricercatori|studio|scienziati|scientific[oa])\b/i,
  aziende: /\b(funding|raises?|valuation|ipo|acqui(?:res?|sition)|startups?|billion|million|investors?|revenue|ceo|miliard[oi]|milion[ei]|finanziament[oi]|acquisizion[ei]|aziend[ae]|impres[ae]|investiment[oi])\b/i,
  regole: /\b(ai act|law(?:s|suit|makers)?|regulat\w+|congress|senate|court|copyright|judge|ban(?:s|ned)?|eu|policy|bill|trump|legge|norm[ae]|normativ\w+|regol\w+|tribunale|garante|gdpr|governo|compliance)\b/i,
  sicurezza: /\b(safety|security|privacy|deepfakes?|risks?|harm(?:s|ful)?|hack\w*|malware|scams?|bias|ethic\w*|misinformation|sicurezza|cyber\w*|risch\w+|rischio|etic[ao]|truff[ae])\b/i,
  hardware: /\b(chips?|gpus?|nvidia|amd|tsmc|data ?cent(?:er|re)s?|semiconductors?|cuda|processor[ei]?|robots?|robotics|humanoid|robotica|energy|energia)\b/i,
  societa: /\b(jobs?|workers?|layoffs?|schools?|students?|teachers?|education|artists?|music|hollywood|health\w*|doctors?|lavoro|lavorator\w+|scuol[ae]|student[ei]|formazione|sanità|salute|musica|cultura)\b/i,
};

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', agrave: 'à', egrave: 'è', eacute: 'é', igrave: 'ì', ograve: 'ò', ugrave: 'ù', Egrave: 'È', euro: '€' };
const cp = (n, m) => { try { return String.fromCodePoint(n); } catch { return m; } };
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) =>
  e[0] !== '#' ? (ENT[e] ?? m) : cp(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)), m));
const clean = s => {
  const raw = /<!\[CDATA\[/.test(s) ? s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1') : decode(s);
  return decode(decode(raw.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '))).replace(/\s+/g, ' ').trim();
};
const tag = (x, name) => (x.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i')) || [])[1] || '';
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…');

// La foto scelta dalla testata: prima quella del feed, la piu' larga; altrimenti la prima dentro il testo.
const attr = (t, n) => decode((t.match(new RegExp('\\b' + n + '=["\']([^"\']+)', 'i')) || [])[1] || '');
const sicura = u => (/^https:\/\//i.test(u) ? u : '');
function immagine(body) {
  const media = [...body.matchAll(/<(?:media:content|media:thumbnail|enclosure)\b[^>]*>/gi)].map(m => m[0])
    .filter(t => sicura(attr(t, 'url')) && !/video|audio/i.test(attr(t, 'type') + attr(t, 'medium')) && !/\.(mp4|mp3|webm)(\?|$)/i.test(attr(t, 'url')))
    .sort((a, b) => (Number(attr(b, 'width')) || 0) - (Number(attr(a, 'width')) || 0));
  if (media[0]) return attr(media[0], 'url').replace(/(ichef\.bbci\.co\.uk\/ace\/standard)\/240\//, '$1/800/');
  const img = [...body.concat(decode(body)).matchAll(/<img\b[^>]*>/gi)].map(m => m[0]).find(t => sicura(attr(t, 'src')) && !(Number(attr(t, 'width')) < 200 && attr(t, 'width')));
  return img ? attr(img, 'src') : '';
}
// Per le fonti senza foto nel feed leggiamo l'immagine di anteprima dalla pagina, come fanno le app di messaggistica.
// Solo pagine pubbliche: un feed manomesso non deve farci aprire indirizzi del PC o della rete di casa.
const pubblica = u => { const { protocol, hostname: h } = new URL(u); return protocol === 'https:' && h.includes('.') && !/^[\d.]+$|^\[|\.(local|localhost|lan|internal|home)\.?$/i.test(h); };
async function anteprima(a) {
  try {
    if (!pubblica(a.url)) return '';
    const r = await fetch(a.url, { signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; RSSReader/1.0)', accept: 'text/html' } });
    if (!r.ok) return '';
    const testa = (await r.text()).slice(0, 400000);
    const meta = [...testa.matchAll(/<meta\b[^>]*>/gi)].map(m => m[0]).find(t => /(?:property|name)=["'](?:og:image|twitter:image)["']/i.test(t));
    return meta ? sicura(new URL(attr(meta, 'content'), a.url).href) : '';
  } catch { return ''; }
}
async function cercaAnteprime() {
  const coda = archive.filter(a => a.img === undefined && a.tipo !== 'ricerca').sort((x, y) => y.data - x.data).slice(0, 60);
  await Promise.all(Array.from({ length: 6 }, async () => { for (let a; (a = coda.shift());) a.img = await anteprima(a); }));
}

function parseFeed(xml, feed) {
  const out = [];
  for (const [, , body] of xml.matchAll(/<(item|entry)[\s>]([\s\S]*?)<\/\1>/gi)) {
    const titolo = clean(tag(body, 'title'));
    const url = clean(tag(body, 'link')) || decode((body.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || '');
    let data = Date.parse(clean(tag(body, 'pubDate') || tag(body, 'published') || tag(body, 'updated') || tag(body, 'dc:date')));
    if (!titolo || !/^https?:\/\//i.test(url) || !Number.isFinite(data)) continue;
    data = Math.min(data, Date.now());
    if (Date.now() - data > MAX_DAYS * 864e5) continue;
    let testo = clean(tag(body, 'description') || tag(body, 'summary'));
    if (feed.tipo === 'ricerca') testo = testo.replace(/^.*?Abstract:\s*/i, '');
    testo = testo.replace(/\s*(The post .* appeared first on .*|L'articolo .* proviene da .*|Continue reading\.*)$/i, '');
    if (feed.filtra && !parlaDiAI(`${titolo} ${testo.slice(0, 400)}`, feed.lingua)) continue;
    out.push({ titolo, url, data, testo: cut(testo, 220), fonte: feed.nome, tipo: feed.tipo, lingua: feed.lingua, img: immagine(body) || undefined });
  }
  return out.sort((a, b) => b.data - a.data).slice(0, feed.max || 60);
}

const STOP = new Set('the and for with that this from its are was were has have had will can could would into about over after new how why what who when your you our their they his her but not all more than says said just now out off one two first using use uses artificial intelligence intelligenza artificiale del della delle dei degli dal dalla nel nella con per una uno che non sono come più alla alle agli sul sulla sulle anche tra fra gli ecco cosa'.split(' '));
const words = s => [...new Set((s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9][a-z0-9.\-]*[a-z0-9]/g) || [])
  .filter(w => w.length > 2 && !STOP.has(w)).map(w => (w.length > 4 ? w.replace(/(ies|es|s)$/, '') : w)))];

// Raggruppa articoli di fonti diverse sulla stessa notizia. Volutamente prudente:
// meglio perdere un collegamento che dichiarare "piu' fonti" per notizie diverse.
function cluster(articles) {
  const docs = articles.map(a => ({ a, t: words(a.titolo), all: words(`${a.titolo} ${a.testo}`) }));
  const df = new Map();
  for (const d of docs) for (const w of d.all) df.set(w, (df.get(w) || 0) + 1);
  const idf = w => Math.log((docs.length + 1) / (df.get(w) || 1));
  const vec = ws => { const v = new Map(ws.map(w => [w, idf(w)])); return { v, n: Math.hypot(...v.values()) || 1 }; };
  const cos = (p, q) => { let s = 0; for (const [w, x] of p.v) if (q.v.has(w)) s += x * q.v.get(w); return s / (p.n * q.n); };
  for (const d of docs) { d.tv = vec(d.t); d.av = vec(d.all); }
  const groups = [];
  for (const d of docs.sort((x, y) => x.a.data - y.a.data)) {
    let best = null, top = 0;
    if (d.a.tipo !== 'ricerca') for (const g of groups) {
      const h = g[0];
      if (h.a.tipo === 'ricerca' || d.a.data - h.a.data > 4 * 864e5 || g.some(m => m.a.fonte === d.a.fonte)) continue;
      const shared = d.t.filter(w => h.t.includes(w)).length;
      const testo = cos(d.av, h.av);
      const score = Math.max(cos(d.tv, h.tv), testo);
      if (shared >= 2 && testo >= 0.2 && score >= 0.34 && score > top) { best = g; top = score; }
    }
    if (best) best.push(d); else groups.push([d]);
  }
  return groups.map(g => {
    const items = g.map(d => d.a);
    const main = items.find(a => a.tipo === 'testata') || items[0];
    const text = items.map(a => `${a.titolo} ${a.testo}`).join(' ');
    const temi = Object.keys(TEMI).filter(k => TEMI[k].test(text));
    if (items.some(a => a.tipo === 'ricerca') && !temi.includes('ricerca')) temi.push('ricerca');
    // Argomento principale: quello con piu' parole, contando il titolo tre volte.
    const peso = k => { const re = new RegExp(TEMI[k].source, 'gi'); return (main.titolo.match(re) || []).length * 3 + (main.testo.match(re) || []).length; };
    const tema = main.tipo === 'ricerca' ? 'ricerca' : temi.map(k => [k, peso(k)]).sort((a, b) => b[1] - a[1])[0]?.[0] || 'altro';
    return {
      tema, img: main.img || items.find(a => a.img)?.img || '',
      id: main.url, titolo: main.titolo, testo: main.testo, url: main.url, fonte: main.fonte, lingua: main.lingua,
      data: Math.max(...items.map(a => a.data)), temi,
      testate: items.filter(a => a.tipo === 'testata').length,
      ufficiale: items.some(a => a.tipo === 'ufficiale'),
      ricerca: items.every(a => a.tipo === 'ricerca'),
      indiscrezione: RUMOR_RE.test(items.map(a => a.titolo).join(' ')),
      articoli: items.map(({ titolo, url, fonte, tipo, lingua, data }) => ({ titolo, url, fonte, tipo, lingua, data })),
    };
  }).sort((a, b) => b.data - a.data);
}

let archive = [];
try { archive = JSON.parse(fs.readFileSync(ARCHIVE, 'utf8')); } catch { /* primo avvio */ }
const FILTRATE = new Set(FEEDS.filter(f => f.filtra).map(f => f.nome));
archive = archive.filter(a => { const t = `${a.titolo} ${a.testo}`; return !(FILTRATE.has(a.fonte) && a.lingua === 'it' && /\bai\b/.test(t) && !parlaDiAI(t, 'it')); });
let state = { aggiornato: null, fonti: [], notizie: cluster(archive) };
let running = null;

async function refresh() {
  const results = await Promise.all(FEEDS.map(async f => {
    try {
      const r = await fetch(f.url, { signal: AbortSignal.timeout(20000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; RSSReader/1.0)' } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      const charset = (buf.toString('latin1', 0, 200).match(/encoding=["']([\w-]+)/i) || (r.headers.get('content-type') || '').match(/charset=([\w-]+)/i) || [])[1];
      return { f, items: parseFeed(new TextDecoder(charset || 'utf-8').decode(buf), f) };
    } catch (e) { return { f, items: [], errore: e.message }; }
  }));
  const byUrl = new Map(archive.map(a => [a.url, a]));
  for (const r of results) for (const a of r.items) byUrl.set(a.url, { ...a, img: a.img ?? byUrl.get(a.url)?.img });
  archive = [...byUrl.values()].filter(a => Date.now() - a.data < MAX_DAYS * 864e5);
  const ok = results.some(r => !r.errore);
  if (!state.aggiornato) state = { ...state, aggiornato: ok ? Date.now() : null, notizie: cluster(archive) }; // subito le notizie, poi le foto
  if (process.argv[2] !== 'pubblica') await cercaAnteprime(); // online le foto non si usano
  state = {
    aggiornato: ok ? Date.now() : state.aggiornato,
    fonti: results.map(r => ({ nome: r.f.nome, ok: !r.errore, articoli: r.items.length, errore: r.errore })),
    notizie: cluster(archive),
  };
  fs.mkdirSync(path.dirname(ARCHIVE), { recursive: true });
  fs.writeFileSync(ARCHIVE, JSON.stringify(archive));
  const bad = results.filter(r => r.errore).map(r => `${r.f.nome} (${r.errore})`);
  console.log(`${new Date().toLocaleTimeString('it-IT')} - ${archive.length} articoli, ${state.notizie.length} notizie${bad.length ? ' - non raggiunte: ' + bad.join(', ') : ''}`);
}
const update = () => (running ??= refresh().catch(e => console.error('Aggiornamento fallito:', e)).finally(() => { running = null; }));

// Ogni richiesta AI costa: accettiamo solo quelle partite dalla pagina dell'app, non da altri siti aperti nel browser.
function dallApp(req) {
  const host = req.headers.host || '';
  const locale = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || HOST !== '127.0.0.1';
  return req.method === 'POST' && locale && req.headers.origin === `http://${host}` && /^application\/json/.test(req.headers['content-type'] || '');
}
async function rispondiAI(req, res, azione) {
  const invia = (codice, dati) => { res.writeHead(codice, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(dati)); };
  if (!dallApp(req)) return invia(403, { errore: 'Richiesta non consentita.' });
  try {
    let corpo = '';
    for await (const c of req) if ((corpo += c).length > 50000) throw new ai.Errore(413, 'Richiesta troppo grande.');
    let dati;
    try { dati = Object(JSON.parse(corpo)); } catch { throw new ai.Errore(400, 'Richiesta non valida.'); }
    const risultato = await ai.gestisci(azione, dati, state.notizie);
    invia(200, { risultato, ai: ai.stato() });
  } catch (e) {
    if (!(e instanceof ai.Errore)) console.error(e);
    invia(e.stato || 500, { errore: e.stato ? e.message : 'Qualcosa non ha funzionato. Riprova.', ai: ai.stato() });
  }
}

const { FOTO } = require('./public/foto.js');
const tutteLeFoto = Object.values(FOTO).flat();
const attendi = ms => new Promise(r => setTimeout(r, ms));
// Foto libere per la versione online: si riprendono dal sito gia' pubblicato, e solo le nuove da Wikimedia, piano e rispettando le attese che chiede
async function scaricaFoto(dir, sito, prendi = fetch, pausa = 400) {
  const dove = path.join(dir, 'foto'), mancano = [], fine = Date.now() + 5 * 60000;
  fs.mkdirSync(dove, { recursive: true });
  const leggi = async u => {
    const r = await prendi(u, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'AiroNews/1.0 (https://aironews.github.io)' } });
    if (r.status === 429) await attendi(Math.min(Number(r.headers.get('retry-after')) || 10, 40) * 1000);
    const b = r.ok ? Buffer.from(await r.arrayBuffer()) : null;
    return b?.length > 1000 && b[0] === 0xff && b[1] === 0xd8 ? b : null; // solo JPEG veri
  };
  for (const f of tutteLeFoto) {
    let b = sito ? await leggi(`${sito}/foto/${f.f}`).catch(() => null) : null;
    for (let i = 0; !b && i < 2 && Date.now() < fine; i++) { b = await leggi(f.u).catch(() => null); await attendi(pausa); }
    if (b) fs.writeFileSync(path.join(dove, f.f), b); else mancano.push(f.f);
  }
  return { prese: tutteLeFoto.length - mancano.length, mancano };
}

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const FONT = path.join(__dirname, 'node_modules/@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2');
const POLITICA = "default-src 'self'; img-src 'self' data: https:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'";
// Con gli account accesi la pagina puo' parlare anche con Firebase, e solo con quello
const dominioConto = () => fs.readFileSync(path.join(PUBLIC, 'config.js'), 'utf8').match(/^\s*["']?authDomain["']?\s*:\s*["']([a-z0-9.-]+)["']/m)?.[1];
function politica() {
  const d = dominioConto();
  return POLITICA + (d ? `; script-src 'self' https://www.gstatic.com/firebasejs/ https://apis.google.com; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com; frame-src https://${d}` : '');
}
const avvia = () => http.createServer(async (req, res) => {
  res.setHeader('x-content-type-options', 'nosniff');
  let p;
  try { p = new URL(req.url, 'http://x').pathname; } catch { res.writeHead(400); return res.end('Indirizzo non valido'); }
  if (p === '/api/notizie') {
    for (let i = 0; i < 50 && !state.aggiornato && running; i++) await new Promise(r => setTimeout(r, 500));
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    return res.end(JSON.stringify({ ...state, ai: ai.stato() }));
  }
  if (p.startsWith('/api/ai/')) return rispondiAI(req, res, p.slice(8));
  // Sul PC le foto libere arrivano direttamente da Wikimedia
  const foto = p.startsWith('/foto/') && tutteLeFoto.find(f => f.f === p.slice(6));
  if (foto) { res.writeHead(302, { location: foto.u, 'cache-control': 'max-age=86400' }); return res.end(); }
  const name = { '/': 'index.html', '/foto.js': 'foto.js', '/crediti.html': 'crediti.html', '/crediti.js': 'crediti.js', '/app.js': 'app.js', '/disegni.js': 'disegni.js', '/gusti.js': 'gusti.js', '/extra.js': 'extra.js', '/filo.js': 'filo.js', '/recap.js': 'recap.js', '/account.js': 'account.js', '/config.js': 'config.js', '/privacy.html': 'privacy.html', '/stile.css': 'stile.css', '/outfit.woff2': FONT }[p];
  if (!name) { res.writeHead(404); return res.end('Non trovato'); }
  res.writeHead(200, {
    'content-type': `${MIME[path.extname(name)]}; charset=utf-8`, 'cache-control': 'no-cache',
    'content-security-policy': politica(), 'referrer-policy': 'no-referrer',
  });
  fs.createReadStream(path.resolve(PUBLIC, name)).pipe(res);
}).on('error', e => {
  console.error(e.code === 'EADDRINUSE' ? `AiroNews e' gia' aperta su http://localhost:${PORT}` : e);
  process.exit(1);
}).listen(PORT, HOST, () => console.log(`AiroNews: http://localhost:${PORT}`));

// Versione da pubblicare online: solo file, nessun server. Senza foto (appartengono alle testate) e senza funzioni AI a pagamento.
function scriviSito(dir) {
  fs.rmSync(path.join(dir, 'api'), { recursive: true, force: true });
  fs.cpSync(PUBLIC, dir, { recursive: true });
  fs.copyFileSync(FONT, path.join(dir, 'outfit.woff2'));
  const protezioni = politica().replace(' https:', '').replace(" frame-ancestors 'none';", ''); // in pagina frame-ancestors non vale
  const pagina = path.join(dir, 'index.html');
  fs.writeFileSync(pagina, fs.readFileSync(pagina, 'utf8').replace('<meta charset="utf-8">', () => `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${protezioni}">\n<meta name="referrer" content="no-referrer">`)
    .replace(/\n[^\n]*Le foto appartengono alle testate[^<]*<\/p>/, '\n    <p>Titoli ed estratti appartengono alle testate: apri la notizia per leggerla sul loro sito. Le foto sono di autori che ne permettono l’uso: <a href="crediti.html">vedi autori e licenze</a>.</p>'));
  const privacy = path.join(dir, 'privacy.html');
  if (!dominioConto()) fs.rmSync(privacy);
  else if (fs.readFileSync(privacy, 'utf8').includes('DA COMPLETARE')) throw new Error('Completa privacy.html prima di pubblicare gli account.');
  fs.mkdirSync(path.join(dir, 'api'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'api', 'notizie'), JSON.stringify({ aggiornato: state.aggiornato, fonti: state.fonti.map(({ nome, ok }) => ({ nome, ok })), notizie: state.notizie.map(n => ({ ...n, img: '' })), ai: { attiva: false } }));
  fs.writeFileSync(path.join(dir, 'archivio.json'), JSON.stringify(archive.map(a => ({ ...a, img: undefined }))));
  fs.writeFileSync(path.join(dir, '.nojekyll'), '');
}
async function pubblicaSito() {
  await update();
  // Se nessuna fonte risponde ci fermiamo: online resta la versione precedente
  if (!state.aggiornato || !state.notizie.length) { console.error('Nessuna fonte raggiunta: non pubblico.'); process.exit(1); }
  const dir = path.join(__dirname, 'sito'), nome = process.env.GITHUB_REPOSITORY?.split('/')[1];
  scriviSito(dir);
  const { prese, mancano } = await scaricaFoto(dir, nome ? `https://${nome}` : '');
  console.log(`Foto: ${prese}${mancano.length ? ', non arrivate: ' + mancano.join(', ') : ''}`);
  process.exit(0);
}

module.exports = { scriviSito, scaricaFoto };
if (require.main === module) {
  if (process.argv[2] === 'pubblica') pubblicaSito();
  else { avvia(); update(); setInterval(update, REFRESH_MIN * 60000); }
}
