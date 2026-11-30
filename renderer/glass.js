/* Plume — « verre liquide » (variante Regular) pour tout ce qui se superpose au contenu : menus, fenêtres, bulles, barres flottantes, infobulles.
 *
 * Le rendu combine : un léger flou, une saturation accrue, une RÉFRACTION des bords (filtre SVG « displacement map » appliqué à l'arrière-plan
 * avec backdrop-filter), de fines franges colorées (aberration chromatique : rouge, vert et bleu se décalent un peu différemment),
 * un liseré lumineux directionnel et une ombre portée douce. Les styles sont dans chrome.css (section « Verre liquide »).
 *
 * La carte de déplacement dépend de la taille de l'élément : elle est dessinée sur un canvas puis mise en cache par taille.
 * Seuls les navigateurs Chromium (Electron, Chrome, Edge) savent appliquer un filtre SVG en arrière-plan ; ailleurs (Firefox, Safari)
 * il reste le verre dépoli (flou + saturation) – le réglage « Verre liquide » peut aussi être coupé dans Paramètres. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  /** Tout ce qui flotte au-dessus du document ou de l'interface. */
  const SEL = '.menu, .pop-card, #selbar, .em-pop, #spellpill, #spellcard, #aicard, #voicecard, .crop-bar, #findbar, #atmenu, #tip, #toast, #focuspill, .modal, .settings, .cmt-pop, .pal, #aipanel, #tourcard';
  /** Grands panneaux de lecture : un peu plus de matière pour que le texte reste net. */
  const PANEL = '.modal, .settings, .pal, .pop-card, .cmt-pop, #aicard, #spellcard, .em-pop, #voicecard, #aipanel, #tourcard';
  const root = document.documentElement;
  const supported = /Chrome\/\d+/.test(navigator.userAgent) && !!(window.CSS && CSS.supports && CSS.supports('backdrop-filter', 'blur(1px)'));
  const MAX_FILTERS = 48;

  let defs = null;
  const filters = new Map();           // id → <filter>
  const tracked = new WeakSet();
  let on = true;

  const ensureDefs = () => {
    if (defs && defs.isConnected) return defs;
    defs = document.createElementNS(NS, 'svg');
    defs.setAttribute('width', '0'); defs.setAttribute('height', '0'); defs.setAttribute('aria-hidden', 'true');
    defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    document.body.append(defs);
    return defs;
  };

  /** Carte de déplacement : au centre « neutre » (128,128), le long du bord un vecteur qui pointe vers l'intérieur (R = x, V = y). */
  function makeMap(w, h, r, bw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const img = g.createImageData(w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) { d[i] = 128; d[i + 1] = 128; d[i + 2] = 128; d[i + 3] = 255; }
    const L = Math.max(bw, r) + 1;
    const cx = w / 2, cy = h / 2, hx = w / 2 - r, hy = h / 2 - r;
    const px = (x, y) => {
      const X = x + 0.5, Y = y + 0.5;
      const sx = X < cx ? -1 : 1, sy = Y < cy ? -1 : 1;
      const qx = Math.abs(X - cx) - hx, qy = Math.abs(Y - cy) - hy;
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
      const out = Math.hypot(ox, oy);
      const depth = -(out + Math.min(Math.max(qx, qy), 0) - r);     // distance au bord (> 0 à l'intérieur)
      if (depth < 0 || depth >= bw) return;
      let nx, ny;
      if (out > 0) { nx = sx * ox / out; ny = sy * oy / out; } else if (qx > qy) { nx = sx; ny = 0; } else { nx = 0; ny = sy; }
      const t = depth / bw;
      const m = Math.pow(1 - t, 2.2);                              // lèvre convexe : déplacement maximal au bord, nul à la fin du biseau
      const i = (y * w + x) * 4;
      d[i] = Math.round(128 - 127 * nx * m);
      d[i + 1] = Math.round(128 - 127 * ny * m);
    };
    for (let y = 0; y < h; y++) {
      if (y >= L && y < h - L) { for (let x = 0; x < L; x++) px(x, y); for (let x = w - L; x < w; x++) px(x, y); } else for (let x = 0; x < w; x++) px(x, y);
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL('image/png');
  }

  const channel = (name, m) => {
    const e = document.createElementNS(NS, 'feColorMatrix');
    e.setAttribute('in', name); e.setAttribute('type', 'matrix'); e.setAttribute('values', m);
    return e;
  };

  /** Filtre SVG (réfraction + aberration chromatique) pour un élément de w × h pixels. */
  function filterFor(w, h, r) {
    const id = 'lgf-' + w + 'x' + h + '-' + r;
    if (filters.has(id)) return id;
    const bw = Math.max(6, Math.min(18, Math.round(Math.min(w, h) * 0.3)));
    const S = bw * 1.7;                                              // amplitude maximale (px) : plus grand = plus de réfraction
    const ca = 0.085;                                                 // franges colorées
    const f = document.createElementNS(NS, 'filter');
    f.setAttribute('id', id);
    f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('primitiveUnits', 'userSpaceOnUse');
    f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', String(w)); f.setAttribute('height', String(h));
    f.setAttribute('color-interpolation-filters', 'sRGB');
    const url = makeMap(w, h, r, bw);
    const im = document.createElementNS(NS, 'feImage');
    im.setAttribute('href', url); im.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
    im.setAttribute('x', '0'); im.setAttribute('y', '0'); im.setAttribute('width', String(w)); im.setAttribute('height', String(h));
    im.setAttribute('preserveAspectRatio', 'none'); im.setAttribute('result', 'map');
    f.append(im);
    [['r', 1, '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0'], ['g', 1 - ca, '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0'], ['b', 1 - 2 * ca, '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0']].forEach(([k, k2, m]) => {
      const dm = document.createElementNS(NS, 'feDisplacementMap');
      dm.setAttribute('in', 'SourceGraphic'); dm.setAttribute('in2', 'map'); dm.setAttribute('scale', (S * k2).toFixed(2));
      dm.setAttribute('xChannelSelector', 'R'); dm.setAttribute('yChannelSelector', 'G'); dm.setAttribute('result', 'd' + k);
      f.append(dm);
      const cm = channel('d' + k, m); cm.setAttribute('result', 'c' + k);
      f.append(cm);
    });
    const b1 = document.createElementNS(NS, 'feBlend');
    b1.setAttribute('in', 'cr'); b1.setAttribute('in2', 'cg'); b1.setAttribute('mode', 'screen'); b1.setAttribute('result', 'rg');
    const b2 = document.createElementNS(NS, 'feBlend');
    b2.setAttribute('in', 'rg'); b2.setAttribute('in2', 'cb'); b2.setAttribute('mode', 'screen');
    f.append(b1, b2);
    ensureDefs().append(f);
    filters.set(id, f);
    if (filters.size > MAX_FILTERS) prune();
    return id;
  }

  /** Retire les filtres que plus aucun élément n'utilise. */
  function prune() {
    const used = new Set(Array.from(document.querySelectorAll('[data-lgf]')).map((e) => e.dataset.lgf));
    for (const [id, f] of filters) { if (!used.has(id)) { f.remove(); filters.delete(id); } }
  }

  function sync(el) {
    if (!on || !supported) { el.style.removeProperty('--lg-bf'); delete el.dataset.lgf; return; }
    const w = el.offsetWidth, h = el.offsetHeight;
    if (w < 12 || h < 12) return;
    const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const r = Math.round(Math.min(rad, w / 2, h / 2));
    const id = filterFor(w, h, r);
    if (el.dataset.lgf === id) return;
    el.dataset.lgf = id;
    const panel = el.matches(PANEL);
    // plus le verre est transparent (--lg-s < 0), plus il floute ce qu'il recouvre : le texte reste lisible
    el.style.setProperty('--lg-bf', 'blur(calc(' + (panel ? 7 : 4.5) + 'px + max(var(--lg-s, 0) * -1, 0) * 12px)) saturate(1.75) brightness(1.03) url(#' + id + ')');
  }

  const ro = new ResizeObserver((list) => { for (const e of list) sync(e.target); });
  function track(el) {
    if (tracked.has(el)) return;
    tracked.add(el);
    el.classList.add('lg');
    if (el.matches(PANEL)) el.classList.add('lg-panel');
    ro.observe(el);
  }
  function scan(node) {
    if (!(node instanceof Element)) return;
    if (node.matches(SEL)) track(node);
    node.querySelectorAll && node.querySelectorAll(SEL).forEach(track);
  }
  function unscan(node) {
    if (!(node instanceof Element)) return;
    const f = (e) => { if (tracked.has(e)) ro.unobserve(e); };
    if (node.matches(SEL)) f(node);
    node.querySelectorAll && node.querySelectorAll(SEL).forEach(f);
  }

  function refresh() {
    const s = P.settings ? P.settings.get('liquidGlass') : true;
    on = s !== false;
    root.dataset.glass = on ? 'on' : 'off';
    document.querySelectorAll('.lg').forEach((e) => { delete e.dataset.lgf; sync(e); });
  }

  function init() {
    new MutationObserver((muts) => {
      for (const m of muts) { m.addedNodes.forEach(scan); m.removedNodes.forEach(unscan); }
    }).observe(document.body, { childList: true, subtree: true });
    scan(document.body);
    refresh();
    if (P.settings && P.settings.onChange) P.settings.onChange((k) => { if (k === 'liquidGlass' || k === '*') refresh(); });
  }

  P.glass = { refresh, supported, filters: () => filters.size };
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);
})();
