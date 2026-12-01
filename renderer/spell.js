/* Plume — correcteur : soulignement ondulé (rouge = orthographe, bleu = grammaire et ponctuation), pastille au clic sur un mot, menu « ⋮ », carte « Orthographe ».
   Le moteur (hunspell.js), les dictionnaires et les règles de grammaire (grammar.js) sont les mêmes dans la version Windows et dans la version navigateur.
   Les repères de grammaire et de l'IA viennent de proof.js (P.spell.setProof) : ils sont fusionnés ici avec les fautes du dictionnaire. */
(function () {
  'use strict';
  const { $, h } = P;
  const ed = P.editor;
  const state = P.state;
  const S = P.settings;

  /* ---------- Dictionnaires et moteur ---------- */
  const engines = {};
  function engine(lang) {
    if (!engines[lang]) {
      const d = window.PlumeDicts && window.PlumeDicts[lang];
      if (!d || !window.PlumeHunspell) return null;
      engines[lang] = new window.PlumeHunspell.Hunspell(d.aff, d.dic);
    }
    return engines[lang];
  }
  const langs = () => (S.get('spellLang') === 'both' ? ['fr', 'en'] : [S.get('spellLang')]);

  const store = {
    get(k, def) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? def : v; } catch (_) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* stockage indisponible */ } },
  };
  const personal = new Set(store.get('plume.dict', []));
  const ignored = new Set();
  const aiOk = new Set();                       // mots que l'IA a jugés corrects (noms propres, termes techniques) : valables jusqu'à la fermeture
  const autoRep = new Map(Object.entries(store.get('plume.autoreplace', {})));
  const picks = store.get('plume.sugpicks', {}); // suggestions déjà choisies par l'utilisateur pour un mot : elles passent en premier la fois suivante
  const ignoredProof = new Set();                // repères de grammaire ignorés (jusqu'à la fermeture)
  const lower = (s) => s.toLocaleLowerCase();

  // Verdict par mot (casse comprise) : relire un document de plusieurs pages ne rappelle plus le moteur pour chaque mot déjà vu.
  const verdicts = new Map();
  let verdictKey = '';
  function isBad(word) {
    const k = word.toLowerCase();
    if (personal.has(k) || ignored.has(k) || aiOk.has(k)) return false;
    const key = langs().join('+') + '|' + personal.size + '|' + ignored.size + '|' + aiOk.size;
    if (key !== verdictKey) { verdicts.clear(); verdictKey = key; }
    let v = verdicts.get(word);
    if (v !== undefined) return v;
    let have = false, ok = false;
    for (const l of langs()) {
      const e = engine(l);
      if (!e) continue;
      have = true;
      if (e.spell(word)) { ok = true; break; }
    }
    v = have && !ok;
    if (have) { if (verdicts.size > 20000) verdicts.clear(); verdicts.set(word, v); }
    return v;
  }

  /** Mots du document (en minuscules) avec leur nombre d'emplois : sert à proposer en premier les noms propres et les termes que le texte emploie déjà. */
  let vocab = new Map();

  /** Suggestions du dictionnaire, reclassées : accent seul, mots du document, choix précédents de l'utilisateur. */
  function suggest(word) {
    const out = [];
    for (const l of langs()) {
      const e = engine(l);
      if (!e) continue;
      for (const s of e.suggest(word, 8)) if (!out.includes(s)) out.push(s);
      if (out.length >= 5) break;
    }
    const G = window.PlumeGrammar;
    let list = out;
    if (G && G.rank) { try { list = G.rank(word, out, { vocab, picks }); } catch (_) { list = out; } }
    const up = /^\p{Lu}/u.test(word);
    return list.map((s) => (up && /^\p{Ll}/u.test(s) ? s[0].toUpperCase() + s.slice(1) : s)).slice(0, 6);
  }
  function recordPick(word, text) {
    if (!word || !text) return;
    delete picks[lower(word)];
    picks[lower(word)] = text;
    const keys = Object.keys(picks);
    for (let i = 0; i < keys.length - 400; i++) delete picks[keys[i]];
    store.set('plume.sugpicks', picks);
  }

  /* ---------- Analyse du document ---------- */
  const WORD = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;
  const URLS = /(?:https?:\/\/|www\.)\S+|[^\s@]+@[^\s@]+\.[^\s@]+/g;
  const SKIP = '.chip, .noexport, .toc, code, pre, [contenteditable="false"]';
  let items = [];          // fautes du dictionnaire : { node, start, end, word, kind: 'spell' }
  let proof = [];          // repères de grammaire et de l'IA fournis par proof.js : { node, start, enode, end, word, fix, label, reason, rule, kind, hl }
  let view = [];           // les deux listes fusionnées, dans l'ordre du texte
  let scanId = 0;
  let timer = 0;
  let lastInput = 0;

  function textNodes() {
    const out = [];
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.nodeValue && n.nodeValue.trim() && !(n.parentElement && n.parentElement.closest(SKIP)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    while (walker.nextNode()) out.push(walker.currentNode);
    return out;
  }

  function scanNode(node, caret, found, counts) {
    const text = node.nodeValue;
    const skips = [];
    let u;
    URLS.lastIndex = 0;
    while ((u = URLS.exec(text))) skips.push([u.index, u.index + u[0].length]);
    WORD.lastIndex = 0;
    let m;
    while ((m = WORD.exec(text))) {
      const start = m.index, end = start + m[0].length, w = m[0];
      if (w.length < 2) continue;
      if (/[\p{N}_]/u.test(text[start - 1] || '') || /[\p{N}_]/u.test(text[end] || '')) continue;
      if (skips.some(([a, b]) => start >= a && end <= b)) continue;
      if (/\p{Ll}\p{Lu}/u.test(w)) continue;                                   // iPhone, McDonald…
      if (caret && caret.node === node && caret.offset === end) continue;      // mot en cours de frappe
      const bad = isBad(w);
      if (w.length >= 3) {
        const k = w.toLowerCase();
        let v = counts.get(k);
        if (!v) { v = { n: 0, up: 0, bad }; counts.set(k, v); }
        v.n++;
        if (/^\p{Lu}/u.test(w)) v.up++;
      }
      if (!bad) continue;
      if (w.length <= 5 && w === w.toUpperCase()) continue;                    // sigles (PDF, HTML…)
      found.push({ node, start, end, word: w, kind: 'spell', hl: 'spell' });
    }
  }

  /* ---------- Fusion : dictionnaire + grammaire + IA ---------- */
  const enode = (it) => it.enode || it.node;
  function rangeOf(it) { const r = document.createRange(); r.setStart(it.node, it.start); r.setEnd(enode(it), it.end); return r; }
  function valid(it) {
    const a = it.node, z = enode(it);
    if (!a.isConnected || !z.isConnected || it.start > a.nodeValue.length || it.end > z.nodeValue.length) return false;
    if (a === z) return a.nodeValue.slice(it.start, it.end) === it.word;
    try { return rangeOf(it).toString() === it.word; } catch (_) { return false; }
  }
  function cmpPos(n1, o1, n2, o2) { if (n1 === n2) return o1 - o2; return n1.compareDocumentPosition(n2) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1; }
  const startCmp = (a, b) => cmpPos(a.node, a.start, b.node, b.start);
  const overlap = (a, b) => cmpPos(a.node, a.start, enode(b), b.end) < 0 && cmpPos(b.node, b.start, enode(a), a.end) < 0;
  const prio = (it) => (it.kind === 'ai' ? 3 : it.kind === 'grammar' ? 2 : 1);
  const isProof = (it) => !!it && it.kind !== 'spell';
  const pkey = (it) => (it.rule || it.kind) + '|' + it.word + '|' + it.fix;

  function rebuild() {
    const b = proof.filter((it) => !ignoredProof.has(pkey(it)));
    const merged = [];
    let i = 0, j = 0;
    while (i < items.length || j < b.length) {
      const next = j >= b.length || (i < items.length && startCmp(items[i], b[j]) <= 0) ? items[i++] : b[j++];
      const last = merged[merged.length - 1];
      if (last && overlap(last, next)) { if (prio(next) > prio(last)) merged[merged.length - 1] = next; continue; }   // l'IA l'emporte sur la grammaire, qui l'emporte sur le dictionnaire
      merged.push(next);
    }
    view = merged;
  }

  /* Le soulignement n'est dessiné que près de la zone visible : le navigateur repeint chaque mot marqué à chaque frappe,
     et des milliers de repères sur plusieurs pages rendaient la saisie lente. La liste complète (carte « Orthographe ») reste intacte. */
  const REACH = 350, MAX_MARKS = 150;
  let paintTimer = 0;
  function paint() {
    clearTimeout(paintTimer); paintTimer = 0;
    if (!window.CSS || !CSS.highlights || typeof Highlight === 'undefined') return;
    if (!view.length) { CSS.highlights.delete('plume-spell'); CSS.highlights.delete('plume-grammar'); return; }
    const sc = $('#scroller');
    const box = (sc || document.documentElement).getBoundingClientRect();
    const top = box.top - REACH, bottom = box.bottom + REACH;
    const seen = new Map();
    const ranges = { spell: [], grammar: [] };
    let total = 0;
    for (const it of view) {
      if (!valid(it)) continue;                                                 // texte modifié depuis l'analyse
      const el = it.node.parentElement;
      if (!el) continue;
      let near = seen.get(el);
      if (near === undefined) { const r = el.getBoundingClientRect(); near = r.bottom >= top && r.top <= bottom; seen.set(el, near); }
      if (!near) continue;
      if (total >= MAX_MARKS * 2) break;
      const list = it.hl === 'grammar' ? ranges.grammar : ranges.spell;
      if (list.length >= MAX_MARKS) continue;
      list.push(rangeOf(it));
      total++;
    }
    for (const k of ['spell', 'grammar']) {
      if (ranges[k].length) CSS.highlights.set('plume-' + k, new Highlight(...ranges[k])); else CSS.highlights.delete('plume-' + k);
    }
  }
  const paintSoon = () => { if (!paintTimer && view.length) paintTimer = setTimeout(paint, 120); };

  const sameItem = (a, b) => a && b && a.node === b.node && a.start === b.start && a.kind === b.kind;
  function refresh() { rebuild(); paint(); refreshCard(); if (cur && !view.some((x) => sameItem(x, cur.item))) hidePill(); }

  function clearAll() { scanId++; items = []; proof = []; if (P.proof) P.proof.clear(); rebuild(); paint(); hidePill(); refreshCard(); }

  function scan() {
    clearTimeout(timer);
    const id = ++scanId;
    if (!S.get('spell') || !P.app.inDoc() || !ed.isConnected || ed.offsetParent === null) {
      items = []; proof = []; if (P.proof) P.proof.clear(); rebuild(); paint(); refreshCard(); return;
    }
    const sel = window.getSelection();
    let caret = null;
    if (sel.rangeCount && sel.isCollapsed && sel.anchorNode && sel.anchorNode.nodeType === 3 && ed.contains(sel.anchorNode) && Date.now() - lastInput < 1800) {
      caret = { node: sel.anchorNode, offset: sel.anchorOffset };
    }
    const nodes = textNodes();
    const found = [];
    const counts = new Map();
    let i = 0;
    const step = () => {
      if (id !== scanId) return;
      const t0 = performance.now();
      while (i < nodes.length && performance.now() - t0 < 10) { if (nodes[i].isConnected) scanNode(nodes[i], caret, found, counts); i++; }
      if (i < nodes.length) { setTimeout(step, 0); return; }
      items = found;
      const vc = new Map();
      for (const [k, v] of counts) if (!v.bad || v.n >= 2) vc.set(k, { form: v.up > v.n - v.up ? k[0].toUpperCase() + k.slice(1) : k, n: v.n });
      vocab = vc;
      refresh();
      if (P.proof) P.proof.run({ caret, dict: found, lastInput });
    };
    step();
  }
  const schedule = (ms) => { clearTimeout(timer); timer = setTimeout(scan, ms == null ? 500 : ms); };

  /* ---------- Actions sur un repère ---------- */
  const matchCase = (orig, s) => s;   // le moteur applique déjà la casse du mot d'origine

  function selectItem(it) {
    const r = rangeOf(it);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    return r;
  }
  function replaceWith(it, text, pick) {
    ed.focus({ preventScroll: true });
    selectItem(it);
    if (text === '') document.execCommand('delete'); else document.execCommand('insertText', false, matchCase(it.word, text));
    if (pick) recordPick(it.word, text);
    hidePill();
  }
  function ignoreWord(it) {
    if (isProof(it)) { ignoredProof.add(pkey(it)); hidePill(); refresh(); return; }
    ignored.add(it.word.toLowerCase()); hidePill(); scan();
  }
  function addToDictionary(it) {
    personal.add(it.word.toLowerCase());
    store.set('plume.dict', Array.from(personal));
    hidePill();
    scan();
    P.toast('« ' + it.word + ' » ajouté au dictionnaire personnel.');
  }
  function alwaysReplace(it, text) {
    autoRep.set(it.word.toLowerCase(), text);
    store.set('plume.autoreplace', Object.fromEntries(autoRep));
    replaceWith(it, text, true);
    P.toast('« ' + it.word + ' » sera toujours remplacé par « ' + text + ' ».');
  }
  function commentOn(it) { ed.focus({ preventScroll: true }); selectItem(it); hidePill(); if (P.addComment) P.addComment(); }
  function disableRule(it) {
    if (!it.rule || !P.proof) return;
    P.proof.disableRule(it.rule);
    hidePill();
    P.toast('Ce type d’erreur ne sera plus signalé (Outils › Orthographe et grammaire › Réactiver les règles).');
  }
  /** Libellé court du bouton de correction d'un repère de grammaire ou d'IA. */
  const fixLabel = (it) => it.label || it.fix || 'Corriger';

  /* ---------- Pastille ---------- */
  const pill = h('div', { id: 'spellpill', role: 'toolbar', 'aria-label': 'Correction orthographique', hidden: true });
  document.body.append(pill);
  let cur = null;   // { item, sugs }

  function itemAtPos(n, o) {
    if (!n) return null;
    return view.find((it) => cmpPos(n, o, it.node, it.start) >= 0 && cmpPos(n, o, enode(it), it.end) <= 0) || null;
  }
  function itemAtCaret() {
    const sel = window.getSelection();
    if (!sel.rangeCount || !sel.isCollapsed || !sel.anchorNode || !ed.contains(sel.anchorNode)) return null;
    return itemAtPos(sel.anchorNode, sel.anchorOffset);
  }

  function hidePill() { cur = null; pill.hidden = true; pill.replaceChildren(); }

  function icon(id, tip, act, onclick) {
    const b = h('button', { type: 'button', class: 'sp-ic', 'data-tip': tip, 'aria-label': tip, onclick }, P.svgIcon(id));
    b.dataset.act = act;
    return b;
  }

  function showPill(it) {
    const prf = isProof(it);
    const sugs = prf ? [it.fix] : suggest(it.word);
    cur = { item: it, sugs };
    pill.replaceChildren();
    let main;
    if (prf) {
      main = h('button', { type: 'button', class: 'sp-sug' + (it.kind === 'ai' ? ' ai' : ''), 'data-tip': it.reason || 'Correction suggérée', onclick: () => replaceWith(it, it.fix, false) },
        it.kind === 'ai' ? P.svgIcon('i-sparkle', 'sm') : null, h('span', { class: 'sp-txt', text: fixLabel(it) }));
    } else if (sugs.length) {
      main = h('button', { type: 'button', class: 'sp-sug', 'data-tip': 'Suggestion de correction orthographique', onclick: () => replaceWith(it, sugs[0], true) }, sugs[0]);
    } else main = h('span', { class: 'sp-none', text: 'Aucune suggestion' });
    pill.append(
      main,
      icon('i-ignore', 'Ignorer', 'ignore', () => ignoreWord(it)),
      icon('i-comment', 'Ajouter un commentaire', 'comment', () => commentOn(it)),
      icon('i-dots-v', 'Autres options', 'more', (e) => openMore(it, sugs, e.currentTarget)));
    pill.querySelectorAll('button').forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
    pill.hidden = false;
    place(it);
  }

  function place(it) {
    const r = rangeOf(it);
    const rect = r.getClientRects()[0] || r.getBoundingClientRect();
    const w = pill.offsetWidth, hh = pill.offsetHeight;
    let top = rect.top - hh - 8;
    if (top < 8) top = rect.bottom + 8;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, rect.left - 6));
    pill.style.left = left + 'px';
    pill.style.top = top + 'px';
  }

  function openMore(it, sugs, anchor) {
    const rect = anchor.getBoundingClientRect();
    const list = [];
    const askAi = { label: 'Corriger la phrase avec l’IA', icon: 'i-sparkle', action: () => { hidePill(); const r = P.ai && P.ai.sentenceAround(it.node, it.start); if (r) P.ai.ui.start('fix', { range: r }); else P.toast('Phrase introuvable.'); } };
    if (isProof(it)) {
      if (it.reason) list.push({ label: it.reason.length > 70 ? it.reason.slice(0, 68) + '…' : it.reason, disabled: true }, '-');
      list.push(
        { label: 'Corriger : ' + (fixLabel(it).length > 40 ? fixLabel(it).slice(0, 38) + '…' : fixLabel(it)), action: () => replaceWith(it, it.fix, false) },
        { label: 'Ignorer', action: () => ignoreWord(it) });
      if (it.rule) list.push({ label: 'Ne plus signaler ce type d’erreur', action: () => disableRule(it) });
      list.push('-', { label: 'Vérification de l’orthographe', hint: 'Ctrl+Alt+X', action: () => { hidePill(); openCard(it); } }, askAi);
      P.menu.open(list, { x: rect.left, y: rect.bottom + 6 });
      return;
    }
    const rest = sugs.slice(1, 5).map((s) => ({ label: s, action: () => replaceWith(it, s, true) }));
    if (rest.length) list.push({ label: 'Autres suggestions', disabled: true }, ...rest, '-');
    list.push(
      sugs[0] ? { label: 'Toujours remplacer par « ' + sugs[0] + ' »', action: () => alwaysReplace(it, sugs[0]) } : { label: 'Toujours remplacer par…', disabled: true },
      { label: 'Ajouter au dictionnaire personnel', action: () => addToDictionary(it) },
      '-',
      { label: 'Vérification de l’orthographe', hint: 'Ctrl+Alt+X', action: () => { hidePill(); openCard(it); } },
      askAi);
    P.menu.open(list, { x: rect.left, y: rect.bottom + 6 });
  }

  /* ---------- Carte « Orthographe » ---------- */
  const card = h('div', { id: 'spellcard', role: 'dialog', 'aria-label': 'Orthographe et grammaire', hidden: true });
  document.body.append(card);
  let cardIdx = 0;

  const cardBtn = (id, tip, fn, cls) => h('button', { type: 'button', class: 'sc-ic ' + (cls || ''), title: tip, 'aria-label': tip, onclick: fn }, P.svgIcon(id));
  const KIND = { spell: 'Orthographe', grammar: 'Grammaire', ai: 'Correction IA' };

  function renderCard() {
    card.replaceChildren();
    const n = view.length;
    if (cardIdx >= n) cardIdx = Math.max(0, n - 1);
    const it = view[cardIdx];
    card.append(h('div', { class: 'sc-head' },
      h('b', { text: S.get('spellGrammar') ? 'Orthographe et grammaire' : 'Orthographe' }),
      n ? h('span', { class: 'sc-count', text: (cardIdx + 1) + ' sur ' + n }) : null,
      h('span', { class: 'sc-fill' }),
      cardBtn('i-chev-down', 'Faute précédente', () => go(-1), 'up'),
      cardBtn('i-chev-down', 'Faute suivante', () => go(1)),
      cardBtn('i-close', 'Fermer (Échap)', closeCard)));
    if (!it) {
      card.append(h('div', { class: 'sc-empty', text: 'Aucune suggestion à examiner.' }));
      card.append(h('button', { type: 'button', class: 'sc-ai', onclick: () => { closeCard(); P.ai.ui.review(); } }, P.svgIcon('i-sparkle', 'sm'), 'Relecture approfondie avec l’IA'));
    } else if (isProof(it)) {
      card.append(h('div', { class: 'sc-body' },
        h('div', { class: 'sc-kind ' + it.kind, text: KIND[it.kind] || 'Grammaire' }),
        h('div', { class: 'sc-word' }, h('s', { text: it.word }), it.fix !== '' ? [' → ', h('b', { text: it.fix })] : null),
        it.reason ? h('div', { class: 'sc-why', text: it.reason }) : null,
        h('div', { class: 'sc-sugs' }, h('button', { type: 'button', class: 'sc-sug', text: fixLabel(it), onclick: () => replaceWith(it, it.fix, false) })),
        h('div', { class: 'sc-acts' },
          h('button', { type: 'button', class: 'sc-act', text: 'Ignorer', onclick: () => ignoreWord(it) }),
          it.rule ? h('button', { type: 'button', class: 'sc-act', text: 'Ne plus signaler', onclick: () => disableRule(it) }) : null)));
    } else {
      const sugs = suggest(it.word);
      card.append(h('div', { class: 'sc-body' },
        h('div', { class: 'sc-word' }, h('s', { text: it.word }), sugs[0] ? [' → ', h('b', { text: sugs[0] })] : null),
        h('div', { class: 'sc-sugs' }, sugs.slice(0, 5).map((s) => h('button', { type: 'button', class: 'sc-sug', text: s, onclick: () => { replaceWith(it, s, true); } }))),
        h('div', { class: 'sc-acts' },
          h('button', { type: 'button', class: 'sc-act', text: 'Ignorer', onclick: () => ignoreWord(it) }),
          h('button', { type: 'button', class: 'sc-act', text: 'Ajouter au dictionnaire', onclick: () => addToDictionary(it) }))));
    }
    card.querySelectorAll('button').forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
  }

  function go(dir) {
    if (!view.length) return;
    cardIdx = (cardIdx + dir + view.length) % view.length;
    reveal(view[cardIdx]);
    renderCard();
  }
  function reveal(it) {
    if (!valid(it)) return;
    const r = selectItem(it);
    const el = r.startContainer.parentElement;
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  function refreshCard() { if (!card.hidden) renderCard(); }
  function openCard(it) {
    if (!P.app.inDoc()) return;
    if (!S.get('spell')) S.set('spell', true);
    card.hidden = false;
    const sc = $('#scroller');
    const rect = (sc || ed).getBoundingClientRect();
    card.style.top = Math.max(60, rect.top + 12) + 'px';
    card.style.right = Math.max(12, window.innerWidth - rect.right + 18) + 'px';
    scan(0);
    const find = () => { cardIdx = it ? Math.max(0, view.findIndex((x) => sameItem(x, it))) : 0; renderCard(); if (view[cardIdx]) reveal(view[cardIdx]); };
    setTimeout(find, 60);
    renderCard();
  }
  function closeCard() { card.hidden = true; ed.focus({ preventScroll: true }); }
  function toggleCard() { if (card.hidden) openCard(); else closeCard(); }

  /* ---------- Événements ---------- */
  ed.addEventListener('mouseup', () => {
    setTimeout(() => {
      if (!S.get('spell') || state.mode === 'view') return;
      const it = itemAtCaret();
      if (it) showPill(it); else hidePill();
    }, 0);
  });
  ed.addEventListener('input', (e) => {
    lastInput = Date.now();
    hidePill();
    // « Toujours remplacer » : au moment où l'on tape un espace ou une ponctuation après le mot
    if (autoRep.size && e.inputType === 'insertText' && e.data && /^[\s.,;:!?)»]$/.test(e.data)) {
      const sel = window.getSelection();
      const n = sel.anchorNode;
      if (n && n.nodeType === 3 && sel.isCollapsed) {
        const before = n.nodeValue.slice(0, sel.anchorOffset - 1);
        const m = /([\p{L}\p{M}'’-]+)$/u.exec(before);
        const rep = m && autoRep.get(m[1].toLowerCase());
        if (rep) {
          const r = document.createRange();
          r.setStart(n, before.length - m[1].length);
          r.setEnd(n, before.length);
          sel.removeAllRanges();
          sel.addRange(r);
          document.execCommand('insertText', false, rep);
          sel.modify('move', 'forward', 'character');
        }
      }
    }
  });
  new MutationObserver(() => schedule()).observe(ed, { childList: true, characterData: true, subtree: true });
  document.addEventListener('selectionchange', () => {
    if (cur) { const it = itemAtCaret(); if (!it || !sameItem(it, cur.item)) { if (!document.querySelector('.menu')) hidePill(); } }
    if (Date.now() - lastInput < 2500) schedule(450);
  });
  document.addEventListener('mousedown', (e) => {
    if (!cur) return;
    if (e.target.closest && e.target.closest('#spellpill, .menu')) return;
    hidePill();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.altKey && !e.shiftKey && (e.key === 'x' || e.key === 'X')) { e.preventDefault(); toggleCard(); return; }
    if (e.key === 'Escape') { if (cur) { hidePill(); } else if (!card.hidden && !document.querySelector('.menu, .overlay')) { closeCard(); } }
  });
  window.addEventListener('resize', () => { hidePill(); paintSoon(); });
  $('#scroller') && $('#scroller').addEventListener('scroll', () => { if (cur) hidePill(); paintSoon(); }, { passive: true });

  /* ---------- API ---------- */
  P.spell = {
    isBad, suggest,
    add(word) { personal.add(String(word).toLowerCase()); store.set('plume.dict', Array.from(personal)); schedule(0); },
    refresh() { scan(0); },
    clear: clearAll,
    toggleCard, openCard, closeCard,
    /** proof.js : remplace les repères de grammaire et d'IA. */
    setProof(list) { proof = Array.isArray(list) ? list : []; refresh(); },
    /** Mots que l'IA juge corrects : ils ne sont plus soulignés (jusqu'à la fermeture). */
    addOk(words) {
      let n = 0;
      for (const w of words || []) { const k = String(w).toLowerCase(); if (k && !aiOk.has(k)) { aiOk.add(k); n++; } }
      if (n) schedule(0);
    },
    /** Mémorise le choix de l'utilisateur pour un mot (ctxmenu.js). */
    pick: recordPick,
    has(lang, word) { const e = engine(lang); return e ? !!e.spell(word) : null; },
    userOk(word) { const k = String(word).toLowerCase(); return personal.has(k) || ignored.has(k) || aiOk.has(k); },
    itemAt: itemAtPos,
    apply(it, text) { replaceWith(it, text == null ? it.fix : text, false); },
    ignore: ignoreWord,
    get count() { return view.length; },
    get items() { return view; },
    get dictItems() { return items; },
  };
  P.actions = P.actions || {};
  P.actions.spellcard = toggleCard;

  // Chargement différé : les dictionnaires (≈ 200 ms) se préparent quand l'interface est au repos.
  const boot = () => { try { langs().forEach(engine); } catch (_) { /* ignoré */ } schedule(0); };
  if (window.requestIdleCallback) requestIdleCallback(boot, { timeout: 1500 }); else setTimeout(boot, 600);
})();
