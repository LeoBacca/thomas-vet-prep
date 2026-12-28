/* LEGGENDE: cinque sorprese nascoste. Nessun indizio in pagina, si scoprono usando il sito.

   import { leggenda, perCarta } from '../../scripts/leggende.js';
   leggenda('lebron', 'combo');     // mostra la sorpresa, al massimo una volta al giorno per innesco
   perCarta(card);                  // Steve Irwin sulle card che parlano di animali

   Stato in localStorage 'prep:leggende' (chiave a parte: non entra nei progressi né nel sync).
   Anteprima: aggiungi ?leggenda=lebron | irwin | norris | bud | piero all'indirizzo. */

const KEY = 'prep:leggende';
const ORDINE = ['lebron', 'irwin', 'norris', 'bud', 'piero'];

const LEGGENDE = {
  lebron: {
    nome: 'LeBron James', icona: '👑', targa: 'Il Re',
    frasi: {
      combo: ['23 di fila. Il numero di maglia di LeBron James. Coincidenze? Io non credo.'],
      streak: ['23 giorni di fila, come il 23 di LeBron. Il Re approva la costanza.'],
    },
  },
  irwin: {
    nome: 'Steve Irwin', icona: '🐊', targa: 'Crikey!',
    frasi: {
      animale: [
        'CRIKEY! Che splendore di risposta. Steve Irwin sarebbe fiero: gli animali hanno un amico in più.',
        'CRIKEY! Guarda che esemplare di risposta giusta. Un vero cacciatore di flashcard.',
      ],
    },
  },
  norris: {
    nome: 'Chuck Norris', icona: '🥋', targa: 'Fatto vero',
    frasi: {
      lampo: [
        'Risposta in meno di 2 secondi. Chuck Norris l’avrebbe data prima della domanda, ma ci sei quasi.',
        'Chuck Norris non ripassa le flashcard. Sono le flashcard che ripassano Chuck Norris.',
        'Il timer della sfida non scade per Chuck Norris. Chiede il permesso.',
      ],
      persa: ['Chuck Norris ha trovato questa pagina. Tu no.'],
    },
  },
  bud: {
    nome: 'Bud Spencer', icona: '👊', targa: 'Sganassone', scossa: true,
    frasi: {
      tocco: ['E basta toccare! Altrimenti ci arrabbiamo. Sganassone alla Bud Spencer in arrivo: torna a studiare.'],
      batosta: ['Qui ci vuole la cura Bud Spencer: una padella di fagioli e un bel ripasso. Poi si rigioca.'],
    },
  },
  piero: {
    nome: 'Piero Angela', icona: '🎹', targa: 'Superquark',
    frasi: {
      notte: ['È notte fonda. Piero Angela ti spiegherebbe, con garbo, che la memoria si consolida dormendo. Ultime carte e poi a nanna.'],
      letture: ['Tre lezioni lette oggi: una puntata intera di Superquark. Piero Angela ne sarebbe contento.'],
    },
  },
};

const leggi = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const scrivi = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} };
const oggi = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const urlSticker = (id) => (import.meta.env.BASE_URL + '/mascotte/leggenda-' + id + '.png').replace(/\/{2,}/g, '/');

let pop, timer;
const chiudi = () => { clearTimeout(timer); pop?.classList.remove('su'); };

/* Mostra una leggenda. Restituisce false se oggi quell'innesco è già uscito.
   forza: true salta il limite (anteprima). */
export function leggenda(id, innesco, { forza = false } = {}) {
  const l = LEGGENDE[id];
  const frasi = l?.frasi[innesco];
  if (!frasi) return false;
  const s = leggi();
  s.viste ||= {}; s.trovate ||= {};
  const chiave = id + ':' + innesco;
  if (!forza && s.viste[chiave] === oggi()) return false;
  s.viste[chiave] = oggi();
  s.trovate[id] ||= oggi();
  scrivi(s);
  disegna({ ...l, id }, pick(frasi), ORDINE.filter((k) => s.trovate[k]).length);
  return true;
}

function disegna(l, testo, trovate) {
  if (!document.getElementById('leggende-css')) {
    const st = document.createElement('style');
    st.id = 'leggende-css';
    st.textContent = CSS;
    document.head.append(st);
  }
  if (!pop) {
    pop = document.createElement('div');
    pop.className = 'leg-pop';
    pop.setAttribute('role', 'status');
    pop.addEventListener('click', chiudi);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') chiudi(); });
    document.body.append(pop);
  }
  document.querySelector('.fmt-pop')?.classList.remove('su');   // la leggenda ha la precedenza sulla gag
  pop.textContent = '';
  const icona = document.createElement('span'); icona.className = 'leg-icona'; icona.setAttribute('aria-hidden', 'true');
  const img = document.createElement('img');
  img.src = urlSticker(l.id); img.alt = ''; img.width = 96; img.height = 96; img.decoding = 'async';
  img.onerror = () => { icona.classList.add('leg-emoji'); icona.textContent = l.icona; };   // senza sticker resta l'emoji
  icona.append(img);
  const corpo = document.createElement('div'); corpo.className = 'leg-corpo';
  const targa = document.createElement('b'); targa.className = 'leg-targa'; targa.textContent = l.targa;
  const nome = document.createElement('strong'); nome.textContent = l.nome;
  const p = document.createElement('p'); p.textContent = testo;
  const conto = document.createElement('small');
  conto.textContent = trovate >= ORDINE.length ? 'Le hai trovate tutte e 5. Leggenda anche tu.' : 'Leggenda ' + trovate + '/5 trovata';
  corpo.append(targa, nome, p, conto);
  pop.append(icona, corpo);
  clearTimeout(timer);
  pop.classList.remove('su');
  void pop.offsetWidth;
  pop.classList.add('su');
  if (l.scossa && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const scena = document.querySelector('main') || document.body;
    scena.classList.remove('leg-scossa');
    void scena.offsetWidth;
    scena.classList.add('leg-scossa');
    setTimeout(() => scena.classList.remove('leg-scossa'), 600);
  }
  timer = setTimeout(chiudi, 5200 + testo.length * 40);
}

