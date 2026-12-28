// Notizie rapide, sfida del giorno, seguiti, "mi piace" e condivisione. Tutto nel browser, senza costi.
const NOME = 'AiroNews';
const tratto = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICONE = {
  piace: tratto('<path class="pieno-se" d="M12 20.5C5.5 16 3 12.6 3 9.1A4.9 4.9 0 0 1 12 6.4a4.9 4.9 0 0 1 9 2.7c0 3.5-2.5 6.9-9 11.4Z"/>'),
  salva: tratto('<path class="pieno-se" d="M6 3.5h12v17l-6-4.6-6 4.6Z"/>'),
  condividi: tratto('<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5v8h14v-8"/>'),
  no: tratto('<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>'),
  su: tratto('<path d="M5 15l7-7 7 7"/>'), giu: tratto('<path d="M5 9l7 7 7-7"/>'),
};
const linguaOk = n => pref?.lingua !== 'it' || n.lingua === 'it';

// --- Mi piace, salva, segui ---
function alternaSalva(n) {
  const c = salvate.some(s => s.id === n.id);
  salvate = c ? salvate.filter(s => s.id !== n.id) : [n, ...salvate];
  save('salvate', salvate);
  if (c) dimentica(n.id, 'salva'); else impara(n, 'salva');
  return !c;
}
function alternaPiace(n) { if (haFatto(n.id, 'piace')) { dimentica(n.id, 'piace'); return false; } impara(n, 'piace'); return true; }
function alterna(lista, x) { const c = gusti[lista].includes(x); gusti[lista] = c ? gusti[lista].filter(y => y !== x) : [...gusti[lista], x]; salvaGusti(); return !c; }
function icone(n, scarta) {
  const icona = (k, nome, attiva, fai) => {
    const b = el('button', { type: 'button', className: `icona ${k}`, title: nome, ariaLabel: `${nome}: ${n.titolo}`, innerHTML: ICONE[k] });
    if (attiva !== null) b.ariaPressed = String(attiva);
    b.dataset.azione = k; b.onclick = () => { const s = fai(); if (typeof s === 'boolean') b.ariaPressed = String(s); };
    return b;
  };
  return el('div', { className: 'icone' },
    icona('piace', 'Mi piace', haFatto(n.id, 'piace'), () => alternaPiace(n)),
    icona('salva', 'Salva', salvate.some(s => s.id === n.id), () => { const s = alternaSalva(n); if (vista() === 'salvate') mostra(); return s; }),
    icona('condividi', 'Condividi come immagine', null, () => { condividi(n); }),
    scarta ? icona('no', 'Meno così', null, () => { scarta(); }) : null);
}
function bottoneSegui(fonte) {
  const b = el('button', { type: 'button', className: 'segui' });
  const stato = () => { const s = gusti.fonti.includes(fonte); b.textContent = s ? 'Segui già' : 'Segui'; b.ariaPressed = String(s); b.ariaLabel = s ? `Non seguire più ${fonte}` : `Segui ${fonte}`; };
  b.dataset.fonte = fonte; b.dataset.azione = 'segui'; b.stato = stato; stato();
  b.onclick = () => { alterna('fonti', fonte); document.querySelectorAll('[data-fonte]').forEach(x => x.stato?.()); };
  return b;
}

