// Algoritmo personale di "Per te". Gira tutto nel browser: clic e interessi non lasciano il dispositivo.
// Spunti: profilo dai clic (Google News, 2010), segnali positivi e negativi con freno alle fonti ripetute
// (x-algorithm), interessi che sbiadiscono in 30 giorni (CondenseIt).

// Interessi riconosciuti in italiano e in inglese: chi legge di "videogiochi" trova anche "video games".
// Le espressioni lavorano su testo minuscolo e senza accenti (norm in app.js).
const INTERESSI = {
  videogiochi: ['Videogiochi', /\b(video ?games?|videogioc\w*|videoludic\w*|gaming|gamers?|(?:indie|mobile) games?|games? (?:dev\w*|design\w*|studios?|engines?|industry|makers?)|playstation|xbox|nintendo|esports?|roblox|minecraft|palworld|ubisoft|dlss|npcs?)\b/],
  musica: ['Musica', /\b(music\w*|musica\w*|songs?|canzon[ei]|spotify|suno|udio|cantant[ei]|singers?|album)\b/],
  video: ['Cinema e video', /\b(films?|movies?|cinema|hollywood|netflix|youtube|sora|veo|registi?|attor[ei]|actors?|serie tv|video (?:ai|generat\w+)|generazione (?:di )?video)\b/],
  immagini: ['Arte e immagini', /\b(images?|immagin[ei]|midjourney|artists?|artist[ai]|illustrat\w+|fotografi\w*|photos?|design(?:er)?s?)\b/],
  salute: ['Salute e medicina', /\b(health\w*|medic\w*|doctors?|hospitals?|patients?|cancer|drugs?|salute|sanit\w+|ospedal\w+|pazient[ei]|farmac\w+|tumor[ei])\b/],
  scuola: ['Scuola e studio', /\b(schools?|students?|teachers?|universit\w+|education\w*|scuol[ae]|scolastic\w+|student\w+|insegnant[ei]|docent[ei]|didattic\w+)\b/],
  lavoro: ['Lavoro', /\b(jobs?|workers?|layoffs?|workplace|employees?|hiring|lavor\w+|licenziament\w+|occupazione|dipendent[ei]|assunzion[ei])\b/],
  codice: ['Programmazione', /\b(cod(?:e|ing|ex)|developers?|programm(?:ing|ers?|azione|ator[ei])|sviluppator[ei]|software|github|cursor)\b/],
  agenti: ['Agenti AI', /\b(ai agents?|agents?|agentic\w*|agent[ei] (?:ai|ia|autonom\w+)|automazion[ei]|automation)\b/],
  aperti: ['Modelli aperti', /\b(open[- ](?:source|weights?|models?)|hugging ?face|llama|modell[oi] apert[oi])\b/],
  robot: ['Robot', /\b(robot\w*|humanoids?|umanoid[ei]|dron[ei]s?)\b/],
  auto: ['Auto e guida autonoma', /\b(self[- ]driving|robotaxis?|waymo|tesla|autonomous (?:vehicles?|cars?|driving)|guida autonoma|automobil\w+|cars?)\b/],
  chip: ['Chip', /\b(chips?|gpus?|semiconductors?|semiconduttor\w+|tsmc|processor\w*|intel|amd|schede? video)\b/],
  energia: ['Data center ed energia', /\b(data ?cent(?:er|re)s?|energy|energia|electricity|elettric\w+|nuclear\w*|power grid)\b/],
  ambiente: ['Clima e ambiente', /\b(climat\w+|clima|emission\w*|environment\w*|ambient(?:e|al[ei])|sostenibil\w+|weather|meteo)\b/],
  privacy: ['Privacy', /\b(privacy|gdpr|surveillance|sorveglianza|personal data|dati personali|data collection|garante|facial recognition|riconoscimento facciale)\b/],
  copyright: ['Copyright', /\b(copyright|diritt[oi] d.?autore|piracy|pirateria|plagi\w+|licensing)\b/],
  cyber: ['Sicurezza informatica', /\b(hack\w*|malware|ransomware|phishing|cyber\w*|vulnerabilit\w+|exploits?|cryptograph\w+)\b/],
  falsi: ['Deepfake e disinformazione', /\b(deep ?fakes?|misinformation|disinformation|disinformazione|fake news|scams?|truff[ae])\b/],
  leggi: ['Leggi europee', /\b(ai act|european (?:union|commission)|commissione europea|unione europea|bruxelles|brussels|compliance)\b/],
  usa: ['Politica americana', /\b(trump|congress\w*|senat\w+|white house|casa bianca|republicans?|democrats?|pentagon\w*)\b/],
  cina: ['Cina', /\b(chin(?:a|ese)|cin(?:a|es[ei])|deepseek|alibaba|qwen|huawei|baidu|tencent|bytedance)\b/],
  difesa: ['Difesa e guerra', /\b(militar\w+|weapons?|warfare|wars?|army|guerra|esercito|difesa|armi)\b/],
  scienza: ['Scienza', /\b(scien(?:ce|tists?|tific)|scienz\w+|physics|fisica|biolog\w+|chemistry|chimica|math\w*|matematic\w+|astronom\w+|alphafold|protein\w*)\b/],
  soldi: ['Borsa e investimenti', /\b(ipo|valuation|funding|invest\w+|stocks?|borsa|azion[ei] in borsa|finanziament\w+|acqui(?:res?|red|sition\w*|sizion[ei])|bubble)\b/],
  acquisti: ['Acquisti e pubblicità', /\b(shopping|e-?commerce|retail\w*|ads?|advertis\w+|pubblicit\w+|marketing|acquisti)\b/],
  telefoni: ['Telefoni e dispositivi', /\b(smartphones?|iphone|android|pixel|galaxy|wearables?|smart ?glasses|occhiali|laptops?|pc|siri|alexa)\b/],
  relazioni: ['Relazioni e mente', /\b(companions?|loneliness|solitudine|mental health|salute mentale|psicolog\w+|psycholog\w+|therap\w+|terapi\w+|emotion\w+|emozion\w+|bambin[io]|children|kids|teens?|adolescent\w+)\b/],
  openai: ['OpenAI', /\b(openai|chatgpt|gpt-?\d\S*|altman)\b/],
  anthropic: ['Anthropic', /\b(anthropic|claude)\b/],
  google: ['Google', /\b(google|gemini|deepmind)\b/],
  microsoft: ['Microsoft', /\b(microsoft|copilot|nadella)\b/],
  meta: ['Meta', /\b(zuckerberg|instagram|whatsapp|facebook|meta (?:ai|platforms))\b/],
  apple: ['Apple', /\b(apple|siri|iphone)\b/],
  nvidia: ['Nvidia', /\b(nvidia|nemotron|jensen huang)\b/],
  musk: ['Musk e xAI', /\b(musk|xai|grok)\b/],
};
const FONTI_GIOCHI = ['Multiplayer.it', 'GamesIndustry.biz', 'Game Developer', 'PC Gamer'];

