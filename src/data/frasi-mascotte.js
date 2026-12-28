// Frasi e gag delle mascotte. Tono: pirata/One Piece + gergo del gruppo di Leo, senza freni.
// Regola d'oro: max 2 gerghi/meme per frase (niente melting pot).
// - gagSingole / gagStrisce: le gag del gruppo, scritte alla lettera. Le mostrano
//   <Fumetto /> (lato server) e scripts/fumetti.js (lato client). Finiscono anche
//   negli elenchi qui sotto, così ogni testo si scrive una volta sola.
// - ahMo("...") : schema "Ah mo + qualsiasi cosa", sincero sulle risposte giuste, sarcastico sugli errori.
// - buggyMotivazionali: Buggy accoglie Thomas in dashboard (incoraggiante/goliardico).
// - gagStoriche: le frasi storiche di Buggy che escono anche nei fumetti a comparsa.
// - cani[].frasi: ogni cane ha la SUA voce, dette sull'errore (per lo più incoraggianti,
//   con qualche roast simpatico su Thomas tirando dentro il cast).

// Chi parla nei fumetti.
export const personaggi = {
  buggy:  { nome: "Buggy",        img: "buggy-bubble.png" },
  border: { nome: "Border collie", img: "dog-border.png" },
  chi:    { nome: "Chihuahua",    img: "dog-chi.png" },
  koni:   { nome: "Koni",         img: "dog-koni.png" },
};

// Espressione dei cani per momento: file dog-<nome>-<faccia>.png. Dove manca, faccia normale.
const FESTA = { border: "happy", chi: "happy", koni: "happy" };
export const facce = {
  giusta: FESTA, combo: FESTA, medaglia: FESTA, vittoria: FESTA, perfetto: FESTA,
  sbagliata: { border: "facepalm", chi: "shock", koni: "sad" },
  sconfitta: { border: "sad", chi: "angry", koni: "sad" },
  pausa: { koni: "sleep" },
  dashboard: { koni: "hungry" },
};

// Schema "Ah mo + qualsiasi cosa". Es. ahMo("ne hai prese 5 di fila").
export const ahMo = (cosa) => `Ah mo ${cosa}`;

