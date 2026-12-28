// "La tua settimana": cinque notizie da non perdere fra quelle degli ultimi sette giorni, scelte sul dispositivo.
const SETTE = 7 * 864e5;
function scegliSettimana() {
  const { p, forza } = profilo(), raro = rarita(dati.notizie), quiz = Math.max(0.5, 1 / (1 + forza / 25));
  const resto = dati.notizie.filter(n => linguaOk(n) && Date.now() - n.data < SETTE && !haFatto(n.id, 'no') && (!n.ricerca || pref?.livello === 'esperto')).map(n => {
    const { a, top } = affinita(n, p, raro), tua = gusti.parole.find(f => combacia(n, f));
    // Qui contano l'importanza e cio' che non hai ancora letto, non l'ora di uscita
    const peso = Math.min(n.testate, 4) * 2 - (haFatto(n.id, 'apri') ? 4 : 0);
    return { n, a, top, tua, peso, s: peso + a + (tua ? 3 : 0) + puntiQuiz(n) * quiz };
  });
  const scelte = [], simile = x => scelte.some(y => leggiTratti(x.n).w.filter(w => leggiTratti(y.n).w.includes(w)).length >= 3);
  const prendi = voto => {
    let top = null, max = -Infinity;
    for (const x of resto) { if (scelte.includes(x)) continue; const v = voto(x); if (v > max && !simile(x)) { max = v; top = x; } }
    if (top) scelte.push(top);
    return top;
  };
  motivi.clear();
  // Chi ripete tema o testata perde terreno: la settimana non deve parlare di una cosa sola
  for (let i = 0; i < 5; i++) prendi(x => x.s - scelte.filter(y => x.top && y.top === x.top).length * 1.5 - scelte.filter(y => y.n.fonte === x.n.fonte).length);
  for (const x of scelte) {
    if (x.tua) motivi.set(x.n.id, `Perché segui: ${x.tua}`);
    else if (x.top && p[`c:${x.top}`] >= 0.9) motivi.set(x.n.id, `Perché ti interessa: ${INTERESSI[x.top][0]}`);
  }
  if (forza >= 2) { const x = prendi(y => (Math.abs(y.a) < 0.8 ? y.peso : -Infinity)); if (x) motivi.set(x.n.id, 'Per variare: fuori dai tuoi soliti temi'); }
  return scelte.map(x => x.n);
}
// Le aperture chiuse subito (forza sotto 1) non contano come letture
function lettureSettimana() {
  const lette = gusti.ev.filter(e => e.k === 'apri' && e.s >= 1 && Date.now() - e.q < SETTE), conta = {};
  for (const e of lette) for (const k of e.c) conta[k] = (conta[k] || 0) + 1;
  const [k, volte] = Object.entries(conta).sort((a, b) => b[1] - a[1])[0] || [];
  return { quante: lette.length, tema: volte > 1 ? INTERESSI[k][0] : '' };
}
function periodo(fine = new Date()) {
  const inizio = new Date(fine.getFullYear(), fine.getMonth(), fine.getDate() - 6), mese = d => d.toLocaleDateString('it-IT', { month: 'long' });
  return `Dal ${inizio.getDate()}${mese(inizio) === mese(fine) ? '' : ' ' + mese(inizio)} al ${fine.getDate()} ${mese(fine)}`;
}
function mostraRecap(visibile, quante) {
  $('recap').hidden = !visibile;
  if (!visibile) return;
  const l = lettureSettimana();
  $('recap').replaceChildren(el('h2', {}, periodo()),
    el('p', {}, quante ? `${quante} notizie da non perdere, scelte per te. Finite queste, sei al passo con la settimana.` : 'Le notizie da non perdere appariranno qui.'),
    el('p', {}, l.quante ? `Negli ultimi sette giorni hai letto ${l.quante} ${l.quante === 1 ? 'notizia' : 'notizie'}${l.tema ? `, soprattutto su: ${l.tema}` : ''}.` : 'In questi giorni non hai ancora aperto notizie: puoi partire da qui.'));
}