const GIORNO = 864e5;
const FORZA = { salta: -0.25, sosta: 0.4, apri: 1, spiega: 1.5, verifica: 1.5, salva: 2, piace: 3, no: -3 };
const PESO = { c: 1, t: 0.3, w: 0.25, f: 0.15 }; // quanto conta: interesse, argomento, parola, fonte
const COMUNI = new Set('this that with from have will what when your they their about after into over more than says said just could would should first year years company companies people using uses make makes made model models tool tools launches launch news world artificial intelligence intelligenza artificiale della delle degli dalla dalle nella nelle sulla sulle anche come dopo prima ancora questo questa quando perche cosa tutti tutto senza essere sono nuovo nuova nuovi modello modelli azienda aziende'.split(' '));

// ev = gesti; segui/evita = interessi; fonti = giornali seguiti; parole = argomenti scritti dall'utente
let gusti = { ev: [], segui: [], evita: [], fonti: [], parole: [] };
const tratti = new WeakMap(), motivi = new Map();

const interessiIn = testo => Object.keys(INTERESSI).filter(k => INTERESSI[k][1].test(testo));
// Che cosa c'e' in una notizia: interessi, argomenti, parole del titolo, fonte
function leggiTratti(n) {
  let x = tratti.get(n);
  if (x) return x;
  const c = interessiIn(norm(`${n.titolo} ${n.testo}`));
  // Su una testata di giochi bastano parole piu' generiche, ma la fonte da sola non basta
  if (FONTI_GIOCHI.includes(n.fonte) && !c.includes('videogiochi') && /\b(games?|gioc(?:o|hi|ator[ei])|players?|steam|valve|devs?|rpg)\b/.test(norm(`${n.titolo} ${n.testo}`))) c.push('videogiochi');
  const w = [...new Set((norm(n.titolo).match(/[a-z0-9]{4,}/g) || []))].filter(p => !COMUNI.has(p)).slice(0, 8);
  x = { c, t: n.temi, w, f: [n.fonte] };
  tratti.set(n, x);
  return x;
}
const salvaGusti = () => save('gusti', gusti);
// Una notizia conta una volta sola per ogni gesto, anche se la apri dieci volte
function impara(n, tipo, forza = FORZA[tipo]) {
  gusti.ev = gusti.ev.filter(e => !(e.id === n.id && e.k === tipo));
  const { c, t, w, f } = leggiTratti(n);
  gusti.ev.push({ id: n.id, k: tipo, s: forza, q: Date.now(), c, t, w, f });
  gusti.ev = gusti.ev.slice(-600);
  salvaGusti();
}
function dimentica(id, tipo) { gusti.ev = gusti.ev.filter(e => !(e.id === id && e.k === tipo)); salvaGusti(); }
const haFatto = (id, tipo) => gusti.ev.some(e => e.id === id && e.k === tipo);