// --- Pagina Seguiti: giornali e argomenti ---
const combacia = (n, frase) => { const t = norm(`${n.titolo} ${n.testo}`); return norm(frase).split(/\s+/).every(w => t.includes(w)); };
const delleFonti = () => dati.notizie.filter(n => n.articoli.some(a => gusti.fonti.includes(a.fonte)));
const degliArgomenti = () => dati.notizie.filter(n => linguaOk(n) && (leggiTratti(n).c.some(k => gusti.segui.includes(k)) || gusti.parole.some(f => combacia(n, f))));
let gestioneAperta = false;
function mostraGestione(v) {
  const box = $('gestione'), fonti = v === 'seguiti';
  box.hidden = !fonti && v !== 'seguiti-temi';
  if (box.hidden) return;
  const voce = (nome, lista, x) => {
    const s = gusti[lista].includes(x), b = el('button', { type: 'button', ariaPressed: String(s) }, nome, el('span', {}, s ? 'Segui già' : 'Segui'));
    b.dataset.k = `${lista}:${x}`;
    b.onclick = () => { alterna(lista, x); mostra(); [...$('gestione').querySelectorAll('[data-k]')].find(y => y.dataset.k === b.dataset.k)?.focus(); };
    return b;
  };
  const voci = fonti ? dati.fonti.map(f => [f.nome, 'fonti', f.nome])
    : [...gusti.parole.map(p => [`“${p}”`, 'parole', p]), ...Object.keys(INTERESSI).map(k => [INTERESSI[k][0], 'segui', k])];
  const quanti = voci.filter(([, l, x]) => gusti[l].includes(x)).length;
  voci.sort((a, b) => gusti[b[1]].includes(b[2]) - gusti[a[1]].includes(a[2]));
  const det = el('details', { open: gestioneAperta || !quanti }, el('summary', {}, fonti ? `Giornali che segui: ${quanti}` : `Argomenti che segui: ${quanti}`),
    fonti ? null : aggiungiArgomento(), el('div', { className: 'voci' }, ...voci.map(x => voce(...x))));
  det.ontoggle = () => { gestioneAperta = det.open; };
  box.replaceChildren(det);
}
function aggiungiArgomento() {
  const i = el('input', { type: 'text', maxLength: 40, placeholder: 'Pokémon, avvocati…' });
  const f = el('form', { className: 'nuovo' }, el('label', {}, 'Segui un argomento tuo', i), el('button', { type: 'submit' }, 'Aggiungi'));
  f.onsubmit = e => { e.preventDefault(); const t = i.value.trim().replace(/\s+/g, ' '); if (t.length < 2) return i.focus(); if (!gusti.parole.some(p => norm(p) === norm(t))) alterna('parole', t); gestioneAperta = true; mostra(); $('gestione').querySelector('input')?.focus(); };
  return f;
}

// --- Costanza: un giorno conta se finisci la sfida o leggi 5 notizie rapide ---
const giornoDi = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const oggi = () => giornoDi(new Date());
const piuGiorni = (d, k) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k);
function segnaGiorno() { const g = load('giorni', []); if (!g.includes(oggi())) save('giorni', [...g, oggi()].slice(-400)); }
// Giorni di fila. Un giorno saltato ogni sette si perdona: deve essere un piacere, non un obbligo
function serie() {
  const g = new Set(load('giorni', [])); let d = new Date(), n = 0, daSalto = 7;
  if (!g.has(giornoDi(d))) d = piuGiorni(d, -1);
  for (;;) {
    if (g.has(giornoDi(d))) { n++; daSalto++; } else if (n && daSalto >= 7 && g.has(giornoDi(piuGiorni(d, -1)))) daSalto = 0; else return n;
    d = piuGiorni(d, -1);
  }
}
function settimana() {
  const g = new Set(load('giorni', [])), ora = new Date(), lun = piuGiorni(ora, -((ora.getDay() + 6) % 7));
  const nomi = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];
  const fatti = nomi.map((_, i) => g.has(giornoDi(piuGiorni(lun, i))));
  return el('div', { className: 'settimana' }, el('span', { className: 'nascosto' }, `Questa settimana: ${nomi.filter((_, i) => fatti[i]).join(', ') || 'ancora nessun giorno'}.`),
    ...nomi.map((x, i) => el('i', { className: fatti[i] ? 'fatto' : '', ariaHidden: 'true' }, x[0].toUpperCase())));
}
const testoSerie = () => { const s = serie(); return s > 1 ? `${s} giorni di fila` : s ? 'Primo giorno: torna domani per iniziare una serie' : 'Leggi 5 notizie rapide o fai la sfida per segnare la giornata'; };

