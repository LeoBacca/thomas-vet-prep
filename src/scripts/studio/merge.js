// MERGE dei progressi: funzioni pure, usate dal sync cloud (sync.js), dall'import e da save() (store.js).
// Regola: mai scegliere un vincitore unico, sempre unione. Niente si perde.
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : 0);
const isoOlder = (x, y) => (!x ? y : !y ? x : (x < y ? x : y)) || null;
const isoNewer = (x, y) => (!x ? y : !y ? x : (x > y ? x : y)) || null;
const prevDay = (day) => new Date(Date.parse(day + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);

// RISORSE (spunte). Unione per topicId; per ogni flag "true vince" (OR): una spunta non si perde MAI.
// Unica eccezione: se `base` (ultimo stato concordato col cloud) dice true e in locale `a` è
// esplicitamente false, Thomas l'ha tolta qui apposta: il cloud non deve rimetterla.
export function mergeRisorse(a, b, base) {
  a = a || {}; b = b || {}; base = base || {};
  const out = {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const fa = a[id] || {}, fb = b[id] || {}, f0 = base[id] || {};
    const flags = {};
    for (const f of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
      flags[f] = f0[f] && fa[f] === false ? false : !!fa[f] || !!fb[f];
    }
    out[id] = flags;
  }
  return out;
}

// Streak ricostruita anche dai giorni FUSI: se un device ha studiato fino a ieri e l'altro solo oggi,
// la streak è una sola e continua (prima vinceva il device più recente e ripartiva da 1).
function mergeStreak(a, b, days) {
  a = a || {}; b = b || {};
  const la = a.lastDay || '', lb = b.lastDay || '';
  const [recent, older] = la >= lb ? [a, b] : [b, a];
  const last = recent.lastDay || null;
  let current = la === lb ? Math.max(num(a.current), num(b.current)) : num(recent.current);
  if (last) {
    let n = 0;
    for (let d = last; d === last || num((days[d] || {}).reviews) > 0; ) {
      n++;
      d = prevDay(d);
      if (d === older.lastDay) current = Math.max(current, n + num(older.current));
    }
    current = Math.max(current, n);
  }
  return { current, longest: Math.max(num(a.longest), num(b.longest), current), lastDay: last };
}

function mergeChallengeBests(a, b) {
  a = a || {}; b = b || {};
  const out = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const ba = a[k], bb = b[k];
    if (!ba) { out[k] = bb; continue; }
    if (!bb) { out[k] = ba; continue; }
    if (num(bb.score) !== num(ba.score)) out[k] = num(bb.score) > num(ba.score) ? bb : ba;
    else if (num(bb.correct) !== num(ba.correct)) out[k] = num(bb.correct) > num(ba.correct) ? bb : ba;
    else out[k] = (bb.date || '') > (ba.date || '') ? bb : ba;
  }
  return out;
}

function mergeChallenge(a, b) {
  a = a || {}; b = b || {};
  return {
    plays: Math.max(num(a.plays), num(b.plays)),
    bestScore: Math.max(num(a.bestScore), num(b.bestScore)),
    bestStreak: Math.max(num(a.bestStreak), num(b.bestStreak)),
    perfect: Math.max(num(a.perfect), num(b.perfect)),
    bests: mergeChallengeBests(a.bests, b.bests),
    pushLuckBestCashout: Math.max(num(a.pushLuckBestCashout), num(b.pushLuckBestCashout)),
    bossUnitsCleared: [...new Set([
      ...(Array.isArray(a.bossUnitsCleared) ? a.bossUnitsCleared : []),
      ...(Array.isArray(b.bossUnitsCleared) ? b.bossUnitsCleared : []),
    ])],
  };
}

