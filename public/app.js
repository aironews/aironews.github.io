const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { if (DA_SINCRONIZZARE.has(k)) programmaConto(); try { localStorage.setItem(k, JSON.stringify(v)); } catch { $('avviso').textContent = 'Il browser non permette di salvare: le tue scelte valgono solo finché la pagina resta aperta.'; } };

const TEMI = { modelli: 'Modelli', prodotti: 'Nuove funzionalità', ricerca: 'Ricerca', aziende: 'Aziende e mercato', regole: 'Leggi e politica', sicurezza: 'Sicurezza e rischi', hardware: 'Chip e robot', societa: 'Lavoro e società' };
const DOMANDE = [
  { k: 'motivo', d: 'Perché vuoi saperne di più sull’AI?', a: 'Scegli il motivo principale, scrivilo con parole tue, o tutt’e due.', libero: true, o: { attualita: 'Per rimanere al passo coi tempi', curiosita: 'Per curiosità', lavoro: 'Per usarla nel mio lavoro', studio: 'Per studio', sviluppo: 'Perché sviluppo software', business: 'Per seguire aziende e mercato' } },
  { k: 'temi', multi: true, d: 'Quali notizie ti interessano di più?', a: 'Scegline almeno una. Vedrai comunque anche le altre, più in basso.', o: TEMI },
  { k: 'livello', d: 'Quale versione preferisci leggere?', a: 'È la stessa notizia di esempio, scritta in tre modi. Non c’è una risposta giusta.', o: {
    inizio: '“L’AI ora ricorda conversazioni molto più lunghe: è come se leggesse un libro intero senza perdere il filo.”',
    medio: '“Il nuovo modello ha più memoria: puoi dargli documenti lunghi e fare domande su tutto il testo.”',
    esperto: '“La finestra di contesto sale a 1 milione di token, con un calo contenuto nei test di recupero.”' } },
  { k: 'lingua', d: 'In che lingua vuoi leggere?', a: 'Molte notizie escono prima in inglese.', o: { itprima: 'Prima l’italiano, poi l’inglese', tutte: 'Italiano e inglese alla pari', it: 'Solo italiano' } },
];
const MOTIVI = { attualita: ['prodotti', 'modelli'], altro: [], curiosita: ['prodotti', 'societa'], lavoro: ['prodotti', 'societa'], studio: ['ricerca', 'modelli'], sviluppo: ['modelli', 'prodotti'], business: ['aziende', 'regole'] };
const VISTE = { 'per-te': 'Per te', tutte: 'Tutte le notizie', settimana: 'La tua settimana', rapide: 'Notizie rapide', sfida: 'Sfida del giorno', seguiti: 'Giornali che segui', 'seguiti-temi': 'Argomenti che segui', salvate: 'Salvate' };
// Pagine sorelle: stanno sotto la stessa voce del menu
const SORELLE = { 'per-te': [['per-te', 'Scelte'], ['tutte', 'Tutte'], ['settimana', 'Settimana']], seguiti: [['seguiti', 'Giornali'], ['seguiti-temi', 'Argomenti']] };
const menu = v => ({ tutte: 'per-te', settimana: 'per-te', 'seguiti-temi': 'seguiti' }[v] || v);

