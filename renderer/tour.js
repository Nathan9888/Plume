/* Plume — tutoriel guidé « en surbrillance ».
 *
 * Un tour de l'application, sujet par sujet : l'écran s'assombrit, la zone expliquée reste éclairée (un « projecteur » qui glisse d'une zone à
 * l'autre) et une carte en verre liquide la commente, avec Précédent / Suivant / Passer. La barre de progression est découpée par sujet : un
 * clic sur un sujet y mène directement. Le clavier suffit (← → Entrée Échap).
 *
 * Le tour change de vue tout seul (accueil ↔ document) et ouvre ce qu'il faut montrer (recherche, plan, panneaux, palette, paramètres…),
 * puis remet tout comme avant en le quittant. Depuis l'accueil il travaille dans un document vierge temporaire, refermé à la fin sans rien
 * demander ; depuis un document, il revient sur celui-ci. Il s'affiche seul à la première utilisation (une fois), et se relance depuis
 * Paramètres › Tutoriel, le menu Aide ou la palette de commandes. */
(function () {
  'use strict';
  const { h } = P;
  const KEY = 'plume.tour';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const S = () => P.settings;
  const A = () => P.app;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const calm = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const tb = (n) => '#tb-tools > .grp:nth-of-type(' + n + ')';
  /** Un clic déclenché par le tour lui-même (le tour bloque les clics extérieurs, pas les siens). */
  let free = false;
  const press = (b) => { free = true; try { b.click(); } finally { free = false; } };
  const profileBtn = () => $$('.avatar-btn[data-profile]').find((b) => !!rectOf(b)) || null;

  /** La feuille dépasse l'écran : on n'éclaire que son début, là où l'on commence à écrire. */
  const pageTop = (r) => {
    const c = $('#chrome');
    const top = Math.max(r.top, c ? c.getBoundingClientRect().bottom + 6 : r.top);
    const bottom = Math.min(r.bottom, top + 230);
    return { left: r.left, right: r.right, top, bottom, width: r.width, height: bottom - top };
  };

  /* ---------- Les étapes ---------- */
  /* where : 'any' | 'home' | 'doc' · target : sélecteurs (leur réunion est éclairée ; aucun → carte au centre) · before() peut renvoyer une
   * fonction qui annule ce qu'elle a ouvert · pad/radius : marge et arrondi du projecteur · side : côté préféré de la carte · tb : barre d'outils dépliée */
  function steps() {
    return [
      { topic: 'Bienvenue', icon: 'i-logo', where: 'any', title: 'Bienvenue dans Plume',
        text: 'Un traitement de texte simple et élégant, dont les documents restent sur votre ordinateur. Ce tour guidé met en surbrillance chaque zone de l’application, sujet par sujet.\n**Suivant** pour avancer, **Précédent** pour revenir, **Passer** pour quitter à tout moment — les touches `←` `→` et `Échap` marchent aussi.' },

      { topic: 'Accueil', icon: 'i-home', where: 'home', target: ['.home-head .home-search'], side: 'bottom', title: 'Retrouver un document',
        text: 'Tapez quelques lettres : la liste se filtre en direct sur le titre et le contenu de vos documents. `Ctrl+F` place le curseur ici.' },
      { topic: 'Accueil', icon: 'i-doc', where: 'home', target: ['.tpl-band'], side: 'bottom', title: 'Créer un document',
        text: 'Une page vierge, une lettre, un CV, un rapport, une facture… choisissez un modèle (**Galerie de modèles** pour tous les voir). `Ctrl+N` crée un document vierge à tout moment.' },
      { topic: 'Accueil', icon: 'i-history', where: 'home', target: [() => { const l = $('#recent-list'); return l && l.closest('section'); }], side: 'top', title: 'Vos documents récents',
        text: 'Les documents ouverts récemment sont ici. Triez-les, passez de la grille à la liste, ou ouvrez un fichier de votre ordinateur avec `Ctrl+O`. Un clic droit sur un document donne accès à d’autres actions.' },
      { topic: 'Accueil', icon: 'i-rows', where: 'any', target: ['#tabstrip'], side: 'bottom', title: 'Les onglets',
        text: 'Chaque document s’ouvre dans son propre onglet, comme dans un navigateur. Le **+** (`Ctrl+T`) en crée un, `Ctrl+Tab` passe de l’un à l’autre, et la plume à gauche ramène à l’accueil (`Alt+Début`).' },
      { topic: 'Accueil', icon: 'i-person', where: 'home', target: ['.home-head .avatar-btn'], side: 'bottom', radius: 999, title: 'Votre profil',
        text: 'Cette pastille ouvre vos réglages rapides : thème clair ou sombre, couleur d’accent, transparence du verre liquide, mode compact… avec un accès direct à tous les paramètres.' },

      { topic: 'Fichier', icon: 'i-folder', where: 'doc', target: ['#menubar'], side: 'bottom', title: 'Les menus',
        text: 'Fichier, Édition, Affichage, Insertion, Format, Outils, Extensions, Aide : tout ce que Plume sait faire s’y trouve, avec ses raccourcis. Dans **Affichage**, repérez le mode concentration (`Ctrl+Alt+C`), le mode compact (`Ctrl+Maj+F`) et le plein écran (`F11`).' },
      { topic: 'Fichier', icon: 'i-edit', where: 'doc', target: ['.title-row'], side: 'bottom', title: 'Titre et état du document',
        text: 'Cliquez sur le titre pour renommer le document. L’indicateur à côté dit s’il est enregistré ou modifié. Plume garde aussi une copie de secours automatique, au cas où la fenêtre se fermerait par accident.' },
      { topic: 'Fichier', icon: 'i-save', where: 'doc', target: ['#btn-save'], side: 'bottom', title: 'Enregistrer et exporter',
        text: '`Ctrl+S` enregistre le document en fichier `.plume` sur votre ordinateur (`F12` pour « Enregistrer sous… »). Dans **Fichier › Télécharger**, exportez en Word (.docx), PDF, page Web (.html) ou Markdown (.md).' },

      { topic: 'Mise en forme', icon: 'i-undo', where: 'doc', tb: true, target: [tb(1)], side: 'bottom', title: 'Annuler, imprimer, zoom',
        text: 'Annulez et rétablissez vos actions (`Ctrl+Z`, `Ctrl+Y`), imprimez (`Ctrl+P`), lancez le correcteur (orthographe, grammaire et, avec votre clé API, correction intelligente par l’IA) et réglez le zoom de la page.' },
      { topic: 'Mise en forme', icon: 'i-title', where: 'doc', tb: true, target: [tb(2), tb(3)], side: 'bottom', title: 'Style, police et taille',
        text: 'Choisissez le style du paragraphe (texte normal, titres, citation…), la police et la taille. Les titres alimentent le plan du document et le sommaire automatique.' },
      { topic: 'Mise en forme', icon: 'i-bold', where: 'doc', tb: true, target: [tb(4)], side: 'bottom', title: 'Gras, italique, couleurs',
        text: 'Gras (`Ctrl+B`), italique (`Ctrl+I`), souligné (`Ctrl+U`), barré, puis la couleur du texte et le surlignage.' },
      { topic: 'Mise en forme', icon: 'i-link', where: 'doc', tb: true, target: [tb(5)], side: 'bottom', title: 'Liens, commentaires, images',
        text: 'Insérez un lien (`Ctrl+K`), un commentaire sur la sélection (`Ctrl+Alt+M`) ou une image. Tapez `@` pour les puces intelligentes et les blocs prêts à l’emploi.' },
      { topic: 'Mise en forme', icon: 'i-al-center', where: 'doc', tb: true, target: [tb(6), tb(7)], side: 'bottom', title: 'Alignement et listes',
        text: 'Alignez à gauche, au centre, à droite ou justifiez ; créez des listes à puces, numérotées ou de tâches à cocher, et réglez les retraits.' },
      { topic: 'Mise en forme', icon: 'i-table', where: 'doc', tb: true, target: [tb(8)], side: 'bottom', title: 'Tableaux et autres outils',
        text: 'Insérez un tableau (une barre dédiée apparaît quand le curseur est dedans) ou un saut de page, effacez la mise en forme (`Ctrl+\\`), ouvrez la recherche ou vérifiez les données sensibles avant de partager.' },

      { topic: 'Rédaction', icon: 'i-doc', where: 'doc', target: ['#page'], area: pageTop, side: 'bottom', pad: 0, radius: 4, title: 'La page',
        text: 'Écrivez directement sur la feuille. Sélectionnez du texte : une pastille d’actions apparaît juste dessous. Un clic droit ouvre le menu contextuel, et `@` insère puces intelligentes et blocs. Dans un document vide, des pastilles (notes de réunion, brouillon d’e-mail, suivi des tâches…) vous aident à démarrer.' },
      { topic: 'Rédaction', icon: 'i-eye', where: 'doc', target: ['#modebtn'], side: 'bottom', title: 'Édition, suggestion, lecture',
        text: '**Édition** pour écrire, **Suggestion** pour proposer des changements qu’on pourra accepter ou refuser, **Lecture** pour relire sans risquer de rien modifier.' },
      { topic: 'Rédaction', icon: 'i-search', where: 'doc', target: ['#findbar'], side: 'bottom', title: 'Rechercher et remplacer',
        text: '`Ctrl+F` ou `Ctrl+H` : cherchez un mot, parcourez les occurrences avec ▲ ▼, remplacez-les une à une ou toutes d’un coup. Cette barre se déplace où vous voulez.',
        before() {
          P.openFind();
          return () => { const fb = $('#findbar'); if (fb && !fb.hidden) press($('#find-close')); };
        } },
      { topic: 'Rédaction', icon: 'i-outline', where: 'doc', target: ['#outline'], side: 'right', pad: 0, radius: 0, title: 'Le plan du document',
        text: 'Les titres de votre document forment un plan cliquable pour passer d’une section à l’autre. Affichez-le ou masquez-le dans **Affichage › Afficher le plan du document**.',
        before() {
          if (S().get('outline')) return null;
          S().set('outline', true);
          return () => S().set('outline', false);
        } },
      { topic: 'Rédaction', icon: 'i-info', where: 'doc', target: ['#status'], side: 'top', title: 'La barre d’état',
        text: 'Nombre de mots, nombre de pages et mode en cours. `Ctrl+Maj+C` affiche le détail du compte de mots.' },

      { topic: 'Outils', icon: 'i-comment', where: 'doc', target: ['#side'], side: 'left', pad: 0, radius: 0, title: 'Commentaires, suggestions, versions',
        text: 'Ce panneau réunit les **commentaires** (`Ctrl+Alt+M` sur une sélection), les **suggestions** à accepter ou refuser, l’historique des **versions** — que vous pouvez nommer — et les **variables** des modèles à champs.',
        before() {
          const was = $('#side').hidden;
          P.showPanel('comments');
          return () => { if (was) { const s = $('#side'); if (s && !s.hidden) press($('#side-close')); } };
        } },
      { topic: 'Outils', icon: 'i-sparkle', where: 'doc', target: ['#aipanel'], side: 'left', pad: 2, radius: 16, title: 'L’assistant IA',
        text: 'Un panneau flottant et translucide : reformulez, corrigez, résumez ou traduisez votre texte. Déplacez-le, redimensionnez-le par ses quatre coins ou rétractez-le vers le bas. Branchez votre clé Claude ou Gemini dans **Paramètres › Intelligence artificielle** ; `Ctrl+Alt+J` interroge l’IA sur la sélection.',
        before() {
          if (!P.assistant || P.assistant.isOpen()) return null;
          P.assistant.open();
          return () => { if (P.assistant.isOpen()) P.assistant.close(); };
        } },
      { topic: 'Outils', icon: 'i-search', where: 'doc', target: ['.pal'], side: 'bottom', pad: 4, radius: 18, title: 'La palette de commandes',
        text: '`Ctrl+Maj+P` : tapez quelques lettres pour trouver et lancer n’importe quelle commande, réglage, modèle ou document récent. La saisie vocale (`Ctrl+Maj+S`), l’orthographe (`Ctrl+Alt+X`) et la définition d’un mot (`Ctrl+Maj+Y`) sont dans le menu **Outils**.',
        before() {
          if (!P.palette) return null;
          P.palette.open();
          return () => { if (P.palette.isOpen()) P.palette.close(); };
        } },

      { topic: 'Réglages', icon: 'i-sun', where: 'doc', target: ['#pop .pop-card'], side: 'bottom', pad: 4, radius: 18, title: 'Réglages rapides',
        text: 'Thème clair, sombre ou système, couleur d’accent, taille de l’interface, **verre liquide** et son curseur de transparence : tout se règle d’un geste, sans quitter votre document.',
        before() {
          const b = profileBtn();
          if (!b) return null;
          P.settings.openProfile(b);
          return () => P.pop.close();
        } },
      { topic: 'Réglages', icon: 'i-settings', where: 'doc', target: ['.settings .tour-hero'], side: 'bottom', pad: 6, radius: 18, title: 'Tous les paramètres',
        text: 'Apparence, édition, intelligence artificielle, fichiers et données, raccourcis clavier… Vous pouvez **relancer ce tutoriel** quand vous voulez depuis la section **Tutoriel**, ou depuis le menu **Aide**.',
        before() {
          P.settings.openDialog('tour');
          return () => { if (P.settings.closeDialog) P.settings.closeDialog(); };
        } },
      { topic: 'Réglages', icon: 'i-check', where: 'any', title: 'C’est à vous !',
        text: 'Vous connaissez l’essentiel de Plume. Pour revoir cette visite : **Aide › Tutoriel de Plume** ou **Paramètres › Tutoriel**. Tous les raccourcis sont listés avec `Ctrl+/`.\nBonne écriture !' },
    ];
  }

  /* ---------- Géométrie ---------- */
  /** Rectangle visible d'un élément (null s'il est caché, vide ou coupé par un parent qui masque son débordement). */
  function rectOf(el) {
    if (!el || !el.isConnected || el.closest('[hidden]')) return null;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    let r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    const full = r.width * r.height;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect();
      r = { left: Math.max(r.left, q.left), top: Math.max(r.top, q.top), right: Math.min(r.right, q.right), bottom: Math.min(r.bottom, q.bottom) };
      r.width = r.right - r.left; r.height = r.bottom - r.top;
      if (r.width < 2 || r.height < 2) return null;
    }
    return r.width * r.height < full * 0.55 ? null : { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
  }

  /** Réunion des rectangles visibles des cibles, bornée à la fenêtre. */
  function unionOf(targets) {
    let u = null;
    for (const t of targets || []) {
      const el = typeof t === 'function' ? t() : (typeof t === 'string' ? $(t) : t);
      const r = rectOf(el);
      if (!r) continue;
      u = u ? { left: Math.min(u.left, r.left), top: Math.min(u.top, r.top), right: Math.max(u.right, r.right), bottom: Math.max(u.bottom, r.bottom) } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    if (!u) return null;
    const W = window.innerWidth, H = window.innerHeight;
    u = { left: Math.max(0, u.left), top: Math.max(0, u.top), right: Math.min(W, u.right), bottom: Math.min(H, u.bottom) };
    u.width = u.right - u.left; u.height = u.bottom - u.top;
    return u.width < 2 || u.height < 2 ? null : u;
  }

  /** Zone éclairée d'une étape. */
  const measure = (s) => { const r = unionOf(s.target); return r && s.area ? s.area(r) : r; };

  /** Le texte des étapes : **gras** et `touches` seulement (jamais de HTML). */
  function rich(text) {
    return String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((s) => {
      if (s.startsWith('**')) return h('b', { text: s.slice(2, -2) });
      if (s.startsWith('`')) return h('kbd', { text: s.slice(1, -1) });
      return s;
    });
  }

  /* ---------- État du tour ---------- */
  let on = false;
  let closing = null;
  let list = [];
  let idx = -1;
  let seq = 0;                    // numéro du déplacement en cours : un déplacement plus récent annule le précédent
  let undo = null;                // annule ce que l'étape affichée a ouvert
  let ctx = null;                 // vue de départ et document utilisé pour les étapes « document »
  let el = null;                  // { root, hole, card, … }
  let timer = 0;
  let lastRect = null;

  const seen = () => { try { return !!localStorage.getItem(KEY); } catch (_) { return true; } };
  const mark = (how) => { try { localStorage.setItem(KEY, JSON.stringify({ v: 1, at: Date.now(), how })); } catch (_) { /* stockage indisponible */ } };

  /* ---------- Vues : accueil, document ---------- */
  async function toHome() {
    if (A().activeId() === 'home') return true;
    A().goHome();
    await sleep(calm() ? 30 : 230);
    return true;
  }

  async function toDoc() {
    const a = A();
    if (ctx.docId && !a.tabInfo(ctx.docId)) ctx.docId = null;
    if (ctx.docId) {
      if (a.activeId() !== ctx.docId) { a.activate(ctx.docId); await sleep(calm() ? 30 : 230); }
      return true;
    }
    const t = a.newDoc();                                    // départ depuis l'accueil : un document vierge pour la visite
    if (!t) return false;
    ctx.docId = t.id; ctx.temp = true;
    await sleep(calm() ? 30 : 300);
    return true;
  }

  /** Une barre d'outils trop étroite cache des groupes derrière « Plus d'outils » : on la déplie le temps de les montrer. */
  async function expandToolbar() {
    const bar = $('#toolbar'), more = $('#tb-more');
    if (!bar || !more || more.hidden || bar.classList.contains('expanded')) return;
    press(more); ctx.expanded = true;
    await sleep(120);
  }
  function collapseToolbar() {
    if (!ctx || !ctx.expanded) return;
    ctx.expanded = false;
    const bar = $('#toolbar'), more = $('#tb-more');
    if (bar && more && bar.classList.contains('expanded')) press(more);
  }

  /** Le tour a besoin de la barre d'outils et de la page : on quitte le mode compact et le mode concentration le temps de la visite. */
  function prepareDoc() {
    if (S().get('compact')) { S().set('compact', false); ctx.compact = true; }
    if (P.focus && P.focus.isOn && P.focus.isOn()) { P.focus.toggle(); ctx.focus = true; }
  }

  function leave() {
    const u = undo;
    undo = null;
    if (u) { try { u(); } catch (_) { /* ignoré */ } }
  }

  /* ---------- Aller à une étape ---------- */
  async function enter(s, mine) {
    if (s.where === 'home') await toHome();
    else if (s.where === 'doc') {
      if (!(await toDoc())) return false;
      if (mine !== seq) return false;
      if (!ctx.prepared) { prepareDoc(); ctx.prepared = true; await sleep(60); }
    }
    if (mine !== seq) return false;
    if (s.tb) await expandToolbar(); else collapseToolbar();
    if (mine !== seq) return false;
    P.pop.close();
    if (s.before) { try { undo = s.before() || null; } catch (_) { undo = null; } }
    await frame(); await frame();
    await sleep(calm() ? 40 : 170);                          // les panneaux qui s'ouvrent ont fini de glisser
    if (mine !== seq) { leave(); return false; }
    if (s.target) {
      const first = s.target.map((t) => (typeof t === 'function' ? t() : (typeof t === 'string' ? $(t) : t))).find((x) => x && x.scrollIntoView);
      if (first && s.where !== 'doc') { try { first.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (_) { /* ignoré */ } await frame(); }
      if (!measure(s)) { leave(); return false; }     // rien à montrer ici (élément absent ou caché) : l'étape est sautée
    }
    return true;
  }

  async function go(to, dir) {
    if (!on) return;
    const mine = ++seq;
    dir = dir || (to >= idx ? 1 : -1);
    leave();
    let i = to;
    while (i >= 0 && i < list.length) {
      const ok = await enter(list[i], mine);
      if (mine !== seq || !on) return;
      if (ok) break;
      i += dir;
    }
    if (i >= list.length) { finish('done'); return; }
    if (i < 0) { go(0, 1); return; }
    idx = i;
    show();
  }

  /* ---------- Interface ---------- */
  function build() {
    const topics = [];
    list.forEach((s, i) => {
      let t = topics.find((x) => x.name === s.topic);
      if (!t) { t = { name: s.topic, first: i, n: 0, segs: null }; topics.push(t); }
      t.n++;
    });
    const hole = h('div', { class: 'tour-hole' });
    const shield = h('div', { class: 'tour-shield' });
    const tile = h('span', { class: 'tc-tile' });
    const topic = h('span', { class: 'tc-topic' });
    const count = h('span', { class: 'tc-count', 'aria-live': 'polite' });
    const title = h('h3', { id: 'tc-title' });
    const body = h('div', { class: 'tc-body', id: 'tc-text' });
    const prog = h('div', { class: 'tc-prog', role: 'group', 'aria-label': 'Sujets du tutoriel' });
    topics.forEach((t) => {
      const fill = h('i');
      t.fill = fill;
      t.btn = h('button', { type: 'button', class: 'tc-seg', style: 'flex-grow:' + t.n, title: t.name, 'aria-label': 'Aller au sujet : ' + t.name, onclick: () => go(t.first, 1) }, fill);
      prog.append(t.btn);
    });
    const skip = h('button', { type: 'button', class: 'tc-skip', onclick: () => finish('skipped') }, 'Passer');
    const prev = h('button', { type: 'button', class: 'tc-btn tc-prev', onclick: () => go(idx - 1, -1) }, P.svgIcon('i-chev-right', 'sm'), 'Précédent');
    const next = h('button', { type: 'button', class: 'tc-btn tc-next', onclick: () => (idx >= list.length - 1 ? finish('done') : go(idx + 1, 1)) }, h('span', { class: 'tc-next-l' }, 'Suivant'), P.svgIcon('i-chev-right', 'sm'));
    const card = h('div', { id: 'tourcard', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tc-title', 'aria-describedby': 'tc-text' },
      h('div', { class: 'tc-top' }, tile, topic, h('span', { class: 'tc-fill' }), count),
      title, body, prog,
      h('div', { class: 'tc-foot' }, skip, h('span', { class: 'tc-fill' }), prev, next));
    const root = h('div', { id: 'tour', class: 'nohole' }, shield, hole, card);
    document.body.append(root);
    return { root, hole, shield, card, tile, topic, count, title, body, topics, skip, prev, next };
  }

  function paintHole(r, s) {
    const e = el;
    if (!r) { e.root.classList.add('nohole'); return; }
    const pad = s.pad == null ? 6 : s.pad;
    const x = Math.round(r.left - pad), y = Math.round(r.top - pad), w = Math.round(r.width + pad * 2), hh = Math.round(r.height + pad * 2);
    const st = e.hole.style;
    st.left = x + 'px'; st.top = y + 'px'; st.width = w + 'px'; st.height = hh + 'px';
    st.borderRadius = Math.min(s.radius == null ? 12 : s.radius, Math.min(w, hh) / 2) + 'px';
    e.root.classList.remove('nohole');
  }

  /** Place la carte à côté du projecteur : côté préféré, puis les autres ; à défaut, dans la fenêtre, en bas. */
  function placeCard(r, s) {
    const c = el.card;
    const W = window.innerWidth, H = window.innerHeight, M = 10, G = 14;
    const cw = c.offsetWidth, ch = c.offsetHeight;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
    let x = (W - cw) / 2, y = (H - ch) / 2;
    if (r) {
      const pad = s.pad == null ? 6 : s.pad;
      const R = { left: r.left - pad, top: r.top - pad, right: r.right + pad, bottom: r.bottom + pad };
      const cx = (R.left + R.right) / 2, cy = (R.top + R.bottom) / 2;
      const fits = {
        bottom: () => R.bottom + G + ch <= H - M && [clamp(cx - cw / 2, M, W - cw - M), R.bottom + G],
        top: () => R.top - G - ch >= M && [clamp(cx - cw / 2, M, W - cw - M), R.top - G - ch],
        right: () => R.right + G + cw <= W - M && [R.right + G, clamp(cy - ch / 2, M, H - ch - M)],
        left: () => R.left - G - cw >= M && [R.left - G - cw, clamp(cy - ch / 2, M, H - ch - M)],
      };
      const order = [s.side || 'bottom'].concat(['bottom', 'top', 'right', 'left']).filter((v, i, a) => a.indexOf(v) === i);
      let spot = null;
      for (const k of order) { spot = fits[k](); if (spot) break; }
      if (spot) { x = spot[0]; y = spot[1]; }
      else { x = clamp(cx - cw / 2, M, W - cw - M); y = H - ch - M - 28; }   // la cible occupe presque tout l'écran : la carte se pose par-dessus, en bas
    }
    c.style.left = Math.round(x) + 'px';
    c.style.top = Math.round(y) + 'px';
  }

  function show() {
    const s = list[idx];
    const e = el;
    e.root.classList.add('swap');
    e.tile.replaceChildren(P.svgIcon(s.icon || 'i-info', 'sm'));
    e.topic.textContent = s.topic;
    e.count.textContent = (idx + 1) + ' / ' + list.length;
    e.title.textContent = s.title;
    e.body.replaceChildren(...String(s.text).split('\n').map((p) => h('p', {}, rich(p))));
    const last = idx === list.length - 1;
    e.next.querySelector('.tc-next-l').textContent = last ? 'Terminer' : (idx === 0 ? 'Commencer' : 'Suivant');
    e.next.classList.toggle('last', last);
    e.prev.hidden = idx === 0;
    e.skip.hidden = last;
    e.topics.forEach((t) => {
      const pos = list.reduce((n, x, i) => n + (x.topic === t.name && i <= idx ? 1 : 0), 0);
      const done = idx > t.first + t.n - 1;
      t.fill.style.width = (done ? 100 : pos > 0 ? Math.round(pos / t.n * 100) : 0) + '%';
      t.btn.classList.toggle('now', t.name === s.topic);
      t.btn.setAttribute('aria-current', String(t.name === s.topic));
    });
    lastRect = s.target ? measure(s) : null;
    paintHole(lastRect, s);
    e.card.style.visibility = 'hidden';
    requestAnimationFrame(() => {
      if (!on || list[idx] !== s) return;
      placeCard(lastRect, s);
      e.card.style.visibility = '';
      e.root.classList.remove('swap');
      e.next.focus({ preventScroll: true });
    });
  }

  /** Les éléments animés ou redimensionnés bougent : le projecteur et la carte les suivent. */
  function refit() {
    if (!on || !el || idx < 0) return;
    const s = list[idx];
    if (!s.target) return;
    const r = measure(s);
    if (!r) return;
    if (lastRect && ['left', 'top', 'width', 'height'].every((k) => Math.abs(r[k] - lastRect[k]) < 1)) return;
    lastRect = r;
    paintHole(r, s);
    placeCard(r, s);
  }

  /* ---------- Clavier et souris : tant que le tour dure, l'application derrière ne reçoit rien ---------- */
  const inCard = (t) => !!(el && t instanceof Node && el.card.contains(t));
  function onKey(e) {
    if (!on || !el) return;
    const k = e.key;
    if (e.type === 'keyup') { if (!inCard(e.target)) e.stopImmediatePropagation(); return; }
    const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
    if (k === 'Escape') { stop(); finish(idx >= list.length - 1 ? 'done' : 'skipped'); return; }
    if (k === 'ArrowRight' || k === 'ArrowDown' || k === 'PageDown') { stop(); if (idx >= list.length - 1) finish('done'); else go(idx + 1, 1); return; }
    if (k === 'ArrowLeft' || k === 'ArrowUp' || k === 'PageUp') { stop(); if (idx > 0) go(idx - 1, -1); return; }
    if (k === 'Home') { stop(); go(0, 1); return; }
    if (k === 'End') { stop(); go(list.length - 1, -1); return; }
    if (k === 'Tab') {                                       // le focus reste dans la carte
      stop();
      const bs = $$('button', el.card).filter((b) => !b.hidden);
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement);
      bs[(i + (e.shiftKey ? -1 : 1) + bs.length) % bs.length].focus();
      return;
    }
    if (k === 'Enter' || k === ' ') {
      if (inCard(e.target) && e.target.tagName === 'BUTTON') { e.stopImmediatePropagation(); return; }   // le bouton qui a le focus réagit seul
      stop();
      if (idx >= list.length - 1) finish('done'); else go(idx + 1, 1);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || k.length === 1 || k === 'Delete' || k === 'Backspace') e.stopImmediatePropagation();   // pas de raccourci qui change le document pendant la visite
  }
  function onPointer(e) {
    if (!on || !el || free) return;
    if (inCard(e.target)) { if (e.type !== 'click') e.stopPropagation(); return; }   // les boutons de la carte restent cliquables, sans fermer un menu ouvert derrière
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'mousedown' || e.type === 'click') {      // un clic à côté rappelle où se trouve la carte
      el.card.classList.remove('nudge');
      void el.card.offsetWidth;
      el.card.classList.add('nudge');
    }
  }
  function onWheel(e) { if (on && !inCard(e.target)) e.preventDefault(); }
  const POINTERS = ['mousedown', 'mouseup', 'pointerdown', 'pointerup', 'click', 'dblclick', 'contextmenu', 'auxclick'];
  function listen(add) {
    const f = add ? 'addEventListener' : 'removeEventListener';
    window[f]('keydown', onKey, true);
    window[f]('keyup', onKey, true);
    POINTERS.forEach((t) => window[f](t, onPointer, true));
    window[f]('wheel', onWheel, { capture: true, passive: false });
    window[f]('resize', onResize);
  }
  function onResize() { if (!on) return; refit(); if (el && idx >= 0) placeCard(lastRect, list[idx]); }

  /* ---------- Démarrer, finir ---------- */
  async function start(opts) {
    if (closing) await closing;
    if (on) return false;
    opts = opts || {};
    if (P.pop) P.pop.close();
    if (P.palette && P.palette.isOpen()) P.palette.close();
    if (P.settings.closeDialog) P.settings.closeDialog();
    const a = A();
    const here = a.activeId();
    ctx = { origId: here, docId: here !== 'home' && a.tabInfo(here) ? here : null, temp: false, prepared: false, expanded: false, compact: false, focus: false, auto: !!opts.auto };
    list = steps();
    on = true;
    idx = -1;
    seq++;
    el = build();
    listen(true);
    timer = setInterval(refit, 220);
    mark(opts.auto ? 'started' : 'replayed');
    if (S().get('tourNext')) S().set('tourNext', false);
    await go(0, 1);
    return true;
  }

  function finish(how) {
    if (!on) return closing;
    on = false;
    seq++;
    clearInterval(timer);
    listen(false);
    const e = el;
    el = null;
    const c = ctx;
    leave();
    e.root.classList.add('out');
    setTimeout(() => e.root.remove(), calm() ? 0 : 220);
    mark(how);
    closing = (async () => {
      try {
        collapseToolbar();
        if (c.compact) S().set('compact', true);
        if (c.focus && P.focus && !P.focus.isOn()) P.focus.toggle();
        const a = A();
        if (c.temp && c.docId && a.tabInfo(c.docId)) {
          const info = a.tabInfo(c.docId);
          if (!info.dirty) await a.closeTab(c.docId);
        }
        if (c.origId === 'home') a.goHome();
        else if (a.tabInfo(c.origId) && a.activeId() !== c.origId) a.activate(c.origId);
        const ed = $('#page');
        if (c.origId !== 'home' && ed && !$('#docview').hidden) ed.focus({ preventScroll: true });
      } catch (_) { /* ignoré */ }
      ctx = null;
      closing = null;
      if (how === 'skipped') P.toast('Tutoriel interrompu. Retrouvez-le dans Aide › Tutoriel de Plume ou dans Paramètres › Tutoriel.', 5200);
    })();
    return closing;
  }

  /** Première utilisation : le tutoriel s'affiche une fois, quand l'accueil est prêt (ni document ouvert, ni fenêtre au premier plan). */
  async function maybeAutoStart() {
    try {
      if (navigator.webdriver) return false;                 // navigateur piloté (tests) : jamais de tutoriel spontané
      if (seen() && !S().get('tourNext')) return false;
      if (on || A().tabCount() > 0) return false;            // un document est déjà ouvert (fichier lancé, reprise après arrêt) : ce sera pour une prochaine fois
      await sleep(650);
      if (on || A().tabCount() > 0 || document.querySelector('.overlay, .auth')) return false;
      return await start({ auto: true });
    } catch (_) { return false; }
  }

  P.tour = {
    start,
    stop: () => finish('skipped'),
    isOn: () => on,
    seen,
    maybeAutoStart,
    count: () => steps().length,
    reset() { try { localStorage.removeItem(KEY); } catch (_) { /* ignoré */ } },
  };
})();
