// Effetti e aiuti condivisi da sessione e sfida (solo pagina, niente logica SRS).
import { caneRandom, fraseCane } from '../../data/frasi-mascotte.js';
import { fumetto } from '../../scripts/fumetti.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const GIUSTA = ['SBAM!', 'POW!', 'BOOM!', 'ZAC!', 'TÀ-DÀ!'];
const SBAGLIATA = ['OUCH!', 'ARGH!', 'SPLASH!', 'PATAPUM!'];

// Ordine di visualizzazione delle scelte: indici originali mescolati (nei mazzi la risposta
// giusta è quasi sempre la prima). Restano in ordine Vero/Falso e le card il cui testo cita
// la posizione ("opzione B", "la prima opzione", "nessuna delle altre"...).
const CITA_POSIZIONE = /opzion|\bscelt[ae]\b|rispost[ae] ([A-E]|\d)\b|\b(la|le|l'|gli|i) ?([A-E]|prim[aeio]|second[aeio]|terz[aeio]|quart[aeio]|quint[aeio]|ultim[aeio])\b|\([A-E]\)|trappol[ae]:? ([A-E]|\d)\b|[èe]'? la \d\b|\b(la|le) \d (e|è|li|le|lo|la|dice|inverte|confonde|descrive)\b|\b[A-E]\) |\b[A-E] ed? [A-E] sono|[(;:] ?[A-E] [=—]|all'ultim|nessuna delle|tutte le (altre|precedenti)|precedenti/i;
export function ordineScelte(card) {
  const ord = card.choices.map((_, i) => i);
  if (card.type !== 'mc' || CITA_POSIZIONE.test([card.q, card.explain, ...card.choices].join(' '))) return ord;
  for (let i = ord.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; }
  return ord;
}

// Fa ripartire un'animazione CSS legata a una classe.
export function rianima(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

// Onomatopea a stella sulla risposta toccata (mai sopra la domanda) + scossa o lampo della card.
export function colpo(cardEl, giusta, combo = 0) {
  cardEl.querySelectorAll('.burst').forEach((b) => b.remove());
  const b = document.createElement('div');
  b.className = 'burst ' + (giusta ? 'ok' : 'ko');
  b.setAttribute('aria-hidden', 'true');
  const s = document.createElement('span');
  s.textContent = giusta ? (combo >= 3 ? 'COMBO ×' + combo : pick(GIUSTA)) : pick(SBAGLIATA);
  b.appendChild(s);
  const su = cardEl.querySelector(giusta ? '.fc-choice.correct' : '.fc-choice.wrong') || cardEl.querySelector('.fc-choice.correct');
  if (su) b.style.top = su.offsetTop + su.offsetHeight / 2 + 'px';
  cardEl.appendChild(b);
  setTimeout(() => b.remove(), 1200);
  cardEl.classList.remove('hit-ok', 'hit-ko');
  rianima(cardEl, giusta ? 'hit-ok' : 'hit-ko');
}

// Racconta la risposta alla ciurma. Alla terza di fila è festa, il resto lo decide fumetto().
let fila = 0;
let zitta = false;   // l'ultima risposta non ha avuto gag: c'è spazio per una battuta in pausa
export function gagRisposta(giusta, materia) {
  fila = giusta ? fila + 1 : 0;
  zitta = !(giusta ? fumetto(fila === 3 ? 'combo' : 'giusta', { materia }) : fumetto('sbagliata', { materia }));
}
// Il balloon dell'ultima risposta non deve restare sopra i risultati.
export function chiudiGag() { document.querySelector('.fmt-pop')?.classList.remove('su'); }
export function gagPausa(materia) {
  if (zitta) fumetto('pausa', { materia });
}

// Sull'errore: un cane di Thomas incoraggia, accanto alla spiegazione.
export function mostraCane(pop) {
  if (!pop.classList.contains('hidden')) return;      // una sola volta per card
  const img = pop.querySelector('img'), testo = pop.querySelector('#dogPopText');
  const dog = caneRandom();
  img.src = (import.meta.env.BASE_URL + '/mascotte/' + dog.slug + '-sad.png').replace(/\/{2,}/g, '/');
  img.alt = dog.nome;
  testo.textContent = fraseCane(dog);
  pop.classList.remove('hidden');
  rianima(pop, 'show');
}
export function nascondiCane(pop) {
  pop.classList.remove('show'); pop.classList.add('hidden');
}

// Conta da 0 al valore (punteggi finali).
export function contaSu(el, target, prefix = '') {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || target <= 0) { el.textContent = prefix + target; return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, Math.max(0, (t - t0) / 900));
    el.textContent = prefix + Math.round(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