// quando: dashboard | pausa | giusta | sbagliata | medaglia | vittoria | perfetto | sconfitta
// urlo: true = balloon a esplosione (solo testi cortissimi).
// faccia: espressione fissa del cane, vince su quella del momento.
// Senza "quando" = la chiama solo reazione() qui sotto, in un punto preciso.
export const gagSingole = [
  // festa
  { chi: "buggy",  testo: "AURA", urlo: true, quando: ["giusta", "medaglia", "vittoria", "perfetto"] },
  { chi: "buggy",  testo: "BOOOUM BOOUM BOOUM", urlo: true, quando: ["giusta", "medaglia", "vittoria", "perfetto"] },
  { chi: "buggy",  testo: "E la prof di onlyfa*s BOOOUM BOOUM BOOUM", quando: ["giusta", "medaglia", "vittoria"] },
  { chi: "buggy",  testo: "Baciamo la maglia", quando: ["medaglia", "vittoria", "perfetto"] },
  // sfottò in qualsiasi momento
  { chi: "buggy",  testo: "Rocks è la tua vita", quando: ["dashboard", "pausa"] },
  { chi: "koni",   testo: "Gunko è la tua vita", quando: ["dashboard", "pausa"] },
  { chi: "border", testo: "La cellula la cellula la cellula", faccia: "genius", quando: ["dashboard", "pausa", "giusta", "sbagliata"] },
  // errori, in crescendo
  { chi: "chi",    testo: "Iphone DIUO", quando: ["sbagliata"] },
  { chi: "border", testo: "Ma tu stai Tutto T", quando: ["sbagliata"] },
  { chi: "koni",   testo: "Ma tu sei proprio mr T", quando: [] },
  { chi: "buggy",  testo: "MA allora tu sei proprio mr T", quando: [] },
  { chi: "chi",    testo: "Ma falla finished", faccia: "angry", quando: ["sconfitta"] },
  // Thomas si gasa troppo: lo sgonfiamo
  { chi: "koni",   testo: "Ma chi è marlon oh?", quando: [] },
  { chi: "border", testo: "Ma chi sei marlon oh?", quando: [] },
  { chi: "chi",    testo: "Marlon? Stai all'apped !!", faccia: "angry", quando: [] },

  { chi: "buggy",  testo: ahMo("hai fatto tutto giusto"), quando: ["giusta", "perfetto"] },
  { chi: "border", testo: ahMo("l'hai presa al volo"), quando: ["giusta"] },
  { chi: "chi",    testo: ahMo("chi ti ferma più"), quando: ["giusta", "vittoria"] },
  { chi: "koni",   testo: ahMo("rispondi pure a occhi chiusi"), quando: ["giusta"] },
  { chi: "border", testo: ahMo("questa non la sbagli più"), quando: ["giusta"] },
  { chi: "koni",   testo: ahMo("la spieghi tu a me"), quando: ["giusta"] },
  { chi: "buggy",  testo: ahMo("la ciurma vuole l'autografo"), quando: ["medaglia", "vittoria", "perfetto"] },
  { chi: "buggy",  testo: ahMo("il cronometro ha paura di te"), quando: ["vittoria"] },
  { chi: "border", testo: ahMo("il camice te lo stiro io"), quando: ["vittoria", "perfetto"] },
  { chi: "chi",    testo: ahMo("mi devi due crocchette"), quando: ["vittoria"] },
  { chi: "koni",   testo: ahMo("ci facciamo un pisolino da campioni"), quando: ["vittoria"] },

  { chi: "border", testo: ahMo("hai sbagliato pure questa"), quando: ["sbagliata"] },
  { chi: "chi",    testo: ahMo("le spari proprio a caso"), quando: ["sbagliata"] },
  { chi: "koni",   testo: ahMo("mi tocca svegliarmi per spiegartela"), quando: ["sbagliata"] },
  { chi: "buggy",  testo: ahMo("la sapeva pure il mio naso"), quando: ["sbagliata"] },
  { chi: "chi",    testo: ahMo("chi glielo dice alla ciurma"), quando: ["sconfitta"] },
  { chi: "border", testo: ahMo("lavi tu il ponte della nave"), quando: ["sconfitta"] },
  { chi: "koni",   testo: ahMo("la rivincita la fai dopo il pisolino"), quando: ["sconfitta"] },
];

// Strisce a vignette. id = nome da passare a <Fumetto gag="..." />.
export const gagStrisce = [
  { id: "marlon", titolo: "Il caso Marlon", quando: ["perfetto"], vignette: [
    { chi: "koni",   testo: "Ma chi è marlon oh?" },
    { chi: "border", testo: "Ma chi sei marlon oh?" },
    { chi: "chi",    testo: "Marlon? Stai all'apped !!", faccia: "angry" },
  ] },
  { id: "booum", titolo: "L'esplosione", quando: ["medaglia", "vittoria", "perfetto"], vignette: [
    { chi: "buggy",  testo: "E la prof di onlyfa*s BOOOUM BOOUM BOOUM" },
    { chi: "chi",    testo: "BOOOUM BOOUM BOOUM", urlo: true },
    { chi: "koni",   testo: "AURA", urlo: true },
  ] },
  { id: "mr-t", titolo: "Sempre più T", quando: ["sconfitta"], vignette: [
    { chi: "border", testo: "Ma tu stai Tutto T" },
    { chi: "koni",   testo: "Ma tu sei proprio mr T" },
    { chi: "buggy",  testo: "MA allora tu sei proprio mr T" },
  ] },
  { id: "vita", titolo: "Questione di fede", quando: ["dashboard"], vignette: [
    { chi: "chi",    testo: "Rocks è la tua vita" },
    { chi: "koni",   testo: "Gunko è la tua vita" },
    { chi: "buggy",  testo: "Baciamo la maglia" },
  ] },
  { id: "cellula", titolo: "Ripasso di biologia", quando: ["dashboard"], vignette: [
    { chi: "buggy",  testo: "Da dove ripartiamo?" },
    { chi: "border", testo: "La cellula la cellula la cellula", faccia: "genius" },
    { chi: "chi",    testo: "Ma falla finished", faccia: "angry" },
  ] },
];

// Testi singoli di un personaggio in un certo momento.
const testiDi = (chi, quando) =>
  gagSingole.filter((g) => g.chi === chi && g.quando.includes(quando)).map((g) => g.testo);