const SUL_PC = /^(localhost|127\.0\.0\.1|192\.168\.[\d.]+)$/.test(location.hostname); // altrimenti e' la versione online
let pref = load('preferenze', null), salvate = load('salvate', []), dati = null, tema = null, quante = 19;
const vista = () => (VISTE[location.hash.slice(1)] ? location.hash.slice(1) : 'per-te');
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function quando(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 2) return 'adesso';
  if (m < 60) return `${m} min fa`;
  if (m < 1440) return `${Math.round(m / 60)} h fa`;
  return new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
}
// Parole utili del testo libero del quiz: le notizie che le contengono salgono.
const VUOTE = new Set('voglio vorrei sapere capire conoscere imparare seguire notizie notizia novita interessa interessano interesse perche come cosa cose quando dove sono essere avere fare usare usarla della delle dello degli dalla dalle nella nelle sulla sulle alla alle anche molto tutto tutti tutte piu meno bene sempre ogni questo questa quello quella loro mondo rimanere restare passo tempi intelligenza artificiale soprattutto riguarda riguardano'.split(' '));
let parole = [];
function leggiParole() {
  parole = [...new Set(norm(pref?.libero || '').match(/[a-z0-9]+/g) || [])].filter(w => w.length > 3 && !VUOTE.has(w))
    .map(w => new RegExp('\\b' + (w.length > 5 ? w.replace(/[aeio]$/, '') : w)));
}
const citate = n => { const t = norm(n.titolo + ' ' + n.testo); return parole.filter(r => r.test(t)).length; };
// Quanto una notizia risponde al quiz. Il resto della classifica e' in gusti.js
function puntiQuiz(n) {
  if (!pref) return 0;
  let p = Math.min(n.temi.filter(t => pref.temi.includes(t)).length, 2) * 1.2;
  if (n.temi.some(t => MOTIVI[pref.motivo].includes(t))) p += 0.5;
  p += Math.min(citate(n), 2) * 1.5;
  if (n.ricerca) p += { inizio: -3, medio: -1, esperto: 0.6 }[pref.livello];
  if (pref.lingua === 'itprima' && n.lingua === 'it') p += 1;
  return p;
}
function verifica(n) {
  if (n.indiscrezione) return ['dubbio', 'Indiscrezione, da confermare'];
  if (n.testate > 1) return ['buono', `${n.testate} testate ne parlano${n.ufficiale ? ', più la fonte ufficiale' : ''}`];
  if (n.ricerca) return ['neutro', 'Studio non ancora revisionato'];
  if (n.testate && n.ufficiale) return ['buono', 'Una testata e la fonte ufficiale'];
  if (n.ufficiale) return ['neutro', 'Fonte ufficiale: parla l’azienda'];
  return ['neutro', 'Una sola fonte per ora'];
}
const link = (a, testo) => el('a', { href: a.url, target: '_blank', rel: 'noopener noreferrer' }, testo);

