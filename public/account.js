// Account facoltativo: ritrovi le tue scelte su ogni dispositivo. Accesso con Google, dati su Firebase.
// Finche' config.js non contiene un progetto, tutto questo resta spento e nascosto.

// Che cosa si sincronizza. Il resto (sfida, filo, rapide gia' viste) resta sul dispositivo.
const DA_SINCRONIZZARE = new Set(['preferenze', 'salvate', 'gusti', 'giorni']);
const LISTE = ['segui', 'evita', 'fonti', 'parole'], MASSIMO = 850000; // Firestore accetta circa 1 MB per persona
let utente = null, servizio = null, giroInCorso = null, attesaConto = null, ultimoGiro = 0, applico = false, fermo = false, messaggioConto = '';

const chiaveGesto = e => `${e.id}|${e.k}`;
const statoLocale = () => ({ v: 1, pref, salvate: [...salvate], gusti: { ev: [...gusti.ev], ...Object.fromEntries(LISTE.map(k => [k, [...gusti[k]]])) }, giorni: load('giorni', []) });
// Quello che c'era nell'account all'ultima unione: serve a capire se una cosa che manca e' stata tolta o non e' mai arrivata
const sommario = s => ({ pref: JSON.stringify(s.pref), salvate: s.salvate.map(n => n.id), ev: s.gusti.ev.map(chiaveGesto), ...Object.fromEntries(LISTE.map(k => [k, s.gusti[k]])) });
const firma = s => JSON.stringify([s.pref, s.salvate.map(n => n.id).sort(), s.gusti.ev.map(e => `${chiaveGesto(e)}|${e.q}|${e.s}`).sort(), ...LISTE.map(k => [...s.gusti[k]].sort()), [...s.giorni].sort()]);

function unisciLista(qui, la, base, id = x => x, tagliata = false) {
  const inQui = new Set(qui.map(id)), inLa = new Set(la.map(id)), prima = new Set(base || []);
  return [...la.filter(x => !inQui.has(id(x)) && !prima.has(id(x))), ...qui.filter(x => tagliata || inLa.has(id(x)) || !prima.has(id(x)))];
}
function unisci(qui, la, base) {
  const altri = new Map(la.gusti.ev.map(e => [chiaveGesto(e), e]));
  const ev = unisciLista(qui.gusti.ev, la.gusti.ev, base?.ev, chiaveGesto).map(e => { const a = altri.get(chiaveGesto(e)); return a && a.q > e.q ? a : e; }).sort((a, b) => a.q - b.q).slice(-600);
  const g = { ev, ...Object.fromEntries(LISTE.map(k => [k, unisciLista(qui.gusti[k], la.gusti[k], base?.[k])])) };
  g.evita = g.evita.filter(k => !g.segui.includes(k));
  const cambiateQui = base && qui.pref && JSON.stringify(qui.pref) !== base.pref;
  return { v: 1, pref: cambiateQui ? qui.pref : la.pref ?? qui.pref, salvate: unisciLista(qui.salvate, la.salvate, base?.salvate, n => n.id, la.tagliate), gusti: g, giorni: [...new Set([...qui.giorni, ...la.giorni])].sort().slice(-400) };
}
function peso(testo) { let b = 0; for (let i = 0; i < testo.length; i++) { const c = testo.charCodeAt(i); b += c < 128 ? 1 : c < 2048 ? 2 : 3; } return b; }
// Se le salvate sono troppe, nell'account vanno le piu' recenti: sul dispositivo restano tutte
function riduci(s) {
  let r = s;
  while (r.salvate.length && peso(JSON.stringify(r)) > MASSIMO) r = { ...r, tagliate: true, salvate: r.salvate.slice(0, Math.floor(r.salvate.length * 0.9)) };
  return r;
}
// I dati arrivano da fuori: entra solo cio' che ha la forma giusta, e solo link normali
function leggiNuvola(testo) {
  const s = JSON.parse(testo), web = u => typeof u === 'string' && /^https?:\/\//i.test(u), lista = x => (Array.isArray(x) ? x : []), testi = x => lista(x).filter(y => typeof y === 'string');
  if (s?.v !== 1) throw new Error('Formato sconosciuto');
  const notizie = lista(s.salvate).filter(n => n && typeof n.id === 'string' && typeof n.titolo === 'string' && web(n.url))
    .map(n => ({ ...n, img: web(n.img) ? n.img : '', temi: testi(n.temi), articoli: lista(n.articoli).filter(a => web(a?.url)) }));
  const ev = lista(s.gusti?.ev).filter(e => e && typeof e.id === 'string' && Number.isFinite(e.q) && Number.isFinite(e.s) && ['c', 't', 'w', 'f'].every(k => Array.isArray(e[k])));
  return { v: 1, tagliate: !!s.tagliate, pref: typeof s.pref?.motivo === 'string' ? s.pref : null, salvate: notizie, gusti: { ev, ...Object.fromEntries(LISTE.map(k => [k, testi(s.gusti?.[k])])) }, giorni: testi(s.giorni) };
}
function applica(s) {
  const cambia = firma(s) !== firma(statoLocale());
  applico = true;
  try {
    if (cambia) {
      pref = s.pref; salvate = s.salvate; gusti = { ...gusti, ...s.gusti };
      if (pref) save('preferenze', pref);
      save('salvate', salvate); save('gusti', gusti); save('giorni', s.giorni);
      leggiParole();
    }
  } finally { applico = false; }
  return cambia;
}
// Toglie da questo dispositivo tutto cio' che riguarda la persona
function svuota() {
  applico = true;
  try {
    pref = null; salvate = []; gusti = { ev: [], segui: [], evita: [], fonti: [], parole: [] };
    lasciaFilo(); leggiParole();
    ['preferenze', 'salvate', 'gusti', 'giorni', 'filo', 'conto', 'rapide', 'rapideOggi', 'sfida', 'visita'].forEach(k => localStorage.removeItem(k));
  } finally { applico = false; }
}

