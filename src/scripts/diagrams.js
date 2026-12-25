// Schemi (Mermaid): carica la libreria, applica il tema del sito e disegna ogni `pre.mermaid`.
// Uso: <script>import '../scripts/diagrams.js';</script> una volta nel layout. Nessuna opzione.
// - Colori e font vengono dai token di global.css (--surface, --ink, --blue-bright, ...).
// - Uno schema che non entra nello schermo viene girato (orizzontale <-> verticale) se così è più
//   stretto: stessi riquadri e stesse frecce. `<Diagram fisso />` lo impedisce (es. se sinistra/destra contano).
// - Gli schemi larghi scorrono in orizzontale invece di rimpicciolirsi, e si aprono a tutto schermo.
import css from './diagrams.css?inline';

const MERMAID_URL = 'https://cdn.jsdelivr.net/npm/mermaid@11.17.2/dist/mermaid.esm.min.mjs';
const MIN_SCALE = 0.85; // sotto questa scala il testo (16px) diventa faticoso: meglio scorrere

// Legge un token e lo riduce a un colore rgb che Mermaid sa elaborare.
function color(name, fallback) {
  const probe = document.createElement('i');
  probe.style.color = `var(${name}, ${fallback})`;
  document.body.append(probe);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.fillStyle = fallback;
  ctx.fillStyle = getComputedStyle(probe).color;
  probe.remove();
  return ctx.fillStyle;
}

function config() {
  const surface = color('--surface', '#10172f');
  const surface2 = color('--surface-2', '#19223f');
  const node = color('--info-soft', '#10294d');
  const ink = color('--ink', '#f2f4ff');
  const line = color('--blue-bright', '#74c8ff');
  const border = color('--border', '#33406e');
  const fontFamily = getComputedStyle(document.body).fontFamily;
  const phone = innerWidth < 600;
  return {
    startOnLoad: false,
    securityLevel: 'loose',
    suppressErrorRendering: true,
    look: 'handDrawn',
    handDrawnSeed: 7, // tratto identico a ogni visita
    theme: 'base',
    fontFamily,
    themeVariables: {
      fontFamily,
      fontSize: '16px',
      darkMode: true,
      background: surface,
      primaryColor: node,
      primaryTextColor: ink,
      primaryBorderColor: line,
      secondaryColor: surface2,
      tertiaryColor: surface2,
      textColor: ink,
      lineColor: line,
      edgeLabelBackground: surface,
      clusterBkg: surface2,
      clusterBorder: border,
      titleColor: ink,
    },
    flowchart: {
      htmlLabels: true,
      useMaxWidth: false,
      wrappingWidth: phone ? 170 : 220,
      nodeSpacing: phone ? 18 : 32,
      rankSpacing: phone ? 34 : 44,
      padding: phone ? 9 : 12,
    },
  };
}

// Evidenziazioni disponibili negli schemi: `class A ok` (anche ko, warn, info).
function highlights() {
  return ['ok', 'ko', 'warn', 'info']
    .map((k) => `\n  classDef ${k} fill:${color(`--${k}-soft`, '#10294d')},stroke:${color(`--${k}`, '#74c8ff')},stroke-width:3px`)
    .join('');
}

// Riempie lo spazio fino a MIN_SCALE; oltre, lo schema scorre.
function fit(view) {
  const svg = view.querySelector('svg');
  if (!svg || !view.clientWidth) return;
  const { width, height } = svg.viewBox.baseVal;
  const scale = Math.min(1, Math.max(MIN_SCALE, view.clientWidth / width));
  svg.style.width = `${width * scale}px`;
  svg.style.height = `${height * scale}px`;
  const scrolls = width * scale > view.clientWidth + 1;
  view.parentElement.classList.toggle('scorre', scrolls);
  if (scrolls) view.tabIndex = 0;
  else view.removeAttribute('tabindex');
}

let dialog;
function zoom(view, label) {
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.className = 'schema-zoom';
    dialog.innerHTML = `
      <div class="schema-barra">
        <button type="button" data-z="0.8" aria-label="Riduci">−</button>
        <button type="button" data-z="1.25" aria-label="Ingrandisci">+</button>
        <button type="button" data-z="0">Adatta</button>
        <button type="button" data-chiudi>Chiudi</button>
      </div>
      <div class="schema-tela" tabindex="0"></div>`;
    document.body.append(dialog);
  }
  const svg = view.querySelector('svg');
  const canvas = dialog.querySelector('.schema-tela');
  const { width, height } = svg.viewBox.baseVal;
  const set = (s) => {
    scale = Math.min(4, Math.max(0.2, s));
    svg.style.width = `${width * scale}px`;
    svg.style.height = `${height * scale}px`;
  };
  const whole = () => Math.min(2, (canvas.clientWidth - 32) / width, (canvas.clientHeight - 32) / height);
  let scale = 1;
  dialog.setAttribute('aria-label', label);
  view.style.minHeight = `${view.offsetHeight}px`; // la pagina non salta mentre l'svg è nel dialogo
  canvas.replaceChildren(svg);
  dialog.showModal();
  set(Math.max(1, whole()));
  dialog.onclick = (e) => {
    const b = e.target.closest('button');
    if (e.target === dialog || b?.hasAttribute('data-chiudi')) dialog.close();
    else if (b) set(Number(b.dataset.z) ? scale * Number(b.dataset.z) : whole());
  };
  dialog.onclose = () => {
    view.append(svg);
    view.style.minHeight = '';
    fit(view);
  };
}

