// Motore puro delle meccaniche di gamification (dal Playbook: MDA, autonomia, competenza, ritmo).
// Tutte funzioni pure, deterministiche e con parametri configurabili in PARAMS.
import { cardLevel } from './game.js';
import { localDay } from './store.js';

export const PARAMS = {
  // #05 Draft & #18 Pacing
  SPRINT_SIZE: 12,
  SHORT_SPRINT_SIZE: 6,
  RECOVERY_SIZE: 15,
  BREATHER_EVERY: 10,
  BREATHER_MIN_SESSION: 14,

  // #03 Combo & #06 Sinergia & #10 Picco di potenza
  COMBO_TIERS: [
    { min: 0,  mult: 1.0,  id: 'base',   label: 'Base' },
    { min: 3,  mult: 1.25, id: 'warm',   label: 'Caldo' },
    { min: 6,  mult: 1.5,  id: 'hot',    label: 'In fiamme' },
    { min: 10, mult: 2.0,  id: 'flow',   label: 'Flusso totale' },
  ],
  SYNERGY_SUBJECTS: ['chimica', 'fisica', 'biologia'],
  SYNERGY_BONUS_XP: 15,
  POWER_SPIKE_TRIGGER: 5,
  POWER_SPIKE_LENGTH: 3,
  POWER_SPIKE_XP_MULT: 1.5,

  // #01 Rischio/ricompensa & #02 Premi la fortuna & #08 Una risorsa due usi
  RISK_REWARD_MULT: 2,
  RISK_REWARD_PENALTY: 50,
  PUSH_LUCK_MULTS: [1, 1.25, 1.5, 2, 2.5, 3],
  PUSH_LUCK_MAX_CARDS: 15,
  TOKENS_START: 3,
  TOKEN_UNUSED_BONUS: 40,
  SHIELD_BANK_RATIO: 0.5,

  // #15 Ricompensa a sorpresa & #19 Strumenti che aprono il mondo
  BONUS_SIZE: 3,
  BONUS_XP: 25,
  BOSS_UNLOCK_SEEN_RATIO: 0.5,
  BOSS_MIN_EXAM_CARDS: 3,
  BOSS_PASS_ACCURACY: 0.8,
};

const isExamCard = (c) => Array.isArray(c.tags) && c.tags.includes("prova d'esame");

// ============================================================================
// #18 TENSIONE E RILASCIO (Pacing)
// Ordina una coda a onde: 2 di riscaldamento -> blocchi [core, core, picco, respiro] -> chiusura pulita.
// Conserva ESATTAMENTE tutte le card in ingresso (nessuna aggiunta o persa).
// ============================================================================
export function orderWithPacing(cards, state) {
  if (!cards || cards.length <= 3) return (cards || []).slice();
  const easy = [], mid = [], peak = [];
  for (const c of cards) {
    const st = state?.cards?.[c.id];
    const tough = isExamCard(c) || (st?.lapses || 0) > 0 || (st?.d || 0) >= 6.5;
    const familiar = st && st.reps >= 1 && (st.lapses || 0) === 0 && !isExamCard(c);
    if (tough) peak.push(c);
    else if (familiar || c.type === 'tf') easy.push(c);
    else mid.push(c);
  }
  const take = (arr, fallback1, fallback2) =>
    arr.length ? arr.shift() : fallback1.length ? fallback1.shift() : fallback2.length ? fallback2.shift() : null;

  const out = [];
  // 1) Riscaldamento: fino a 2 card accessibili
  for (let i = 0; i < 2 && out.length < cards.length; i++) {
    const c = take(easy, mid, peak);
    if (c) out.push(c);
  }
  // 2) Onde: 2 core/mid -> 1 picco -> 1 respiro (easy)
  let step = 0;
  while (easy.length || mid.length || peak.length) {
    const slot = step % 4;
    let c;
    if (slot === 2) c = take(peak, mid, easy);
    else if (slot === 3) c = take(easy, mid, peak);
    else c = take(mid, easy, peak);
    if (c) out.push(c);
    step++;
  }
  // 3) Chiusura pulita: se le ultime 2 sono entrambe picchi e abbiamo una card easy/mid in coda centrale, scambiala
  if (out.length >= 6 && isExamCard(out[out.length - 1]) && isExamCard(out[out.length - 2])) {
    const swapIdx = out.findIndex((c, idx) => idx >= 2 && idx < out.length - 2 && !isExamCard(c));
    if (swapIdx !== -1) [out[out.length - 1], out[swapIdx]] = [out[swapIdx], out[out.length - 1]];
  }
  return out;
}

