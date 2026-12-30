// Stato della sezione Studio — tutto in localStorage, esportabile/importabile.
// Namespace separato da 'prep:progress' (le spunte "letto" delle Risorse).
import { mergeStudio, mergeRisorse } from './merge.js';

const KEY = 'prep:studio';
const RISORSE_KEY = 'prep:progress';
export const SCHEMA_VERSION = 1;

export const localDay = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};

const defaultState = () => ({
  v: SCHEMA_VERSION,
  cards: {},               // cardId -> stato FSRS
  xp: 0,
  reviewsTotal: 0,
  correctTotal: 0,
  combo: { current: 0, best: 0 },
  streak: { current: 0, longest: 0, lastDay: null },
  days: {},                // 'YYYY-MM-DD' -> { reviews, correct, xp, newCards }
  // newPerDay = quante card NUOVE al giorno quando NON è impostata una data obiettivo.
  // targetDate = 'YYYY-MM-DD' della prova/di quando vuoi essere pronto: se c'è, le card
  //   nuove al giorno vengono calcolate da sola (vedi cards.js recommendedNewPerDay).
  settings: { newPerDay: 12, goalPerDay: 20, desiredRetention: 0.9, targetDate: null, relaxedChallenge: false },
  achievements: {},        // achId -> ISO data sblocco
  challenge: { plays: 0, bestScore: 0, bestStreak: 0, perfect: 0, bests: {}, pushLuckBestCashout: 0, bossUnitsCleared: [] },
  stats: { comebacks: 0, synergies: 0, cleanSessions: 0, hintsUsed: 0, bonusCompleted: 0, powerSpikes: 0 },
  createdAt: new Date().toISOString(),
  updatedAt: null,         // ISO ultimo salvataggio (tie-breaker per il merge cloud)
});

// Hook opzionale chiamato dopo ogni save() — usato dal sync cloud (sync.js) per il push.
// Se nessuno lo registra, save() resta puro localStorage (sito identico offline).
let _syncHook = null;
export function setSyncHook(fn) { _syncHook = fn; }

// Per ogni stato caricato: il testo da cui è nato. Serve a save() per capire se nel frattempo
// qualcun altro (sync cloud, altra scheda) ha scritto progressi che qui non ci sono.
const bases = new WeakMap();

export function load() {
  let raw = null, state = null;
  try { raw = localStorage.getItem(KEY); } catch {}
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') state = migrate(parsed);
  } catch {
    // dati illeggibili: mettili da parte, il prossimo save() li sovrascriverebbe per sempre
    try { localStorage.setItem(KEY + ':illeggibile', raw); } catch {}
  }
  state = state || defaultState();
  bases.set(state, raw);
  return state;
}

// Salva `state`. Se localStorage è cambiato da quando `state` è stato caricato, prima ci fonde
// dentro quei progressi (mai overwrite cieco). replace: true solo per l'azzeramento voluto.
export function save(state, { replace = false } = {}) {
  let changed = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (!replace) {
      try { foldStored(state, raw); } catch {}
      try { changed = signature(state) !== signature(migrate(JSON.parse(raw))); } catch {}
    }
    // updatedAt avanza solo se è cambiato qualcosa: aprire la dashboard non rende "più recente" un device
    if (changed) {
      state.updatedAt = new Date().toISOString();
      const text = JSON.stringify(state);
      localStorage.setItem(KEY, text);
      bases.set(state, text);
    }
  } catch {}
  try { if (_syncHook && changed) _syncHook(state, { replace }); } catch {}
  return state;
}

const signature = (s) => JSON.stringify({ ...s, updatedAt: null });

function foldStored(state, raw) {
  const known = bases.has(state);
  const baseRaw = bases.get(state);
  let base = defaultState();
  try { if (baseRaw) base = migrate(JSON.parse(baseRaw)); } catch {}
  if (known && JSON.stringify(state.settings) !== JSON.stringify(base.settings)) {
    state.settings.at = new Date().toISOString(); // quando le impostazioni sono cambiate davvero
  }
  if (!raw || raw === baseRaw) return;

  const cur = migrate(JSON.parse(raw));
  const merged = mergeStudio(state, cur);
  merged.combo.current = state.combo.current; // la serie in corso è quella di questa pagina
  if (known) {
    // contatori: a quanto c'è già salvato aggiungi ciò che è stato fatto qui dopo il load()
    const add = (out, mine, theirs, from, keys) => {
      for (const k of keys) {
        const done = Math.max(0, (mine?.[k] || 0) - (from?.[k] || 0));
        out[k] = Math.max(out[k], (theirs?.[k] || 0) + done);
      }
    };
    add(merged, state, cur, base, ['xp', 'reviewsTotal', 'correctTotal']);
    add(merged.challenge, state.challenge, cur.challenge, base.challenge, ['plays', 'perfect']);
    add(merged.stats, state.stats, cur.stats, base.stats, ['comebacks', 'synergies', 'cleanSessions', 'hintsUsed', 'bonusCompleted', 'powerSpikes']);
    for (const d of Object.keys(merged.days)) {
      add(merged.days[d], state.days[d], cur.days[d], base.days[d], ['reviews', 'correct', 'xp', 'newCards', 'cleanFirst', 'hints', 'comebacks']);
    }
  }
  Object.assign(state, merged); // stesso oggetto: la pagina che lo tiene in mano resta allineata
}

function migrate(s) {
  const base = defaultState();
  // merge poco profondo + sotto-oggetti, così aggiungere campi non rompe i salvataggi vecchi.
  const out = { ...base, ...s };
  out.combo = { ...base.combo, ...(s.combo || {}) };
  out.streak = { ...base.streak, ...(s.streak || {}) };
  out.settings = { ...base.settings, ...(s.settings || {}) };
  const ch = s.challenge || {};
  out.challenge = {
    ...base.challenge,
    ...ch,
    bests: { ...(ch.bests || {}) },
    bossUnitsCleared: Array.isArray(ch.bossUnitsCleared) ? [...new Set(ch.bossUnitsCleared)] : [],
  };
  out.stats = { ...base.stats, ...(s.stats || {}) };
  out.cards = s.cards || {};
  out.days = s.days || {};
  out.achievements = s.achievements || {};
  out.v = SCHEMA_VERSION;
  return out;
}

export function reset() {
  return save(defaultState(), { replace: true });
}

const readRisorse = () => {
  try { return JSON.parse(localStorage.getItem(RISORSE_KEY)) || {}; } catch { return {}; }
};

// Il backup contiene anche le spunte "letto / video visto" delle Risorse (campo `risorse`).
export function exportJSON() {
  return JSON.stringify({ ...load(), risorse: readRisorse() }, null, 2);
}

// L'import FONDE il backup coi progressi attuali: un backup vecchio non cancella ciò che è venuto dopo.
// (Per tornare davvero indietro: Azzera, poi Importa.) Lancia un errore se il file non è un backup.
export function importJSON(text) {
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const { risorse, ...studio } = JSON.parse(text) ?? {};
  if (!isObj(studio.cards)) throw new Error('Non è un backup dello Studio.');
  if (isObj(risorse)) {
    localStorage.setItem(RISORSE_KEY, JSON.stringify(mergeRisorse(readRisorse(), risorse)));
  }
  const state = load();
  Object.assign(state, mergeStudio(state, migrate(studio)));
  return save(state);
}

export function todayEntry(state, day = localDay()) {
  return state.days[day] || { reviews: 0, correct: 0, xp: 0, newCards: 0 };
}