// Il profilo: ogni gesto pesa di meno col passare dei giorni. Una parte sbiadisce in fretta (interesse
// del momento, dimezza in 4 giorni), l'altra piano (interesse stabile, dimezza in 30).
function profilo() {
  const p = {}, piu = (k, v) => { p[k] = (p[k] || 0) + v; };
  let forza = 0;
  for (const e of gusti.ev) {
    const g = Math.max(0, Date.now() - e.q) / GIORNO, v = e.s * (0.6 * 2 ** (-g / 30) + 0.4 * 2 ** (-g / 4));
    forza += Math.abs(v);
    for (const tipo of ['c', 't', 'w', 'f']) for (const x of e[tipo]) piu(`${tipo}:${x}`, v / Math.sqrt(e[tipo].length));
  }
  for (const k of new Set([...gusti.segui, ...interessiIn(norm(pref?.libero || ''))])) piu(`c:${k}`, 4);
  for (const f of gusti.fonti) piu(`f:${f}`, 10);
  for (const k of gusti.evita) p[`c:${k}`] = -4;
  return { p, forza };
}
// Un tratto raro dice piu' di uno che sta ovunque: aprire una notizia su OpenAI e' quasi inevitabile, una sui videogiochi no.
function rarita(notizie) {
  const df = {};
  for (const n of notizie) { const x = leggiTratti(n); for (const tipo of ['c', 't', 'w', 'f']) for (const y of x[tipo]) df[`${tipo}:${y}`] = (df[`${tipo}:${y}`] || 0) + 1; }
  return k => Math.min(1, Math.max(0.15, Math.log(notizie.length / ((df[k] || 0) + 1)) / 3));
}
// Affinita' fra -5 e 5, con l'interesse che l'ha decisa
function affinita(n, p, raro) {
  let tot = 0, top = null, max = 0.35;
  const x = leggiTratti(n);
  for (const tipo of ['c', 't', 'w', 'f']) for (const y of x[tipo]) {
    const k = `${tipo}:${y}`, v = (p[k] || 0) * raro(k) * PESO[tipo];
    tot += v;
    if (tipo === 'c' && v > max) { max = v; top = y; }
  }
  return { a: 5 * Math.tanh(tot / 3), top };
}