export function isBreatherPoint(finalized, totalUnique, remainingInQueue) {
  return (
    totalUnique >= PARAMS.BREATHER_MIN_SESSION &&
    finalized > 0 &&
    finalized % PARAMS.BREATHER_EVERY === 0 &&
    remainingInQueue > 2
  );
}

// ============================================================================
// #05 SCEGLINE UNO SU TRE (Draft / Meaningful Choice)
// Genera 3 percorsi realmente diversi per la sessione di oggi, ognuno con pro/contro chiari.
// ============================================================================
export function buildSessionOptions(dueQueue, allCards, state) {
  const est = (n) => Math.max(1, Math.round(n * 0.65));

  // Opzione 1: Onda calibrata (tutto il programma di oggi con ritmo a onde)
  const fullCards = orderWithPacing(dueQueue, state);

  // Opzione 2: Sprint compatto (quando oggi ci sono tante card, oppure mini-sprint da 6)
  const sprintCap = dueQueue.length > PARAMS.SPRINT_SIZE
    ? PARAMS.SPRINT_SIZE
    : Math.min(PARAMS.SHORT_SPRINT_SIZE, dueQueue.length);
  const sprintRaw = pickSprintSubset(dueQueue, state, sprintCap);
  const sprintCards = orderWithPacing(sprintRaw, state);

  // Opzione 3: Recupero punti deboli (card con lapses > 0 o difficoltà FSRS >= 6.5)
  // Se Thomas è agli inizi e non ha ancora card deboli, propone "Focus Prova d'Esame".
  const weakInDue = dueQueue.filter((c) => isWeakCard(state?.cards?.[c.id]));
  const weakExtra = allCards.filter((c) => !weakInDue.includes(c) && isWeakCard(state?.cards?.[c.id]));
  weakExtra.sort((a, b) => weakScore(state.cards[b.id]) - weakScore(state.cards[a.id]));
  const weakCombined = [...weakInDue, ...weakExtra].slice(0, PARAMS.RECOVERY_SIZE);

  let thirdOpt;
  if (weakCombined.length >= 3) {
    const recCards = orderWithPacing(weakCombined, state);
    thirdOpt = {
      id: 'recupero',
      icon: '🔥',
      badge: 'Punti deboli',
      title: 'Recupero mirato',
      desc: 'Riprende le card sbagliate o più ostiche con indizi pronti per sbloccarle.',
      tradeoff: 'Più impegnativa · zero card nuove',
      cards: recCards,
      count: recCards.length,
      estMin: est(recCards.length),
      recommended: false,
    };
  } else {
    const examInDue = dueQueue.filter(isExamCard);
    const examExtra = allCards.filter((c) => isExamCard(c) && !examInDue.includes(c) && !state?.cards?.[c.id]?.reps);
    const examPool = [...examInDue, ...examExtra].slice(0, Math.min(PARAMS.SPRINT_SIZE, Math.max(6, examInDue.length)));
    const examCards = orderWithPacing(examPool, state);
    thirdOpt = {
      id: 'esame',
      icon: '🎯',
      badge: "Stile test",
      title: "Focus prova d'esame",
      desc: "Allena subito domande in formato esame su Chimica, Fisica e Biologia.",
      tradeoff: 'Difficoltà più alta · prepara al formato reale',
      cards: examCards,
      count: examCards.length,
      estMin: est(examCards.length),
      recommended: false,
    };
  }

  return [
    {
      id: 'calibrata',
      icon: '⚓',
      badge: 'Consigliata',
      title: 'Onda calibrata',
      desc: 'Tutto il carico di oggi, ordinato a onde: riscaldamento, picchi e respiro.',
      tradeoff: 'Completa il piano di oggi · pause ogni 10 card',
      cards: fullCards,
      count: fullCards.length,
      estMin: est(fullCards.length),
      recommended: true,
    },
    {
      id: 'sprint',
      icon: '⚡',
      badge: 'Poco tempo',
      title: 'Sprint ' + sprintCards.length + ' card',
      desc: 'Le più urgenti di oggi più un assaggio di nuove. Chiudi in pochi minuti.',
      tradeoff: 'Rapida e leggera · il resto resta per dopo',
      cards: sprintCards,
      count: sprintCards.length,
      estMin: est(sprintCards.length),
      recommended: false,
    },
    thirdOpt,
  ];
}

