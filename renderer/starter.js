/* Plume — pastilles de départ d'un document vide (« Notes de réunion », « Brouillon d'e-mail », « Suivi des tâches », « Plus »).
 *
 * Elles flottent à droite du curseur, sur la première ligne, tant que le document est vide, et disparaissent dès qu'on écrit
 * quoi que ce soit. Elles sont dessinées dans un calque à part (jamais dans le texte) : rien n'est enregistré, exporté ni imprimé.
 * Réglage : Paramètres → Édition → « Suggestions dans un document vide ».
 */
(function () {
  'use strict';
  const { $, h } = P;
  const ed = P.editor;
  const state = P.state;
  const scroller = $('#scroller');
  if (!scroller || !ed) return;

  const CHIP_H = 28;
  const app = () => P.app;
  const B = () => P.blocks || {};

  /** Rend le focus et le curseur à l'éditeur (début de la première ligne si le curseur n'y est pas), avant d'insérer un bloc. */
  function backToEditor() {
    const sel = window.getSelection();
    if (!(sel.rangeCount && ed.contains(sel.anchorNode))) {
      ed.focus();
      const r = document.createRange();
      const p = ed.firstElementChild;
      if (p) { r.setStart(p, 0); r.collapse(true); sel.removeAllRanges(); sel.addRange(r); }
    }
    P.saveSel();
  }
  const run = (fn) => () => { if (typeof fn !== 'function') return; backToEditor(); fn(); };

  function moreItems() {
    const b = B();
    const items = [
      { label: 'Liste de tâches', icon: 'i-checklist', action: run(b.checklist) },
      { label: 'Tableau…', icon: 'i-table', action: run(b.table) },
      { label: 'Encadré', items: (P.CALLOUTS || []).map((c) => ({ label: c.label, action: run(() => P.insertCallout(c.kind)) })) },
      { label: 'Sommaire', action: run(b.toc) },
      { label: 'Image…', icon: 'i-image', action: run(b.image) },
      '-',
      { label: 'Demander à l’IA…', icon: 'i-sparkle', hint: 'Ctrl+Alt+J', action: run(() => P.ai && P.ai.ui.ask()) },
      { label: 'Générer un plan', icon: 'i-sparkle', action: run(() => P.ai && P.ai.ui.start('outline', {})) },
      '-',
      { label: 'Nouveau à partir d’un modèle…', icon: 'i-doc', action: () => { const a = app(); if (a && a.goHome) { a.goHome(); if (P.home) P.home.showTemplates(); } } },
      { label: 'Toutes les puces et tous les blocs', icon: 'i-at', hint: '@', action: () => { backToEditor(); if (P.actions && P.actions.at) P.actions.at(); } },
    ];
    return items;
  }

  const CHIPS = [
    { id: 'meeting', icon: 'i-doc', label: 'Notes de réunion', run: () => B().meeting && B().meeting() },
    { id: 'mail', icon: 'i-mail', label: 'Brouillon d’e-mail', run: () => B().mail && B().mail() },
    { id: 'tracker', icon: 'i-checklist', label: 'Suivi des tâches', run: () => B().tracker && B().tracker() },
    { id: 'more', icon: 'i-more', label: 'Plus', menu: true },
  ];

  const ov = h('div', { id: 'starter', role: 'group', 'aria-label': 'Pour commencer', hidden: true });
  CHIPS.forEach((c) => {
    const btn = h('button', { type: 'button', class: 'st-chip', 'data-st': c.id });
    btn.append(P.svgIcon(c.icon), h('span', { text: c.label }));
    if (c.menu) btn.setAttribute('aria-haspopup', 'menu');
    btn.addEventListener('mousedown', (e) => e.preventDefault());   // le curseur reste dans le document
    btn.addEventListener('click', () => {
      backToEditor();
      if (c.menu) P.menu.open(moreItems(), { anchor: btn, align: 'left' });
      else c.run();
    });
    ov.append(btn);
  });
  scroller.append(ov);

  /** Le document est « vide » : un seul paragraphe ordinaire, sans texte ni objet. */
  function emptyPara() {
    if (ed.children.length !== 1) return null;
    const p = ed.firstElementChild;
    if (!p || p.tagName !== 'P' || p.className) return null;
    if (p.textContent.replace(/[\s​ ]/g, '')) return null;
    if (p.querySelector('img, table, ul, ol, hr, div, input, .chip')) return null;
    if (/center|right|justify/.test(p.style.textAlign || '')) return null;
    return p;
  }

  const wanted = () => {
    const a = app();
    return !!(P.settings.get('starter') && a && a.inDoc && a.inDoc() && state.mode === 'edit' && ed.isContentEditable
      && !(P.focus && P.focus.isOn()) && !document.body.classList.contains('focus'));
  };

  let frame = 0;
  function update() {
    frame = 0;
    const p = wanted() ? emptyPara() : null;
    if (!p) { if (!ov.hidden) ov.hidden = true; return; }
    const r = p.getBoundingClientRect();
    if (!r.width || !r.height) { if (!ov.hidden) ov.hidden = true; return; }
    const sr = scroller.getBoundingClientRect();
    const left = r.left - sr.left + scroller.scrollLeft + 14;
    const top = r.top + r.height / 2 - sr.top + scroller.scrollTop - CHIP_H / 2;
    ov.hidden = false;
    ov.style.left = Math.round(left) + 'px';
    ov.style.top = Math.round(top) + 'px';
    ov.style.maxWidth = Math.max(180, Math.round(r.width - 14)) + 'px';
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };

  new MutationObserver(schedule).observe(ed, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  new MutationObserver(schedule).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-mode'] });
  if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(schedule); ro.observe(ed); ro.observe(scroller); }
  window.addEventListener('resize', schedule);
  ed.addEventListener('input', schedule);
  P.settings.onChange((k) => { if (k === 'starter' || k === '*' || k === 'pageZoom' || k === 'outline' || k === 'uiZoom' || k === 'compact') schedule(); });
  // Changements de page (onglet, accueil, panneau latéral) qui déplacent la feuille sans que rien d'autre ne bouge
  setInterval(() => { if (!document.hidden) schedule(); }, 500);
  schedule();

  P.starter = { refresh: schedule, isShown: () => !ov.hidden };
})();