function sincronizza() {
  if (!utente || !servizio || fermo) return Promise.resolve(false);
  clearTimeout(attesaConto); attesaConto = null;
  giroInCorso ??= giro().finally(() => { giroInCorso = null; });
  return giroInCorso;
}
async function giro() {
  const chi = utente.uid;
  let c = load('conto', null), esito = null;
  if (c && c.uid !== chi) { svuota(); c = null; } // su questo dispositivo c'erano i dati di un'altra persona
  try {
    // Il servizio puo' richiamare questa funzione piu' volte, se intanto scrive un altro dispositivo
    await servizio.aggiorna(chi, testo => {
      if (testo === null && c?.base) { esito = { cancellato: true }; return null; }
      const qui = statoLocale(), la = testo === null ? null : leggiNuvola(testo);
      const pieno = la ? unisci(qui, la, c?.base) : qui, nuvola = riduci(pieno);
      esito = { qui, pieno, nuvola };
      return la && firma(nuvola) === firma(la) ? null : JSON.stringify(nuvola);
    });
  } catch {
    messaggioConto = 'Non riesco a salvare nel tuo account. Le scelte restano su questo dispositivo: riprovo da solo più tardi.';
    mostraConto(); return false;
  }
  if (utente?.uid !== chi) return false;
  if (esito.cancellato) {
    svuota(); utente = null; messaggioConto = 'Questo account è stato cancellato da un altro dispositivo.';
    try { await servizio.esci(); } catch { /* l'accesso non esiste piu' */ }
    mostraConto(); ricomincia(); return false;
  }
  // Fra la lettura e il salvataggio potresti aver toccato qualcosa: si riparte da com'e' adesso
  const cambiato = applica(unisci(statoLocale(), esito.pieno, sommario(esito.qui)));
  save('conto', { uid: chi, base: sommario(esito.nuvola) });
  ultimoGiro = Date.now(); messaggioConto = '';
  mostraConto(cambiato);
  return true;
}
// Dopo un gesto aspetta un po': tanti gesti vicini diventano un salvataggio solo
function programmaConto() { if (!utente || applico || fermo) return; clearTimeout(attesaConto); attesaConto = setTimeout(sincronizza, 20000); }