function isWeakCard(st) {
  return !!st && ((st.lapses || 0) > 0 || (st.d || 0) >= 6.5);
}
function weakScore(st) {
  if (!st) return 0;
  return (st.lapses || 0) * 10 + (st.d || 0);
}

function pickSprintSubset(dueQueue, state, cap) {
  if (dueQueue.length <= cap) return dueQueue.slice();
  const due = dueQueue.filter((c) => state?.cards?.[c.id]?.reps > 0);
  const fresh = dueQueue.filter((c) => !state?.cards?.[c.id]?.reps);
  const takeFresh = Math.min(fresh.length, Math.max(2, Math.floor(cap * 0.25)));
  const takeDue = Math.min(due.length, cap - takeFresh);
  const picked = [...due.slice(0, takeDue), ...fresh.slice(0, takeFresh)];
  // riempi se una delle due liste era corta
  for (const c of dueQueue) {
    if (picked.length >= cap) break;
    if (!picked.includes(c)) picked.push(c);
  }
  return picked.slice(0, cap);
}

// ============================================================================
// #03 MISURATORE DI COMBO + #06 SINERGIA + #10 PICCO DI POTENZA
// ============================================================================
export function getComboTier(combo) {
  let tier = PARAMS.COMBO_TIERS[0];
  for (const t of PARAMS.COMBO_TIERS) {
    if (combo >= t.min) tier = t;
  }
  const idx = PARAMS.COMBO_TIERS.indexOf(tier);
  const next = PARAMS.COMBO_TIERS[idx + 1] || null;
  return { ...tier, nextAt: next ? next.min : null, nextLabel: next ? next.label : null };
}

export function createSynergyTracker() {
  return { seen: [], count: 0 };
}

// Traccia le materie risposte correttamente di fila senza errori.
// Quando tocca tutte e 3 le materie (chimica, fisica, biologia), scatta il bonus Sinergia!
export function stepSynergy(tracker, materia, correct) {
  if (!correct) {
    tracker.seen = [];
    return { triggered: false, bonusXp: 0, seen: [] };
  }
  if (PARAMS.SYNERGY_SUBJECTS.includes(materia) && !tracker.seen.includes(materia)) {
    tracker.seen.push(materia);
  }
  if (PARAMS.SYNERGY_SUBJECTS.every((m) => tracker.seen.includes(m))) {
    tracker.seen = [];
    tracker.count++;
    return {
      triggered: true,
      bonusXp: PARAMS.SYNERGY_BONUS_XP,
      reason: 'Sinergia 3 materie (Chimica + Fisica + Biologia)',
      seen: [],
    };
  }
  return { triggered: false, bonusXp: 0, seen: tracker.seen.slice() };
}

export function createPowerSpike() {
  return { active: false, remaining: 0, cleanStreak: 0, activations: 0 };
}

// #10 Picco di potenza: 5 risposte pulite di fila -> 3 card di Flusso (×1.5 XP) con conto alla rovescia pulito.
export function stepPowerSpike(spike, { correct, usedHint = false }) {
  if (!correct) {
    const wasActive = spike.active;
    spike.active = false;
    spike.remaining = 0;
    spike.cleanStreak = 0;
    return { active: false, remaining: 0, xpMult: 1, justActivated: false, justEnded: wasActive };
  }
  if (spike.active) {
    const appliedMult = PARAMS.POWER_SPIKE_XP_MULT;
    spike.remaining = Math.max(0, spike.remaining - 1);
    const ended = spike.remaining === 0;
    if (ended) spike.active = false;
    return { active: spike.active, remaining: spike.remaining, xpMult: appliedMult, justActivated: false, justEnded: ended };
  }
  if (!usedHint) {
    spike.cleanStreak++;
    if (spike.cleanStreak >= PARAMS.POWER_SPIKE_TRIGGER) {
      spike.active = true;
      spike.remaining = PARAMS.POWER_SPIKE_LENGTH;
      spike.cleanStreak = 0;
      spike.activations++;
      return {
        active: true,
        remaining: spike.remaining,
        xpMult: 1, // si applica alle prossime 3 card con conto alla rovescia visibile prima di rispondere!
        justActivated: true,
        justEnded: false,
      };
    }
  }
  return { active: false, remaining: 0, xpMult: 1, justActivated: false, justEnded: false };
}

