// Test automatici delle meccaniche di gamification (Playbook: successo, fallimento, reset, edge case).
// Esegui con:  node tests/gamification-mechanics.mjs
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');

registerHooks({
  load(url, ctx, next) {
    if (!url.startsWith('file:')) return next(url, ctx);
    const clean = url.split('?')[0];
    if (clean.endsWith('.json')) {
      return { format: 'module', source: 'export default ' + readFileSync(fileURLToPath(clean), 'utf8'), shortCircuit: true };
    }
    if (clean.endsWith('.js')) {
      const text = readFileSync(fileURLToPath(clean), 'utf8');
      if (text.includes('import.meta.env.BASE_URL')) {
        return { format: 'module', source: text.replaceAll('import.meta.env.BASE_URL', "'/thomas-vet-prep/'"), shortCircuit: true };
      }
    }
    return next(url, ctx);
  },
});

const newStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
};
globalThis.localStorage = newStorage();

const mod = (p) => import(pathToFileURL(join(src, p)).href);
const store = await mod('scripts/studio/store.js');
const merge = await mod('scripts/studio/merge.js');
const fsrs = await mod('scripts/studio/fsrs.js');
const cards = await mod('scripts/studio/cards.js');
const game = await mod('scripts/studio/game.js');
const mech = await mod('scripts/studio/mechanics.js');