// --- Collegamento a Firebase: si scarica solo se apri la finestra dell'account o se hai gia' fatto l'accesso ---
function contoAttivo() { return typeof FIREBASE !== 'undefined' && !!FIREBASE; }
let collegamento = null;
function collega() {
  collegamento ??= apriServizio().catch(e => { collegamento = null; throw e; });
  return collegamento;
}
async function apriServizio() {
  const V = 'https://www.gstatic.com/firebasejs/13.5.1/';
  const [a, u, d] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore-lite.js'].map(f => import(V + f)));
  const app = a.initializeApp(FIREBASE), auth = u.getAuth(app), db = d.getFirestore(app), scheda = uid => d.doc(db, 'lettori', uid);
  const google = () => { const g = new u.GoogleAuthProvider(); g.setCustomParameters({ prompt: 'select_account' }); return g; };
  auth.languageCode = 'it';
  servizio = {
    aggiorna: (uid, f) => d.runTransaction(db, async t => { const s = await t.get(scheda(uid)), nuovo = f(s.exists() ? s.data().dati : null); if (nuovo !== null) t.set(scheda(uid), { dati: nuovo }); }),
    entra: () => u.signInWithPopup(auth, google()),
    esci: () => u.signOut(auth),
    conferma: () => u.reauthenticateWithPopup(auth.currentUser, google()),
    cancella: async uid => { await d.deleteDoc(scheda(uid)); await u.deleteUser(auth.currentUser); },
  };
  await auth.authStateReady();
  u.onAuthStateChanged(auth, x => { utente = x && { uid: x.uid, email: x.email }; mostraConto(); if (x) sincronizza(); });
}