/* Steve Irwin: risposta giusta su una card che parla di animali (circa 1 su 10 nel mazzo).
   Esce 1 volta su 4, così resta una sorpresa. */
const ANIMALI = /\b(animal[ei]|can[ei]|gatt[oi]|cavall[oi]|mucc(a|he)|bovin[oi]|pecor[ae]|maial[ei]|uccell[oi]|pesc[ei]|insett[oi]|mammifer[oi]|rettil[ei]|anfibi|serpent[ei]|coccodrill[oi]|ran[ae]|top[oi]|conigli[oi]?|gallin[ae]|cucciol[oi]|veterinari[oa])\b/i;
export const parlaDiAnimali = (card) => ANIMALI.test([card.q, card.explain].join(' '));
export function perCarta(card) { return parlaDiAnimali(card) && Math.random() < 0.25 && leggenda('irwin', 'animale'); }

/* Inneschi che valgono su ogni pagina: li accende BaseLayout. */
export function avviaLeggende() {
  // anteprima segreta: ?leggenda=nome
  const voluta = new URLSearchParams(location.search).get('leggenda');
  if (LEGGENDE[voluta]) {
    setTimeout(() => leggenda(voluta, Object.keys(LEGGENDE[voluta].frasi)[0], { forza: true }), 600);
    return;
  }
  // Piero Angela: si studia a notte fonda
  const ora = new Date().getHours();
  if (ora >= 0 && ora < 5) setTimeout(() => leggenda('piero', 'notte'), 4000);

  // Bud Spencer: cinque tocchi di fila su una mascotte
  let tocchi = 0, ultimo = 0;
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('img.mascotte, .fmt-faccia')) return;
    const ora2 = Date.now();
    tocchi = ora2 - ultimo < 900 ? tocchi + 1 : 1;
    ultimo = ora2;
    if (tocchi >= 5) { tocchi = 0; leggenda('bud', 'tocco', { forza: true }); }
  });
}

/* Piero Angela: terza lezione segnata come letta nello stesso giorno. */
export function lezioneLetta() {
  const s = leggi();
  if (s.lettureGiorno !== oggi()) { s.lettureGiorno = oggi(); s.letture = 0; }
  s.letture = (s.letture || 0) + 1;
  scrivi(s);
  if (s.letture === 3) leggenda('piero', 'letture');
}

const CSS = `
.leg-pop {
  position: fixed; z-index: 70; left: 50%; top: calc(4.5rem + env(safe-area-inset-top));
  width: min(380px, calc(100vw - 24px)); display: flex; gap: 12px; align-items: center;
  padding: 14px 16px; cursor: pointer; background: var(--grad-night, var(--surface)); color: var(--ink);
  border: var(--stroke) solid var(--gold); border-radius: var(--radius); box-shadow: var(--shadow-lg), var(--glow-gold);
  visibility: hidden; opacity: 0; transform: translate(-50%, -18px) scale(.92);
  transition: transform var(--dur) var(--ease-pop), opacity var(--dur-fast), visibility 0s var(--dur);
}
.leg-pop.su { visibility: visible; opacity: 1; transform: translate(-50%, 0); transition-delay: 0s; }
.leg-icona { flex: none; display: grid; place-items: center; width: 96px; }
.leg-icona img { display: block; width: 96px; height: 96px; object-fit: contain; filter: drop-shadow(3px 3px 0 var(--outline)); }
.leg-icona.leg-emoji {
  width: 64px; height: 64px; font-size: 2.25rem; line-height: 1;
  background: var(--grad-gold); border: var(--stroke) solid var(--outline); border-radius: 50%; box-shadow: var(--shadow-sm);
}
.leg-corpo { min-width: 0; display: grid; gap: 2px; }
.leg-targa {
  width: fit-content; padding: 1px 10px; background: var(--red); color: var(--on-red);
  font: 400 .95rem/1.3 var(--font-comic); letter-spacing: .04em; transform: rotate(-2deg);
}
.leg-corpo strong { font: italic 900 1.35rem/1.1 var(--font-display); text-transform: uppercase; color: var(--gold-bright); }
.leg-corpo p { margin: 2px 0 0; max-width: none; font: 600 1rem/1.3 var(--font-body); overflow-wrap: anywhere; }
.leg-corpo small { margin-top: 4px; color: var(--muted); font-size: .8125rem; }
@keyframes leg-scossa {
  0%, 100% { transform: translate(0, 0); }
  15% { transform: translate(-9px, 3px) rotate(-.6deg); }
  35% { transform: translate(8px, -3px) rotate(.6deg); }
  55% { transform: translate(-6px, 2px); }
  75% { transform: translate(4px, -1px); }
}
.leg-scossa { animation: leg-scossa .5s var(--ease-out); }
@media (prefers-reduced-motion: reduce) { .leg-pop { transition: none; } .leg-scossa { animation: none; } }
`;