let passed = 0, failed = 0;
async function test(name, fn) {
  globalThis.localStorage = newStorage();
  try { await fn(); passed++; console.log('  ok    ' + name); }
  catch (e) { failed++; console.log('  FAIL  ' + name + '\n          ' + String(e.message).split('\n')[0]); }
}
const eq = (a, b, msg) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: atteso ${JSON.stringify(b)}, trovato ${JSON.stringify(a)}`); };
const ok = (c, msg) => { if (!c) throw new Error(msg); };

console.log('\n#18 Tensione e rilascio & #05 Scegline uno su tre');
await test('orderWithPacing conserva esattamente tutte le card e mette il riscaldamento in testa', async () => {
  const s = store.load();
  const sample = [
    ...cards.ALL_CARDS.filter((c) => c.tags?.includes("prova d'esame")).slice(0, 5),
    ...cards.ALL_CARDS.filter((c) => c.type === 'tf').slice(0, 5),
    ...cards.ALL_CARDS.filter((c) => c.type === 'open').slice(0, 4),
  ];
  const paced = mech.orderWithPacing(sample, s);
  eq(paced.length, sample.length, 'lunghezza invariata');
  eq(new Set(paced.map((c) => c.id)).size, sample.length, 'nessun doppione');
  ok(!paced[0].tags?.includes("prova d'esame"), 'la prima card deve essere di riscaldamento, non prova d\'esame');
  ok(!(paced[paced.length - 1].tags?.includes("prova d'esame") && paced[paced.length - 2].tags?.includes("prova d'esame")), 'evita chiusura con 2 prove d\'esame');
});

await test('isBreatherPoint scatta ogni 10 card solo su sessioni lunghe', async () => {
  eq(mech.isBreatherPoint(10, 20, 10), true, 'a 10 su 20 scatta');
  eq(mech.isBreatherPoint(10, 12, 2), false, 'sessione corta: non scatta');
  eq(mech.isBreatherPoint(10, 14, 2), false, 'restano solo 2 card: non interrompe');
});

await test('buildSessionOptions propone 3 scelte distinte e si adatta quando ci sono card deboli', async () => {
  const s = store.load();
  const q = cards.buildQueue(s);
  const optsNew = mech.buildSessionOptions(q, cards.ALL_CARDS, s);
  eq(optsNew.length, 3, '3 opzioni');
  eq(optsNew[2].id, 'esame', 'senza card deboli propone Focus prova d\'esame');
  // simula 4 card deboli
  for (const c of cards.ALL_CARDS.slice(0, 4)) s.cards[c.id] = { s: 1, d: 8, due: '2026-01-01T00:00:00Z', last: '2025-12-30T00:00:00Z', reps: 2, lapses: 2, state: 'relearning', ivl: 1 };
  const optsWeak = mech.buildSessionOptions(q, cards.ALL_CARDS, s);
  eq(optsWeak[2].id, 'recupero', 'con card deboli propone Recupero mirato');
  ok(optsWeak[2].count >= 4, 'contiene le card deboli');
});

console.log('\n#03 Combo, #06 Sinergia & #10 Picco di potenza');
await test('stepSynergy premia 3 materie diverse di fila e si azzera su errore', async () => {
  const tr = mech.createSynergyTracker();
  eq(mech.stepSynergy(tr, 'chimica', true).triggered, false, '1 materia');
  eq(mech.stepSynergy(tr, 'fisica', true).triggered, false, '2 materie');
  const hit = mech.stepSynergy(tr, 'biologia', true);
  eq(hit.triggered, true, '3 materie -> sinergia!');
  eq(hit.bonusXp, mech.PARAMS.SYNERGY_BONUS_XP, 'bonus XP');
  eq(tr.seen.length, 0, 'reset dopo trigger');
  mech.stepSynergy(tr, 'chimica', true);
  mech.stepSynergy(tr, 'fisica', false);
  eq(tr.seen.length, 0, 'reset dopo errore');
});

await test('stepPowerSpike attiva Flusso dopo 5 pulite, dura 3 card e ritorna pulito (e reset su errore)', async () => {
  const sp = mech.createPowerSpike();
  for (let k = 0; k < 4; k++) eq(mech.stepPowerSpike(sp, { correct: true, usedHint: false }).justActivated, false, 'prima di 5');
  // con indizio non avanza ma non resetta
  eq(mech.stepPowerSpike(sp, { correct: true, usedHint: true }).justActivated, false, 'con indizio pausa');
  eq(sp.cleanStreak, 4, 'streak mantenuto');
  const act = mech.stepPowerSpike(sp, { correct: true, usedHint: false });
  eq([act.justActivated, act.active, act.remaining], [true, true, 3], 'attivato per 3 card');
  // 3 card potenziate
  eq(mech.stepPowerSpike(sp, { correct: true }).xpMult, 1.5, 'card 1/3');
  eq(mech.stepPowerSpike(sp, { correct: true }).xpMult, 1.5, 'card 2/3');
  const end = mech.stepPowerSpike(sp, { correct: true });
  eq([end.xpMult, end.justEnded, end.active], [1.5, true, false], 'card 3/3 ritorno pulito');
  // reset su errore
  for (let k = 0; k < 5; k++) mech.stepPowerSpike(sp, { correct: true });
  const fail = mech.stepPowerSpike(sp, { correct: false });
  eq([fail.active, fail.justEnded, sp.cleanStreak], [false, true, 0], 'errore chiude picco');
});

console.log('\nScaffolding (Extra #3) & #12 Spazio che si chiude');
await test('computeCardHint non elimina mai la risposta giusta e scala su bussola/spunto', async () => {
  const mc4 = cards.ALL_CARDS.find((c) => c.type === 'mc' && c.choices.length >= 4);
  for (let t = 0; t < 20; t++) {
    const h1 = mech.computeCardHint(mc4, cards.topicInfo(mc4.topicId), 1);
    eq(h1.kind, 'eliminate', 'L1 elimina distrattori');
    eq(h1.eliminated.length, 2, 'elimina 2 opzioni su 4+');
    ok(!h1.eliminated.includes(mc4.answer), 'mai eliminare la risposta giusta');
  }
  const h2 = mech.computeCardHint(mc4, cards.topicInfo(mc4.topicId), 2);
  eq(h2.kind, 'compass', 'L2 su MC mostra bussola');
  ok(h2.text.length > 10, 'testo bussola presente');

  const open = cards.ALL_CARDS.find((c) => c.type === 'open');
  eq(mech.computeCardHint(open, cards.topicInfo(open.topicId), 1).kind, 'compass', 'L1 su aperta = bussola');
  eq(mech.computeCardHint(open, cards.topicInfo(open.topicId), 2).kind, 'cue', 'L2 su aperta = spunto');
});

console.log('\n#02 Premi la fortuna & #08 Una risorsa due usi');
await test('Push your luck separa pending e banked, incassa, perde solo pending, e Scudo salva 50%', async () => {
  const pl = mech.createPushLuck();
  const r1 = mech.pushLuckAnswer(pl, { correct: true, basePts: 100 });
  const r2 = mech.pushLuckAnswer(pl, { correct: true, basePts: 100 });
  eq([r1.mult, r2.mult, pl.pending, pl.banked], [1, 1.25, 225, 0], 'crescita pending');
  const cash = mech.pushLuckCashOut(pl);
  eq([cash.cashed, pl.banked, pl.pending, pl.step, pl.maxCashoutStreak], [225, 225, 0, 0, 2], 'incasso in cassaforte');

  // accumula e sbaglia senza scudo -> cassaforte intatta!
  mech.pushLuckAnswer(pl, { correct: true, basePts: 100 });
  const bust = mech.pushLuckAnswer(pl, { correct: false, shielded: false });
  eq([bust.outcome, pl.pending, pl.banked], ['bust', 0, 225], 'bust perde solo pending');

  // accumula e sbaglia CON scudo -> salva metà pending in cassaforte
  mech.pushLuckAnswer(pl, { correct: true, basePts: 100 });
  const saved = mech.pushLuckAnswer(pl, { correct: false, shielded: true });
  eq([saved.outcome, saved.saved, pl.banked, pl.pending], ['shielded', 50, 275, 0], 'scudo salva 50%');
});

await test('Gettoni: spesa atomica, niente doppio scudo, niente sotto zero, bonus gettoni residui', async () => {
  const tk = mech.createTokens(3);
  eq(mech.spendToken(tk, '5050').ok, true, 'primo 50/50');
  eq(mech.spendToken(tk, 'shield').ok, true, 'primo scudo');
  eq(mech.spendToken(tk, 'shield').ok, false, 'doppio scudo bloccato');
  eq(tk.remaining, 1, '1 gettone rimasto');
  eq(mech.tokenUnusedBonus(tk), 40, '+40 pt per gettone rimasto');
  eq(mech.spendToken(tk, '5050').ok, true, 'ultimo gettone');
  eq(mech.spendToken(tk, '5050').ok, false, 'esauriti');
});

console.log('\n#16 Ghost, #19 Mappa competenze, #15 Bonus & Nuove Medaglie');
await test('Record per modalità, medaglie di competenza e merge lossless tra device', async () => {
  const a = store.load();
  const key = mech.challengeModeKey({ mode: 'pushluck', materia: 'biologia', relaxed: true });
  const res1 = game.applyChallenge(a, {
    score: 900, total: 8, correct: 7, perfect: false, streak: 5,
    modeKey: key, tokensUsed: 1, pushLuckCashoutStreak: 4,
    bossUnitKey: 'biologia-u1', bossPassed: true,
  }, cards.CARDS_META);
  ok(res1.newAchievements.includes('nervisaldi'), 'medaglia Nervi saldi');
  ok(res1.newAchievements.includes('bossunit'), 'medaglia Domatore d\'unità');
  eq(a.challenge.bests[key].score, 900, 'record salvato per modalità');

  const g = mech.compareGhost({ score: 820, correct: 6, total: 8, tokensUsed: 2 }, a.challenge.bests[key]);
  eq([g.hasBest, g.beatScore, g.scoreDiff], [true, false, -80], 'confronto ghost esatto');

  // altro device ha record migliore su classic + rimonte + sinergia
  const b = store.load();
  b.stats.comebacks = 5;
  b.stats.synergies = 1;
  b.stats.powerSpikes = 1;
  game.applySessionComplete(b, { finalized: 12, hintsUsed: 0 }, cards.CARDS_META);
  ok(b.achievements.rimonta && b.achievements.sinergia && b.achievements.flusso && b.achievements.senzaaiuti, 'tutte le medaglie di competenza sbloccate');

  const m = merge.mergeStudio(a, b);
  eq(m.challenge.bests[key].score, 900, 'merge preserva bests');
  eq(m.challenge.bossUnitsCleared, ['biologia-u1'], 'merge preserva boss units');
  eq([m.stats.comebacks, m.stats.synergies, m.stats.cleanSessions], [5, 1, 1], 'merge preserva stats');
});

await test('Mappa competenze sblocca Boss al 50% viste e Ci sei quasi rileva unità vicine', async () => {
  const s = store.load();
  const fisU1 = cards.ALL_CARDS.filter((c) => c.materia === 'fisica' && c.unita === 1);
  // marca 60% delle card come viste -> sblocca Boss!
  const halfPlus = Math.ceil(fisU1.length * 0.6);
  for (const c of fisU1.slice(0, halfPlus)) {
    s.cards[c.id] = { s: 10, d: 5, due: '2099-01-01T00:00:00Z', last: '2026-12-01T00:00:00Z', reps: 2, lapses: 0, state: 'review', ivl: 10 };
  }
  const map = mech.computeCompetenceMap(s, cards.ALL_CARDS, cards.RISORSE_TOPICS);
  const u1 = map.find((u) => u.key === 'fisica-u1');
  ok(u1.bossUnlocked, 'Boss sbloccato al 60% visto');
  const near = mech.findNearMissUnits(map);
  ok(near.some((n) => n.unit.key === 'fisica-u1' && n.kind === 'boss_ready'), 'Ci sei quasi evidenzia la prova pronta');

  const bonus = mech.buildBonusChoices(cards.ALL_CARDS, s);
  eq(bonus.length, 3, '3 scelte bonus disponibili');
});

console.log(`\n${failed ? 'FALLITO' : 'OK'}: ${passed} passati, ${failed} falliti\n`);
process.exit(failed ? 1 : 0);