// --- Finestra dell'account ---
let servizioPronto = false, occupato = false;
function ricomincia() { mostra(); if (!pref && !$('quiz').open) apriQuiz(); }
const ERRORI_CONTO = {
  'auth/popup-blocked': 'Il browser ha bloccato la finestra di Google. Consenti le finestre a comparsa per AiroNews e riprova.',
  'auth/popup-closed-by-user': 'Hai chiuso la finestra di Google prima di finire. Puoi riprovare quando vuoi.',
  'auth/cancelled-popup-request': '', 'auth/network-request-failed': 'Manca la connessione. Riprova fra poco.',
  'auth/user-mismatch': 'Hai scelto un altro account Google. Scegli quello con cui sei entrato.',
};
async function conOccupato(fai) {
  if (occupato) return;
  occupato = true; messaggioConto = ''; mostraConto();
  try { await fai(); } catch (e) { messaggioConto = ERRORI_CONTO[e?.code] ?? 'Qualcosa non ha funzionato. Riprova fra poco.'; }
  occupato = false; mostraConto();
}
async function entra() {
  await conOccupato(async () => {
    const { user } = await servizio.entra();
    utente = { uid: user.uid, email: user.email };
    if (!load('conto', null)) save('conto', { uid: user.uid }); // da subito: riaprendo la pagina sei gia' dentro
    const giroFatto = sincronizza();
    if ($('quiz').open) await giroFatto; // cosi' il quiz non riappare mentre arrivano le tue scelte
    $('conto').close(); $('quiz').close(); // dopo l'accesso si torna subito alle notizie, mai all'introduzione
    if (!await giroFatto) $('avviso').textContent = messaggioConto;
    else if (!pref) $('avviso').textContent = 'In questo account non ci sono ancora i tuoi interessi. Per sceglierli premi “I tuoi interessi”, poi “Rifai il quiz”.';
  });
}
async function esci() {
  await conOccupato(async () => {
    if (!await sincronizza() && !confirm('Non riesco a salvare le ultime modifiche nel tuo account. Se esci adesso si perdono. Esco lo stesso?')) return;
    if (!utente) return;
    fermo = true;
    try { await servizio.esci(); utente = null; svuota(); $('conto').close(); ricomincia(); } finally { fermo = false; }
  });
}
async function cancellaConto() {
  if (!confirm('Cancello il tuo account e tutto quello che contiene: interessi, letture, notizie salvate, giornali e argomenti seguiti, giorni di fila. Spariscono anche da questo dispositivo e non si possono recuperare.')) return;
  await conOccupato(async () => {
    const { uid } = utente;
    await servizio.conferma(); // Google vuole la conferma che sia davvero tu
    clearTimeout(attesaConto); fermo = true;
    try {
      await giroInCorso;
      await servizio.cancella(uid); utente = null; svuota(); $('conto').close(); ricomincia();
    } finally { fermo = false; }
  });
}
function mostraConto(cambiato) {
  if (cambiato) { mostra(); if (pref && $('quiz').open && !$('quiz').dataset.rifai) $('quiz').close(); }
  const attivo = contoAttivo(), b = $('apri-conto');
  b.hidden = !attivo; if (!attivo) return;
  b.querySelector('span').textContent = utente ? 'Account' : 'Accedi'; b.classList.toggle('dentro', !!utente);
  $('nota-gusti').textContent = utente ? 'Si salva nel tuo account.' : 'Resta tutto su questo dispositivo.';
  $('titolo-conto').textContent = utente ? 'Il tuo account' : 'Ritrova le tue scelte ovunque';
  const bottone = (testo, fai, classe = '') => { const x = el('button', { type: 'button', className: classe, disabled: occupato }, testo); x.onclick = fai; return x; };
  $('testo-conto').replaceChildren(...(utente ? [
    el('p', {}, 'Accesso fatto con ', el('b', {}, utente.email || 'Google'), '.'),
    el('p', {}, 'Interessi, letture, notizie salvate, giornali e argomenti seguiti e giorni di fila si aggiornano da soli sui dispositivi in cui entri.'),
    el('p', {}, 'Se esci, le tue scelte restano nell’account e si tolgono da questo dispositivo.')]
    : [el('p', {}, 'Con un account trovi su telefono e computer gli stessi interessi, notizie salvate, giornali e argomenti seguiti e giorni di fila.'),
      el('p', {}, 'È gratis e facoltativo: senza account leggi tutto come adesso.'),
      el('p', {}, 'Per farlo conserviamo su Firebase, un servizio di Google, le tue scelte e le notizie che apri.')]));
  $('testo-conto').append(el('p', {}, el('a', { href: 'privacy.html', target: '_blank', rel: 'noopener' }, 'Leggi come usiamo i tuoi dati')));
  $('stato-conto').textContent = occupato ? 'Un momento…' : messaggioConto || (!utente && !servizioPronto ? 'Preparo l’accesso…' : '');
  const fuoco = $('comandi-conto').contains(document.activeElement);
  const dentro = bottone('Continua con Google', entra, 'pieno-scuro'); dentro.disabled ||= !servizioPronto;
  $('comandi-conto').replaceChildren(...(utente ? [bottone('Esci', esci, 'pieno-scuro'), bottone('Cancella il mio account', cancellaConto, 'pericolo')] : [dentro]), bottone('Chiudi', () => $('conto').close()));
  if (fuoco) ($('comandi-conto').querySelector('button:enabled') || $('titolo-conto')).focus();
}
// Il collegamento si prepara prima del clic: altrimenti il browser blocca la finestra di Google
async function preparaConto() {
  try { await collega(); servizioPronto = true; } catch { messaggioConto = 'Non riesco a collegarmi al servizio degli account. Controlla la connessione, chiudi questa finestra e riaprila.'; }
  mostraConto();
}
function apriConto() { messaggioConto = ''; mostraConto(); $('conto').showModal(); preparaConto(); }
function avviaConto() {
  mostraConto();
  if (!contoAttivo()) return;
  $('apri-conto').onclick = $('ho-account').onclick = apriConto;
  if (load('conto', null)) preparaConto();
  document.addEventListener('visibilitychange', () => { if (document.hidden ? attesaConto : Date.now() - ultimoGiro > 5 * 60000) sincronizza(); });
}