const widthOf = (svg) => Number(svg.match(/viewBox="\S+ \S+ (\S+)/)?.[1]) || 0;

const HEAD = /^((?:\s*%%\{.*\}%%)?\s*(?:flowchart|graph)\s+)(LR|TB|TD)\b/;
// Orientamento originale se ci sta; altrimenti quello girato, se è nettamente più stretto.
async function narrowest(mermaid, code, id, space) {
  const { svg } = await mermaid.render(id, code);
  const dir = code.match(HEAD)?.[2];
  if (!dir || widthOf(svg) * MIN_SCALE <= space) return svg;
  let best = svg;
  const groups = [...code.matchAll(/^\s*subgraph\s+(\w+)/gm)].map((m) => m[1]);
  // con i gruppi: affiancati, poi impilati nell'ordine in cui sono scritti (~~~ = legame invisibile)
  const turned = groups.length ? [['TB', ''], ['TB', `\n  ${groups.join(' ~~~ ')}`]] : [[dir === 'LR' ? 'TB' : 'LR', '']];
  for (const [n, [d, links]] of turned.entries()) {
    // anche i sottogruppi seguono la direzione: da soli Mermaid li disporrebbe al contrario
    const source = code
      .replace(/^\s*direction\s+\w+\s*$/gm, '')
      .replace(HEAD, `$1${d}`)
      .replace(/^(\s*subgraph\b.*)$/gm, '$1\n    direction TB') + links;
    const other = (await mermaid.render(`${id}-${n}`, source)).svg;
    if (widthOf(other) < widthOf(best) * 0.85) best = other;
  }
  return best;
}

async function draw(mermaid, pre, i, extra) {
  // nei pre scritti a mano <br/> è diventato un vero elemento: torna testo
  pre.querySelectorAll('br').forEach((br) => br.replaceWith('<br/>'));
  const code = pre.textContent.trimEnd() + extra;
  const figure = pre.closest('.diagram');
  const space = pre.clientWidth || figure?.clientWidth || innerWidth;
  const label = figure?.querySelector('figcaption')?.textContent.trim() || 'Schema';
  try {
    const svg = await narrowest(mermaid, code, `schema-${i}`, pre.hasAttribute('data-fisso') ? Infinity : space);
    const box = document.createElement('div');
    box.className = 'schema';
    box.innerHTML = '<div class="schema-vista"></div><button type="button" class="schema-apri">Ingrandisci</button>';
    const view = box.firstElementChild;
    view.innerHTML = svg;
    const el = view.querySelector('svg');
    el.style.maxWidth = 'none';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', label);
    box.lastElementChild.setAttribute('aria-label', `Ingrandisci: ${label}`);
    box.lastElementChild.addEventListener('click', () => zoom(view, label));
    pre.replaceWith(box);
    new ResizeObserver(() => fit(view)).observe(view);
    fit(view);
    // Se scorre, parte dal primo riquadro (la radice), non da un angolo vuoto.
    const first = el.querySelector('.nodes > g:not(.root)')?.getBoundingClientRect();
    if (first) view.scrollLeft = first.x + first.width / 2 - view.getBoundingClientRect().x - view.clientWidth / 2;
  } catch (err) {
    console.error('[schemi]', label, err);
    pre.dataset.errore = String(err?.message || err);
  }
}

async function start() {
  const pres = [...document.querySelectorAll('pre.mermaid')];
  if (!pres.length) return;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  document.documentElement.classList.add('schemi-in-corso');
  try {
    // Il font va caricato prima: Mermaid misura il testo per dimensionare i riquadri.
    const font = getComputedStyle(document.body).fontFamily;
    const [{ default: mermaid }] = await Promise.all([
      import(/* @vite-ignore */ MERMAID_URL),
      Promise.race([
        Promise.all([document.fonts.load(`16px ${font}`), document.fonts.load(`700 16px ${font}`)]).catch(() => {}),
        new Promise((r) => setTimeout(r, 3000)),
      ]),
    ]);
    mermaid.initialize(config());
    const extra = highlights();
    for (const [i, pre] of pres.entries()) await draw(mermaid, pre, i, extra);
  } catch (err) {
    console.error('[schemi] Mermaid non caricato', err); // resta visibile il testo dello schema
  }
  document.documentElement.classList.remove('schemi-in-corso');
  document.documentElement.dataset.schemi = 'pronti';
}

start();
