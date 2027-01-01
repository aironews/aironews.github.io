// Autori e licenze delle foto libere, come chiedono le licenze Creative Commons.
const nodo = (testo, href) => { const e = document.createElement('a'); e.textContent = testo; e.href = href; e.target = '_blank'; e.rel = 'noopener noreferrer'; return e; };
document.getElementById('crediti').append(...Object.values(FOTO).flat().map(f => { const li = document.createElement('li'); li.append(nodo(f.t, f.p), `, di ${f.a}. `, f.lu ? nodo(f.l, f.lu) : f.l); return li; }));