// ============================================================================
// SCAFFOLDING / AIUTI GRADUATI (Extra #3) + #12 SPAZIO CHE SI CHIUDE
// ============================================================================
export function computeCardHint(card, topicInfo, level = 1, rng = Math.random) {
  const isMc = card.type === 'mc' && Array.isArray(card.choices) && card.choices.length >= 3;

  if (level === 1 && isMc) {
    const wrongs = card.choices.map((_, idx) => idx).filter((idx) => idx !== card.answer);
    const eliminateCount = card.choices.length >= 4 ? 2 : 1;
    // mescola i distrattori per sceglierne eliminateCount
    const pool = wrongs.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const eliminated = pool.slice(0, eliminateCount);
    return {
      level: 1,
      kind: 'eliminate',
      eliminated,
      title: 'Chi ha fiutato ' + (eliminateCount === 2 ? '2 risposte sbagliate' : '1 risposta sbagliata'),
      text: 'Restano ' + (card.choices.length - eliminateCount) + ' opzioni: ragiona sulla differenza.',
    };
  }

  // Livello 1 per TF/Open oppure Livello 2 per MC: bussola concettuale dall'obiettivo del topic
  if (level === 1 || (level === 2 && isMc)) {
    const obj = topicInfo?.obiettivo || '';
    const title = topicInfo?.titolo ? 'Bussola · ' + topicInfo.titolo : 'Bussola concettuale';
    const text = obj
      ? obj
      : 'Ricollega la domanda ai concetti base di ' + (card.materia || 'questa materia') + ' (Unità ' + (card.unita || '?') + ').';
    return { level, kind: 'compass', title, text };
  }

  // Livello 2 per Open / TF: prima frase chiave della spiegazione (senza svelare tutto)
  const raw = (card.explain || card.answer || '').trim();
  const firstSentence = raw.split(/(?<=[.!?])\s+/)[0] || raw.slice(0, 120);
  const clipped = firstSentence.length > 140 ? firstSentence.slice(0, 137) + '…' : firstSentence;
  return {
    level: 2,
    kind: 'cue',
    title: 'Spunto chiave',
    text: clipped || 'Pensa al meccanismo principale e prova a spiegarlo a voce alta.',
  };
}

// ============================================================================
// #09 PERICOLO TELEGRAFATO (Telegraphing)
// ============================================================================
export function getCardTelegraph(card, fsrs, sessionFails = 0) {
  const cues = [];
  if (sessionFails > 0) {
    cues.push({
      kind: 'comeback',
      icon: '🔄',
      label: 'Rimonta · tentativo ' + (sessionFails + 1) + '/3',
    });
  }
  if (isExamCard(card)) {
    cues.push({ kind: 'exam', icon: '🎯', label: "Prova d'esame" });
  }
  if (fsrs && (fsrs.lapses >= 2 || fsrs.d >= 7.5)) {
    cues.push({
      kind: 'tough',
      icon: '⚠️',
      label: fsrs.lapses >= 2 ? 'Card ostica (' + fsrs.lapses + ' errori)' : 'Card impegnativa',
    });
  }
  return cues;
}

// ============================================================================
// #02 PREMI LA FORTUNA (Push your luck) + #08 UNA RISORSA DUE USI (Gettoni)
// ============================================================================
export function createPushLuck() {
  return {
    banked: 0,
    pending: 0,
    step: 0,
    streak: 0,
    maxCashoutStreak: 0,
    cashouts: 0,
    busted: 0,
    shieldsSaved: 0,
  };
}

export function pushLuckMult(step) {
  const arr = PARAMS.PUSH_LUCK_MULTS;
  return arr[Math.min(Math.max(0, step), arr.length - 1)];
}

