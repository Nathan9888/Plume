/* Plume — correcteur « intelligent » hors ligne : règles de grammaire et de ponctuation qui regardent le contexte (ce que le dictionnaire,
 * qui ne juge que des mots isolés, ne voit pas), et classement des suggestions d'orthographe.
 *
 * Aucune dépendance au navigateur : le module reçoit du texte et renvoie des positions, ce qui permet de le tester seul. Chaque règle est
 * prudente : en cas de doute, elle ne signale rien (un faux positif agace plus qu'une faute oubliée).
 *   check(texte, { lang, has, off })  →  [{ start, end, fix, label, rule, reason, kind }]
 *   rank(mot, suggestions, { vocab, picks })  →  suggestions classées
 *   detect(texte)  →  'fr' | 'en' | null */
(function (root) {
  'use strict';

  /* ---------- Outils ---------- */
  const LB = '(?<![\\p{L}\\p{M}\\p{N}_-])';          // début de mot (une apostrophe avant est permise : « qu’il »)
  const RB = '(?![\\p{L}\\p{M}\\p{N}_\'’-])';        // fin de mot
  const rx = (src, flags) => new RegExp(src.replace(/\{LB\}/g, LB).replace(/\{RB\}/g, RB), 'dgiu' + (flags || '').replace(/[dgiu]/g, ''));
  const rxs = (src, flags) => new RegExp(src.replace(/\{LB\}/g, LB).replace(/\{RB\}/g, RB), 'dgu' + (flags || '').replace(/[dgu]/g, ''));   // sensible à la casse
  const set = (s) => new Set(s.split(/\s+/).filter(Boolean));
  const lower = (s) => s.toLocaleLowerCase();
  const cap = (s) => (s ? s[0].toLocaleUpperCase() + s.slice(1) : s);
  const isUp = (s) => !!s && s[0] !== s[0].toLocaleLowerCase();
  const likeCase = (orig, fix) => (isUp(orig) ? cap(fix) : fix);

  /* ---------- Langue d'un passage ---------- */
  const FR_STOP = set('le la les un une des du de et est que qui dans pour pas ne ce cette il elle nous vous ils elles je tu au aux sur avec sont mais où plus par se sa son ses mon ma mes ton ta tes leur leurs ça cela comme très aussi bien tout tous être avoir fait été sans ont était nos vos cet ces quand dont même');
  const EN_STOP = set('the and is are of to in that it for with was be this have you not but they we he she his her from at by or an as if so my your will can do would there their what which who when been has had were am i');
  function detect(text) {
    let f = 0, e = 0, n = 0;
    for (const w of String(text).toLocaleLowerCase().match(/[\p{L}\p{M}]+(?:['’][\p{L}\p{M}]+)?/gu) || []) {
      n++;
      const base = w.replace(/^[\p{L}\p{M}]{1,2}['’]/u, '');
      if (FR_STOP.has(w) || FR_STOP.has(base)) f++;
      if (EN_STOP.has(w)) e++;
    }
    if (n < 3 || f + e < 2) return null;
    if (f >= e * 1.3 + 0.5) return 'fr';
    if (e >= f * 1.3 + 0.5) return 'en';
    return null;
  }

  /* ---------- Zones à ne pas toucher (adresses, courriels) ---------- */
  const URLS = /(?:https?:\/\/|www\.)\S+|[^\s@]+@[^\s@]+\.[^\s@]+/g;

  /* ---------- Les règles ---------- */
  const REPEAT_OK = {
    fr: set('nous vous très bien tout tous si non oui plus moins peu beaucoup ça pas fois tant mi'),
    en: set('had that do very so no yes bye really many far long ha'),
  };
  const ABBR = {
    fr: set('etc ex p pp ch chap fig cf av apr vs env tel tél no nº art éd vol m mm mme mmes mlle dr me st ste pr mgr min sec max cie ltée inc lt cdt gén col cap cm km kg ca'),
    en: set('etc e.g i.e vs mr mrs ms dr st jr sr no fig cf approx inc ltd co prof vol pp ed al ca'),
  };
  const SPEECH = set('dit fit demanda répondit répond s’écria lança murmura ajouta reprit déclara cria soupira lâcha poursuivit répliqua insista chuchota');
  const NUMS = set('deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize vingt trente quarante cinquante soixante cent mille million milliard');
  const DET_OK = set('bien tout tant trop assez très mieux moins plus autant beaucoup peu tellement vraiment aussi déjà encore même quasi super hyper mi semi pour contre sans sur sous avec dans chez entre vers par selon malgré comme car mais donc puis alors et ou où que qui un une marron orange kaki ivoire crème turquoise citron noisette chic gratis');
  const PP_OK = set('fier boucher pêcher pécher');

  /** Pluriel régulier d'un nom ou d'un adjectif (le dictionnaire dira si cette forme existe). */
  function plural(w) {
    if (/[sxz]$/.test(w)) return null;
    if (/al$/.test(w)) return w.slice(0, -2) + 'aux';
    if (/(eau|au|eu)$/.test(w)) return w + 'x';
    return w + 's';
  }

  function check(text, o) {
    text = String(text || '');
    o = o || {};
    const out = [];
    if (text.length < 4) return out;
    const off = o.off || new Set();
    const has = typeof o.has === 'function' ? o.has : () => null;
    const lg = o.lang === 'fr' || o.lang === 'en' ? o.lang : (detect(text) || null);

    const prot = [];
    let u;
    URLS.lastIndex = 0;
    while ((u = URLS.exec(text))) prot.push([u.index, u.index + u[0].length]);
    const protectedAt = (a, b) => prot.some(([x, y]) => a < y && b > x);
    const push = (rule, start, end, fix, reason, label, kind) => {
      if (off.has(rule) || end <= start || protectedAt(start, end)) return;
      const original = text.slice(start, end);
      if (original === fix) return;
      out.push({ start, end, original, fix, label: label || '', rule, reason, kind: kind || 'grammar' });
    };
    const run = (re, fn) => { re.lastIndex = 0; let m; while ((m = re.exec(text))) { fn(m); if (m[0] === '') re.lastIndex++; } };
    const grp = (m, i) => (m.indices ? (typeof i === 'string' ? (m.indices.groups && m.indices.groups[i]) : m.indices[i]) : null) || null;

    /* --- Règles de toutes les langues : espaces et ponctuation --- */
    run(/(?<=\S)( {2,})(?=\S)/gu, (m) => push('space', m.index, m.index + m[1].length, ' ', 'Espace en trop.', 'Supprimer l’espace en trop'));
    run(/(?<=[\p{L}\p{N}»”)])( +)(?=,(?![.,]|\p{N})|\.(?=[\s»”)]|$))/gu, (m) => push('space-before', m.index, m.index + m[1].length, '', 'Pas d’espace avant une virgule ou un point.', 'Supprimer l’espace'));
    run(/(?<=[\p{Ll}]{2})(,)(?=\p{L})/gu, (m) => {
      const tok = tokenAt(text, m.index);
      if ((tok.match(/,/g) || []).length > 1 || /[\d@/\\_]/.test(tok)) return;
      push('comma-space', m.index, m.index + 1, ', ', 'Une espace est attendue après la virgule.', 'Ajouter une espace');
    });
    run(/(?<=[\p{Ll}]{3})(\.)(?=\p{Lu}\p{Ll}{1,})/gu, (m) => {
      const tok = tokenAt(text, m.index);
      if ((tok.match(/\./g) || []).length > 1 || /[\d@/\\_]/.test(tok)) return;
      push('period-space', m.index, m.index + 1, '. ', 'Une espace est attendue après le point.', 'Ajouter une espace');
    });

    /* --- Mots répétés --- */
    run(rx('{LB}([\\p{L}\\p{M}]{2,})([ ]+)(\\1){RB}'), (m) => {
      const w = lower(m[1]);
      const ok = lg ? REPEAT_OK[lg] : null;
      if (ok && ok.has(w)) return;
      if (!lg && (REPEAT_OK.fr.has(w) || REPEAT_OK.en.has(w))) return;
      push('repeat', m.index + m[1].length, m.index + m[0].length, '', 'Mot répété.', 'Supprimer « ' + m[3] + ' »');
    });

    /* --- Majuscule au début d'une phrase --- */
    const abbr = (lg && ABBR[lg]) || new Set([...ABBR.fr, ...ABBR.en]);
    run(/(?<prev>[\p{L}\p{M}.]*[\p{L}\p{M}\p{N}»”)])(?<sp0>[ \u00A0\u202F]?)(?<p>[.!?…])(?<sp> +)(?<w>\p{Ll}[\p{L}\p{M}'’-]*)/gu, (m) => {
      const g = m.groups, p = g.p, prev = g.prev;
      if (g.sp0 && (p === '.' || p === '…')) return;
      if (p === '.' || p === '…') {
        if (p === '…') return;
        if (/\p{N}$/u.test(prev) || /\./.test(prev) || prev.length < 2 || abbr.has(lower(prev))) return;
        if (/^\p{Lu}$/u.test(prev)) return;
      }
      const w = g.w;
      const after = text.slice(m.index + m[0].length, m.index + m[0].length + 6);
      if (/^-(?:t-)?(?:il|elle|on|je|tu|nous|vous|ils|elles)/i.test(after) || SPEECH.has(lower(w.split(/[-’']/)[0])) || SPEECH.has(lower(w))) return;      // incise : « Quoi ? dit-il. »
      const wi = grp(m, 'w');
      const start = wi ? wi[0] : m.index + m[0].length - w.length;
      push('cap', start, start + w.length, cap(w), 'Une phrase commence par une majuscule.', 'Mettre une majuscule');
    });

    /* --- Français --- */
    if (lg === 'fr') {
      const rep = (id, re, i, fix, reason) => run(re, (m) => { const gi = grp(m, i); if (!gi) return; const orig = m[i]; push(id, gi[0], gi[1], typeof fix === 'function' ? fix(m) : likeCase(orig, fix), reason); });
      rep('fr-ils-sont', rx('{LB}(ils|elles)\\s+(son){RB}(?!\\s*-)'), 2, 'sont', 'Avec « ils » ou « elles », on écrit « sont » (verbe être).');
      rep('fr-ils-ont', rx('{LB}(ils|elles)\\s+(on){RB}'), 2, 'ont', 'Avec « ils » ou « elles », on écrit « ont » (verbe avoir).');
      rep('fr-il-a', rx('{LB}(il|elle|on)\\s+(à)(?=\\s+\\p{L}){RB}'), 2, 'a', 'Verbe avoir : « il a » (sans accent).');
      rep('fr-a-accent', rx('{LB}(?:(?:va|vais|vas|vont|allons|allez|aller|retourne|retournes|retournons|retournez|retournent|retourner|arrive|arrives|arrivons|arrivez|arrivent|arriver|pense|penses|pensons|pensez|pensent|penser|parle|parles|parlons|parlez|parlent|parler|donne|donnes|donnons|donnez|donnent|donner|répond|réponds|répondons|répondez|répondent|répondre|appartient|appartiennent|ressemble|ressembles|ressemblons|ressemblez|ressemblent|ressembler|assiste|assistes|assistons|assistez|assistent|assister|participe|participes|participons|participez|participent|participer|habite|habites|habitons|habitez|habitent|habiter|travaille|travailles|travaillons|travaillez|travaillent|travailler|vis|vit|vivons|vivez|vivent|vivre|joue|joues|jouons|jouez|jouent|jouer|apprend|apprennent|apprendre|invite|invites|invitons|invitez|invitent|inviter)\\s+|(?:grâce|face)\\s+|jusqu[\'’])(a)\\s+(?=(?:le|la|l[\'’]|les|un|une|mon|ma|mes|ton|ta|tes|son|sa|ses|notre|nos|votre|vos|leur|leurs|ce|cette|ces)(?![\\p{L}])|\\p{Lu})'), 1, 'à', 'Préposition : « à » prend un accent.');
      rep('fr-sa-ca', rx('{LB}(sa)\\s+(va|fait|dépend|depend|veut|peut|sert|vaut|devient|suffit|dérange|étonne){RB}'), 1, 'ça', 'Pronom : on écrit « ça » (cela), pas « sa » (possessif).');
      rep('fr-tout-les', rx('{LB}(tout)\\s+(les|ces|mes|tes|ses|nos|vos|leurs){RB}'), 1, 'tous', 'Devant un pluriel : « tous ».');
      rep('fr-tous-le-monde', rx('{LB}(tous)\\s+(le)\\s+(monde){RB}'), 1, 'tout', 'Locution : « tout le monde ».');
      rep('fr-quant-a', rx('{LB}(quand)\\s+(à)\\s+(moi|toi|lui|elle|nous|vous|eux|elles|la|le|l[\'’]|ce|cette|ces|mon|ma|son|sa|leur){RB}'), 1, 'quant', 'Locution : « quant à » (en ce qui concerne).');
      rep('fr-et-est', rx('{LB}(il|elle|on)\\s+(et)\\s+(très|trop|bien|plus|moins|là|ici|parti|partie|arrivé|arrivée|allé|allée|content|contente|grand|grande|petit|petite|beau|belle|vrai|faux|possible|important|importante|difficile|facile|nécessaire|temps|question|déjà|toujours|encore|assez|aussi){RB}'), 2, 'est', 'Verbe être : « il est ».');
      rep('fr-ou-ou', rx('(?<=^|[.!?…]\\s+)(ou)\\s+(?=(?:est|sont|vas|va|vais|allez|allons|vont|étais|était|étaient|es|êtes|sommes|suis|habites|habitez|habite|se\\s+trouve){RB})'), 1, 'où', 'Adverbe de lieu : « où » prend un accent.');
      run(rx('{LB}(quelques?)\\s+(soit|soient){RB}'), (m) => {
        const pl = /s$/i.test(m[1]) || /nt$/i.test(m[2]);
        push('fr-quel-que', m.index, m.index + m[0].length, likeCase(m[1], pl ? 'quels que soient' : 'quel que soit'), 'Locution : « quel que soit » (en trois mots).');
      });
      run(rx('{LB}(c[\'’]est)\\s+(?:à|a)\\s+(dire){RB}'), (m) => push('fr-cest-a-dire', m.index, m.index + m[0].length, m[1] + '-à-' + m[2], 'Locution : « c’est-à-dire » s’écrit avec des traits d’union.'));

      // Verbe à l'infinitif ou participe passé : « pour mangé » → « pour manger », « il a manger » → « il a mangé »
      run(rx('{LB}(?:pour|sans|afin\\s+de|avant\\s+de|en\\s+train\\s+de|va|vais|vas|vont|allons|allez|veux|veut|veulent|voulons|voulez|peux|peut|peuvent|pouvons|pouvez|doit|doivent|dois|devons|devez|faut|faire|laisse|laisser|aime|aimer|adore|préfère|sait|sais|savoir|vouloir|pouvoir|devoir|aller)\\s+(?<w>[\\p{L}\\p{M}]{2,}é){RB}'), (m) => {
        const w = m.groups.w, inf = w.slice(0, -1) + 'er';
        if (!(has('fr', w) === true && has('fr', inf) === true)) return;
        const gi = m.indices.groups.w;
        push('fr-inf', gi[0], gi[1], likeCase(w, inf), 'Après cette expression, le verbe reste à l’infinitif (-er).', '', 'grammar');
      });
      const AUX_AV = '(?:j[\'’]ai|j[\'’]avais|j[\'’]aurai|j[\'’]aurais|tu\\s+as|tu\\s+avais|(?:il|elle|on)\\s+a|nous\\s+avons|vous\\s+avez|(?:ils|elles)\\s+ont|avons|avez|avait|avaient|aura|auront|aurait|auraient|avais)';
      const AUX_ET = '(?:(?:il|elle|on|ils|elles|nous|vous|tu|je)\\s+(?:est|sont|était|étaient|sera|seront|serait|suis|es|sommes|êtes))';
      for (const [id, aux, why] of [['fr-pp-avoir', AUX_AV, 'Après « avoir », on emploie le participe passé (-é).'], ['fr-pp-etre', AUX_ET, 'Après « être », on emploie le participe passé (-é).']]) {
        run(rx('{LB}' + aux + '\\s+(?<w>[\\p{L}\\p{M}]{2,}er){RB}'), (m) => {
          const w = m.groups.w, pp = w.slice(0, -2) + 'é';
          if (PP_OK.has(lower(w))) return;
          if (!(has('fr', w) === true && has('fr', pp) === true)) return;
          const gi = m.indices.groups.w;
          push(id, gi[0], gi[1], likeCase(w, pp), why);
        });
      }
      // Accord en nombre après « des », « ces », « mes »… : « des chat » → « des chats »
      run(rx('{LB}(?:des|ces|mes|tes|ses|nos|vos|plusieurs|quelques)\\s+(?<w>\\p{Ll}[\\p{L}\\p{M}]{2,}){RB}(?![ ]?[\\p{L}]*-)'), (m) => {
        const w = m.groups.w, lw = lower(w);
        if (NUMS.has(lw) || DET_OK.has(lw)) return;
        const gi = m.indices.groups.w;
        const next = text[gi[1]];
        if (next === '-' || next === '’' || next === '\'') return;
        const pl = plural(w);
        if (!pl) return;
        if (!(has('fr', w) === true && has('fr', pl) === true)) return;
        push('fr-det-pluriel', gi[0], gi[1], pl, 'Accord : après ce déterminant pluriel, le mot prend la marque du pluriel.', '', 'grammar');
      });
    }

    /* --- Anglais --- */
    if (lg === 'en') {
      run(rx('{LB}(could|should|would|must|might)\\s+(of){RB}'), (m) => { const gi = grp(m, 2); if (gi) push('en-of', gi[0], gi[1], 'have', 'After « ' + lower(m[1]) + ' », write « have », not « of ».'); });
      run(rx('{LB}(?:(?:more|less)\\s+(?!(?:or|and|so|once|often)\\s)(?:[\\p{L}]+\\s+)?|(?:better|worse|bigger|smaller|rather|other|faster|slower|higher|lower|greater|older|younger|larger|easier|harder|taller|longer)\\s+)(then){RB}'), (m) => { const gi = grp(m, 1); if (gi) push('en-than', gi[0], gi[1], 'than', '« than » is used to compare; « then » refers to time.'); });
      run(rx('{LB}(its)\\s+(a|an|the|been|not|just|now|too|really|always|never|also|going){RB}'), (m) => { const gi = grp(m, 1); if (gi) push('en-its', gi[0], gi[1], likeCase(m[1], 'it’s'), '« it’s » (it is) takes an apostrophe.'); });
      run(rxs('{LB}([Aa])\\s+([AEIOUaeiou][\\p{L}]*){RB}'), (m) => {
        const w = m[2];
        if (/^(uni|use|usu|uti|eu|one|once|ubi|ura|ut)/i.test(w) || (w.length > 1 && w === w.toUpperCase())) return;
        const gi = m.indices[1];
        push('en-an', gi[0], gi[1], m[1] === 'A' ? 'An' : 'an', 'Before a vowel sound, use « an ».');
      });
      run(rxs('{LB}([Aa]n)\\s+([B-DF-HJ-NP-TV-Zb-df-hj-np-tv-z][\\p{L}]*){RB}'), (m) => {
        const w = m[2];
        if (/^(hour|honest|honor|honour|heir|herb)/i.test(w) || (w.length > 1 && w === w.toUpperCase()) || /^[xX]$/.test(w)) return;
        const gi = m.indices[1];
        push('en-a', gi[0], gi[1], m[1][0] === 'A' ? 'A' : 'a', 'Before a consonant sound, use « a ».');
      });
      run(rxs('(?<![\\p{L}\\p{N}.\'’(-])(i)(?=[\\s,;!?]|[\'’](?:m|ll|ve|d)(?![\\p{L}]))(?![.)])'), (m) => { const gi = grp(m, 1); if (gi) push('en-i', gi[0], gi[1], 'I', 'The pronoun « I » is always capitalized.'); });
    }

    out.sort((a, b) => a.start - b.start || b.end - a.end);
    // deux règles sur la même zone : on garde la plus précise (la première)
    const keep = [];
    for (const it of out) if (!keep.some((k) => it.start < k.end && it.end > k.start)) keep.push(it);
    return keep;
  }

  /** Le « mot » collé (sans espaces) qui contient la position donnée. */
  function tokenAt(text, i) {
    let a = i, b = i;
    while (a > 0 && !/\s/.test(text[a - 1])) a--;
    while (b < text.length && !/\s/.test(text[b])) b++;
    return text.slice(a, b);
  }

  /* ---------- Classement des suggestions d'orthographe ---------- */
  /** Distance d'édition (Damerau-Levenshtein), arrêtée dès qu'elle dépasse max. */
  function dist(a, b, max) {
    const n = a.length, m = b.length;
    if (Math.abs(n - m) > max) return max + 1;
    let p2 = null, p1 = Array.from({ length: m + 1 }, (_, j) => j);
    for (let i = 1; i <= n; i++) {
      const cur = [i];
      let best = i;
      for (let j = 1; j <= m; j++) {
        let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
        cur[j] = v;
        if (v < best) best = v;
      }
      if (best > max) return max + 1;
      p2 = p1; p1 = cur;
    }
    return p1[m];
  }
  const strip = (s) => s.normalize('NFD').replace(/\p{M}+/gu, '').toLocaleLowerCase();

  /** Reclasse les suggestions du dictionnaire : accents seuls d'abord, mots déjà utilisés dans le document, choix précédents de l'utilisateur. */
  function rank(word, sugs, o) {
    o = o || {};
    const w = lower(word), vocab = o.vocab || null, picks = o.picks || {};
    const list = [];
    const seen = new Set();
    const add = (s, base) => { const k = lower(s); if (!s || seen.has(k) || k === w) return; seen.add(k); list.push({ s, base }); };
    sugs.forEach((s, i) => add(s, i * 0.6));
    // les mots que le document emploie déjà (noms propres, termes du métier) deviennent des candidats
    if (vocab && w.length >= 4) {
      const max = w.length <= 5 ? 1 : 2;
      for (const [k, v] of vocab) {
        if (v.n < 1 || Math.abs(k.length - w.length) > max || seen.has(k)) continue;
        if (dist(w, k, max) <= max) add(v.form, 2.4);
      }
    }
    const scored = list.map(({ s, base }) => {
      const ls = lower(s);
      let score = base + Math.min(dist(w, ls, 4), 4) * 1.1;
      if (strip(w) === strip(ls)) score -= 4;                                    // « ecole » → « école » : seul l'accent change
      if (w[0] === ls[0]) score -= 0.4;
      if (/\s/.test(s)) score += 0.7;                                            // mot coupé en deux : en dernier recours
      const v = vocab && vocab.get(ls);
      if (v) score -= 1.2 + Math.min(Math.log2(v.n + 1), 3);
      if (picks[w] && lower(picks[w]) === ls) score -= 20;
      return [score, s];
    });
    scored.sort((a, b) => a[0] - b[0]);
    return scored.map((x) => x[1]);
  }

  root.PlumeGrammar = { check, rank, detect, dist, plural, strip };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PlumeGrammar;
})(typeof window !== 'undefined' ? window : globalThis);