export const buggyMotivazionali = [
  "Un pazzo frate, sei già qui a salpare verso il camice ⚓",
  "Official che oggi si studia, capitano. E kamoooon!",
  "No faide 🗣️ e niente distrazioni: solo card e Grand Line",
  "Le materie sono pattern, mozzo: patternizzati e diventi Re dei Veterinari",
  "Yohohoho! Pronto a fare a pezzi due flashcard?",
  "Che matto, Thomas: 15 minuti di Focussani e via 🗺️",
  "Oggi si fa il GOAT, ciurma. Una card alla volta",
  "Niente Solani: la nave salpa anche oggi, anche poco",
  "Il tesoro è la costanza, e tu ce l'hai. Official 💎",
  "Sborrani, dai: apri le card dovute prima che scappino 🔓",
  "Un'isola alla volta, capitano. Il Grand Line dello studio è lungo",
  "Chi non molla diventa Re dei Veterinari. E tu non molli 🏴‍☠️",
  "Poco ma TUTTI i giorni: è così che si patternizza la memoria",
  "Ammazza quanto godi con sta dashboard... ora studia però 😏",
  "E kamooon... le card dovute non si aprono da sole, su",
  "Focussani mode ON: chi non studia muore (di noia) ⚓",
  "Ta ta ta... insomma, 15 minuti e abbiamo già salpato",
  "Manco Pellons resisterebbe a sta ciurma. Forza, si parte!",
  "Official: oggi la memoria si allena come una ciurma, ogni giorno",
  "Un pazzo... sei tornato a studiare. Capitano, ti voglio bene 🐾",
  "Niente viaggio della crepa qui: ogni card è tesoro vero 💰",
  "Yohohoho, si salpa! Due card e poi godiamo tutti",
  "Patternani junior, le logiche si scoprono giocando: vai di card",
  "No faide e no padel oggi, Sviborani: prima il camice 🎾",
  "Che matto chi studia con Buggy. Cioè tu. Bravo 🏴‍☠️",
  "La rotta è segnata, mozzo: poco al giorno e diventi il GOAT",
  "E KAMOON! Anche oggi sei salito sulla nave. Si studia",
  "Official che il camice si conquista una flashcard alla volta",
  "Niente Ecleto che parla alle spalle qui: solo tu e le card",
  "Forza Focussani: il forziere delle card dovute ti aspetta 🔓",
  "Un pazzo frate che si sveglia e studia. Re dei Veterinari in arrivo",
  "Ta ta ta... e insomma eccoti qui. Bravo capitano, si salpa ⚓",
  "Gode chi ripassa ogni giorno. E oggi godi tu",
  "Sta nave non aspetta i Solani: sali e studiamo 15 minuti",
  "Pattern recognized: ogni giorno torni. È così che si vince 🗺️",
  "Che matto, hai aperto la dashboard! Adesso però si studia 😄",
  "Official capitano: oggi niente crepa, solo card vere",
  "Yohohoho! La ciurma è pronta, manca solo il GOAT. Ah, sei tu",
  "Sborrani dai, prima le dovute poi le nuove. Kamon!",
  "No faide 🗣️, no scuse: la memoria si allena adesso",
  "Un'isola alla volta e patternizzi tutto il Grand Line, mozzo",
  "Il camice è il vero One Piece, capitano. Si salpa ⚓",
  "Che matto, anche oggi sul ponte. Focussani e si parte",
  "E kamoooon! Due card e hai già fatto più di ieri",
  "Niente Kebbabani oggi: prima le card, poi il kebab 🌯",
  "Official che la costanza batte il talento. E tu sei costante 💪",
  "Pellons sarebbe fiero di te... e Pellons non capisce niente. Forza!",
  "Un pazzo che studia con un clown pirata. Adoro. Si salpa 🏴‍☠️",
  "Ta ta ta... la nave è carica, capitano. Vai di flashcard",
  "Oggi si gode poco e si studia tanto. Re dei Veterinari, ricordi?",
  "Focussani: niente telefono, solo Grand Line dello studio 📵",
  "E KAMOON, sei qui! La ciurma dei cani ti aspetta giù",
  "Official capitano: poco al giorno, ma il forziere si riempie 💎",
  "Che matto chi salta un giorno. Tu non lo fai, vero? Bravo",
  "Sborrani con le dovute, poi ci rilassiamo. Kamon!",
  "No faide e tanta ciurma: oggi la memoria la spacchiamo 🦴",
  "Un pazzo frate, il GOAT è tornato. Si salpa verso il camice ⚓",
  "Patternizzati le materie come un mazzo: ogni giorno una mossa",
  "Yohohoho! 15 minuti e poi godiamo, official",
  "La rotta per il camice parte adesso, capitano. E kamoooon! 🗺️",
  ...testiDi("buggy", "dashboard"),
];

