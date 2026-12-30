// Carica i mazzi di flashcard, costruisce la mappa verso le Risorse (il "ponte"),
// e seleziona le card per la sessione giornaliera / la sfida.
import chimica from '../../data/flashcards/chimica.json';
import fisica from '../../data/flashcards/fisica.json';
import biologia from '../../data/flashcards/biologia.json';
import { topics as RISORSE_TOPICS } from '../../data/all.js';
import { isDue } from './fsrs.js';
import { localDay } from './store.js';

export const ALL_CARDS = [...chimica, ...fisica, ...biologia];
export const CARDS_BY_ID = Object.fromEntries(ALL_CARDS.map(c => [c.id, c]));

// metadati leggeri per il calcolo mastery
export const CARDS_META = ALL_CARDS.map(c => ({ id: c.id, topicId: c.topicId, unita: c.unita, materia: c.materia }));

// --- Ponte verso le Risorse ---
const BASE = import.meta.env.BASE_URL;
const withBase = (p) => (BASE + p).replace(/\/{2,}/g, '/');
export { RISORSE_TOPICS };
const TOPIC_MAP = Object.fromEntries(
  RISORSE_TOPICS.map(t => [t.id, {
    titolo: t.titolo,
    href: withBase(t.url),
    materia: t.materiaKey,
    unita: t.unita,
    unitaTitolo: t.unitaTitolo || '',
    obiettivo: t.obiettivo || '',
    difficolta: t.difficolta || 1,
    prereq: Array.isArray(t.prereq) ? t.prereq : [],
  }])
);
export function ripasso(topicId) {
  return TOPIC_MAP[topicId] || null; // { titolo, href, ... } oppure null
}
export function topicInfo(topicId) {
  return TOPIC_MAP[topicId] || null;
}

export const MATERIE = [
  { key: 'chimica', nome: 'Chimica', emoji: '⚗️' },
  { key: 'fisica', nome: 'Fisica', emoji: '🧲' },
  { key: 'biologia', nome: 'Biologia', emoji: '🧬' },
];

const shuffle = (arr, rng = Math.random) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export const TOTAL_CARDS = ALL_CARDS.length;

// Quante card NON sono ancora mai state introdotte (mai viste).
export function newCardsRemaining(state) {
  let n = 0;
  for (const c of ALL_CARDS) { const st = state.cards[c.id]; if (!st || !st.reps) n++; }
  return n;
}

// Giorni (interi, >=1) da oggi fino alla data obiettivo inclusa. null se non valida/passata.
export function daysUntil(targetISO, fromISO = localDay()) {
  if (!targetISO) return null;
  const MS = 86400000;
  const a = new Date(fromISO + 'T00:00:00');
  const b = new Date(targetISO + 'T00:00:00');
  const diff = Math.round((b - a) / MS);
  return diff >= 1 ? diff : null; // oggi stesso o passato => non calcolabile
}

// Card nuove/giorno consigliate per arrivare pronti entro la data obiettivo.
// Se non c'è una data valida, usa il valore manuale settings.newPerDay.
// Ritorna { perDay, fromDate, remaining, days } per poterlo anche mostrare in dashboard.
export function recommendedNewPerDay(state) {
  const remaining = newCardsRemaining(state);
  const days = daysUntil(state.settings.targetDate);
  if (!days) {
    return { perDay: Math.max(0, state.settings.newPerDay ?? 12), fromDate: false, remaining, days: null };
  }
  // La quota si calcola sulle card che restavano a INIZIO giornata: altrimenti cala mentre studi
  // (100 card, 2 giorni: si fermava a 34 invece di 50) e alla data obiettivo ne restavano fuori.
  const perDay = Math.ceil((remaining + countNewToday(state)) / days);
  return { perDay, fromDate: true, remaining, days };
}

// Sceglie k card nuove mescolando le materie in proporzione a quante ne restano
// da introdurre per ciascuna (così chimica/fisica/biologia finiscono insieme),
// invece di prenderle in ordine di mazzo (che dava settimane di sola chimica).
// Apporzionamento a resto maggiore, poi interleave round-robin. Deterministico.
export function pickNewMix(fresh, k) {
  if (k <= 0 || !fresh.length) return [];
  k = Math.min(k, fresh.length);

  const groups = new Map();
  for (const c of fresh) {
    if (!groups.has(c.materia)) groups.set(c.materia, []);
    groups.get(c.materia).push(c);
  }
  if (groups.size <= 1) return fresh.slice(0, k);

  // ordine stabile: MATERIE prima, eventuali materie sconosciute in coda
  const keys = [...MATERIE.map(m => m.key).filter(m => groups.has(m)),
                ...[...groups.keys()].filter(m => !MATERIE.some(x => x.key === m))];

  const total = fresh.length;
  const take = {}, frac = {};
  let assigned = 0;
  for (const m of keys) {
    const quota = k * groups.get(m).length / total;
    take[m] = Math.floor(quota);
    frac[m] = quota - take[m];
    assigned += take[m];
  }
  // slot residui alle materie col resto frazionario maggiore (tiebreak: gruppo più grande, poi ordine keys)
  let leftover = k - assigned;
  const order = keys.slice().sort((a, b) =>
    (frac[b] - frac[a]) || (groups.get(b).length - groups.get(a).length) || (keys.indexOf(a) - keys.indexOf(b)));
  for (let i = 0; leftover > 0; i = (i + 1) % order.length) {
    const m = order[i];
    if (take[m] < groups.get(m).length) { take[m]++; leftover--; }
    else if (order.every(x => take[x] >= groups.get(x).length)) break;
  }

  // interleave round-robin sulle prime take[m] card di ogni materia
  const picked = [];
  for (let i = 0; picked.length < k; i++) {
    let any = false;
    for (const m of keys) {
      if (i < take[m]) { picked.push(groups.get(m)[i]); any = true; }
    }
    if (!any) break;
  }
  return picked.slice(0, k);
}

