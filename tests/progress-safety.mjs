// Test di sicurezza dei progressi di Thomas.   node tests/progress-safety.mjs
// Node >= 22.15, zero dipendenze. Usa i moduli VERI del sito; di finto ci sono solo browser e Firestore.
// Per provare un'altra copia del codice:  SRC=percorso/src node tests/progress-safety.mjs
import { registerHooks } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.env.SRC ? resolve(process.env.SRC) : join(root, 'src');

// --- ambiente finto: ogni "pagina" ha la sua copia dei moduli, ogni "device" il suo localStorage ---
const FIREBASE = `
  const C = () => globalThis.__cloud;
  const snap = () => ({ exists: () => C().doc != null, data: () => structuredClone(C().doc) });
  const check = (o, p = 'doc') => { if (o === undefined) throw new Error('Unsupported field value: undefined in ' + p);
    if (o && typeof o === 'object') for (const k in o) check(o[k], p + '.' + k); };
  const set = (d) => { if (C().offline) throw new Error('offline'); check(d); C().doc = structuredClone(d); C().writes++; };
  const get = async () => { await C().gate; if (C().offline) throw new Error('offline'); return snap(); };
  export const initializeApp = () => ({}), getAuth = () => ({}), getFirestore = () => ({}), doc = () => ({});
  export const setPersistence = async () => {}, browserLocalPersistence = {};
  export const onAuthStateChanged = (_a, cb) => { C().login = cb({ uid: 'thomas' }); return () => {}; };
  export const getDoc = get, setDoc = async (_r, d) => set(d);
  export const runTransaction = async (_db, fn) => { let w; await fn({ get, set: (_r, d) => { w = d; } }); if (w) set(w); };`;
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('firebase/')) return { url: 'fake:firebase', shortCircuit: true };
    const r = next(spec, ctx);
    const page = /\?page=\d+/.exec(ctx.parentURL || '');
    return page && !r.url.includes('?') ? { ...r, url: r.url + page[0] } : r;
  },
  load(url, ctx, next) {
    if (url === 'fake:firebase') return { format: 'module', source: FIREBASE, shortCircuit: true };
    if (!url.startsWith('file:') || !url.includes('?page=')) return next(url, ctx);
    const text = readFileSync(fileURLToPath(url.split('?')[0]), 'utf8');
    const source = url.includes('.json') ? 'export default ' + text : text.replaceAll('import.meta.env.BASE_URL', "'/thomas-vet-prep/'");
    return { format: 'module', source, shortCircuit: true };
  },
});

const newStorage = (init = {}) => {
  const m = new Map(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) };
};
let pageNo = 0;
async function openPage(storage) {
  const q = '?page=' + ++pageNo, listeners = {};
  const target = { addEventListener: (t, f) => (listeners[t] ||= []).push(f), dispatchEvent: (e) => (listeners[e.type] || []).forEach((f) => f(e)), visibilityState: 'visible' };
  const page = {
    use() { globalThis.localStorage = storage; globalThis.window = target; globalThis.document = target; return page; },
    async leave() { page.use(); target.dispatchEvent({ type: 'pagehide' }); await settle(); },
    async sync() { page.use(); await page.engageSync(); await __cloud.login; await settle(); return page; },
  };
  page.use();
  for (const f of ['store', 'merge', 'sync', 'fsrs', 'cards', 'game']) {
    try { Object.assign(page, await import(pathToFileURL(join(src, 'scripts/studio', f + '.js')).href + q)); }
    catch (e) { if (f !== 'merge') throw e; } // merge.js non esisteva nelle versioni vecchie
  }
  return page;
}
const settle = () => new Promise((r) => setTimeout(r, 15));
const newCloud = (doc = null) => (globalThis.__cloud = { doc, writes: 0, offline: false, gate: null, login: null });
const stored = (st, key = 'prep:studio') => JSON.parse(st.getItem(key));

// --- mini test runner ---
let failed = 0, passed = 0;
const RealDate = Date, realWarn = console.warn;
async function test(name, fn) {
  newCloud(); console.warn = () => {};
  try { await fn(); passed++; console.log('  ok    ' + name); }
  catch (e) { failed++; console.log('  FAIL  ' + name + '\n          ' + String(e.message).split('\n')[0]); }
  finally { globalThis.Date = RealDate; console.warn = realWarn; }
}
const eq = (got, want, what) => { const g = JSON.stringify(got), w = JSON.stringify(want); if (g !== w) throw new Error(`${what}: atteso ${w}, trovato ${g}`); };
const ok = (c, what) => { if (!c) throw new Error(what); };
function setClock(iso) {
  const t = new RealDate(iso).getTime();
  globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(t); } static now() { return t; } };
}

