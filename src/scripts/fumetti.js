/* FUMETTI lato client: gag che compaiono sugli eventi. Porta con sé il suo stile.

   import { fumetto } from '../../scripts/fumetti.js';

   La pagina racconta cosa succede, fumetto() sceglie la gag, la mostra e la restituisce
   (null = questa volta la ciurma tace: giusta 1 su 3, pausa 1 su 8).

   fumetto('giusta',    { materia });      // 5, 10, 15, 20 di fila: una battuta di Marlon a caso
   fumetto('sbagliata', { materia });      // errori di fila: mr T in crescendo, poi "Ma falla finished"; al 1° e dal 5° anche "Ah mo"
   fumetto('combo');                       // AL POSTO di 'giusta', festa garantita
   fumetto('medaglia');
   fumetto('vittoria',  { perfetto: true, dove: '#esito' });
   fumetto('sconfitta', { dove: '#esito' });
   fumetto('pausa',     { materia });      // tra una card e l'altra
   fumetto('dashboard', { dove: '#gag' });

   Contesto, tutto facoltativo:
   giuste, sbagliate  risposte di fila compresa questa; senza, le conta fumetto() da solo
   materia            'biologia' | 'chimica' | 'fisica' (accettata, per ora nessuna gag dipende dalla materia)
   dove               elemento o selettore da riempire; senza, balloon a comparsa in alto
   mostra: false      restituisce soltanto la gag: { chi, testo } oppure { titolo, vignette: [{ chi, testo }] }
   sempre: true       niente silenzi

   Contenitore consigliato: <Fumetto vuoto id="esito" /> (annuncia il testo agli screen reader).
   A mano: scoppiaFumetto(momento, opzioni) e mostraFumetto(dove, momento, opzioni), con
   opzioni formato 'singola' | 'striscia', ahMo 'ne hai prese 5 di fila', probabilita 0-1. */

import { ahMo, facce, gagRandom, personaggi, reazione, testiGag } from '../data/frasi-mascotte.js';

const url = (img) => (import.meta.env.BASE_URL + '/mascotte/' + img).replace(/\/{2,}/g, '/');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// I BOOOUM dentro una frase normale risaltano col font da fumetto.
const testoHtml = (s) => esc(s).replace(/BOO+UM(?: BOO+UM)*/g, '<b>$&</b>');

/* OSPITI: ogni tanto una leggenda prende il posto di chi parla (solo balloon singoli,
   solo lato client). Le facce stanno in /mascotte/leggenda-<nome>.png. */
export const OSPITI = {
  lebron: { nome: 'LeBron James', img: 'leggenda-lebron.png' },
  irwin: { nome: 'Steve Irwin', img: 'leggenda-irwin.png' },
  norris: { nome: 'Chuck Norris', img: 'leggenda-norris.png' },
  bud: { nome: 'Bud Spencer', img: 'leggenda-bud.png' },
  piero: { nome: 'Piero Angela', img: 'leggenda-piero.png' },
};
const QUANTO_SPESSO = 0.12;
const SENZA_OSPITI = /onlyfa/i;          // battute che restano alla ciurma
let ultimoOspite;
export function conOspite(gag, caso = Math.random()) {
  if (!gag || gag.vignette || OSPITI[gag.chi] || SENZA_OSPITI.test(gag.testo) || caso >= QUANTO_SPESSO) return gag;
  const nomi = Object.keys(OSPITI).filter((k) => k !== ultimoOspite);
  ultimoOspite = nomi[Math.floor(Math.random() * nomi.length)];
  return { ...gag, chi: ultimoOspite, faccia: undefined };
}

function battuta({ chi, testo, urlo, faccia }, tag, momento) {
  if (OSPITI[chi]) {
    const o = OSPITI[chi];
    return `<${tag} class="fmt-scena fmt-ospite">`
      + `<p class="${urlo ? 'fmt-urlo' : 'fmt-balloon'}"><span>${testoHtml(testo)}</span></p>`
      + `<span class="fmt-chi-e"><img class="fmt-faccia" src="${url(o.img)}" alt="${o.nome}" width="96" height="96" decoding="async"><b>${o.nome}</b></span>`
      + `</${tag}>`;
  }
  const p = personaggi[chi];
  const espressione = chi === 'buggy' ? '' : faccia ?? facce[momento]?.[chi];
  const base = url(p.img);
  // Se il file dell'espressione manca si torna alla faccia normale.
  const src = espressione
    ? `src="${base.replace('.png', `-${espressione}.png`)}" onerror="this.onerror=null;this.src='${base}'"`
    : `src="${base}"`;
  return `<${tag} class="fmt-scena fmt-${chi}">`
    + `<p class="${urlo ? 'fmt-urlo' : 'fmt-balloon'}"><span>${testoHtml(testo)}</span></p>`
    + `<img class="fmt-faccia" ${src} alt="${p.nome}" width="96" height="96" loading="lazy" decoding="async">`
    + `</${tag}>`;
}