// Coda della sessione: prima le DOVUTE (già viste e scadute), poi le NUOVE fino al limite.
export function buildQueue(state, opts = {}) {
  const newPerDay = opts.newPerDay ?? recommendedNewPerDay(state).perDay;
  const materia = opts.materia || null;
  const now = new Date().toISOString();
  const pool = materia ? ALL_CARDS.filter(c => c.materia === materia) : ALL_CARDS;

  const due = [], fresh = [];
  for (const c of pool) {
    const st = state.cards[c.id];
    if (!st || !st.reps) fresh.push(c);
    else if (isDue(st, now)) due.push(c);
  }
  // dovute: dalla più "in ritardo"; nuove: mix proporzionale tra le materie
  due.sort((a, b) => new Date(state.cards[a.id].due) - new Date(state.cards[b.id].due));
  const newToday = countNewToday(state);
  const remainingNew = Math.max(0, newPerDay - newToday);
  return [...due, ...pickNewMix(fresh, remainingNew)];
}

export function countDue(state) {
  const now = new Date().toISOString();
  let due = 0, fresh = 0;
  for (const c of ALL_CARDS) {
    const st = state.cards[c.id];
    if (!st || !st.reps) fresh++;
    else if (isDue(st, now)) due++;
  }
  return { due, fresh };
}

function countNewToday(state) {
  // quante card "nuove" sono state introdotte oggi (per non superare il limite giornaliero)
  return (state.days[localDay()] || {}).newCards || 0;
}

// Pool casuale per la Sfida (ignora le scadenze SRS).
// Solo card a risposta multipla (mc/tf): la Sfida è "lampo" e a tempo, le aperte
// (autovalutazione) non c'entrano e mandavano in crash il timer.
// opts: { materia, unita, mode: 'classic'|'pushluck'|'boss' }
export function challengePool(n = 10, opts = {}) {
  const materia = opts.materia || null;
  const unita = opts.unita != null ? Number(opts.unita) : null;
  const mode = opts.mode || 'classic';
  const base = ALL_CARDS.filter(c =>
    (c.type === 'mc' || c.type === 'tf') && Array.isArray(c.choices) && c.choices.length &&
    (!materia || c.materia === materia) &&
    (unita == null || c.unita === unita)
  );
  if (mode === 'boss') {
    const exams = base.filter(c => Array.isArray(c.tags) && c.tags.includes("prova d'esame"));
    const pool = exams.length >= 3 ? exams : base;
    return shuffle(pool).slice(0, Math.min(n, pool.length));
  }
  if (mode === 'pushluck') {
    // Rischio progressivo (#02): parte da card 'impara' / tf e sale verso 'prova d'esame'
    const easy = shuffle(base.filter(c => !Array.isArray(c.tags) || !c.tags.includes("prova d'esame")));
    const hard = shuffle(base.filter(c => Array.isArray(c.tags) && c.tags.includes("prova d'esame")));
    const takeEasy = Math.min(easy.length, Math.max(3, Math.floor(n * 0.4)));
    const picked = [...easy.slice(0, takeEasy), ...hard.slice(0, n - takeEasy)];
    if (picked.length < n) {
      for (const c of shuffle(base)) {
        if (picked.length >= n) break;
        if (!picked.includes(c)) picked.push(c);
      }
    }
    return picked.slice(0, Math.min(n, base.length));
  }
  return shuffle(base).slice(0, Math.min(n, base.length));
}

// Coda mirata per una singola Unità (lanciata dalla Mappa delle Competenze #19).
export function unitQueue(state, materia, unita, cap = 15) {
  const uNum = Number(unita);
  const now = new Date().toISOString();
  const pool = ALL_CARDS.filter(c => c.materia === materia && c.unita === uNum);
  const due = [], fresh = [], weak = [], rest = [];
  for (const c of pool) {
    const st = state.cards[c.id];
    if (!st || !st.reps) fresh.push(c);
    else if (isDue(st, now)) due.push(c);
    else if ((st.lapses || 0) > 0 || (st.d || 0) >= 6.5) weak.push(c);
    else rest.push(c);
  }
  due.sort((a, b) => new Date(state.cards[a.id].due) - new Date(state.cards[b.id].due));
  weak.sort((a, b) => ((state.cards[b.id].lapses || 0) - (state.cards[a.id].lapses || 0)));
  return [...due, ...weak, ...fresh, ...rest].slice(0, Math.min(cap, pool.length));
}