// Buggy nella SFIDA lampo: hype pre-partita (schermata iniziale). Tema duello/combo.
export const buggySfida = [
  "⚔️ 10 domande a tempo, fatti sotto. E kamoooon!",
  "Combo alle stelle e oggi sei il GOAT 🏆",
  "Official: spacca tutto in modalità Focussani ⚔️",
  "Sfida lampo, capitano: niente Solani, si combatte",
  "Un pazzo frate, mostra chi comanda. Si parte!",
  "Veloce e preciso: ogni risposta giusta è una sciabolata ⚔️",
  "Che matto, pronto al duello? Yohohoho!",
  "No faide 🗣️, solo combo: rispondi di fila e voli",
  "Patternani in azione: trova la risposta e colpisci",
  "Fatti sotto, mozzo: 10 domande e poi godiamo 🔥",
  "Official che oggi il record lo spacchi tu",
  "Sborrani sulle facili, ragiona su quelle toste ⚔️",
  "Più veloce rispondi, più punti. Kamon, capitano!",
  "Una sfida da Re dei Veterinari. Ciurma, all'arrembaggio! 🏴‍☠️",
  "Niente paura del cronometro: un pazzo non trema. Vai!",
];

// Buggy a FINE SFIDA: gasato per record/perfetto/buon risultato.
export const buggySfidaWin = [
  "E KAMOON, un pazzo frate! 🏆",
  "Gode tutta la ciurma, che matto 🔥",
  "Pattern recognized: sei una bestia, capitano",
  "Official: questo è da GOAT vero 🐐",
  "Yohohoho! Hai spaccato. E kamoooon!",
  "Un pazzo, che combo! Re dei Veterinari in arrivo 🏴‍☠️",
  "Ammazza quanto godi oggi. Bravo, official 💎",
  "Che matto, manco Pellons ci credeva. Top!",
  "Sciabolate precise: tesoro conquistato ⚔️",
  "GOAT confermato. Ta ta ta, insomma una bestia 🐐",
  "E KAMOON! Sta sfida l'hai crepata tu 🔥",
  "Gode, capitano: questa ce la ricordiamo a lungo",
  ...testiDi("buggy", "vittoria"),
];

// Buggy a FINE SFIDA: bonario/consolazione quando va maluccio.
export const buggySfidaConsolazione = [
  "e kamooon... rigiochiamo e la spacchiamo",
  "No faide, capitano: la prossima è tua 🏴‍☠️",
  "Ta ta ta... capita ai migliori pirati",
  "Niente crepa: è solo XP, si riparte",
  "Un pazzo, che sfortuna. Ma rosica e rigioca 🔥",
  "Tranquillo, mozzo: niente Solani, ci riproviamo",
  "Official che era dura. Respira e rigioca",
  "Non fare il Puffo a pensarci troppo: prossima sfida e voli",
  "Pace, capitano. Il GOAT si vede nelle rivincite 🐐",
  "e kamooon... non era giornata. Ci sta, dai",
  "Ta ta ta, insomma andata male. Rigiochiamo e gode",
  "Niente faide con te stesso: la sfida torna, kamon!",
];

// Memoria delle ultime gag viste, anche cambiando pagina: niente bis di fila.
// Sta in sessionStorage, separata dai progressi. Ogni voce è l'elenco dei testi mostrati.
const CHIAVE_ULTIME = "fumetti:ultime";
const QUANTE = 6;
let ultime = [];
try { ultime = JSON.parse(sessionStorage.getItem(CHIAVE_ULTIME)) || []; } catch { /* server o storage bloccato */ }

function pescaNuovo(lista, testi) {
  const mai = (visti) => lista.filter((x) => !testi(x).some((t) => visti.includes(t)));
  let scelte = mai(ultime.flat());
  if (!scelte.length) scelte = mai(ultime.at(-1) ?? []);
  if (!scelte.length) scelte = lista;
  const scelta = scelte[Math.floor(Math.random() * scelte.length)];
  if (scelta === undefined) return undefined;
  ultime = [...ultime, testi(scelta)].slice(-QUANTE);
  try { sessionStorage.setItem(CHIAVE_ULTIME, JSON.stringify(ultime)); } catch { /* come sopra */ }
  return scelta;
}

