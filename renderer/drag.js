/* Plume — fenêtres flottantes déplaçables.
 *
 * Boîtes de dialogue, paramètres, palette de commandes, saisie vocale, cartes de l'assistant et de l'orthographe, recherche, panneau de
 * l'assistant… se déplacent en les saisissant par leur barre de titre (ou par une zone vide de la fenêtre) et en les glissant.
 * Le déplacement passe par la propriété CSS « translate » : il s'ajoute à la position calculée par chaque fenêtre sans la remplacer, et
 * ne gêne pas les animations qui utilisent « transform ». Une fenêtre ne peut pas sortir de l'écran : il en reste toujours un bout à saisir.
 * La saisie vocale, la recherche et le panneau de l'assistant retrouvent leur place à la prochaine ouverture ; les autres repartent du centre. */
(function () {
  'use strict';
  const KEY = 'plume.winpos';
  const KEEP_X = 80, KEEP_Y = 40;               // part de la fenêtre qui doit toujours rester visible (px)

  /** sel : la fenêtre · grip : zones de saisie · self : la surface vide de la fenêtre sert aussi de prise · keep : mémorise la position · bounds : zone où elle doit rester (écran par défaut) · below : elle ne passe pas au-dessus de cet élément */
  const WINS = [
    { sel: '.modal', grip: 'h3, .btnrow, .msg, .lead', self: true },
    { sel: '.settings', grip: '.set-nav' },
    { sel: '.pal', grip: '.pal-search, .pal-foot' },
    { sel: '#voicecard', grip: '.vc-head, .vc-tip', self: true, keep: true },
    { sel: '#aicard', grip: '.ai-head, .ai-note, .ai-acts', self: true, fresh: true },
    { sel: '#spellcard', grip: '.sc-head', self: true, fresh: true },
    { sel: '.cmt-pop', grip: '.cp-head, .cp-actions', self: true },
    { sel: '.pop-card', grip: '.pc-head, .pc-foot', self: true },
    { sel: '.em-pop', grip: '.em-searchrow, .em-tabs', self: true },
    { sel: '#findbar', grip: '#find-count', self: true, keep: true },
    { sel: '#aipanel', grip: '.ap-head', bounds: '#workspace', below: '#chrome', keep: true },
  ];
  const SEL = WINS.map((w) => w.sel).join(', ');
  /** Ce qui reste cliquable : un bouton, un champ… n'entame jamais un déplacement. */
  const NO = 'button, a, input, textarea, select, option, label, summary, canvas, [contenteditable="true"], [role="option"], [role="tab"], [role="slider"], [role="listbox"], [role="menuitem"], .no-drag';

  const cfgOf = (el) => WINS.find((w) => el.matches(w.sel)) || null;
  const keyOf = (el, cfg) => el.id || cfg.sel;
  const num = (v) => (Number.isFinite(v) ? v : 0);

  let st = null;
  let justDragged = false;

  const get = (el) => (el._dg ? { x: el._dg.x, y: el._dg.y } : { x: 0, y: 0 });
  function set(el, x, y) {
    x = Math.round(num(x)); y = Math.round(num(y));
    el._dg = { x, y };
    if (!x && !y) el.style.removeProperty('translate'); else el.style.translate = x + 'px ' + y + 'px';
  }

  function boundsOf(cfg) {
    let B = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    if (cfg && cfg.bounds) { const b = document.querySelector(cfg.bounds); if (b) { const r = b.getBoundingClientRect(); if (r.width && r.height) B = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; } }
    if (cfg && cfg.below) { const e = document.querySelector(cfg.below); if (e) { const r = e.getBoundingClientRect(); if (r.height) B.top = Math.max(B.top, r.bottom); } }
    return B;
  }

  /** Ramène la fenêtre dans la zone permise (le déplacement demandé est modifié, la position d'origine ne l'est pas). */
  function limit(rect, dx, dy, B) {
    const kx = Math.min(KEEP_X, rect.width), ky = Math.min(KEEP_Y, rect.height);
    const left = Math.max(B.left - (rect.width - kx), Math.min(rect.left + dx, B.right - kx));
    const top = Math.max(B.top, Math.min(rect.top + dy, B.bottom - ky));
    return [left - rect.left, top - rect.top];
  }

  /** Remet une fenêtre déjà déplacée dans l'écran (après un redimensionnement, ou en retrouvant une position mémorisée). */
  function clamp(el) {
    const cfg = cfgOf(el);
    if (!cfg || !el._dg || el.hidden || !el.offsetWidth) return;
    const [dx, dy] = limit(el.getBoundingClientRect(), 0, 0, boundsOf(cfg));
    if (dx || dy) set(el, el._dg.x + dx, el._dg.y + dy);
  }

  const store = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; } };
  const save = (el, cfg) => {
    const all = store();
    all[keyOf(el, cfg)] = [el._dg.x, el._dg.y];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (_) { /* stockage indisponible */ }
  };

  /** À l'affichage d'une fenêtre : position mémorisée, ou retour au point de départ. */
  function shown(el) {
    const cfg = cfgOf(el);
    if (!cfg || el.hidden) return;
    if (cfg.keep) {
      const p = store()[keyOf(el, cfg)];
      if (Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) && (!el._dg || el._dg.x !== p[0] || el._dg.y !== p[1])) { set(el, p[0], p[1]); clamp(el); }
    } else if (cfg.fresh && el._dg) set(el, 0, 0);
  }

  document.addEventListener('mousedown', (e) => {
    // pas de perte du focus (la zone de saisie garde son curseur) ni de sélection de texte quand on saisit une barre de titre
    if (grabTarget(e)) e.preventDefault();
  }, true);

  function grabTarget(e) {
    if (e.button !== 0 || !(e.target instanceof Element)) return null;
    const t = e.target;
    const win = t.closest(SEL);
    if (!win) return null;
    const cfg = cfgOf(win);
    if (!cfg) return null;
    const ni = t.closest(NO);
    if (ni && win.contains(ni)) return null;
    let ok = !!cfg.self && t === win;
    if (!ok && cfg.grip) { const g = t.closest(cfg.grip); ok = !!g && win.contains(g); }
    return ok ? { win, cfg } : null;
  }

  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    const g = grabTarget(e);
    if (!g) return;
    const cur = get(g.win);
    st = { win: g.win, cfg: g.cfg, sx: e.clientX, sy: e.clientY, ox: cur.x, oy: cur.y, rect: g.win.getBoundingClientRect(), B: boundsOf(g.cfg), live: false, id: e.pointerId };
  }, true);

  document.addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.sx, dy = e.clientY - st.sy;
    if (!st.live) {
      if (Math.hypot(dx, dy) < 4) return;
      st.live = true;
      document.body.classList.add('dragging-win');
      st.win.classList.add('dragging');
    }
    const [lx, ly] = limit(st.rect, dx, dy, st.B);
    set(st.win, st.ox + lx, st.oy + ly);
  }, true);

  function end(e) {
    if (!st || (e && e.pointerId !== st.id)) return;
    const s = st;
    st = null;
    document.body.classList.remove('dragging-win');
    s.win.classList.remove('dragging');
    if (!s.live) return;
    if (s.cfg.keep) save(s.win, s.cfg);
    justDragged = true;                                    // le « click » qui suit le relâchement est ignoré (il ne doit pas fermer ni basculer quoi que ce soit)
    setTimeout(() => { justDragged = false; }, 0);
    s.win.dispatchEvent(new CustomEvent('plume:dragend', { bubbles: false }));
  }
  document.addEventListener('pointerup', end, true);
  document.addEventListener('pointercancel', end, true);
  window.addEventListener('blur', () => end(null));
  window.addEventListener('click', (e) => { if (justDragged) { e.stopPropagation(); e.preventDefault(); } }, true);

  window.addEventListener('resize', () => { document.querySelectorAll(SEL).forEach(clamp); });

  /* Une fenêtre qui se (ré)affiche retrouve sa place mémorisée ; les cartes positionnées près du texte repartent de zéro. */
  const mo = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'attributes') { if (m.target.matches && m.target.matches(SEL)) shown(m.target); continue; }
      m.addedNodes.forEach((n) => {
        if (!(n instanceof Element)) return;
        if (n.matches(SEL)) shown(n);
        n.querySelectorAll(SEL).forEach(shown);
      });
    }
  });
  function init() {
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
    document.querySelectorAll(SEL).forEach(shown);
  }
  if (document.body) init(); else document.addEventListener('DOMContentLoaded', init);

  P.drag = { get, set, clamp, reset: (el) => set(el, 0, 0), save: (el) => { const c = cfgOf(el); if (c && c.keep) save(el, c); }, bounds: (el) => boundsOf(cfgOf(el)), wins: WINS };
})();