/* HTML di una gag: usato qui e da Fumetto.astro, così il disegno è uno solo. */
export function htmlFumetto(gag, momento = gag.quando?.[0]) {
  if (!gag.vignette) return `<div class="fmt fmt-singola">${battuta(gag, 'div', momento)}</div>`;
  return `<figure class="fmt fmt-striscia"><figcaption>${esc(gag.titolo)}</figcaption>`
    + `<ol>${gag.vignette.map((v) => battuta(v, 'li', momento)).join('')}</ol></figure>`;
}

function assicuraStile() {
  if (document.getElementById('fumetti-css')) return;
  const s = document.createElement('style');
  s.id = 'fumetti-css';
  s.textContent = CSS_FUMETTI;
  document.head.append(s);
}

const scegli = (quando, { formato, ahMo: cosa } = {}) =>
  cosa ? { chi: 'buggy', testo: ahMo(cosa) } : gagRandom(quando, formato);

/* Mette una gag dentro un elemento (o selettore), al posto di quella di prima. */
export function mostraFumetto(dove, quando, opzioni) {
  const el = typeof dove === 'string' ? document.querySelector(dove) : dove;
  const gag = el && scegli(quando, opzioni);
  if (gag) riempi(el, gag, quando);
}

function riempi(el, gag, momento) {
  assicuraStile();
  el.innerHTML = htmlFumetto(conOspite(gag), momento);
}

/* Balloon a comparsa sopra la pagina. Si chiude da solo, con un tocco o con Esc. */
let pop, timer;
const chiudi = () => { clearTimeout(timer); pop?.classList.remove('su'); };

export function scoppiaFumetto(quando, { probabilita = 1, formato = 'singola', ...resto } = {}) {
  if (Math.random() >= probabilita) return;
  const gag = scegli(quando, { formato, ...resto });
  if (gag) scoppia(gag, quando);
}

function scoppia(gag, momento) {
  if (document.querySelector('.leg-pop.su')) return;   // una leggenda in scena ha la precedenza
  if (!pop) {
    pop = document.createElement('div');
    pop.className = 'fmt-pop';
    pop.setAttribute('role', 'status');
    pop.addEventListener('click', chiudi);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') chiudi(); });
    document.body.append(pop);
  }
  clearTimeout(timer);
  pop.classList.remove('su');
  riempi(pop, gag, momento);
  void pop.offsetWidth;                      // reflow: fa ripartire l'entrata
  pop.classList.add('su');
  timer = setTimeout(chiudi, 2200 + testiGag(gag).join(' ').length * 45);
}

/* La chiamata unica per le pagine: vedi in cima al file. */
let giuste = 0, sbagliate = 0;

export function fumetto(evento, { dove, mostra = true, ...contesto } = {}) {
  if (evento === 'giusta' || evento === 'combo') { giuste++; sbagliate = 0; }
  if (evento === 'sbagliata') { sbagliate++; giuste = 0; }
  const gag = reazione(evento, { giuste, sbagliate, ...contesto });
  if (!gag || !mostra) return gag;
  const el = typeof dove === 'string' ? document.querySelector(dove) : dove;
  if (el) riempi(el, gag, evento); else scoppia(gag, evento);
  return gag;
}

/* Chiamata da Fumetto.astro: cambia gag a ogni visita dove c'è quando="...". */
export function avviaFumetti() {
  for (const el of document.querySelectorAll('[data-fumetto-quando]')) {
    mostraFumetto(el, el.dataset.fumettoQuando, { formato: el.dataset.fumettoFormato });
  }
}

