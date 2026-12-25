// Sincronizzazione cloud dei progressi su DUE namespace localStorage:
//   - 'prep:studio'   → SRS (card, XP, streak, medaglie, statistiche)
//   - 'prep:progress' → spunte "letto/non letto" + flag delle Risorse
// Entrambi vivono in un unico documento Firestore: progress/<uid> = { studio, risorse, updatedAt }.
//
// Filosofia OFFLINE-FIRST: localStorage resta la verità immediata; il cloud è backup + sync.
// Al login/avvio: pull → MERGE (mai overwrite cieco) → scrivi in locale → push.
// Ad ogni modifica: push debounced (~2s) + push all'uscita pagina se c'è qualcosa in sospeso.
// Ogni push rilegge il cloud e ci fonde dentro il locale (transazione): una scheda rimasta aperta
// da ore non può cancellare ciò che l'altro dispositivo ha salvato nel frattempo.
import { load, setSyncHook } from './store.js';
import { cloudConfigured, onUser, pull, push } from './cloud.js';
import { mergeRisorse, mergeStudio } from './merge.js';

export { mergeRisorse, mergeStudio };

const STUDIO_KEY = 'prep:studio';
const RISORSE_KEY = 'prep:progress';
const BASE_KEY = 'prep:sync-base'; // ultime spunte concordate col cloud (vedi mergeRisorse)

const readLS = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const writeLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// ---------------------------------------------------------------------------
// ORCHESTRAZIONE
// ---------------------------------------------------------------------------
let currentUid = null;
let started = false;
let pushTimer = null;
let dirty = false;         // ci sono modifiche locali non ancora nel cloud
let replaceStudio = false; // l'utente ha premuto "Azzera": lo Studio nel cloud va sostituito, non fuso

// Locale + remoto → documento da salvare. Il passaggio da JSON toglie gli `undefined` (Firestore li rifiuta).
function mergeDoc(remote) {
  return JSON.parse(JSON.stringify({
    studio: mergeStudio(load(), replaceStudio ? null : remote && remote.studio),
    risorse: mergeRisorse(readLS(RISORSE_KEY), remote && remote.risorse, readLS(BASE_KEY)),
    updatedAt: new Date().toISOString(),
  }));
}

async function pushNow() {
  if (!currentUid) return;
  clearTimeout(pushTimer);
  dirty = false;
  const replacing = replaceStudio;
  let sent;
  try {
    await push(currentUid, (remote) => (sent = mergeDoc(remote)));
    if (replacing) replaceStudio = false;
    writeLS(BASE_KEY, sent.risorse);
  } catch (e) {
    dirty = true; // riprova al prossimo salvataggio o all'uscita
    console.warn('[sync] push fallito:', e);
  }
}

// Push ritardato: chiamabile a raffica (debounce ~2s). No-op se non loggati.
export function pushSoon() {
  if (!currentUid) return;
  dirty = true;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(pushNow, 2000);
}

const flushPush = () => { if (dirty) pushNow(); };

// Avvia il motore di sync (idempotente). Da chiamare una volta per pagina (in BaseLayout).
// Quando il merge è pronto emette l'evento window 'prep:synced' così le pagine si ridisegnano.
export async function engageSync() {
  if (!cloudConfigured || started) return;
  started = true;
  // ogni save() dello Studio farà partire un push debounced; "Azzera" parte subito
  setSyncHook((_state, { replace } = {}) => {
    if (replace && currentUid) { replaceStudio = true; pushNow(); }
    else pushSoon();
  });

  await onUser(async (user) => {
    currentUid = user ? user.uid : null;
    if (!user) return;
    try {
      const merged = mergeDoc(await pull(user.uid));
      writeLS(STUDIO_KEY, merged.studio);
      writeLS(RISORSE_KEY, merged.risorse);
      window.dispatchEvent(new CustomEvent('prep:synced', { detail: { studio: merged.studio, risorse: merged.risorse } }));
      await pushNow();
    } catch (e) {
      console.warn('[sync] pull/merge fallito (resto su localStorage):', e);
    }
  });

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushPush(); });
  window.addEventListener('pagehide', flushPush);
}