// Pesca un elemento a caso da un array, evitando le ultime frasi viste.
export function frasaRandom(arr) {
  return pescaNuovo(arr, (x) => [x]);
}

// Testi di una gag, singola o a striscia.
export const testiGag = (gag) => gag.vignette ? gag.vignette.map((v) => v.testo) : [gag.testo];

// Ultima gag di ogni tipo, a parte: le frasi dei cani riempiono la memoria qui sopra
// e farebbero uscire l'ultima gag, che così tornerebbe subito.
const ultimaPer = {};
function pescaGag(tipo, lista) {
  const prima = ultimaPer[tipo] ?? [];
  const diverse = lista.filter((g) => !testiGag(g).some((t) => prima.includes(t)));
  const gag = pescaNuovo(diverse.length ? diverse : lista, testiGag);
  if (gag) ultimaPer[tipo] = testiGag(gag);
  return gag;
}

// Le frasi storiche di Buggy entrano anche nei fumetti: le motivazionali in pausa, in home e
// in dashboard, quelle di vittoria sulle risposte giuste e sulle medaglie. Restano fuori quelle
// che parlano della sfida e quelle troppo lunghe per il balloon a comparsa sul telefono.
const LUNGHEZZA_MAX = 78;
const storiche = (frasi, quando) => frasi
  .filter((t) => t.length <= LUNGHEZZA_MAX && !/sfida|partita|record/i.test(t) && !gagSingole.some((g) => g.testo === t))
  .map((testo) => ({ chi: "buggy", testo, quando }));
const festeggia = storiche(buggySfidaWin, ["giusta", "medaglia"]);
const incoraggia = storiche(buggyMotivazionali, ["pausa", "dashboard"]);
export const gagStoriche = { giusta: festeggia, medaglia: festeggia, pausa: incoraggia, dashboard: incoraggia };
const QUOTA_STORICHE = 0.4;   // quante volte su 10 parla una frase storica, dove ce ne sono

// Gag a caso per un momento. formato: "singola" | "striscia" | undefined (entrambe).
export function gagRandom(quando, formato) {
  const vecchie = formato === "striscia" ? [] : gagStoriche[quando] ?? [];
  if (vecchie.length && Math.random() < QUOTA_STORICHE) return pescaGag(quando, vecchie);
  const lista = [
    ...(formato === "striscia" ? [] : gagSingole),
    ...(formato === "singola" ? [] : gagStrisce),
  ].filter((g) => g.quando.includes(quando));
  return pescaGag(quando, lista);
}

// Pesca solo tra questi testi.
const traQueste = (tipo, ...testi) =>
  pescaGag(tipo, gagSingole.filter((g) => testi.includes(g.testo)));

// Ogni quanto parla la ciurma negli eventi frequenti (1 = sempre).
const FREQUENZA = { giusta: 0.35, pausa: 0.12 };

// Alternative alle gag fisse sugli errori.
const testiErrore = gagSingole
  .filter((g) => g.quando.includes("sbagliata") && !["Ma tu stai Tutto T", "Iphone DIUO"].includes(g.testo))
  .map((g) => g.testo);

const MARLON = ["Ma chi è marlon oh?", "Ma chi sei marlon oh?", "Marlon? Stai all'apped !!"];