export function pushLuckAnswer(pl, { correct, basePts = 100, shielded = false }) {
  if (correct) {
    const mult = pushLuckMult(pl.step);
    const gained = Math.round(basePts * mult);
    pl.pending += gained;
    pl.step++;
    pl.streak++;
    return {
      outcome: 'grow',
      mult,
      nextMult: pushLuckMult(pl.step),
      gained,
      pending: pl.pending,
      banked: pl.banked,
    };
  }
  const lostPending = pl.pending;
  let saved = 0;
  if (shielded && lostPending > 0) {
    saved = Math.round(lostPending * PARAMS.SHIELD_BANK_RATIO);
    pl.banked += saved;
    pl.shieldsSaved++;
  }
  pl.pending = 0;
  pl.step = 0;
  pl.streak = 0;
  pl.busted++;
  return {
    outcome: saved > 0 ? 'shielded' : 'bust',
    lost: lostPending - saved,
    saved,
    pending: 0,
    banked: pl.banked,
  };
}

export function pushLuckCashOut(pl) {
  const cashed = pl.pending;
  const streak = pl.streak;
  if (cashed > 0) {
    pl.banked += cashed;
    pl.cashouts++;
    pl.maxCashoutStreak = Math.max(pl.maxCashoutStreak, streak);
  }
  pl.pending = 0;
  pl.step = 0;
  pl.streak = 0;
  return { cashed, streak, banked: pl.banked };
}

export function createTokens(total = PARAMS.TOKENS_START) {
  return { total, remaining: total, used5050: 0, usedShield: 0, shieldArmed: false };
}

export function spendToken(tokens, action) {
  if (!tokens || tokens.remaining <= 0) return { ok: false, reason: 'no_tokens', remaining: 0 };
  if (action === 'shield') {
    if (tokens.shieldArmed) return { ok: false, reason: 'already_armed', remaining: tokens.remaining };
    tokens.remaining--;
    tokens.usedShield++;
    tokens.shieldArmed = true;
    return { ok: true, action: 'shield', remaining: tokens.remaining };
  }
  if (action === '5050') {
    tokens.remaining--;
    tokens.used5050++;
    return { ok: true, action: '5050', remaining: tokens.remaining };
  }
  return { ok: false, reason: 'unknown_action', remaining: tokens.remaining };
}

export function tokenUnusedBonus(tokens) {
  return Math.max(0, tokens?.remaining || 0) * PARAMS.TOKEN_UNUSED_BONUS;
}

// ============================================================================
// #16 GAREGGIA CON TE STESSO (Personal Best / Ghost)
// ============================================================================
export function challengeModeKey({ mode = 'classic', materia = '', relaxed = false }) {
  return [mode, materia || 'all', relaxed ? 'relaxed' : 'timed'].join(':');
}

export function compareGhost(current, best) {
  if (!best || !best.total) {
    return { hasBest: false, beatScore: true, scoreDiff: current.score, accDiff: 0 };
  }
  const curAcc = current.total ? Math.round((current.correct / current.total) * 100) : 0;
  const bestAcc = best.total ? Math.round((best.correct / best.total) * 100) : 0;
  return {
    hasBest: true,
    beatScore: current.score > best.score,
    scoreDiff: current.score - best.score,
    curAcc,
    bestAcc,
    accDiff: curAcc - bestAcc,
    bestScore: best.score,
    bestCombo: best.bestCombo || 0,
    tokensDiff: (current.tokensUsed || 0) - (best.tokensUsed || 0),
  };
}