let ultimaVisita = null;
function segnaVisita() {
  const v = load('visita', null), ora = Date.now();
  ultimaVisita = !v ? null : ora - v.ora > 30 * 60000 ? v.ora : v.prima;
  save('visita', { ora, prima: ultimaVisita });
}
function mostraOggi(visibile) {
  $('oggi').hidden = !visibile;
  if (!visibile) return;
  const nuove = ultimaVisita ? dati.notizie.filter(n => linguaOk(n) && !n.ricerca && n.data > ultimaVisita).length : 0;
  const s = load('sfida', null), fatta = s?.giorno === oggi() && s.risposte.length === s.domande.length;
  $('oggi').replaceChildren(
    el('div', { className: 'saluto' }, el('h2', {}, nuove ? `${nuove} ${nuove === 1 ? 'novità' : 'novità'} dalla tua ultima visita` : 'Il tuo minuto di AI'), el('p', {}, testoSerie()), settimana()),
    el('div', { className: 'inviti' },
      el('a', { href: '#rapide' }, el('b', {}, 'Notizie rapide'), el('span', {}, 'Dieci storie da scorrere')),
      el('a', { href: '#sfida' }, el('b', {}, 'Sfida del giorno'), el('span', {}, fatta ? `Fatta: ${punteggio(s)} su ${s.domande.length}` : 'Chi manca nel titolo?')),
      invitoFilo()));
}

