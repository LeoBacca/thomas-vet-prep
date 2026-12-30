// Definizioni delle medaglie. Ogni check(ctx) -> bool.
// ctx = { state, mastery, event }
//   state   = stato Studio (xp, streak, reviewsTotal, combo, challenge, days, settings...)
//   mastery = { masteredTopics, masteredUnits[], masteredMaterie[] }
//   event   = { type:'review'|'challenge'|'load', hour, correct, comboNow, comeback,
//               challengePerfect, todayReviews }
// Le medaglie "evento" (orari, comeback, imbattuto) scattano solo nel momento giusto.

export const ACHIEVEMENTS = [
  // 🔥 Streak
  { id: 'spark', tier: 'bronzo', icon: '🔥', name: 'Prima scintilla',   desc: 'Studia per 1 giorno.',              cat: 'Streak',     check: c => c.state.streak.current >= 1 },
  { id: 'onfire', tier: 'argento', icon: '🔥', name: 'In carreggiata',     desc: 'Streak di 3 giorni.',               cat: 'Streak',     check: c => c.state.streak.current >= 3 },
  { id: 'ironweek', tier: 'oro', icon: '🛡️', name: 'Settimana di ferro', desc: 'Streak di 7 giorni.',               cat: 'Streak',     check: c => c.state.streak.current >= 7 },
  { id: 'unstoppable', tier: 'platino', icon: '🚀', name: 'Inarrestabile',      desc: 'Streak di 30 giorni.',              cat: 'Streak',     check: c => c.state.streak.current >= 30 },
  { id: 'legend', tier: 'diamante', icon: '👑', name: 'Leggenda',           desc: 'Streak di 100 giorni.',             cat: 'Streak',     check: c => c.state.streak.current >= 100 },

  // 📚 Volume
  { id: 'firststeps', tier: 'bronzo', icon: '👣', name: 'Primi passi',        desc: '10 ripassi totali.',                cat: 'Volume',     check: c => c.state.reviewsTotal >= 10 },
  { id: 'student', tier: 'argento', icon: '📚', name: 'Studente modello',   desc: '100 ripassi totali.',               cat: 'Volume',     check: c => c.state.reviewsTotal >= 100 },
  { id: 'bookworm', tier: 'oro', icon: '🐛', name: 'Topo da biblioteca', desc: '500 ripassi totali.',               cat: 'Volume',     check: c => c.state.reviewsTotal >= 500 },
  { id: 'machine', tier: 'platino', icon: '⚙️', name: 'Macchina da ripasso',desc: '2000 ripassi totali.',              cat: 'Volume',     check: c => c.state.reviewsTotal >= 2000 },

  // 🎯 Accuratezza
  { id: 'sharpshooter', tier: 'argento', icon: '🎯', name: 'Cecchino',           desc: '20 risposte giuste di fila.',       cat: 'Accuratezza',check: c => c.state.combo.best >= 20 },
  { id: 'ironmem', tier: 'platino', icon: '🧠', name: 'Memoria di ferro',   desc: '50 risposte giuste di fila.',       cat: 'Accuratezza',check: c => c.state.combo.best >= 50 },

  // 🏆 Mastery
  { id: 'firstmaster', tier: 'argento', icon: '🏅', name: 'Primo trofeo',       desc: 'Padroneggia 1 argomento.',          cat: 'Mastery',    check: c => c.mastery.masteredTopics >= 1 },
  { id: 'collector', tier: 'oro', icon: '🏆', name: 'Collezionista',      desc: 'Padroneggia 5 argomenti.',          cat: 'Mastery',    check: c => c.mastery.masteredTopics >= 5 },
  { id: 'unitconq', tier: 'oro', icon: '🗺️', name: 'Unità conquistata',  desc: 'Padroneggia tutta un\'unità.',      cat: 'Mastery',    check: c => c.mastery.masteredUnits.length >= 1 },
  { id: 'materiadom', tier: 'platino', icon: '👑', name: 'Materia dominata',   desc: 'Padroneggia tutta una materia.',    cat: 'Mastery',    check: c => c.mastery.masteredMaterie.length >= 1 },

  // 🦉 Orari
  { id: 'earlybird', tier: 'bronzo', icon: '🌅', name: 'Mattiniero',         desc: 'Studia prima delle 8:00.',          cat: 'Orari',      check: c => c.event.type === 'review' && c.event.hour < 8 },
  { id: 'nightowl', tier: 'argento', icon: '🦉', name: 'Gufo notturno',      desc: 'Studia tra mezzanotte e le 5:00.',  cat: 'Orari',      check: c => c.event.type === 'review' && c.event.hour >= 0 && c.event.hour < 5 },

  // ✅ Obiettivo
  { id: 'goalmet', tier: 'bronzo', icon: '✅', name: 'Obiettivo centrato', desc: 'Raggiungi l\'obiettivo di un giorno.',cat: 'Costanza',  check: c => c.event.todayReviews >= c.state.settings.goalPerDay },
  { id: 'goal7days', tier: 'argento', icon: '📆', name: 'Sette su sette',     desc: 'Centra l\'obiettivo in 7 giorni.',   cat: 'Costanza',  check: c => Object.values(c.state.days).filter(d => d.reviews >= c.state.settings.goalPerDay).length >= 7 },

  // ⚔️ Sfida
  { id: 'challenger', tier: 'bronzo', icon: '⚔️', name: 'Sfidante',           desc: 'Gioca la tua prima Sfida.',         cat: 'Sfida',      check: c => c.state.challenge.plays >= 1 },
  { id: 'gladiator', tier: 'oro', icon: '🏟️', name: 'Gladiatore',         desc: 'Gioca 10 Sfide.',                   cat: 'Sfida',      check: c => c.state.challenge.plays >= 10 },
  { id: 'flawless', tier: 'oro', icon: '💎', name: 'Imbattuto',          desc: 'Chiudi una Sfida senza errori.',    cat: 'Sfida',      check: c => c.state.challenge.perfect >= 1 },

  // 🐦‍🔥 Comeback
  { id: 'phoenix', tier: 'argento', icon: '🐦‍🔥', name: 'Fenice',            desc: 'Torna a studiare dopo aver perso una streak.', cat: 'Comeback', check: c => c.event.comeback === true },

  // 🎯 Tattica (3 medaglie)
  { id: 'rimonta', tier: 'argento', icon: '🔄', name: 'Testa dura',         desc: 'Recupera 5 card sbagliate con la Rimonta.',        cat: 'Tattica',  check: c => (c.state.stats?.comebacks || 0) >= 5 },
  { id: 'sinergia', tier: 'oro', icon: '⚡', name: 'Sinergia totale',       desc: 'Infila Chimica, Fisica e Biologia nella stessa combo.', cat: 'Tattica', check: c => (c.state.stats?.synergies || 0) >= 1 },
  { id: 'nervisaldi', tier: 'oro', icon: '💰', name: 'Nervi saldi',         desc: 'Incassa una serie da 4+ in Raddoppia o Incassa.',  cat: 'Tattica',  check: c => (c.state.challenge?.pushLuckBestCashout || 0) >= 4 },

  // 🧠 Maestria (3 medaglie)
  { id: 'senzaaiuti', tier: 'argento', icon: '🧠', name: 'Senza rete',      desc: 'Chiudi una sessione di 10+ card senza indizi.',    cat: 'Maestria', check: c => (c.state.stats?.cleanSessions || 0) >= 1 },
  { id: 'flusso', tier: 'oro', icon: '🌊', name: 'Nel flusso',              desc: 'Attiva un Picco di potenza con 5 risposte pulite.', cat: 'Maestria', check: c => (c.state.stats?.powerSpikes || 0) >= 1 },
  { id: 'bossunit', tier: 'platino', icon: '🏅', name: "Domatore d'unità",  desc: "Supera una Prova d'Esame d'Unità con almeno l'80%.", cat: 'Maestria', check: c => (c.state.challenge?.bossUnitsCleared?.length || 0) >= 1 },
];

export const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));

// Restituisce gli id delle medaglie appena sbloccate (non già possedute e con check ok).
export function evaluate(ctx) {
  const unlocked = ctx.state.achievements || {};
  return ACHIEVEMENTS.filter(a => !unlocked[a.id] && safeCheck(a, ctx)).map(a => a.id);
}
function safeCheck(a, ctx) {
  try { return !!a.check(ctx); } catch { return false; }
}
