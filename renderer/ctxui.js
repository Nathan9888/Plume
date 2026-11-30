/* Plume — menus contextuels (clic droit) dans toute l'interface, hors du texte du document (voir ctxmenu.js pour celui-ci).
 *
 * Ordre de recherche du menu pour l'élément cliqué :
 *   1. champ de saisie  → Annuler, Couper, Copier, Coller, Supprimer, Tout sélectionner ;
 *   2. un élément (ou l'un de ses parents) qui porte sa propre fonction `__ctx` → son menu (cartes de documents, onglets, accueil…) ;
 *   3. la première règle de zone (liste RULES ci-dessous) ;
 *   4. un menu général : jamais de clic droit « sans réponse ».
 * Majuscule + clic droit laisse passer le menu natif du navigateur (diagnostic). */
(function () {
  'use strict';
  const { $, $$ } = P;
  const A = () => P.app;
  const S = () => P.settings;
  const nat = () => (typeof native !== 'undefined' ? native : null);
  const ro = () => P.state.mode === 'view';
  const selText = () => { const s = window.getSelection(); return s ? s.toString() : ''; };
  const trim = (t) => String(t || '').replace(/\s+/g, ' ').trim();

  const FIELD = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=button]):not([type=submit]):not([type=file]):not([type=hidden]), textarea';

  /* ---------- Champs de saisie ---------- */
  function fieldItems(f) {
    const lock = !!(f.readOnly || f.disabled);
    const secret = f.type === 'password';
    let a = null, b = null;
    try { a = f.selectionStart; b = f.selectionEnd; } catch (_) { /* type sans sélection (nombre, courriel…) */ }
    const hasSel = (a != null ? a !== b : !!selText()) && !secret;
    const run = (cmd) => () => { f.focus(); const n = nat(); if (n && n.editCmd) n.editCmd(cmd); else document.execCommand(cmd); };
    return [
      { label: 'Annuler', hint: 'Ctrl+Z', disabled: lock, action: () => { f.focus(); document.execCommand('undo'); } },
      '-',
      { label: 'Couper', hint: 'Ctrl+X', disabled: lock || !hasSel, action: run('cut') },
      { label: 'Copier', hint: 'Ctrl+C', disabled: !hasSel, action: run('copy') },
      { label: 'Coller', hint: 'Ctrl+V', disabled: lock, action: run('paste') },
      { label: 'Supprimer', disabled: lock || !hasSel, action: () => { f.focus(); document.execCommand('delete'); } },
      '-',
      { label: 'Tout sélectionner', hint: 'Ctrl+A', disabled: !f.value, action: () => { f.focus(); f.select(); } },
    ];
  }

  /* ---------- Outils pour construire les menus ---------- */
  /** Une carte des panneaux latéraux : ses propres boutons deviennent les entrées du menu (le danger en dernier). */
  function cardItems(card) {
    const list = [];
    const reply = card.querySelector('.reply-in');
    if (reply) list.push({ label: 'Répondre', icon: 'i-comment', action: () => reply.focus() });
    const btns = Array.from(card.querySelectorAll('.actions button, .as-acts button'));
    const entry = (bt) => ({ label: trim(bt.textContent).replace(/^✉\s*/, ''), disabled: bt.disabled, action: () => bt.click() });
    btns.filter((bt) => !bt.classList.contains('danger')).forEach((bt) => list.push(entry(bt)));
    const field = card.querySelector('input[type=text]:not(.reply-in)');
    const src = card.querySelector('.txt') || card.querySelector('.quote');
    const txt = field ? field.value : src ? trim(src.textContent) : '';
    if (txt && !btns.some((bt) => /^copier/i.test(trim(bt.textContent)))) {
      if (list.length) list.push('-');
      list.push({ label: field ? 'Copier la valeur' : 'Copier le texte', icon: 'i-copy', action: () => P.copyText(txt) });
    }
    const dangers = btns.filter((bt) => bt.classList.contains('danger'));
    if (dangers.length) { if (list.length) list.push('-'); dangers.forEach((bt) => list.push(Object.assign(entry(bt), { icon: 'i-trash' }))); }
    return list;
  }

  const viewItems = () => { const m = P.menu.MENUS.find((x) => x.label === 'Affichage'); return m ? m.items() : []; };
  const PANELS = [['comments', 'Commentaires'], ['suggestions', 'Suggestions'], ['versions', 'Versions'], ['variables', 'Variables']];
  const panelItems = () => PANELS.map(([k, l]) => ({ label: l, checked: () => { const b = $('#sidetabs button.on'); return !$('#side').hidden && !!b && b.dataset.tab === k; }, action: () => P.showPanel(k) }));
  const assistantItem = () => ({ label: 'Assistant IA', icon: 'i-sparkle', checked: () => !!(P.assistant && P.assistant.isOpen()), action: () => P.assistant && P.assistant.toggle() });
  const settingsItems = () => [
    { label: 'Paramètres…', icon: 'i-settings', action: () => S().openDialog('appearance') },
    { label: 'Raccourcis clavier', hint: 'Ctrl+/', icon: 'i-keyboard', action: () => S().openDialog('shortcuts') },
    { label: 'Tutoriel de Plume…', icon: 'i-bulb', action: () => P.tour && P.tour.start() },
  ];
  const newOpen = () => [
    { label: 'Nouveau document', hint: 'Ctrl+N', icon: 'i-doc', action: () => A().newDoc() },
    { label: 'Ouvrir un fichier…', hint: 'Ctrl+O', icon: 'i-folder', action: () => A().openDoc() },
  ];

  /** Menu général : pour tout endroit qui n'a pas de menu plus précis. */
  function appItems() {
    const inDoc = A().inDoc();
    return [
      ...newOpen(),
      ...(inDoc ? [{ label: 'Retour à l’accueil', action: () => A().goHome() }, '-',
        { label: 'Affichage', items: viewItems }, { label: 'Panneau latéral', items: panelItems },
        { label: 'Palette de commandes…', hint: 'Ctrl+Maj+P', icon: 'i-search', action: () => P.palette.open() }] : []),
      '-',
      ...settingsItems(),
    ];
  }

  /** Dans une boîte de dialogue ou une fenêtre : seulement copier et tout sélectionner. */
  function modalItems(root) {
    return [
      { label: 'Copier', hint: 'Ctrl+C', disabled: !selText(), action: () => P.copyText(selText()) },
      { label: 'Tout sélectionner', hint: 'Ctrl+A', action: () => { const r = document.createRange(); r.selectNodeContents(root); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } },
    ];
  }

  function docMenu() {
    const a = A();
    return [
      { label: 'Enregistrer', hint: 'Ctrl+S', icon: 'i-save', action: () => a.save(false) },
      { label: a.isCloud && a.isCloud() ? 'Enregistrer une copie sur l’ordinateur…' : 'Enregistrer sous…', hint: 'F12', action: () => a.save(true) },
      ...(a.canCloud && a.canCloud() && P.sync && P.sync.account.configured ? [{ label: 'Partager…', icon: 'i-person-plus', action: () => P.share && P.share.open() }] : []),
      { label: 'Historique des versions', icon: 'i-history', action: () => P.showPanel('versions') },
      { label: 'Imprimer', hint: 'Ctrl+P', icon: 'i-print', action: () => a.print() },
      '-',
      { label: 'Affichage', items: viewItems },
      { label: 'Panneau latéral', items: panelItems },
      { label: 'Palette de commandes…', hint: 'Ctrl+Maj+P', icon: 'i-search', action: () => P.palette.open() },
      '-',
      ...settingsItems(),
    ];
  }

  /* ---------- Règles par zone (de la plus précise à la plus générale) ---------- */
  const RULES = [
    ['#outline-body .outline-item', (el) => {
      const items = $$('#outline-body .outline-item');
      const heads = Array.from(P.editor.querySelectorAll('h1, h2, h3')).filter((n) => n.textContent.trim());
      const node = heads[items.indexOf(el)];
      return [
        { label: 'Aller à cette section', icon: 'i-outline', disabled: !node, action: () => node && node.scrollIntoView({ block: 'start', behavior: 'smooth' }) },
        { label: 'Copier le titre', icon: 'i-copy', action: () => P.copyText(trim(el.textContent)) },
      ];
    }],
    ['#outline', () => [
      { label: 'Insérer un sommaire', disabled: ro(), action: () => { const f = P.actions.toc; if (f) f(); } },
      '-',
      { label: 'Fermer le plan', icon: 'i-close', action: () => S().set('outline', false) },
    ]],
    ['#aipanel .as-msg, #sidebody .as-msg', (el) => {
      const own = cardItems(el);
      return own.length ? own : [{ label: 'Copier', icon: 'i-copy', action: () => P.copyText(el.innerText) }];
    }],
    ['#sidebody .card', (el) => cardItems(el)],
    ['#aipanel', () => {
      const A = P.assistant;
      return [
        { label: 'Nouvelle conversation', icon: 'i-edit', action: () => A.newChat() },
        { label: A.isRetracted() ? 'Déployer l’assistant' : 'Rétracter vers le bas', icon: 'i-chev-down', action: () => A.fold() },
        { label: 'Remettre à sa place', action: () => A.home() },
        '-',
        { label: 'Fermer l’assistant', icon: 'i-close', action: () => A.close() },
      ];
    }],
    ['#side, #siderail', () => [
      ...panelItems(),
      assistantItem(),
      '-',
      { label: 'Fermer le panneau', icon: 'i-close', action: () => { $('#side').hidden = true; } },
    ]],
    ['#findbar', () => [
      { label: 'Résultat suivant', action: () => $('#find-next').click() },
      { label: 'Résultat précédent', action: () => $('#find-prev').click() },
      { label: 'Remplacer', disabled: ro(), action: () => $('#find-rep').click() },
      { label: 'Tout remplacer', disabled: ro(), action: () => $('#find-all').click() },
      '-',
      { label: 'Fermer la recherche', icon: 'i-close', action: () => $('#find-close').click() },
    ]],
    ['#status', () => [
      { label: 'Nombre de mots', hint: 'Ctrl+Maj+C', icon: 'i-info', action: () => P.tools && P.tools.wordCount() },
      '-',
      ...viewItems(),
    ]],
    ['#chrome', () => docMenu()],
    ['#canvas, #scroller, #workspace, #docview', () => [
      { label: 'Coller', hint: 'Ctrl+V', disabled: ro(), action: () => { P.restoreSel(); const n = nat(); if (n && n.editCmd) n.editCmd('paste'); } },
      { label: 'Tout sélectionner', hint: 'Ctrl+A', action: () => { P.restoreSel(); const n = nat(); if (n && n.editCmd) n.editCmd('selectAll'); } },
      '-',
      { label: 'Rechercher et remplacer…', hint: 'Ctrl+H', icon: 'i-search', action: () => P.openFind() },
      ...viewItems(),
    ]],
    ['#tabstrip', () => [
      ...newOpen(),
      '-',
      { label: 'Fermer tous les onglets', disabled: !A().tabCount(), action: () => A().closeAll() },
    ]],
  ];

  /* ---------- Gestionnaire ---------- */
  function resolve(t, e) {
    if (t.matches && t.matches(FIELD)) return fieldItems(t);
    for (let n = t; n && n !== document; n = n.parentElement) {
      if (typeof n.__ctx === 'function') { const r = n.__ctx(e); if (r && r.length) return r; }
    }
    for (const [sel, build] of RULES) {
      const el = t.closest(sel);
      if (!el) continue;
      const r = build(el, e);
      if (r && r.length) return r;
    }
    const m = t.closest('.overlay, .modal');
    return m ? modalItems(m) : appItems();
  }

  document.addEventListener('contextmenu', (e) => {
    if (e.defaultPrevented || e.shiftKey) return;                     // le texte du document : ctxmenu.js
    const t = e.target instanceof Element ? e.target : (e.target && e.target.parentElement);
    if (!t) return;
    e.preventDefault();
    if (t.closest('#pop, .menu, #toast')) return;                       // pas de menu dans un menu
    let x = e.clientX, y = e.clientY;
    if (!x && !y) { const r = t.getBoundingClientRect(); x = r.left + Math.min(24, r.width / 2); y = r.bottom - 4; }   // touche « Menu » du clavier
    if (t.matches && t.matches(FIELD) && document.activeElement !== t) t.focus();
    let list;
    try { list = resolve(t, e); } catch (err) { list = appItems(); }
    // texte sélectionné ailleurs que dans un champ : « Copier » en tête
    const sel = selText();
    if (sel && !(t.matches && t.matches(FIELD)) && !t.closest('.overlay, .modal')) list = [{ label: 'Copier', hint: 'Ctrl+C', icon: 'i-copy', action: () => P.copyText(sel) }, '-', ...list];
    P.menu.open(list, { x, y });
  }, false);

  // avatar (compte et paramètres) : propre menu, qui prime sur celui de la page où il se trouve
  $$('[data-profile]').forEach((b) => {
    b.__ctx = () => [
      { label: 'Compte et paramètres', icon: 'i-person', action: () => b.click() },
      ...settingsItems(),
      { label: 'À propos de Plume', icon: 'i-info', action: () => S().openDialog('about') },
    ];
  });

  P.ctx = { fieldItems, cardItems, appItems };
})();