// --- Funzioni AI ---
const trad = new Map(), chieste = new Set(), pannelli = new Map();
let traduciOn = load('traduci', false), brief = null;
async function ai(azione, corpo) {
  let r, j;
  try {
    r = await fetch(`api/ai/${azione}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ motivo: pref?.motivo, libero: pref?.libero, ...corpo }) });
    j = await r.json();
  } catch { throw new Error('Non riesco a contattare AiroNews. Controlla che la finestra di avvio sia aperta.'); }
  if (j.ai) { dati.ai = j.ai; mostraSpesa(); }
  if (!r.ok) throw new Error(j.errore);
  return j.risultato;
}
const dollari = n => n.toLocaleString('it-IT', { style: 'currency', currency: 'USD' });
function mostraSpesa() {
  const a = dati?.ai;
  $('legenda-ai').hidden = !a?.attiva;
  $('spesa').textContent = !a || !SUL_PC ? '' : a.attiva ? `Funzioni AI: oggi circa ${dollari(a.speso)} su un limite di ${dollari(a.limite)}.` : 'Funzioni AI non attive: apri “Attiva funzioni AI.bat” nella cartella dell’app, poi riavviala.';
}
const titolo = n => (traduciOn && trad.get(n.id)?.titolo) || n.titolo;
async function traduciVisibili(list) {
  if (!traduciOn) return;
  const ids = [...new Set(list.filter(n => n.lingua !== 'it' && !chieste.has(n.id)).map(n => n.id))].slice(0, 30);
  if (!ids.length) return;
  ids.forEach(id => chieste.add(id));
  $('avviso').textContent = 'Traduco i titoli…';
  try {
    for (const [id, t] of Object.entries(await ai('traduci', { ids }))) trad.set(id, t);
    $('avviso').textContent = '';
  } catch (e) {
    ids.forEach(id => chieste.delete(id));
    traduciOn = false; save('traduci', false);
    $('avviso').textContent = e.message;
  }
  mostra();
}
function ridisegna(n) {
  const vecchia = [...document.querySelectorAll('article')].find(a => a.dataset.id === n.id);
  if (!vecchia) return;
  const fuoco = vecchia.contains(document.activeElement) && document.activeElement.dataset.azione;
  const nuova = scheda(n, vecchia.classList.contains('prima'));
  vecchia.replaceWith(nuova);
  if (fuoco) nuova.querySelector(`[data-azione="${fuoco}"]`)?.focus();
}
async function apri(n, tipo) {
  if (pannelli.get(n.id)?.tipo === tipo) { pannelli.delete(n.id); return ridisegna(n); }
  const p = { tipo, attesa: true, livello: { inizio: 'semplice', esperto: 'esperto' }[pref?.livello] || 'base' };
  pannelli.set(n.id, p); impara(n, tipo); ridisegna(n);
  try { p.dati = await ai(tipo, { id: n.id }); } catch (e) { p.errore = e.message; }
  p.attesa = false;
  if (pannelli.get(n.id) === p) ridisegna(n);
}
const ESITI = { confermata: ['buono', 'Confermata'], contestata: ['dubbio', 'Contestata'], smentita: ['falso', 'Smentita'], non_verificabile: ['neutro', 'Non verificabile'] };
function pannello(n) {
  const p = pannelli.get(n.id);
  if (!p) return null;
  const box = el('section', { className: 'pannello', ariaLabel: p.tipo === 'spiega' ? 'Spiegazione' : 'Verifica' });
  box.setAttribute('aria-live', 'polite');
  if (p.attesa) box.append(el('p', {}, p.tipo === 'spiega' ? 'Leggo l’articolo e preparo la spiegazione…' : 'Cerco conferme e smentite sul web. Può volerci un minuto…'));
  else if (p.errore) box.append(el('p', { className: 'dubbio' }, p.errore));
  else if (p.tipo === 'spiega') {
    const livelli = el('div', { className: 'livelli' }, ...Object.entries({ semplice: 'Semplice', base: 'Più completa', esperto: 'Tecnica' }).map(([k, t]) => {
      const b = el('button', { type: 'button', textContent: t, ariaPressed: String(p.livello === k) });
      b.dataset.azione = `livello-${k}`; b.onclick = () => { p.livello = k; ridisegna(n); };
      return b;
    }));
    box.append(livelli, el('p', {}, p.dati[p.livello]), el('h3', {}, 'Cosa cambia per te'), el('p', {}, p.dati.per_te),
      el('p', { className: 'nota' }, p.dati.letto ? 'Scritto dall’AI a partire dall’articolo. Può contenere errori.' : 'L’articolo non era leggibile: l’AI ha usato solo titolo ed estratto.'));
  } else {
    if (!p.dati.affermazioni.length) box.append(el('p', {}, 'Non ci sono affermazioni di fatto da controllare in questa notizia.'));
    box.append(el('ul', { className: 'affermazioni' }, ...p.dati.affermazioni.map(a => el('li', {},
      el('b', { className: ESITI[a.esito][0] }, ESITI[a.esito][1]), el('p', {}, a.testo), el('p', { className: 'nota' }, a.motivo),
      a.fonti.length ? el('p', { className: 'fonti' }, ...a.fonti.map(f => link(f, f.titolo || new URL(f.url).host))) : null))),
      el('p', { className: 'nota' }, `Controllo fatto dall’AI ${quando(p.dati.quando)}. Può sbagliare: apri le fonti per giudicare.`));
  }
  return box;
}
function mostraBrief(visibile, perte) {
  $('brief').hidden = !visibile;
  if (!visibile) return;
  const b = el('button', { type: 'button', textContent: brief?.dati ? 'Chiudi' : 'Prepara il riassunto', disabled: !!brief?.attesa });
  b.onclick = async () => {
    if (brief?.dati) { brief = null; return mostraBrief(true, perte); }
    brief = { attesa: true }; mostraBrief(true, perte);
    try { brief = { dati: await ai('riassunto', { ids: perte.slice(0, 30).map(n => n.id), profilo: JSON.stringify(pref) }) }; } catch (e) { brief = { errore: e.message }; }
    mostraBrief(!$('brief').hidden, perte);
  };
  $('brief').replaceChildren(el('div', { className: 'capo' }, el('div', {}, el('h2', {}, 'Il riassunto di oggi'),
    el('p', {}, brief?.attesa ? 'Scelgo le notizie e scrivo il riassunto…' : brief?.errore || (brief ? 'Scritto dall’AI da titoli ed estratti. Può contenere errori.' : 'Le notizie più importanti per te, in circa 3 minuti.'))), b));
  if (brief?.dati) $('brief').append(el('ol', {}, ...brief.dati.punti.map(p => el('li', {}, el('h3', {}, p.titolo), el('p', {}, p.testo), el('p', { className: 'fonti' }, ...p.fonti.map(f => link(f, f.fonte)))))));
}

function figura(n) {
  const a = link(n, ''); a.className = 'figura'; a.tabIndex = -1; a.setAttribute('aria-hidden', 'true');
  const disegno = () => { a.innerHTML = DISEGNI[n.tema] || DISEGNI.altro; }; // disegni fissi dell'app, mai testo delle notizie
  // Prima la foto della testata (solo sul PC), poi una foto libera scelta dal titolo; il disegno resta l'ultima riserva
  const indirizzi = [n.img, `foto/${fotoDi(n).f}`].filter(Boolean), i = el('img', { alt: '', loading: 'lazy', referrerPolicy: 'no-referrer' });
  i.onerror = () => { const u = indirizzi.shift(); if (u) i.src = u; else { disegno(); a.append(etichetta(n)); } };
  i.src = indirizzi.shift(); a.append(i);
  a.append(etichetta(n));
  return a;
}
const etichetta = n => el('span', { className: 'tema' }, TEMI[n.tema] || 'Notizie AI');

function scheda(n, prima) {
  const [cls, testo] = verifica(n);
  const barre = el('span', { className: 'barre', ariaHidden: 'true' }, ...[1, 2, 3].map(i => el('i', { className: i <= n.testate ? 'on' : '' })));
  const altri = n.articoli.filter(a => a.url !== n.url);
  const t = traduciOn && trad.get(n.id);
  const h = el('h2', {}, link(n, titolo(n))); h.lang = t ? 'it' : n.lingua;
  const s = el('p', { className: 'testo', textContent: t ? t.testo : n.testo }); s.lang = t ? 'it' : n.lingua;
  // Senza chiave AI questi due pulsanti darebbero solo un avviso: li mostriamo quando servono
  const azioni = dati?.ai?.attiva ? [['spiega', 'Spiegami'], ['verifica', 'Verifica']].map(([tipo, testo]) => {
    const p = pannelli.get(n.id), x = el('button', { type: 'button', textContent: testo, ariaLabel: `${testo}: ${n.titolo}`, ariaExpanded: String(p?.tipo === tipo) });
    x.dataset.azione = tipo; x.onclick = () => apri(n, tipo);
    return x;
  }) : [];
  const perche = ['per-te', 'settimana'].includes(vista()) && !$('cerca').value.trim() && motivi.get(n.id);
  const scarta = vista() !== 'per-te' ? null : () => {
    impara(n, 'no');
    const annulla = el('button', { type: 'button', textContent: 'Annulla' });
    const avviso = el('article', { className: 'tolta' }, el('p', {}, 'D’accordo, te ne proporrò meno così.'), annulla);
    annulla.onclick = () => { dimentica(n.id, 'no'); const di_nuovo = scheda(n, prima); avviso.replaceWith(di_nuovo); di_nuovo.querySelector('[data-azione="no"]')?.focus(); };
    art.replaceWith(avviso); annulla.focus();
  };
  const art = el('article', { className: prima ? 'prima' : '' },
    figura(n),
    el('div', { className: 'corpo' },
      h, el('p', { className: 'meta' }, el('span', { className: 'nascosto' }, `Argomento: ${TEMI[n.tema] || 'Notizie AI'}. `), el('b', {}, n.fonte), ` ${quando(n.data)}`, n.lingua === 'en' ? (t ? ', tradotta' : ', in inglese') : '', haFatto(n.id, 'apri') ? ', già aperta' : '', bottoneSegui(n.fonte)),
      n.testo ? s : null,
      perche ? el('p', { className: 'perche' }, perche) : null,
      altri.length ? el('p', { className: 'altri' }, 'Anche su ', ...altri.flatMap((a, i) => [i ? ', ' : '', Object.assign(link(a, a.fonte), { title: a.titolo })])) : null,
      el('p', { className: `verifica ${cls}` }, barre, testo),
      azioni.length ? el('div', { className: 'comandi' }, ...azioni) : null, icone(n, scarta)), pannello(n) || bloccoFilo(n));
  art.style.setProperty('--c', `var(--${n.tema || 'altro'})`); art.style.setProperty('--su', `var(--su-${n.tema || 'altro'}, #fff)`);
  art.dataset.id = n.id;
  return art;
}

// I filtri si creano una volta sola: ricrearli farebbe perdere il punto a chi usa la tastiera
const filtri = [[null, 'Tutti'], ...Object.entries(TEMI)].map(([k, t]) => {
  const b = el('button', { type: 'button', textContent: t });
  if (k) { b.style.setProperty('--c', `var(--${k})`); b.style.setProperty('--su', `var(--su-${k}, #fff)`); }
  b.onclick = () => { tema = k; quante = 19; mostra(); };
  return [k, b];
});
$('temi').append(...filtri.map(([, b]) => b));

function mostra() {
  const fuoco = document.activeElement, suScheda = fuoco?.closest('article')?.dataset.id, suAzione = fuoco?.dataset.azione;
  const v = vista(), q = norm($('cerca').value.trim());
  document.body.dataset.vista = q ? 'cerca' : v;
  document.querySelectorAll('.viste a').forEach(a => (a.hash === `#${menu(v)}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  filtri.forEach(([k, b]) => { b.ariaPressed = String(tema === k); });
  $('titolo').textContent = q ? 'Risultati della ricerca' : VISTE[v];
  document.title = `${$('titolo').textContent} | AiroNews`; // chi usa un lettore di schermo sente subito dove si trova
  $('sorelle').hidden = !!q || !SORELLE[menu(v)];
  $('sorelle').replaceChildren(...(SORELLE[menu(v)] || []).map(([k, t]) => { const a = el('a', { href: `#${k}` }, t); if (k === v) a.setAttribute('aria-current', 'page'); return a; }));
  $('interessi').hidden = v !== 'per-te' || !!q;
  if (q || v !== 'rapide') chiudiRapide();
  if (!dati) return;
  if (!q && v === 'rapide') return mostraRapide();
  if (!q && v === 'sfida') return mostraSfida();
  const conTemi = q || v === 'per-te' || v === 'tutte';
  let list = q || v === 'per-te' || v === 'tutte' ? dati.notizie.filter(linguaOk) : v === 'salvate' ? salvate : v === 'settimana' ? scegliSettimana() : v === 'seguiti' ? delleFonti() : degliArgomenti();
  if (tema && conTemi) list = list.filter(n => n.temi.includes(tema));
  if (q) list = list.filter(n => { const t = norm([n.testo, ...n.articoli.flatMap(a => [a.titolo, a.fonte]), ...n.temi.map(k => TEMI[k])].join(' ')); return q.split(/\s+/).every(w => t.includes(w)); });
  else if (v === 'per-te') list = perTe(list);
  // Stessa testata e stessa foto: e' la stessa storia ripubblicata, ne basta una. Nei seguiti si vede tutto
  const foto = new Set();
  if (conTemi) list = list.filter(n => { const k = n.fonte + n.img; return !n.img || (!foto.has(k) && foto.add(k)); });
  const giu = dati.fonti.filter(f => !f.ok);
  const agg = dati.aggiornato ? `Aggiornate ${quando(dati.aggiornato)}` : 'Nessun collegamento: vedi le notizie già raccolte';
  $('stato').textContent = q ? `${list.length} notizie trovate` : agg + (giu.length && dati.aggiornato ? `. Non raggiunte: ${giu.map(f => f.nome).join(', ')}` : '');
  mostraGestione(q ? '' : v);
  mostraRecap(!q && v === 'settimana', list.length);
  // Dalla ricerca si puo' seguire l'argomento cercato
  const cercato = $('cerca').value.trim().replace(/\s+/g, ' ');
  $('segui-ricerca').hidden = !q || cercato.length < 2;
  if (q) {
    const s = gusti.parole.find(p => norm(p) === q);
    $('segui-ricerca').textContent = s ? `Segui già “${s}”` : `Segui “${cercato}”`; $('segui-ricerca').ariaPressed = String(!!s);
    $('segui-ricerca').onclick = () => { alterna('parole', s || cercato); mostra(); };
  }
  // In apertura la prima notizia con una foto, cercando fra le prime cinque
  const apre = !q && v === 'settimana' ? list[0] : !q && conTemi ? list.slice(0, 5).find(n => n.img) || list[0] : null;
  assegnaFoto([...(apre ? [apre] : []), ...list.slice(0, quante).filter(n => n !== apre)]); // due notizie vicine non hanno la stessa foto
  $('apertura').replaceChildren(...(apre ? [scheda(apre, true)] : []));
  const vuoto = q ? 'Nessuna notizia con queste parole negli ultimi 30 giorni. Prova con un termine più breve.'
    : v === 'settimana' ? 'Non ci sono notizie degli ultimi sette giorni. Riprova più tardi.'
    : v === 'salvate' ? 'Non hai ancora salvato notizie. Tocca il segnalibro sotto una notizia per ritrovarla qui.'
    : v === 'seguiti' ? (gusti.fonti.length ? 'I giornali che segui non hanno notizie negli ultimi 30 giorni.' : 'Scegli qui sopra i giornali da seguire: le loro notizie arriveranno tutte in questa pagina.')
    : v === 'seguiti-temi' ? (gusti.segui.length + gusti.parole.length ? 'Nessuna notizia sui tuoi argomenti negli ultimi 30 giorni. Appariranno qui appena escono.' : 'Scegli qui sopra gli argomenti da seguire, oppure scrivine uno tuo.')
    : 'Nessuna notizia su questo argomento. Scegli “Tutti” per vedere le altre.';
  $('lista').replaceChildren(...(list.length ? list.slice(0, apre ? quante : quante - 1).filter(n => n !== apre).map(n => scheda(n)) : [el('p', { className: 'vuoto' }, vuoto)]));
  $('altre').hidden = list.length <= (apre ? quante : quante - 1);
  const ultime = dati.notizie.filter(n => linguaOk(n) && !n.ricerca).slice(0, 8);
  $('arrivi').replaceChildren(...ultime.map(n => { const li = el('li', {}, link(n, titolo(n)), el('span', {}, `${n.fonte}, ${quando(n.data)}`)); li.dataset.id = n.id; return li; }));
  const inCasa = v === 'per-te' && !q && !tema && list.length > 0, attiva = !!dati.ai?.attiva;
  mostraOggi(inCasa);
  mostraBrief(inCasa && attiva, list);
  $('traduci').hidden = !attiva; $('traduci').ariaPressed = String(traduciOn);
  mostraSpesa();
  if (suScheda && suAzione) [...document.querySelectorAll('article')].find(a => a.dataset.id === suScheda)?.querySelector(`[data-azione="${suAzione}"]`)?.focus({ preventScroll: true });
  if (attiva) traduciVisibili([...list.slice(0, quante), ...ultime]);
}

async function aggiorna() {
  try {
    const r = await fetch('api/notizie', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const nuovi = await r.json(), uguali = dati && nuovi.aggiornato === dati.aggiornato && nuovi.notizie.length === dati.notizie.length;
    dati = nuovi;
    if (!uguali || !nuovi.aggiornato) mostra(); // niente di nuovo: non ridisegnare sotto gli occhi di chi legge
    else if (!$('cerca').value.trim()) $('stato').textContent = $('stato').textContent.replace(/^Aggiornate [^.]*/, `Aggiornate ${quando(dati.aggiornato)}`);
  } catch { $('stato').textContent = SUL_PC ? 'Non riesco a contattare AiroNews. Controlla che la finestra di avvio sia aperta.' : 'Non riesco a caricare le notizie nuove. Controlla la connessione: riprovo da solo fra poco.'; }
}

let passo = 0, bozza = {};
function domanda() {
  const d = DOMANDE[passo];
  $('quiz').style.setProperty('--avanzamento', `${(passo + 1) / DOMANDE.length * 100}%`);
  $('passo').textContent = `Domanda ${passo + 1} di ${DOMANDE.length}`;
  $('domanda').textContent = d.d; $('aiuto').textContent = d.a;
  $('risposte').className = d.multi ? 'due' : d.libero ? 'conlibero' : '';
  $('risposte').replaceChildren(...Object.entries(d.o).map(([k, t]) => {
    const i = el('input', { type: d.multi ? 'checkbox' : 'radio', name: d.k, value: k, checked: d.multi ? (bozza[d.k] || []).includes(k) : bozza[d.k] === k });
    i.onchange = () => { bozza[d.k] = d.multi ? [...$('risposte').querySelectorAll('input:checked')].map(x => x.value) : k; pronto(); };
    const l = el('label', {}, i, el('span', {}, t));
    if (d.multi) { l.style.setProperty('--c', `var(--${k})`); l.style.setProperty('--su', `var(--su-${k}, #fff)`); }
    return l;
  }));
  if (d.libero) {
    const t = el('textarea', { rows: 2, maxLength: 200, value: bozza.libero || '', placeholder: 'Per esempio: insegno alle medie e mi interessa l’AI a scuola' });
    t.oninput = () => { bozza.libero = t.value; pronto(); };
    $('risposte').append(el('div', { className: 'libero' }, el('label', {}, 'Scrivilo con parole tue (facoltativo)', t),
      el('p', {}, `${utente ? 'Si salva nel tuo account.' : 'Resta su questo dispositivo, a meno che tu non crei un account.'} ${dati?.ai?.attiva ? 'Se usi il riassunto o “Spiegami”, viene inviato all’AI. ' : ''}Non scrivere dati riservati.`)));
  }
  $('indietro').hidden = passo === 0; $('ho-account').hidden = passo > 0 || !!pref || !!utente || !contoAttivo();
  $('avanti').textContent = passo === DOMANDE.length - 1 ? 'Mostra le mie notizie' : 'Avanti';
  pronto();
}
const pronto = () => { const d = DOMANDE[passo]; $('avanti').disabled = !bozza[d.k]?.length && !(d.libero && bozza.libero?.trim()); };
const apriQuiz = () => { passo = 0; bozza = structuredClone(pref || {}); if (bozza.motivo === 'altro') delete bozza.motivo; $('quiz').dataset.rifai = pref ? '1' : ''; domanda(); $('quiz').showModal(); };
$('modulo').onsubmit = e => {
  e.preventDefault();
  if (++passo < DOMANDE.length) { domanda(); return $('domanda').focus(); }
  pref = { ...bozza, motivo: bozza.motivo || 'altro', libero: (bozza.libero || '').trim() }; leggiParole(); save('preferenze', pref); $('quiz').close(); location.hash = 'per-te'; quante = 19; mostra();
};
$('indietro').onclick = () => { passo--; domanda(); $('domanda').focus(); };
$('quiz').oncancel = e => { if (!pref && !utente) e.preventDefault(); };
$('preferenze').onclick = apriQuiz;
$('traduci').onclick = () => { traduciOn = !traduciOn; save('traduci', traduciOn); $('avviso').textContent = ''; mostra(); };
let attesa;
$('cerca').oninput = () => { clearTimeout(attesa); attesa = setTimeout(() => { quante = 19; mostra(); }, 150); };
$('altre').onclick = () => { quante += 18; mostra(); };
window.onhashchange = () => { $('cerca').value = ''; quante = 19; mostra(); scrollTo(0, 0); };

// --- Imparare dalle letture ---
let lettura = null;
function aperta(e) {
  const a = e.target.closest?.('a[target="_blank"]');
  if (!a || (e.type === 'auxclick' && e.button !== 1)) return;
  const id = a.closest('[data-id]')?.dataset.id;
  const n = dati?.notizie.find(x => x.id === id || (!id && x.articoli.some(y => y.url === a.href))) || salvate.find(x => x.id === id);
  if (!n) return;
  const nelFilo = !!a.closest('.filo');
  lettura = { n, da: Date.now(), prima: filo };
  impara(n, 'apri'); seguiFilo(n, nelFilo ? filo.dove : n.id);
  // Aperta in una scheda sullo sfondo: chi legge e' ancora qui
  setTimeout(() => { if (!document.hidden && lettura?.n === n) mostraFilo(lettura.prima?.dove); }, 800);
}
document.addEventListener('click', aperta); document.addEventListener('auxclick', aperta);
// Al ritorno: pochi secondi vuol dire "non era quello che cercavo", una lettura lunga vale di piu'
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !lettura) return;
  const s = (Date.now() - lettura.da) / 1000;
  // Tornare subito vuol dire che non interessava: niente filo nuovo, resta quello di prima
  if (s < 8) { impara(lettura.n, 'apri', 0.3); const suo = filo?.dove; filo = lettura.prima; save('filo', filo); mostraFilo(suo); } else if (s > 40) impara(lettura.n, 'apri', 1.8);
  mostraFilo(lettura.prima?.dove);
  lettura = null;
});
// Ridisegna solo la scheda col filo e quella che lo aveva prima: il resto della pagina non si muove
function mostraFilo(prima) {
  for (const id of new Set([prima, filo?.dove])) { const n = id && (dati.notizie.find(x => x.id === id) || salvate.find(x => x.id === id)); if (n) ridisegna(n); }
  if ($('oggi').querySelector('.filo')) mostraOggi(!$('oggi').hidden);
}
$('interessi').onclick = () => { mostraGusti(); $('gusti').showModal(); };
$('chiudi-gusti').onclick = () => $('gusti').close();
$('azzera-gusti').onclick = () => { if (confirm('Dimentico quello che ho imparato dalle tue letture e dai “Mi piace”? Restano quiz, notizie salvate, giornali e argomenti che segui.')) { gusti = { ...gusti, ev: [], evita: [] }; salvaGusti(); lasciaFilo(); mostraGusti(); mostra(); } };
$('rifai-quiz').onclick = () => { $('gusti').close(); apriQuiz(); };
$('chiudi-condividi').onclick = () => $('condividi').close();
$('rapida-su').onclick = () => scorri(-1); $('rapida-giu').onclick = () => scorri(1);

gusti = { ...gusti, ...load('gusti', null) }; filo = load('filo', null);
segnaVisita();
if (!localStorage.gusti) salvate.forEach(n => impara(n, 'salva')); // chi usava gia' l'app parte dalle notizie salvate
leggiParole(); mostra(); aggiorna();
// Due schede aperte: quello che cambi in una vale subito anche nell'altra
window.addEventListener('storage', e => {
  if (e.key === 'preferenze' && !e.newValue) return location.reload(); // uscita o cancellazione dell'account
  if (e.key === 'preferenze') { pref = load('preferenze', pref); leggiParole(); } else if (e.key === 'salvate') salvate = load('salvate', []); else if (e.key === 'gusti') gusti = { ...gusti, ...load('gusti', null) };
});
if (!pref && !(contoAttivo() && load('conto', null))) apriQuiz(); // chi e' gia' entrato non rivede l'introduzione
avviaConto();
setInterval(() => { if (!document.hidden) aggiorna(); }, 120000);