function mergeStats(a, b) {
  a = a || {}; b = b || {};
  return {
    comebacks: Math.max(num(a.comebacks), num(b.comebacks)),
    synergies: Math.max(num(a.synergies), num(b.synergies)),
    cleanSessions: Math.max(num(a.cleanSessions), num(b.cleanSessions)),
    hintsUsed: Math.max(num(a.hintsUsed), num(b.hintsUsed)),
    bonusCompleted: Math.max(num(a.bonusCompleted), num(b.bonusCompleted)),
    powerSpikes: Math.max(num(a.powerSpikes), num(b.powerSpikes)),
  };
}

// Per ogni card: tieni l'entry col ripasso più recente (fallback: più ripassi).
function mergeCards(a, b) {
  const out = { ...(a || {}) };
  for (const [id, cb] of Object.entries(b || {})) {
    const ca = out[id];
    if (!ca) { out[id] = cb; continue; }
    if (!cb) continue;
    const la = ca.last || '', lb = cb.last || '';
    if (la !== lb) out[id] = lb > la ? cb : ca;
    else out[id] = num(cb.reps) > num(ca.reps) ? cb : ca;
  }
  return out;
}

// Per ogni giorno: max campo-per-campo (conservativo, niente gonfiaggi).
function mergeDays(a, b) {
  a = a || {}; b = b || {};
  const out = {};
  for (const day of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const da = a[day] || {}, db = b[day] || {};
    const entry = {
      reviews: Math.max(num(da.reviews), num(db.reviews)),
      correct: Math.max(num(da.correct), num(db.correct)),
      xp: Math.max(num(da.xp), num(db.xp)),
      newCards: Math.max(num(da.newCards), num(db.newCards)),
    };
    for (const k of ['cleanFirst', 'hints', 'comebacks']) {
      const v = Math.max(num(da[k]), num(db[k]));
      if (v > 0) entry[k] = v;
    }
    out[day] = entry;
  }
  return out;
}

// Medaglie: unione; a parità di id tieni il timestamp più vecchio (prima conquista).
function mergeAch(a, b) {
  const out = { ...(a || {}) };
  for (const [id, ts] of Object.entries(b || {})) out[id] = isoOlder(out[id], ts);
  return out;
}

const isFresh = (s) => !num(s.reviewsTotal) && !num(s.xp) && !Object.keys(s.cards || {}).length;

export function mergeStudio(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  // Un device appena aperto (zero progressi) non è mai "il più recente", anche se ha salvato adesso.
  const aNewer = isFresh(a) !== isFresh(b) ? isFresh(b) : (a.updatedAt || '') >= (b.updatedAt || '');
  const [newer, older] = aNewer ? [a, b] : [b, a];
  // Impostazioni: vince chi le ha CAMBIATE per ultimo (settings.at); senza data, il lato più recente.
  const sa = (a.settings || {}).at || '', sb = (b.settings || {}).at || '';
  const [setWin, setLose] = sa === sb ? [newer, older] : sa > sb ? [a, b] : [b, a];
  const days = mergeDays(a.days, b.days);
  return {
    ...older, ...newer, // eventuali campi futuri non vengono buttati
    v: Math.max(num(a.v), num(b.v)) || 1,
    cards: mergeCards(a.cards, b.cards),
    xp: Math.max(num(a.xp), num(b.xp)),
    reviewsTotal: Math.max(num(a.reviewsTotal), num(b.reviewsTotal)),
    correctTotal: Math.max(num(a.correctTotal), num(b.correctTotal)),
    combo: {
      current: num((newer.combo || {}).current),
      best: Math.max(num((a.combo || {}).best), num((b.combo || {}).best)),
    },
    streak: mergeStreak(a.streak, b.streak, days),
    days,
    settings: { ...(setLose.settings || {}), ...(setWin.settings || {}) },
    achievements: mergeAch(a.achievements, b.achievements),
    challenge: mergeChallenge(a.challenge, b.challenge),
    stats: mergeStats(a.stats, b.stats),
    createdAt: isoOlder(a.createdAt, b.createdAt),
    updatedAt: isoNewer(a.updatedAt, b.updatedAt),
  };
}