// ============================================================================
// #13 CI SEI QUASI + #19 STRUMENTI CHE APRONO IL MONDO + KPI COMPETENZA REALE
// ============================================================================
export function computeCompetenceMap(state, allCards, topics = []) {
  const unitTitleByKey = {};
  for (const t of topics) {
    const k = t.materiaKey + '-u' + t.unita;
    if (!unitTitleByKey[k] && t.unitaTitolo) unitTitleByKey[k] = t.unitaTitolo;
  }

  const byKey = {};
  for (const c of allCards) {
    const k = c.materia + '-u' + c.unita;
    const u = (byKey[k] ||= {
      key: k,
      materia: c.materia,
      unita: c.unita,
      titolo: unitTitleByKey[k] || ('Unità ' + c.unita),
      total: 0,
      seen: 0,
      consolidated: 0,
      mastered: 0,
      examCount: 0,
      weakCount: 0,
    });
    u.total++;
    if (isExamCard(c)) u.examCount++;
    const st = state?.cards?.[c.id];
    const lvl = cardLevel(st);
    if (lvl >= 1) u.seen++;
    if (lvl >= 2) u.consolidated++;
    if (lvl >= 3) u.mastered++;
    if (isWeakCard(st)) u.weakCount++;
  }

  const bossClearedSet = new Set(state?.challenge?.bossUnitsCleared || []);
  const units = Object.values(byKey).map((u) => {
    const pctSeen = u.total ? Math.round((u.seen / u.total) * 100) : 0;
    const pctConsolidated = u.total ? Math.round((u.consolidated / u.total) * 100) : 0;
    const pctMastered = u.total ? Math.round((u.mastered / u.total) * 100) : 0;

    let stage = 'nuova', stageLabel = 'Da iniziare';
    if (u.total > 0 && u.mastered === u.total) { stage = 'padroneggiata'; stageLabel = 'Padroneggiata'; }
    else if (pctMastered >= 60 || pctConsolidated >= 70) { stage = 'solida'; stageLabel = 'Solida'; }
    else if (pctSeen >= 50) { stage = 'in-corso'; stageLabel = 'In corso'; }
    else if (u.seen > 0) { stage = 'esplorazione'; stageLabel = 'In esplorazione'; }

    const bossNeedSeen = Math.ceil(u.total * PARAMS.BOSS_UNLOCK_SEEN_RATIO);
    const bossUnlocked = u.examCount >= PARAMS.BOSS_MIN_EXAM_CARDS && u.seen >= bossNeedSeen;
    const bossCleared = bossClearedSet.has(u.key);

    return {
      ...u,
      pctSeen,
      pctConsolidated,
      pctMastered,
      stage,
      stageLabel,
      bossNeedSeen,
      bossMissingSeen: Math.max(0, bossNeedSeen - u.seen),
      bossUnlocked,
      bossCleared,
      toMaster: Math.max(0, u.total - u.mastered),
    };
  });

  units.sort((a, b) => a.materia.localeCompare(b.materia) || a.unita - b.unita);
  return units;
}

// #13 Ci sei quasi: trova le 1-2 unità oggettivamente più vicine a un traguardo reale.
export function findNearMissUnits(units) {
  const candidates = [];
  for (const u of units) {
    if (u.total === 0) continue;
    // Caso A: vicinissima a "Padroneggiata" (almeno 70% e <= 6 card mancanti)
    if (u.toMaster > 0 && u.toMaster <= 6 && u.pctMastered >= 70) {
      candidates.push({
        unit: u,
        priority: 100 - u.toMaster,
        kind: 'mastery',
        msg: 'Mancano solo ' + u.toMaster + (u.toMaster === 1 ? ' card' : ' card') + ' per padroneggiarla!',
        pct: u.pctMastered,
      });
      continue;
    }
    // Caso B: vicinissima a sbloccare la Prova d'Esame d'Unità (<= 5 card da vedere)
    if (!u.bossUnlocked && u.examCount >= PARAMS.BOSS_MIN_EXAM_CARDS && u.seen > 0 && u.bossMissingSeen <= 5) {
      candidates.push({
        unit: u,
        priority: 80 - u.bossMissingSeen,
        kind: 'boss_unlock',
        msg: 'Ancora ' + u.bossMissingSeen + ' card da vedere per sbloccare la Prova d\'Esame!',
        pct: Math.round((u.seen / u.bossNeedSeen) * 100),
      });
      continue;
    }
    // Caso C: Prova d'Esame d'Unità già sbloccata ma non ancora superata!
    if (u.bossUnlocked && !u.bossCleared) {
      candidates.push({
        unit: u,
        priority: 70 + Math.round(u.pctMastered / 5),
        kind: 'boss_ready',
        msg: "Prova d'Esame dell'unità sbloccata: metti alla prova ciò che sai!",
        pct: u.pctSeen,
      });
    }
  }
  candidates.sort((a, b) => b.priority - a.priority);
  return candidates.slice(0, 2);
}