// --- Notizie rapide, una per schermata ---
let codaRapide = [], guardata = null, spia = null;
const rapideOggi = () => { const r = load('rapideOggi', {}); return r.g === oggi() ? r.n : 0; };
function lascia() {
  if (!guardata) return;
  const { n, da } = guardata, s = (Date.now() - da) / 1000; guardata = null;
  save('rapide', [...new Set([...load('rapide', []), n.id])].slice(-500));
  if (s < 1.2) { if (!haFatto(n.id, 'piace') && !haFatto(n.id, 'salva')) impara(n, 'salta'); return; }
  if (s < 3) return; // troppo poco per dire che l'hai letta
  const q = rapideOggi() + 1; save('rapideOggi', { g: oggi(), n: q });
  if (q >= 5) segnaGiorno();
  if (s > 6) impara(n, 'sosta');
}
function rapida(n, i, tot) {
  const s = el('section', { className: 'rapida', ariaLabel: `Notizia ${i} di ${tot}` });
  const t = traduciOn && trad.get(n.id), h = el('h2', {}, link(n, titolo(n))), p = el('p', { className: 'testo' }, t ? t.testo : n.testo);
  h.lang = p.lang = t ? 'it' : n.lingua;
  s.dataset.id = n.id;
  s.style.setProperty('--c', `var(--${n.tema || 'altro'})`); s.style.setProperty('--su', `var(--su-${n.tema || 'altro'}, #fff)`);
  const leggi = link(n, 'Leggi l’articolo'); leggi.className = 'leggi';
  s.append(figura(n), el('div', { className: 'corpo' }, h, el('p', { className: 'meta' }, el('b', {}, n.fonte), ` ${quando(n.data)}`, bottoneSegui(n.fonte)), n.testo ? p : null,
    motivi.get(n.id) ? el('p', { className: 'perche' }, motivi.get(n.id)) : null,
    el('div', { className: 'fondo' }, leggi, icone(n, () => { impara(n, 'no'); scorri(1); })), el('p', { className: 'conta' }, `${i} di ${tot}`)));
  return s;
}
function scorri(verso) { const b = $('nastro'); b.scrollBy({ top: verso * b.clientHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
function altreRapide() {
  const nastro = $('nastro'), gruppo = codaRapide.splice(0, 10);
  nastro.querySelector('.fine')?.remove();
  const nuove = gruppo.map((n, i) => rapida(n, i + 1, gruppo.length));
  const fine = el('section', { className: 'rapida fine' }, el('div', {}, el('h2', {}, 'Per ora sei al passo'), el('p', {}, gruppo.length ? testoSerie() : 'Hai già visto tutte le notizie rapide. Ne arrivano di nuove durante la giornata.'), settimana(),
    el('div', { className: 'scelte' }, el('a', { href: '#sfida', className: 'pieno-scuro' }, 'Fai la sfida del giorno'), codaRapide.length ? Object.assign(el('button', { type: 'button' }, 'Altre dieci'), { onclick: altreRapide }) : null, el('a', { href: '#per-te' }, 'Torna a Per te'))));
  if (gruppo.length) fine.dataset.serie = '1';
  nastro.append(...nuove, fine);
  [...nuove, fine].forEach(x => spia.observe(x));
  if (nuove[0] && nastro.children.length > nuove.length + 1) nuove[0].scrollIntoView({ block: 'start' });
}
function mostraRapide() {
  if (spia) return;
  const viste = new Set(load('rapide', []));
  codaRapide = perTe(dati.notizie.filter(linguaOk)).filter(n => !viste.has(n.id) && !haFatto(n.id, 'apri') && !n.ricerca);
  const nastro = $('nastro'); nastro.replaceChildren(); nastro.scrollTop = 0;
  spia = new IntersectionObserver(v => v.forEach(x => {
    if (!x.isIntersecting) return;
    lascia();
    const n = dati.notizie.find(y => y.id === x.target.dataset.id);
    if (n) guardata = { n, da: Date.now() }; else if (x.target.classList.contains('fine')) { if (x.target.dataset.serie) x.target.querySelector('p').textContent = testoSerie(); x.target.querySelector('.settimana').replaceWith(settimana()); }
  }), { root: nastro, threshold: 0.6 });
  altreRapide();
  nastro.focus({ preventScroll: true });
}
function chiudiRapide() { if (!spia) return; lascia(); spia.disconnect(); spia = null; $('nastro').replaceChildren(); }

// --- Sfida del giorno: chi manca nel titolo? Nasce dai titoli veri degli ultimi sette giorni ---
// Accanto al nome, le parole che lo svelerebbero: se restano nel titolo, quel titolo non si usa.
const CHI = {
  OpenAI: /chatgpt|gpt|sora|altman|codex/i, Anthropic: /claude|amodei/i, Google: /gemini|deepmind|android|pixel|youtube|veo/i, Microsoft: /copilot|nadella|xbox|windows|azure/i,
  Meta: /zuckerberg|instagram|whatsapp|facebook|llama/i, Apple: /siri|iphone|ipad|mac/i, Nvidia: /nemotron|huang|cuda|dlss|rtx|geforce/i, Amazon: /alexa|aws|bezos/i,
  xAI: /grok|musk/i, Tesla: /musk|optimus|cybertruck/i, Samsung: /galaxy/i, Sony: /playstation|ps5/i, Nintendo: /switch|mario|pok[eé]mon/i, Disney: /marvel|star wars|pixar/i,
  DeepSeek: /cin(?:a|es)|chin/i, Mistral: /franc|french/i, Trump: /white house|casa bianca|president/i, Ubisoft: /rayman|assassin/i, Valve: /steam/i, Netflix: /$^/, Spotify: /$^/, Intel: /$^/, AMD: /ryzen|radeon/i, Tencent: /cin(?:a|es)|chin/i,
};
const PROMO = /\b(euro|bonus|buon[oi]|sconto|scontat\w+|offert[ae]|coupon|deals?|discount|promo\w*|sale)\b|[€$]\s?\d/i;
const trovaNome = (k, s) => s.match(new RegExp(`(?<![\\w-])${k === 'Nvidia' ? 'N[Vv][Ii][Dd][Ii][Aa]' : k}(?![\\w-])`, 'g'));
function creaSfida() {
  let seme = [...oggi()].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
  const caso = () => ((seme = (Math.imul(seme, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const mescola = l => l.map(x => [caso(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const buone = mescola(dati.notizie.filter(n => linguaOk(n) && n.testate && !PROMO.test(n.titolo) && Date.now() - n.data < 7 * 864e5)).flatMap(n => {
    const nomi = Object.keys(CHI).filter(k => trovaNome(k, n.titolo));
    if (nomi.length !== 1 || n.titolo.length < 30 || n.titolo.length > 150) return [];
    const [chi] = nomi, resto = n.titolo.replace(new RegExp(trovaNome(chi, n.titolo)[0], 'g'), '_____');
    return CHI[chi].test(resto) || resto.split('_____').length !== 2 ? [] : [{ n, chi, resto }];
  }).sort((a, b) => (pref?.lingua === 'tutte' ? 0 : (b.n.lingua === 'it') - (a.n.lingua === 'it')));
  const scelte = [], volte = {};
  for (const giro of [1, 2]) for (const x of buone) if (scelte.length < 5 && !scelte.includes(x) && (volte[x.chi] || 0) < giro) { scelte.push(x); volte[x.chi] = (volte[x.chi] || 0) + 1; }
  if (scelte.length < 3) return null;
  return { giorno: oggi(), risposte: [], domande: scelte.map(({ n, chi, resto }) => ({ titolo: resto, chi, url: n.url, fonte: n.fonte, lingua: n.lingua,
    opzioni: mescola([chi, ...mescola(Object.keys(CHI).filter(k => k !== chi && !trovaNome(k, n.testo))).slice(0, 3)]) })) };
}
const punteggio = s => s.risposte.filter((r, i) => r === s.domande[i].chi).length;
let passoSfida = null;
function mostraSfida() {
  let s = load('sfida', null);
  if (s?.giorno !== oggi()) { s = creaSfida(); passoSfida = null; if (s) save('sfida', s); }
  const box = $('sfida');
  if (!s) return box.replaceChildren(el('h1', {}, 'Sfida del giorno'), el('p', {}, 'Oggi non ci sono ancora abbastanza titoli adatti. Riprova più tardi.'), el('a', { href: '#rapide', className: 'pieno-scuro' }, 'Vai alle notizie rapide'));
  passoSfida ??= s.risposte.length;
  const tot = s.domande.length, i = passoSfida;
  if (i >= tot) {
    const p = punteggio(s), cond = el('button', { type: 'button', className: 'pieno-scuro' }, 'Condividi il risultato');
    cond.onclick = () => condividiRisultato(s);
    return box.replaceChildren(el('h1', { tabIndex: -1 }, `${p} su ${tot}`), el('p', { className: 'grande' }, p === tot ? 'Perfetto: non ti è sfuggito niente.' : p >= tot / 2 ? 'Bene, segui l’AI con attenzione.' : 'Oggi era difficile. Domani arrivano titoli nuovi.'),
      el('p', {}, testoSerie()), settimana(),
      el('ol', { className: 'soluzioni' }, ...s.domande.map((d, k) => { const a = link(d, d.titolo.replace('_____', d.chi)); a.lang = d.lingua; return el('li', {}, el('b', {}, s.risposte[k] === d.chi ? 'Giusta' : 'Sbagliata'), a); })),
      el('div', { className: 'scelte' }, cond, el('a', { href: '#rapide' }, 'Vai alle notizie rapide')));
  }
  const d = s.domande[i], data = s.risposte[i], [prima, dopo] = d.titolo.split('_____');
  const t = el('p', { className: 'indovina' }, prima, data ? el('mark', {}, d.chi) : el('span', { className: 'buco' }, el('span', { className: 'nascosto' }, 'nome mancante')), dopo); t.lang = d.lingua;
  const avanti = el('button', { type: 'button', className: 'pieno-scuro' }, i === tot - 1 ? 'Vedi il risultato' : 'Prossimo titolo');
  avanti.onclick = () => { passoSfida++; mostraSfida(); box.querySelector('h1').focus(); };
  box.replaceChildren(el('h1', { tabIndex: -1 }, 'Chi manca nel titolo?'), el('p', {}, `Titolo ${i + 1} di ${tot}, da ${d.fonte}`), t,
    el('div', { className: 'opzioni' }, ...d.opzioni.map(o => {
      const b = el('button', { type: 'button', disabled: !!data, className: !data ? '' : o === d.chi ? 'giusta' : o === data ? 'sbagliata' : '' }, o);
      b.onclick = () => { s.risposte[i] = o; save('sfida', s); if (s.risposte.length === tot) segnaGiorno(); mostraSfida(); box.querySelector('.esito button').focus(); };
      return b;
    })), el('div', { className: 'esito', role: 'status' }, ...(data ? [el('p', {}, data === d.chi ? 'Giusto!' : `Era ${d.chi}.`), avanti, link(d, 'Leggi la notizia')] : [])));
}

// --- Condividi come immagine. Usa i nostri disegni e non le foto, che appartengono alle testate ---
async function tela(tema, disegna) {
  const c = el('canvas', { width: 1080, height: 1350 }), g = c.getContext('2d'), css = getComputedStyle(document.documentElement), col = k => css.getPropertyValue(k).trim();
  const fondo = col(`--${tema}`) || col('--altro'), su = col(`--su-${tema}`) || '#fff';
  await document.fonts.load('700 80px Outfit');
  g.fillStyle = fondo; g.fillRect(0, 0, 1080, 1350);
  const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent((DISEGNI[tema] || DISEGNI.altro).replaceAll('var(--c)', fondo).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="608" '));
  await img.decode(); g.drawImage(img, 0, 0, 1080, 608);
  g.fillStyle = su; g.textBaseline = 'top';
  disegna(g);
  g.fillStyle = '#fff'; g.fillRect(0, 1230, 1080, 120);
  const logo = new Image(); logo.src = 'data:image/svg+xml,' + encodeURIComponent(document.querySelector('.airone').outerHTML.replaceAll('currentColor', col('--accento')).replaceAll('var(--sole)', col('--sole')).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" '));
  await logo.decode(); g.drawImage(logo, 60, 1254, 72, 72);
  g.fillStyle = col('--testo'); g.font = '700 44px Outfit'; g.fillText(NOME, 146, 1268);
  return c.toDataURL('image/png');
}
function scriviTitolo(g, testo, y, alto) {
  for (let px = 84; ; px -= 4) {
    g.font = `700 ${px}px Outfit`;
    const righe = []; let r = '';
    for (const w of testo.split(' ')) { if (r && g.measureText(`${r} ${w}`).width > 936) { righe.push(r); r = w; } else r = r ? `${r} ${w}` : w; }
    righe.push(r);
    if (righe.length * px * 1.14 <= alto || px <= 36) { righe.forEach((x, i) => g.fillText(x, 72, y + i * px * 1.14)); return; }
  }
}
function finestraCondividi(img, testo, url, nome) {
  const file = new File([Uint8Array.from(atob(img.split(',')[1]), c => c.charCodeAt(0))], nome, { type: 'image/png' });
  $('anteprima').src = img; $('anteprima').alt = `Immagine da condividere: ${testo}`;
  $('stato-condividi').textContent = '';
  const c = $('manda'); c.hidden = !navigator.canShare?.({ files: [file] });
  c.onclick = () => navigator.share({ files: [file], text: url ? `${testo} ${url}` : testo }).catch(e => { if (e.name !== 'AbortError') $('stato-condividi').textContent = 'Non riesco ad aprire la condivisione. Scarica l’immagine e allegala tu.'; });
  Object.assign($('scarica'), { href: img, download: nome });
  $('copia').hidden = !url;
  $('copia').onclick = async () => { try { await navigator.clipboard.writeText(url); $('stato-condividi').textContent = 'Link copiato.'; } catch { $('stato-condividi').textContent = `Copia questo link: ${url}`; } };
  $('condividi').showModal();
}
async function condividi(n) {
  const img = await tela(n.tema || 'altro', g => { scriviTitolo(g, titolo(n), 668, 440); g.font = '500 36px Outfit'; g.fillText(`${n.fonte}, ${new Date(n.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`, 72, 1156); });
  finestraCondividi(img, titolo(n), n.url, 'notizia.png');
}
async function condividiRisultato(s) {
  const p = punteggio(s), t = s.domande.length;
  const img = await tela('modelli', g => { g.font = '700 200px Outfit'; g.fillText(`${p} su ${t}`, 72, 660); scriviTitolo(g, 'Chi manca nel titolo? La mia sfida di oggi sulle notizie di AI', 900, 260); });
  finestraCondividi(img, `Ho fatto ${p} su ${t} nella sfida del giorno sulle notizie di AI.`, '', 'sfida.png');
}