// --- stato vecchio realistico (la forma salvata prima del restyling) ---
const DECKS = ['chimica', 'fisica', 'biologia'];
const readDeck = (m) => JSON.parse(readFileSync(join(root, 'src/data/flashcards', m + '.json'), 'utf8'));
const CARD_IDS = DECKS.flatMap((m) => readDeck(m).map((c) => c.id));
const day = (n) => { const d = new RealDate(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return new RealDate(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const at = (n, h = 18) => { const d = new RealDate(); d.setHours(h, 0, 0, 0); d.setDate(d.getDate() + n); return d.toISOString(); };
function oldStudio() {
  const cards = {};
  CARD_IDS.filter((_, i) => i % 3 === 0).forEach((id, i) => {
    const ivl = [1, 4, 12, 40][i % 4], ago = 1 + (i % 9);
    cards[id] = { s: ivl + 0.37, d: 1 + (i % 9), due: at(ivl - ago), last: at(-ago), reps: 1 + (i % 6), lapses: i % 3, state: i % 11 ? 'review' : 'relearning', ivl };
  });
  const days = {};
  for (let n = 1; n <= 40; n++) if (n !== 13) days[day(-n)] = { reviews: 20 + n, correct: 15 + n, xp: 300 + n, newCards: 9 };
  return {
    v: 1, cards, xp: 13650, reviewsTotal: 1571, correctTotal: 1376, combo: { current: 7, best: 43 },
    streak: { current: 12, longest: 27, lastDay: day(-1) }, days,
    settings: { newPerDay: 12, goalPerDay: 20, desiredRetention: 0.9, targetDate: day(60) },
    achievements: { spark: at(-40), onfire: at(-38), ironweek: at(-34), firststeps: at(-40), student: at(-36), bookworm: at(-20), sharpshooter: at(-30), goalmet: at(-40), goal7days: at(-33), challenger: at(-25), flawless: at(-24), nightowl: at(-12) },
    challenge: { plays: 6, bestScore: 1840, bestStreak: 10, perfect: 1 }, createdAt: at(-41), updatedAt: at(-1),
  };
}
const oldRisorse = () => ({ 'chim-u1-01': { read: true, video: true }, 'fis-u1-02': { read: true }, 'bio-u4-04': { video: true, read: false } });

// Niente può essere andato perso: ogni card uguale o ripassata dopo, medaglie, streak e contatori non inferiori.
function assertNothingLost(before, after, where) {
  for (const [id, c] of Object.entries(before.cards)) {
    const a = after.cards[id];
    ok(a, `${where}: persa la card ${id}`);
    if (a.last === c.last) eq(a, c, `${where}: stato della card ${id}`);
    else ok(a.last > c.last && a.reps >= c.reps, `${where}: la card ${id} è tornata indietro`);
  }
  for (const [id, ts] of Object.entries(before.achievements)) eq(after.achievements[id], ts, `${where}: medaglia ${id}`);
  for (const [d, e] of Object.entries(before.days)) for (const k in e) ok((after.days[d] || {})[k] >= e[k], `${where}: giorno ${d}.${k} diminuito`);
  for (const k of ['xp', 'reviewsTotal', 'correctTotal']) ok(after[k] >= before[k], `${where}: ${k} ${before[k]} -> ${after[k]}`);
  for (const k in before.challenge) ok(after.challenge[k] >= before.challenge[k], `${where}: sfida ${k} diminuita`);
  ok(after.combo.best >= before.combo.best, `${where}: combo record diminuita`);
  ok(after.streak.current >= before.streak.current, `${where}: streak ${before.streak.current} -> ${after.streak.current}`);
  ok(after.streak.longest >= before.streak.longest, `${where}: streak record diminuita`);
  eq(after.settings.targetDate, before.settings.targetDate, `${where}: data obiettivo`);
}
const answer = (p, state, id, grade = 3, now = new Date().toISOString()) => {
  const prev = state.cards[id] || null;
  p.applyReview(state, { cardId: id, grade, isNew: !prev?.reps, now, newCardState: p.review(prev, grade, { now }) }, p.CARDS_META);
  p.save(state);
};
const studied = Object.keys(oldStudio().cards), unseen = CARD_IDS.filter((id) => !studied.includes(id));

console.log('\nProgressi vecchi: load, migrate, merge');
await test('load + save lascia intatto ogni dato', async () => {
  const old = oldStudio(), st = newStorage({ 'prep:studio': old }), p = await openPage(st);
  assertNothingLost(old, p.load(), 'load');
  const s = p.load(); p.evaluatePassive(s, p.CARDS_META); p.save(s);
  assertNothingLost(old, stored(st), 'save');
  eq(stored(st).cards, old.cards, 'card'); eq(stored(st).streak, old.streak, 'streak');
});
await test('un salvataggio incompleto viene completato senza perdere nulla', async () => {
  const { challenge, combo, settings, updatedAt, ...old } = oldStudio(), p = await openPage(newStorage({ 'prep:studio': old })), s = p.load();
  eq(s.cards, old.cards, 'card'); eq(s.achievements, old.achievements, 'medaglie'); eq(s.streak, old.streak, 'streak'); eq(s.challenge.plays, 0, 'default sfida');
});
await test('JSON illeggibile: messo da parte, non distrutto', async () => {
  const st = newStorage({ 'prep:studio': '{"v":1,"xp":13650,"cards":{' }), p = await openPage(st);
  p.save(p.load());
  ok(['prep:studio', 'prep:studio:illeggibile'].some((k) => (st.getItem(k) || '').includes('13650')), 'il testo originale è sparito');
});
await test('merge cloud: device vecchio + cloud, nei due ordini', async () => {
  const old = oldStudio(), p = await openPage(newStorage()), other = oldStudio();
  for (const id of unseen.slice(0, 5)) other.cards[id] = { s: 3, d: 5, due: at(3), last: at(0, 0), reps: 1, lapses: 0, state: 'review', ivl: 3 };
  other.achievements = { phoenix: at(-3) }; delete other.cards[studied[0]];
  for (const m of [p.mergeStudio(old, other), p.mergeStudio(other, old)]) {
    assertNothingLost(old, m, 'merge'); ok(m.achievements.phoenix, 'persa la medaglia del cloud'); ok(m.cards[unseen[4]], 'persa la card del cloud');
  }
  eq(p.mergeRisorse(oldRisorse(), { 'fis-u1-02': { read: false }, x: { read: true } }), { 'chim-u1-01': { read: true, video: true }, 'fis-u1-02': { read: true }, 'bio-u4-04': { video: true, read: false }, x: { read: true } }, 'spunte');
});
await test('streak: PC fino a ieri (12) + telefono solo oggi (1) = 13', async () => {
  const p = await openPage(newStorage()), pc = oldStudio(), tel = p.load();
  answer(p, tel, unseen[0]);
  for (const m of [p.mergeStudio(pc, tel), p.mergeStudio(tel, pc)]) eq([m.streak.current, m.streak.lastDay, m.streak.longest], [13, day(0), 27], 'streak');
});

console.log('\nSync tra dispositivi');
await test('sessione aperta mentre arriva il cloud: la prima risposta non cancella il merge', async () => {
  const old = oldStudio(), st = newStorage(), p = await openPage(st);
  newCloud({ studio: old, risorse: oldRisorse() });
  const s = p.load();            // la pagina Sessione tiene in mano questo oggetto
  await p.sync(); answer(p, s, unseen[0]); await p.leave();
  assertNothingLost(old, stored(st), 'locale'); assertNothingLost(old, __cloud.doc.studio, 'cloud');
  eq(stored(st).reviewsTotal, old.reviewsTotal + 1, 'ripassi totali'); ok(stored(st).cards[unseen[0]], 'persa la risposta appena data');
});
await test('due schede aperte: valgono le risposte di entrambe', async () => {
  const old = oldStudio(), st = newStorage({ 'prep:studio': old }), p = await openPage(st), a = p.load(), b = p.load();
  answer(p, a, unseen[0]); answer(p, b, unseen[1]); answer(p, a, unseen[2]);
  assertNothingLost(old, stored(st), 'schede'); eq(unseen.slice(0, 3).map((id) => !!stored(st).cards[id]), [true, true, true], 'risposte');
  eq([stored(st).reviewsTotal - old.reviewsTotal, stored(st).days[day(0)].reviews, stored(st).streak.current], [3, 3, 13], 'contatori');
});
await test('PC rimasto aperto da ore: uscendo non cancella dal cloud lo studio del telefono', async () => {
  const old = oldStudio(); newCloud({ studio: old, risorse: {} });
  const pc = await (await openPage(newStorage({ 'prep:studio': old }))).sync();
  const tel = await (await openPage(newStorage({ 'prep:studio': old }))).sync();
  tel.use(); const s = tel.load(); answer(tel, s, unseen[0]); await tel.leave();
  ok(__cloud.doc.studio.cards[unseen[0]], 'il telefono non ha salvato');
  await pc.leave(); ok(__cloud.doc.studio.cards[unseen[0]], 'il PC ha cancellato la card del telefono (scheda ferma)');
  pc.use(); answer(pc, pc.load(), unseen[1]); await pc.leave();
  ok(__cloud.doc.studio.cards[unseen[0]] && __cloud.doc.studio.cards[unseen[1]], 'il PC ha cancellato la card del telefono (dopo una risposta)');
});
await test('device nuovo che esce prima che il pull finisca: il cloud resta intatto', async () => {
  const old = oldStudio(); newCloud({ studio: old, risorse: oldRisorse() });
  let open; __cloud.gate = new Promise((r) => { open = r; });
  const p = await openPage(newStorage()); p.save(p.load()); await p.engageSync(); await p.leave();
  const mid = structuredClone(__cloud.doc); open(); await __cloud.login; await settle();
  assertNothingLost(old, mid.studio, 'cloud durante il pull'); assertNothingLost(old, __cloud.doc.studio, 'cloud');
});
await test('device nuovo: la dashboard salva i default ma non azzera la data obiettivo', async () => {
  const old = oldStudio(); newCloud({ studio: old, risorse: {} });
  const st = newStorage(), p = await openPage(st); p.save(p.load()); await p.sync();
  assertNothingLost(old, stored(st), 'locale'); assertNothingLost(old, __cloud.doc.studio, 'cloud');
});
await test('data obiettivo cambiata sul PC: aprire e studiare sul telefono non la riporta indietro', async () => {
  const old = oldStudio(); newCloud({ studio: old, risorse: {} });
  const telSt = newStorage({ 'prep:studio': old }), pc = await (await openPage(newStorage({ 'prep:studio': old }))).sync();
  pc.use(); const s = pc.load(); s.settings.targetDate = day(30); pc.save(s); await pc.leave(); await settle();
  const tel = await openPage(telSt); answer(tel, tel.load(), unseen[0]); await tel.sync();
  eq(stored(telSt).settings.targetDate, day(30), 'telefono'); eq(__cloud.doc.studio.settings.targetDate, day(30), 'cloud');
});
await test('cloud con studio vuoto: il primo sync non si blocca su undefined', async () => {
  newCloud({ studio: {}, risorse: {} }); const st = newStorage({ 'prep:progress': oldRisorse() }), p = await openPage(st); await p.sync();
  eq(__cloud.doc.risorse, oldRisorse(), 'spunte nel cloud');
});
await test('spunte: unione tra device, e una spunta tolta resta tolta', async () => {
  newCloud({ studio: oldStudio(), risorse: { 'chim-u2-01': { read: true } } });
  const st = newStorage({ 'prep:progress': oldRisorse() }), p = await (await openPage(st)).sync();
  eq(stored(st, 'prep:progress'), { ...oldRisorse(), 'chim-u2-01': { read: true } }, 'unione');
  const r = stored(st, 'prep:progress'); r['chim-u2-01'].read = false; st.setItem('prep:progress', JSON.stringify(r)); p.pushSoon(); await p.leave();
  await (await openPage(st)).sync(); eq(stored(st, 'prep:progress')['chim-u2-01'].read, false, 'spunta tolta');
});
await test('Azzera (voluto) azzera anche il cloud e resta azzerato', async () => {
  newCloud({ studio: oldStudio(), risorse: oldRisorse() }); const st = newStorage(), p = await (await openPage(st)).sync();
  p.reset(); await p.leave(); await (await openPage(st)).sync();
  eq([stored(st).xp, Object.keys(__cloud.doc.studio.cards).length], [0, 0], 'studio'); eq(__cloud.doc.risorse, oldRisorse(), 'le spunte non si toccano');
});

console.log('\nEsporta / Importa');
await test('esporta e importa su un device vuoto: tutto torna, spunte comprese', async () => {
  const old = oldStudio(), p = await openPage(newStorage({ 'prep:studio': old, 'prep:progress': oldRisorse() })), text = p.exportJSON();
  const st = newStorage(), q = await openPage(st); q.importJSON(text);
  assertNothingLost(old, stored(st), 'import'); eq(stored(st, 'prep:progress'), oldRisorse(), 'spunte');
});
await test('importare un backup vecchio non cancella ciò che è venuto dopo', async () => {
  const old = oldStudio(), st = newStorage({ 'prep:studio': old }), p = await openPage(st), text = p.exportJSON();
  answer(p, p.load(), unseen[0]); p.importJSON(text);
  assertNothingLost(old, stored(st), 'import'); ok(stored(st).cards[unseen[0]], 'persa la card studiata dopo il backup');
});
await test('un file che non è un backup viene rifiutato', async () => {
  for (const text of ['{"name":"altro"}', '[]', '5', 'null', '{"cards":[]}']) {
    const old = oldStudio(), st = newStorage({ 'prep:studio': old }), p = await openPage(st);
    let threw = false; try { p.importJSON(text); } catch { threw = true; }
    assertNothingLost(old, stored(st), 'import di ' + text); ok(threw, 'accettato: ' + text);
  }
});

console.log('\nRipassi, card nuove, streak');
await test('ripassata alle 21 con "domani": dovuta già domani mattina, non stasera', async () => {
  const p = await openPage(newStorage()), c = p.review(null, 1, { now: new Date(2026, 8, 10, 21).toISOString() });
  eq([p.isDue(c, new Date(2026, 8, 10, 23).toISOString()), p.isDue(c, new Date(2026, 8, 11, 8).toISOString())], [false, true], 'stasera/domattina');
});
await test('"Di nuovo" su una card matura torna domani', async () => {
  const p = await openPage(newStorage()), c = p.review({ s: 60, d: 5, last: at(-60), due: at(0), reps: 6, lapses: 0, state: 'review', ivl: 60 }, 1, {});
  eq([c.ivl, c.lapses, c.reps], [1, 1, 7], 'intervallo, lapse, ripassi');
});
await test('card nuove: rispettando la quota si finisce entro la data obiettivo', async () => {
  const st = newStorage(), p = await openPage(st), first = 5; let s = p.load(), n = 0;
  const target = new RealDate(2026, 8, 10 + first, 12);
  for (let d = 0; d < first; d++) {
    setClock(new RealDate(2026, 8, 10 + d, 10)); s.settings.targetDate = p.localDay(target);
    for (let q; (q = p.buildQueue(s).filter((c) => !s.cards[c.id])).length; ) for (const c of q.slice(0, 40)) {
      s.cards[c.id] = { reps: 1, due: '2099-01-01T00:00:00.000Z', last: new Date().toISOString() };
      (s.days[p.localDay()] ||= { reviews: 1, newCards: 0 }).newCards++; n++;
    }
  }
  eq([n, p.newCardsRemaining(s)], [CARD_IDS.length, 0], 'introdotte, rimaste');
  setClock(target); s.settings.targetDate = '2026-12-01';
  eq(p.recommendedNewPerDay(s).perDay, 0, 'quota del giorno dopo, a mazzo finito');
});
await test('mix delle card nuove: proporzionale tra le materie, senza doppioni', async () => {
  const p = await openPage(newStorage()), mix = p.pickNewMix(p.ALL_CARDS, 30), n = (m, l) => l.filter((c) => c.materia === m).length;
  eq([mix.length, new Set(mix.map((c) => c.id)).size], [30, 30], 'numero');
  for (const m of DECKS) ok(Math.abs(n(m, mix) - 30 * n(m, p.ALL_CARDS) / p.ALL_CARDS.length) < 1, 'quota di ' + m);
});
await test('streak: cresce, non raddoppia nello stesso giorno, si mostra 0 se scaduta', async () => {
  const p = await openPage(newStorage()), s = p.load();
  answer(p, s, unseen[0], 3, at(-2)); answer(p, s, unseen[1], 3, at(-1)); answer(p, s, unseen[2], 3, at(-1));
  eq(s.streak.current, 2, 'streak'); ok(p.currentStreak, 'currentStreak manca');
  eq([p.currentStreak(s), p.currentStreak(s, day(1)), s.streak.current], [2, 0, 2], 'mostrata oggi, dopo un giorno saltato, salvata');
});

console.log('\nId delle card');
await test('gli id in src/data/flashcards sono identici a origin/main', async () => {
  for (const m of DECKS) {
    const main = JSON.parse(execFileSync('git', ['show', `origin/main:src/data/flashcards/${m}.json`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 })).map((c) => c.id);
    const here = readDeck(m).map((c) => c.id), H = new Set(here), M = new Set(main);
    eq([main.filter((i) => !H.has(i)), here.filter((i) => !M.has(i)), here.length], [[], [], main.length], m + ' (mancanti, in più, totale)');
    eq(H.size, here.length, m + ': id doppi');
  }
  console.log(`        ${CARD_IDS.length} id controllati`);
});

console.log(`\n${failed ? 'FALLITO' : 'OK'}: ${passed} passati, ${failed} falliti\n`);
process.exit(failed ? 1 : 0);