// KPI competenza reale (Playbook p. 27): accuratezza ultimi 7 giorni + trend + rimonte.
export function computeRealCompetenceKPI(state, today = localDay()) {
  const shiftDay = (base, delta) => {
    const d = new Date(base + 'T12:00:00');
    d.setDate(d.getDate() + delta);
    return localDay(d);
  };
  const sumWindow = (fromOffset, toOffset) => {
    let reviews = 0, correct = 0, cleanFirst = 0, hints = 0, comebacks = 0;
    for (let i = fromOffset; i <= toOffset; i++) {
      const e = state?.days?.[shiftDay(today, i)];
      if (!e) continue;
      reviews += e.reviews || 0;
      correct += e.correct || 0;
      cleanFirst += e.cleanFirst || 0;
      hints += e.hints || 0;
      comebacks += e.comebacks || 0;
    }
    return { reviews, correct, cleanFirst, hints, comebacks };
  };

  const cur = sumWindow(-6, 0);
  const prev = sumWindow(-13, -7);
  const acc7 = cur.reviews ? Math.round((cur.correct / cur.reviews) * 100) : null;
  const prevAcc7 = prev.reviews ? Math.round((prev.correct / prev.reviews) * 100) : null;
  const cleanAcc7 = cur.reviews && cur.cleanFirst > 0
    ? Math.round((cur.cleanFirst / cur.reviews) * 100)
    : acc7;

  return {
    reviews7: cur.reviews,
    acc7,
    cleanAcc7,
    trendAcc: acc7 != null && prevAcc7 != null ? acc7 - prevAcc7 : null,
    hints7: cur.hints,
    comebacksTotal: (state?.stats?.comebacks || 0),
    comebacks7: cur.comebacks,
  };
}

// ============================================================================
// #15 RICOMPENSA A SORPRESA (Optional Surprise — Baule di Buggy)
// 3 mini-sfide facoltative da 3 card a fine sessione. Nessuna penalità se saltate.
// ============================================================================
export function buildBonusChoices(allCards, state, rng = Math.random) {
  const pickRand = (arr, n) => {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, n);
  };

  // 1) Sorpresa d'esame: 3 card "prova d'esame" mc/tf
  const examPool = allCards.filter((c) => isExamCard(c) && (c.type === 'mc' || c.type === 'tf'));
  const sorpresa = pickRand(examPool, PARAMS.BONUS_SIZE);

  // 2) Mini-rimonta: fino a 3 card con più errori (o le più difficili)
  const weakPool = allCards
    .filter((c) => (c.type === 'mc' || c.type === 'tf') && isWeakCard(state?.cards?.[c.id]))
    .sort((a, b) => weakScore(state.cards[b.id]) - weakScore(state.cards[a.id]));
  const rimonta = weakPool.length >= 2
    ? weakPool.slice(0, PARAMS.BONUS_SIZE)
    : pickRand(allCards.filter((c) => c.type === 'mc' || c.type === 'tf'), PARAMS.BONUS_SIZE);

  // 3) Trio Sinergia: 1 Chimica + 1 Fisica + 1 Biologia
  const sinergia = [];
  for (const mat of PARAMS.SYNERGY_SUBJECTS) {
    const pool = allCards.filter((c) => c.materia === mat && (c.type === 'mc' || c.type === 'tf'));
    const one = pickRand(pool, 1)[0];
    if (one) sinergia.push(one);
  }

  return [
    {
      id: 'sorpresa',
      icon: '🎁',
      title: '3 Lampo a sorpresa',
      desc: "Tre domande d'esame scelte a caso per mettere alla prova il colpo d'occhio.",
      cards: sorpresa,
    },
    {
      id: 'rimonta',
      icon: '🐾',
      title: weakPool.length >= 2 ? 'Mini-rimonta' : 'Riscaldamento extra',
      desc: weakPool.length >= 2
        ? 'Riprova subito 3 tra le tue card più ostiche senza pressione.'
        : '3 domande rapide per fissare ancora meglio i concetti.',
      cards: rimonta,
    },
    {
      id: 'sinergia',
      icon: '⚡',
      title: 'Trio 3 Materie',
      desc: 'Una di Chimica, una di Fisica e una di Biologia: allenamento cross-materia.',
      cards: sinergia,
    },
  ].filter((x) => x.cards.length > 0);
}