export const CSS_FUMETTI = `
.fmt { container-type: inline-size; width: 100%; margin: 0; color: var(--paper-ink); font-family: var(--font-body); }
.fmt ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.fmt figcaption {
  position: relative; z-index: 1; width: fit-content; margin: 0 0 -8px 10px; padding: 2px 12px;
  background: var(--gold); color: var(--paper-ink); border: var(--stroke) solid var(--outline);
  font: italic 800 1rem/1.3 var(--font-display); text-transform: uppercase;
}
.fmt .fmt-scena { margin: 0; padding: 0; min-width: 0; }
.fmt p { margin: 0; max-width: none; }
.fmt .fmt-faccia { display: block; width: 96px; height: 96px; object-fit: contain; object-position: bottom; margin: 0; flex: none; }

.fmt .fmt-buggy .fmt-faccia { width: 124px; }   /* il suo disegno è largo */

.fmt-balloon {
  position: relative; padding: 10px 14px; background: var(--paper); color: var(--paper-ink);
  border: var(--stroke) solid var(--outline); border-radius: 22px;
  font-size: 1.0625rem; font-weight: 700; line-height: 1.25; text-align: center; text-wrap: balance; overflow-wrap: anywhere;
}
.fmt-balloon b { font-family: var(--font-comic); font-weight: 400; font-size: 1.25em; color: var(--red-deep); }
/* codina: triangolo d'inchiostro con sopra quello di carta */
.fmt-balloon::before, .fmt-balloon::after { content: ""; position: absolute; clip-path: polygon(0 0, 100% 0, 30% 100%); }
.fmt-balloon::before { width: 26px; height: 19px; left: calc(50% - 13px); top: 100%; background: var(--outline); }
.fmt-balloon::after { width: 16px; height: 13px; left: calc(50% - 8px); top: calc(100% - 1px); background: var(--paper); }

.fmt-urlo { filter: drop-shadow(3px 3px 0 var(--outline)); text-align: center; }
.fmt-urlo span {
  display: grid; place-items: center; min-height: 108px; padding: 24px 28px; background: var(--gold); color: var(--red-deep);
  font: 400 1.5rem/1.05 var(--font-comic);
  clip-path: polygon(50% 0, 59% 14%, 73% 3%, 76% 18%, 94% 13%, 88% 31%, 100% 42%, 90% 55%, 99% 74%, 84% 75%, 80% 95%, 65% 84%, 52% 100%, 42% 85%, 25% 97%, 21% 79%, 4% 83%, 11% 62%, 0 50%, 12% 38%, 3% 18%, 22% 20%, 27% 4%, 41% 15%);
}

/* striscia: due vignette e una larga sul telefono, tre in riga quando c'è spazio */
.fmt-striscia .fmt-scena {
  display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 22px;
  padding: 18px 10px 0; overflow: hidden; background: var(--halftone), var(--fmt-fondo);
  border: var(--stroke) solid var(--outline); box-shadow: var(--shadow-sm);
}
.fmt-striscia .fmt-scena > p { width: 100%; }
.fmt-striscia .fmt-urlo { margin-bottom: -14px; }
.fmt-buggy { --fmt-fondo: var(--grad-red); }
.fmt-border { --fmt-fondo: var(--grad-blue); }
.fmt-chi { --fmt-fondo: var(--grad-gold); }
.fmt-koni { --fmt-fondo: var(--grad-steel); }
.fmt-striscia .fmt-chi .fmt-urlo span { background: var(--paper); }
@container (max-width: 519px) {
  .fmt-striscia .fmt-scena:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .fmt-striscia .fmt-scena:last-child:nth-child(odd) > p { width: fit-content; min-width: 62%; }
}
@container (min-width: 520px) { .fmt ol { grid-template-columns: repeat(3, 1fr); } }

/* singola: faccia a sinistra, balloon a destra */
.fmt-singola .fmt-scena { display: flex; flex-direction: row-reverse; justify-content: flex-end; align-items: center; gap: 18px; }
.fmt-singola .fmt-balloon { box-shadow: var(--shadow-sm); }
.fmt-singola .fmt-balloon::before, .fmt-singola .fmt-balloon::after { clip-path: polygon(100% 0, 100% 100%, 0 70%); }
.fmt-singola .fmt-balloon::before { width: 19px; height: 26px; left: auto; right: 100%; top: calc(50% - 13px); }
.fmt-singola .fmt-balloon::after { width: 13px; height: 16px; left: auto; right: calc(100% - 1px); top: calc(50% - 8px); }
.fmt-singola .fmt-urlo { min-width: 200px; }
.fmt-singola .fmt-urlo span { padding: 24px 40px; }

/* ospite a sorpresa: faccia con il nome sotto */
.fmt .fmt-chi-e { position: relative; flex: none; display: block; }
.fmt .fmt-chi-e .fmt-faccia { width: 108px; height: 108px; }
/* il nome sta sopra il bordo basso della faccia: l'ospite non occupa più spazio di un cane */
.fmt .fmt-chi-e b {
  position: absolute; left: 50%; bottom: -5px; transform: translateX(-50%) rotate(-2deg);
  padding: 0 7px; background: var(--surface-3); color: var(--gold-bright); border: 2px solid var(--outline);
  font: italic 800 .75rem/1.35 var(--font-display); text-transform: uppercase; white-space: nowrap;
}
.fmt-pop .fmt-chi-e .fmt-faccia { width: 96px; height: 96px; }
@media (max-width: 719px) {
  body .fmt-pop .fmt-chi-e .fmt-faccia { width: 72px; height: 72px; }
  body .fmt-pop .fmt-chi-e b { font-size: .6875rem; bottom: -4px; }
}

.fmt-pop {
  position: fixed; z-index: 60; top: calc(4.5rem + env(safe-area-inset-top)); left: 50%; width: min(360px, calc(100vw - 24px));
  cursor: pointer; visibility: hidden; opacity: 0; transform: translate(-50%, -14px) scale(.9);
  transition: transform var(--dur) var(--ease-pop), opacity var(--dur-fast), visibility 0s var(--dur);
}
.fmt-pop.su { visibility: visible; opacity: 1; transform: translate(-50%, 0); transition-delay: 0s; }
`;