// La regia: quale gag per quale evento. Restituisce null quando è meglio tacere.
// giuste / sbagliate = risposte di fila, contando quella appena data.
export function reazione(evento, { giuste = 0, sbagliate = 0, perfetto, sempre } = {}) {
  if (evento === "sbagliata") {
    if (sbagliate === 2) return traQueste("sbagliata", "Ma tu sei proprio mr T");
    if (sbagliate === 3) return traQueste("sbagliata", "MA allora tu sei proprio mr T");
    if (sbagliate === 4) return traQueste("sbagliata", "Ma falla finished");
    // Primo errore, o dal quinto in poi: ogni tanto un "Ah mo..." sarcastico o la cellula.
    const fisse = sbagliate > 4 ? ["Ma falla finished", "Iphone DIUO"] : ["Ma tu stai Tutto T", "Iphone DIUO"];
    if (Math.random() < 0.65) return traQueste("sbagliata", ...fisse);
    return traQueste("sbagliata", ...testiErrore);
  }
  if (evento === "giusta" || evento === "combo") {
    if (giuste && giuste % 5 === 0) {      // ogni 5 di fila arriva Marlon, mai con la stessa battuta di prima
      return traQueste("marlon", ...MARLON);
    }
    if (evento === "combo") return gagRandom("giusta", "singola");
  }
  if (!sempre && Math.random() >= (FREQUENZA[evento] ?? 1)) return null;
  if (evento === "vittoria" && perfetto) evento = "perfetto";
  const formato = evento === "giusta" || evento === "pausa" ? "singola" : undefined;
  return gagRandom(evento, formato) ?? null;
}