function perTe(list) {
  const { p, forza } = profilo(), raro = rarita(dati.notizie), quiz = Math.max(0.5, 1 / (1 + forza / 25));
  motivi.clear();
  const resto = list.filter(n => !haFatto(n.id, 'no')).map(n => {
    const tua = gusti.parole.find(f => combacia(n, f)), { a: a0, top } = affinita(n, p, raro), a = tua ? Math.min(5, a0 + 3) : a0, ore = (Date.now() - n.data) / 36e5;
    // Una notizia che ti somiglia resta interessante piu' a lungo di una qualsiasi
    const base = 3 * Math.exp(-ore / (36 * (1 + Math.max(0, a) / 3))) + Math.min(n.testate, 4) * 0.5;
    return { n, a, top, tua, base, s: base + a + puntiQuiz(n) * quiz - (haFatto(n.id, 'apri') ? 3 : 0) };
  }).sort((x, y) => y.s - x.s);
  // Scelta una alla volta: chi si ripete (stessa fonte, stesso interesse di fila) perde un po' di terreno
  const scelte = [], fonti = {}, imparato = forza >= 2;
  while (resto.length && scelte.length < 80) {
    let k = 0, best = -Infinity, scopri = false;
    if (imparato && scelte.length % 6 === 5) {
      // Ogni sei notizie, una importante fuori dai tuoi soliti temi: evita di chiuderti in una bolla
      resto.forEach((x, i) => { if (Math.abs(x.a) < 0.8 && !x.n.ricerca && !haFatto(x.n.id, 'apri') && x.base > best && (pref?.lingua !== 'itprima' || x.n.lingua === 'it' || best < 1)) { best = x.base; k = i; scopri = true; } });
    }
    if (!scopri) {
      const vicine = scelte.slice(-3).map(x => x.top);
      resto.slice(0, 60).forEach((x, i) => { const s = x.s - (fonti[x.n.fonte] || 0) * 0.3 - (x.top ? vicine.filter(t => t === x.top).length * 0.5 : 0); if (s > best) { best = s; k = i; } });
    }
    const [x] = resto.splice(k, 1);
    fonti[x.n.fonte] = (fonti[x.n.fonte] || 0) + 1;
    if (scopri) motivi.set(x.n.id, 'Per variare: fuori dai tuoi soliti temi');
    else if (x.tua) motivi.set(x.n.id, `Perché segui: ${x.tua}`);
    else if (x.top && p[`c:${x.top}`] >= 0.9) motivi.set(x.n.id, `Perché ti interessa: ${INTERESSI[x.top][0]}`);
    scelte.push(x);
  }
  return [...scelte, ...resto].map(x => x.n);
}

// --- Finestra "I tuoi interessi" ---
function imparati() {
  const { p } = profilo();
  return Object.keys(INTERESSI).map(k => [k, p[`c:${k}`] || 0]).filter(([k, v]) => v >= 0.9 && !gusti.evita.includes(k)).sort((a, b) => b[1] - a[1]).map(([k]) => k);
}
function mostraGusti() {
  const miei = imparati(), cambia = (k, dove) => {
    gusti.segui = gusti.segui.filter(x => x !== k); gusti.evita = gusti.evita.filter(x => x !== k);
    if (dove) gusti[dove].push(k);
    salvaGusti(); mostraGusti(); mostra();
    [...$('gusti').querySelectorAll('[data-k]')].find(b => b.dataset.k === k)?.focus();
  };
  const gruppo = (titolo, chiavi, verbo, fai, vuoto) => (chiavi.length || vuoto ? [el('h3', {}, titolo), chiavi.length ? el('div', { className: 'voci' }, ...chiavi.map(k => {
    const b = el('button', { type: 'button', ariaLabel: `${verbo}: ${INTERESSI[k][0]}` }, INTERESSI[k][0], el('span', {}, verbo));
    b.dataset.k = k; b.onclick = () => fai(k);
    return b;
  })) : el('p', {}, vuoto)] : []);
  $('elenco-gusti').replaceChildren(
    ...gruppo('Ti propongo di più', miei, 'Togli', k => cambia(k, 'evita'), 'Ancora niente. Apri, salva o fatti spiegare qualche notizia e imparerò da lì, oppure scegli qui sotto.'),
    ...gruppo('Ti propongo di meno', gusti.evita, 'Rimetti', k => cambia(k, null)),
    ...gruppo('Aggiungi un interesse', Object.keys(INTERESSI).filter(k => !miei.includes(k) && !gusti.evita.includes(k)), 'Segui', k => cambia(k, 'segui')));
}