// I 3 cani di Thomas (file generati in /mascotte). slug = nome file senza estensione.
// Ogni cane ha una VOCE diversa: border = il preciso, chi = piccolo ma cattivo, koni = il rilassato.
export const cani = [
  {
    slug: "dog-border",
    nome: "Border collie",
    frasi: [
      "No faide e riconcentrati: questa la patternizzi al volo 🐾",
      "In riga, capitano: official, riprovala con calma",
      "È un pattern, non un mistero: la rivedi e la spacchi",
      "Focussani un secondo: l'errore è solo allenamento 🦴",
      "Tranquillo, la rimettiamo in fila e diventa automatica",
      "Pattern recognized: sbagli qui ma domani la sai a memoria",
      "Niente fretta da Sborrani: leggi bene e riprova",
      "Official che si impara sbagliando. Avanti, capitano 🏴‍☠️",
      "No faide con la card: testa bassa e ripassa 📚",
      "Un errore oggi, un pattern imparato domani. Andiamo",
      "Focussani: respira, rileggi, riprova. Ce la fai",
      "La rimetto io in coda, tu patternizzati la regola",
      "Niente Solani: non la lasciamo a metà, la rivinciamo",
      "Official: ordine e costanza battono tutto. Riprova 💪",
      "Sbagliare è la mappa, non il naufragio. Avanti tutta ⚓",
      "In riga la ciurma: questa card torna e la chiudiamo",
      "Trova il pattern, capisci il perché e non sbagli più",
      "No faide 🗣️, solo concentrazione: riprovala adesso",
      "E kamooon... questa era in riga, Focussani spento? Riprova 😅",
      "Tranquillo capitano, la ripasso con te. Riprova 🐶",
      "Official che ci sta sbagliare: ora però patternizziamo",
      "La logica c'è, va solo trovata. Pattern in arrivo",
      "Niente panico: la rivediamo tra poco e la spacchiamo 🌊",
      "Riprova con metodo, non a caso. In riga e si va",
      "Sbagliata? Bene, ora sappiamo dove patternizzare. Avanti",
      "Official, capitano: la costanza è il tuo timone. Riprova",
      "No faide e niente scuse: questa la chiudiamo bene 🦴",
      "Focussani: rileggi la domanda, la risposta è lì. Dai",
      "La rimettiamo in fila e tra due giri è tua. Promesso",
      "Pattern trovato a metà: ancora un giro e ce l'hai ⚓",
    ],
  },
  {
    slug: "dog-chi",
    nome: "Chihuahua",
    frasi: [
      "SI FAIDE contro sta card! Rivinciamo, kamon! 🔥",
      "Piccolo ma incazzato: sta card non ci frega. Riprova!",
      "Ti ha crepato eh? E adesso la crepiamo noi. Avanti!",
      "Manco Ecleto sbaglia così, dai su! Rifalla 😤",
      "E KAMOON, riprova! Sta card mo la spacchiamo a morsi 🦴",
      "SI FAIDE: gliela facciamo pagare a sta domanda. Vai!",
      "Oh, ti tira la crepa sta materia? Reagisci, capitano!",
      "Giacobelli sarebbe contento di vederti sbagliare. NO. Riprova",
      "Niente Solani: non scappi da una card. Tornaci e vinci 💪",
      "Piccolo ma cattivo come me: morditela e riprova, kamon!",
      "Sta risposta era da Pellons. Su, fammi vedere il GOAT 😏",
      "SI FAIDE, capitano! Una card non ci mette KO. Avanti!",
      "Ti ha crepato di brutto, ma noi rosichiamo e rivinciamo 🔥",
      "E kamooon... questa la sapevi. Riprova e non fare l'Ecleto",
      "Sbagliata? Pace. Ora però la patternizzi e la asfalti",
      "Manco Giacobelli sbaglia quanto te oggi 😂 dai, recupera!",
      "SI FAIDE contro l'ignoranza: ripassa e spacca, kamon!",
      "Niente crepa qui: sta card diventa tua. Riprovala subito",
      "Piccolo cane, grande morso: la rivinciamo. E KAMOON!",
      "Oh capitano, sveglia! Sborrani e rifalla come si deve 😤",
      "Ti ha crepato come Batel quando fa il sola. Vendetta: riprova!",
      "SI FAIDE! Sta domanda voleva fregarti, non glielo lasciamo fare",
      "Errore da Ecleto, recupero da GOAT. Tocca a te!",
      "Non mollare per così poco: morditela e riprova 🦴",
      "E kamooon, su! Una card sbagliata non fa il naufragio",
      "Rosica un secondo, poi rivinci. SI FAIDE contro sta card!",
      "Ti ha tirato la crepa, ma la ciurma rosica e torna. Avanti!",
      "Manco Pellons sbaglia così... cioè sì, ma tu no. Riprova 😏",
      "Piccolo e cattivo: niente Solani, sta card la chiudiamo. Kamon!",
      "SI FAIDE, capitano del mio cuore: ripassa e spaccatutto 🔥",
    ],
  },
  {
    slug: "dog-koni",
    nome: "Koni",
    frasi: [
      "Un pazzo frate... la rivediamo e gode tutto 🦴",
      "Tranquillo capitano, capita. Riprova con calma, ci sono io",
      "Eh vabbè, sbagliata. Si respira, si ripassa, si gode 🌊",
      "Non fare il Puffo a ragionarci mezz'ora: butta la risposta!",
      "Ta ta ta... insomma una card storta. Pace, rivinciamo",
      "Rilassa, capitano: la rivediamo tra poco e la spacchiamo 🐾",
      "Un pazzo, questa card. Ma niente stress, riprova",
      "Manco il Puffo ci mette tanto, dai su 🐢 riprova",
      "Chill, mozzo: un errore è solo un giro in più. Si gode dopo",
      "Ta ta ta, sbagliata e via. La prossima è nostra",
      "Niente crepa, niente dramma: respira e rifalla 🌊",
      "Un pazzo frate, te la sei giocata male. Vabbè, riprova ridendo",
      "Tranquillo come una domenica: la ripassiamo e gode 😌",
      "Non ragionarci troppo alla Puffo: fidati e riprova",
      "Ta ta ta... insomma, succede ai migliori pirati. Avanti",
      "Sta card ti ha crepato, ma chill: la rivinciamo dopo 🦴",
      "Risposta da Tao che parla inglese 😅 ma dai, riprova",
      "Niente fretta, capitano: una alla volta e si gode",
      "Un pazzo, hai toppato. Pace e amore, la rivediamo 🐶",
      "Rilassa: respiri, rileggi, riprovi. Easy",
      "Ta ta ta... la lasciamo decantare e torna. Tranquillo",
      "Non fare il Puffo: la prima idea era giusta, fidati. Riprova",
      "Vabbè un pazzo, sbagliata. Ma siamo qui per questo, avanti 🌊",
      "Chill capitano: l'errore è allenamento, mica naufragio",
      "Ta ta ta, insomma niente di grave. Si ripassa e gode",
      "Un pazzo frate, che card ostica. La rivediamo con calma 🐾",
      "Manco Tao con l'inglese se la prende così: rilassa e riprova 😄",
      "Tranquillo, la rimettiamo nel mucchio e torna. Si gode poi",
      "Ta ta ta... un giro a vuoto, capita. La prossima la prendi",
      "Niente Puffo-mode: testa leggera, riprova e via 🦴",
    ],
  },
];

// Sceglie un cane a caso (per il fumetto di incoraggiamento sull'errore).
export function caneRandom() {
  return cani[Math.floor(Math.random() * cani.length)];
}

// Frase a caso dalla voce di QUEL cane.
export function fraseCane(dog) {
  return frasaRandom(dog.frasi);
}
