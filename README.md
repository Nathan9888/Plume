# Plume — éditeur de documents pour Windows

Plume est un traitement de texte installable, à l'esthétique macOS, qui fonctionne **entièrement hors ligne** :
vos documents restent sur votre ordinateur (fichiers `.plume`).

## Obtenir l'application (.exe)

Il existe deux façons. Dans les deux cas, vous obtenez un installateur `Plume Setup 1.5.0.exe`.

### Option A — Sur votre PC (si vous pouvez installer des logiciels)

1. Installez **Node.js** (version LTS) : <https://nodejs.org>
2. Ouvrez une invite de commandes dans ce dossier (`plume`) et lancez :

```bat
npm install
npm start          :: pour essayer l'application tout de suite
npm run dist       :: pour fabriquer l'installateur
```

3. L'installateur se trouve dans `dist\Plume Setup 1.5.0.exe`. Double-cliquez pour l'installer.

### Option B — Sans rien installer (GitHub Actions)

1. Créez un dépôt GitHub et envoyez-y le contenu de ce dossier.
2. Onglet **Actions** → **Construire l'installateur Windows** → **Run workflow**.
3. Quand c'est terminé (environ 3 minutes), l'installateur est publié dans la section **Releases** du dépôt
   (version « Plume 1.4.1 ») et aussi disponible comme élément **Plume-installateur** au bas de la page de l'exécution.

> Windows peut afficher « Windows a protégé votre ordinateur » (SmartScreen) : l'installateur n'est pas signé
> numériquement. Cliquez sur **Informations complémentaires** puis **Exécuter quand même**.

### Version navigateur (un seul fichier `Plume.html`)

Le même éditeur existe sous forme d'**un seul fichier HTML** : double-cliquez dessus, il s'ouvre dans Chrome, Edge ou Firefox, sans installation
ni connexion Internet (sauf pour l'assistant IA, facultatif). Il est joint à chaque *Release* du dépôt (`Plume.html`), ou se fabrique avec `npm run build:web` (fichier `dist-web\Plume.html`).

**En site web (GitHub Pages)** : le workflow *Publier le site (GitHub Pages)* publie l'éditeur à l'adresse `https://<compte>.github.io/Plume/`
à chaque version (ou à la demande : **Actions** → **Publier le site** → **Run workflow**). Réglage à faire une seule fois :
**Settings** → **Pages** → **Source** : **GitHub Actions**. Comme pour `Plume.html`, tout fonctionne dans le navigateur : aucun serveur ne reçoit vos documents
(la clé API de l'IA, si vous en saisissez une, reste dans le stockage local du navigateur pour ce site).

**Installer le site comme application (PWA, Chrome / Edge)** : sur le site, cliquez sur l'icône d'installation de la barre d'adresse, ou sur
**Aide → Installer Plume comme application…**. La fenêtre installée fusionne la barre d'onglets et les boutons de la fenêtre
(mode « Window Controls Overlay » : l'espace vide à droite des onglets déplace la fenêtre), la couleur de la barre de titre suit le thème clair ou sombre,
et l'éditeur s'ouvre aussi hors ligne (service worker). Le fichier `Plume.html` ouvert depuis le disque ne peut pas s'installer : seul le site le peut.
Le site est fabriqué par `node web/build.js` (dossier `dist-site`).

- **Chrome et Edge** : « Ouvrir » et « Enregistrer » travaillent directement sur vos fichiers `.plume` (le navigateur demande l'autorisation).
  Dans **Firefox et Safari**, l'enregistrement se fait par téléchargement.
- Les fichiers `.plume` sont **les mêmes** que ceux de la version Windows, **y compris chiffrés par mot de passe** (même format, mêmes algorithmes).
- Word, HTML et Markdown sont téléchargés ; pour le PDF, choisissez « Enregistrer au format PDF » dans la fenêtre d'impression.
- Différences : pas d'« Afficher dans le dossier » ; les images d'un export Markdown sont intégrées au fichier ; le correcteur orthographique est **le même** que dans la version Windows (dictionnaires intégrés au fichier) ; `Ctrl+N`, `Ctrl+T` et `Ctrl+W` sont réservés par le navigateur — utilisez les menus.
- Les réglages et la récupération automatique restent dans le navigateur, propres à ce fichier et à ce navigateur.

## L'interface (esthétique macOS)

Plume adopte le langage visuel de macOS : police système, coins arrondis, icônes en traits fins, barres de défilement discrètes,
menus translucides à surbrillance d'accent, boutons et interrupteurs « Apple ». La disposition reste celle d'un traitement de
texte moderne (menus, barre d'outils, plan, panneau latéral).

- **Onglets dans la barre de titre** : un onglet *Accueil* fixe, puis un onglet par document, en pastilles. Les boutons Réduire,
  Agrandir et Fermer de Windows sont intégrés à cette même barre. Plusieurs documents peuvent être ouverts en même temps
  (`Ctrl+T`, `Ctrl+W`, `Ctrl+Tab`).
- **Page d'accueil** : galerie de modèles (lettre, CV, notes de réunion, rapport, proposition, suivi de projet,
  liste de tâches, facture) et documents récents (grille ou liste, recherche, tri, « Afficher dans le dossier »).
  Un document chiffré n'affiche jamais d'aperçu de son contenu. **Clic droit** sur un document : ouvrir, **épingler** (il reste en tête de sa liste),
  afficher dans le dossier, copier le chemin, retirer de la liste ou **supprimer** le fichier (mis à la corbeille de Windows, après confirmation).
- **Barre de menus** : Fichier, Édition, Affichage, Insertion, Format, Outils, Extensions, Aide, avec sous-menus,
  raccourcis affichés et navigation au clavier. La barre d'outils, en capsules sur une seule ligne, déploie le reste
  derrière un bouton « … » quand la fenêtre est étroite. Le titre du document est centré dans l'en-tête.
- **Plan du document** à gauche, **commentaires / suggestions / versions / variables** à droite (contrôle segmenté).
- **Palette de commandes** (`Ctrl+Maj+P`) : recherche instantanée de toutes les actions, réglages et modèles.
- **Mode concentration** (`Ctrl+Alt+C`, `Échap` pour quitter) : tout disparaît sauf la page ; seul le paragraphe en cours reste
  bien visible, et une pastille discrète affiche le temps de lecture et le nombre de mots.
- **Barre flottante** : en sélectionnant du texte, une pastille apparaît sous la sélection (gras, italique, souligné, lien,
  surlignage, **commentaire**, **émoji**). Le commentaire s'écrit dans une bulle, avec le passage concerné surligné ;
  `@nom` assigne le commentaire, `Ctrl+Entrée` l'envoie. Le sélecteur d'émojis a une recherche et des catégories ;
  choisir un émoji sur une sélection ajoute une *réaction* à ce passage. (Les drapeaux ne sont pas inclus : Windows ne les affiche pas en émojis.)
- **Verre liquide (variante « Regular »)** : menus, fenêtres, bulles, barres flottantes, infobulles et messages sont en verre transparent qui
  réfracte légèrement ce qu'il recouvre (bords déformés, fines franges colorées, liseré lumineux, ombre douce). Fonctionne dans l'application et dans
  Chrome / Edge ; ailleurs, verre dépoli. Réglage : **Paramètres → Apparence → Interface → Verre liquide**. Voir `glass.js`.
  Un **curseur « Transparence du verre »** (0 % presque opaque · 50 % rendu d'origine · 100 % très transparent, avec un flou qui augmente pour garder le texte lisible)
  se règle dans **Paramètres → Apparence** et directement dans la carte du profil (clic sur votre pastille), où il remplace l'ancienne section « Mon rôle dans ce document ».
- **Fenêtres déplaçables** : boîtes de dialogue, Paramètres, palette de commandes, saisie vocale, recherche et remplacement, cartes de l'assistant et de
  l'orthographe, commentaires, émojis, carte du profil et panneau de l'assistant se saisissent par leur barre de titre (ou une zone vide) et se glissent
  où l'on veut ; elles ne sortent jamais de l'écran. La saisie vocale, la recherche et l'assistant retrouvent leur place à la réouverture. Voir `drag.js`.
- **Tutoriel guidé en surbrillance** : une visite complète de l'application, sujet par sujet (accueil, fichier, mise en forme, rédaction, outils, réglages).
  L'écran s'assombrit, la zone expliquée reste éclairée et une carte en verre la commente, avec **Précédent**, **Suivant** et **Passer** ; la barre de
  progression est découpée par sujet (un clic y mène directement) et le clavier suffit (`←` `→` `Entrée` `Échap`). Le tour ouvre ce qu'il faut montrer
  (recherche, plan, panneau latéral, assistant, palette, réglages) puis remet tout comme avant ; depuis l'accueil il travaille dans un document vierge
  temporaire qu'il referme. Il s'affiche **une fois, à la première utilisation**, et se relance depuis **Paramètres → Tutoriel**, le menu **Aide → Tutoriel
  de Plume…**, la carte du profil ou la palette de commandes (réglage « Revoir le tutoriel au prochain démarrage »). Voir `tour.js`.
- **Clic droit partout** : chaque zone de l'interface a son menu (onglets, accueil, barres, plan, panneau latéral et ses cartes, champs de texte,
  boîtes de dialogue) ; `Maj` + clic droit laisse le menu natif. Voir `ctxui.js`.
- **Menu contextuel** (clic droit) : couper/copier/coller, coller sans mise en forme, suggestions d'orthographe et
  « Ajouter au dictionnaire », commentaire, lien. Dans un tableau : insérer/supprimer lignes et colonnes, ligne de titre,
  diviser la cellule, trier, répartir lignes/colonnes à égalité, et **Options du tableau** (bordures, largeur, ligne de titre).
- **Menu du profil** (l'avatar en haut à droite) : thème **clair / sombre / système** avec aperçus de fenêtre, page toujours blanche,
  **couleur d'accent** (bleu, violet, rose, rouge, orange, vert, graphite), taille de l'interface, mode compact (`Ctrl+Maj+F`), plan,
  correcteur orthographique et sa langue, récupération et versions automatiques.
  **« Tous les paramètres »** ouvre une fenêtre façon Réglages Système (barre latérale à icônes colorées, cartes groupées) :
  zoom des pages, repères de saut de page, compteur de mots, mode d'ouverture (édition ou lecture seule), nom affiché,
  liste des raccourcis et « À propos ». En thème sombre, la feuille du document devient sombre elle aussi (inversion des couleurs) ;
  l'impression et le PDF restent toujours blancs.

## Ce que Plume fait

**Édition** — styles de titres, polices, tailles, couleurs, surlignage, listes, listes de tâches, tableaux, images, liens, sauts de page,
recherche et remplacement, plan du document, **correcteur intégré** (français et anglais, hors connexion, identique dans les deux versions) :
orthographe (soulignement rouge), **grammaire et ponctuation** (soulignement bleu) et, si vous le souhaitez, **correction intelligente par l'IA** (voir plus bas).

**Vraies pages (comme Google Docs)** — le document est dessiné sur de **vraies feuilles Lettre séparées par un espace gris**, avec des marges de 2,5 cm
sur chaque page ; le texte passe d'une page à l'autre **ligne par ligne**, un tableau se coupe **entre deux lignes**, un saut de page manuel
(`Insertion → Saut de page`) envoie la suite en haut de la feuille suivante, et la barre d'état indique le nombre de pages. Le texte n'est jamais modifié pour
cela (la découpe est purement visuelle) : `Ctrl+Z`, la sélection et l'enregistrement ne changent pas. Le second affichage, **Sans pages**, reste une surface continue.

**Polices à l'infini** — le menu *Police* propose vos polices récentes et « Autres polices… » : le catalogue Google Fonts (près de 1 900 familles, avec leurs graisses)
se charge à la demande ; les polices utilisées sont rechargées à l'ouverture du document. Les polices installées sur l'ordinateur sont détectées aussi.

**Styles de paragraphe** — Texte normal, Titre, Sous-titre, Titres 1 à 6 : *Mettre à jour le style pour correspondre*, *Enregistrer comme styles par défaut*, *Réinitialiser les styles*.

**Tableaux complets** — insertion par grille, ajout/suppression/déplacement de lignes et colonnes, **fusion et scission de cellules**, sélection de plusieurs cellules à la souris,
bordures (couleur, épaisseur, côtés) et **redimensionnement des bordures par glissement**, fond de cellule, alignements, marges, ligne d'en-tête, tri, propriétés du tableau, export Word.

**Images** — barre d'options dès qu'on clique sur une image : **recadrer**, bordure, rotation, remplacer, texte alternatif, rétablir la taille, options d'image.

**Menu Outils (comme Google Docs)** — nombre de mots (`Ctrl+Maj+C`), **saisie vocale** (`Ctrl+Maj+S`, Chrome/Edge/Safari ; dans l'application Windows elle n'est pas disponible : utilisez `Win+H`),
*Définir* le mot sélectionné (`Ctrl+Maj+Y`), orthographe, mode concentration (`Ctrl+Alt+C`).

**Compte et synchronisation (Supabase)** — voir `supabase/schema.sql` : après avoir créé un projet Supabase gratuit, collez son adresse et sa clé publique (*anon / publishable*) dans
`shared/cloud-config.json`, exécutez `schema.sql`, puis reconstruisez. Plume affiche alors une page de connexion (courriel + mot de passe) au premier lancement, et **le .exe, le .html et le site**
partagent les mêmes documents, réglages et profil (les clés d'IA ne sont **jamais** synchronisées ; les documents ne sont pas chiffrés de bout en bout ; un document protégé par mot de passe reste local).
N'utilisez jamais la clé *service_role* (secrète). Sans configuration, Plume reste 100 % local.

**Partage et collaboration** (nécessite le compte en ligne) :
- **Partager** (bouton à côté d'Enregistrer, ou Fichier → Partager…) : on cherche une personne **par son nom** (celui de son profil ; si deux personnes ont le même nom, un numéro est ajouté : « Alice 2 »),
  on choisit son rôle — **Édition**, **Suggestion** (ses modifications sont proposées, pas appliquées) ou **Lecture** — et on peut le changer ou retirer l'accès à tout moment.
- **Partagés avec moi** (page d'accueil) : les documents que d'autres ont partagés avec vous, avec le nom du propriétaire et votre rôle. « Quitter ce document » le retire de la liste.
- **Mode** : le menu « Édition / Suggestion / Lecture » de la barre d'outils (en haut à droite) change votre mode ; ce que le propriétaire ne vous a pas accordé est grisé.
- **Curseurs en direct** : les personnes qui ont le même document ouvert apparaissent en pastilles près des boutons, et leur curseur (avec leur nom) et leur sélection sont affichés dans le texte.
- **Modifications simultanées** : le document est comparé paragraphe par paragraphe. Les modifications de paragraphes différents s'additionnent sans rien perdre ; si deux personnes modifient **le même paragraphe**,
  les deux versions sont conservées l'une sous l'autre (et vous êtes prévenu). Les changements des autres arrivent sans bouger votre curseur.

**Correction orthographique façon Google Docs** — les mots inconnus sont soulignés d'un trait ondulé rouge. Un clic sur un mot
ouvre une pastille : la **suggestion** (un clic la remplace), **Ignorer**, **commentaire**, et un menu `⋮` (autres suggestions,
« Toujours remplacer par … », « Ajouter au dictionnaire personnel », « Vérification de l'orthographe »).
`Ctrl+Alt+X` (ou Outils → *Vérification de l'orthographe…*) ouvre une petite carte qui parcourt les erreurs une à une
(« 1 sur 3 », suggestions, Ignorer, Ajouter au dictionnaire) ; sans erreur, elle affiche « Aucune suggestion à examiner. ».
Pour que la saisie reste fluide dans les longs documents, le trait ondulé n'est dessiné que près de la zone visible (la carte, elle, parcourt tout le document).

**Images et tableaux à la souris** — une image se **déplace en la faisant glisser** (repère d'insertion, un seul `Ctrl+Z` pour annuler ; pas en lecture seule ni en suggestion) ; ses poignées, celles du recadrage et les séparateurs de colonnes et de lignes d'un tableau prennent les **curseurs macOS** choisis dans Paramètres → Apparence (flèches de redimensionnement, main ouverte au survol d'une image), y compris pendant le glissement.
Le moteur est un lecteur de dictionnaires Hunspell écrit en JavaScript (affixes, composés, suggestions par distance d'édition),
validé contre `libhunspell` (99,9 % d'accord). Dictionnaires : français (Grammalecte, MPL 2.0) et anglais (SCOWL),
dans `dictionaries/`, convertis en fichiers `renderer/dict-*.js` par `node tools/make-dicts.js`.

**Curseurs** — Plume dessine ses propres curseurs (style macOS : flèche, main, texte, roue d'attente multicolore, déplacement,
redimensionnements horizontal, vertical et diagonaux), identiques dans l'application Windows et dans le navigateur.
**Paramètres → Apparence → Curseur** : activer/désactiver, **taille** (20 à 64 px) et **couleur** (noir, blanc, couleur d'accent, bleu, rouge,
orange, vert, violet, rose, graphite), avec aperçu en direct des neuf curseurs.

**Assistant IA (facultatif)** — l'IA est présente un peu partout dans l'éditeur, avec **votre propre clé API**, au choix **Claude** (Anthropic, payant à l'usage) ou **Google Gemini** (clé gratuite créée dans Google AI Studio, avec des limites d'usage). Plume n'a ni
abonnement ni serveur : l'IA est **désactivée par défaut**, et rien n'est envoyé tant que vous ne lancez pas une action.
- *Sur la sélection* (pastille ✦, clic droit → Assistant IA, ou Outils → Assistant IA) : améliorer l'écriture, corriger, reformuler (professionnel,
  chaleureux, concis, simple), raccourcir, développer, traduire (6 langues), résumer, expliquer, idées pour continuer, titres possibles.
  Le résultat s'affiche en direct dans une carte : **Remplacer**, **Insérer dessous**, **En suggestion** (au nom de « Assistant IA », à accepter ou refuser
  dans le panneau Suggestions), Copier, Réessayer, et un champ pour préciser (« plus court… »). Tout est annulable avec `Ctrl+Z`.
- *Demander à l'IA* (`Ctrl+Alt+J`, ou `/` → IA) : rédige un texte à partir d'une consigne, en tenant compte du début du document ; continuer l'écriture, générer un plan.
- *Panneau Assistant* (bouton ✦ en haut à droite) : **panneau flottant en verre translucide**, sous la barre d'outils, au-dessus du document (qui reste visible à travers). Une poignée en haut le **rétracte vers le bas** (il ne reste que sa barre de titre, collée au bord inférieur ; un clic la redéploie) ; on le **déplace** en saisissant sa barre de titre et on le **redimensionne par ses quatre coins** (de 340 × 360 px jusqu'à toute la zone de travail ; double-clic sur un coin : taille d'origine), et il retrouve sa place et sa taille à la réouverture (clic droit → « Remettre à sa place »). Il se range à gauche du panneau latéral quand celui-ci est ouvert. Écran d'accueil avec pastilles d'actions (résumer, idées, plan, relecture… et « Plus »), choix du modèle en haut, champ de saisie arrondi, menu « + » pour les outils. La conversation connaît le document ; une pastille affiche la sélection transmise (retirable avec ×). Chaque réponse peut être insérée ou remplacer la sélection.
  Le panneau latéral (commentaires, suggestions, versions, variables) est **rétractable** : la poignée au milieu de son bord gauche le réduit en un rail d'icônes (avec les compteurs de commentaires et de suggestions) pour laisser toute la place au document ; une icône du rail ou la poignée le redéploie. Le bouton ✕ le ferme complètement. On peut aussi **saisir son bord gauche à la souris** : tiré vers la gauche, il s'élargit (jusqu'à 760 px, en laissant toujours 420 px au document) ; tiré vers la droite sous 280 px, il se rétracte en rail ; depuis le rail, tiré vers la gauche, il se redéploie. Un double-clic sur le bord bascule aussi, les flèches ←/→ ajustent la largeur au clavier, et la largeur choisie est mémorisée.
- *Relecture* (Outils → Assistant IA, ou la carte d'orthographe) : fautes et tournures maladroites listées une à une, avec **Appliquer / Ignorer / Tout appliquer**.
- *Orthographe* : la pastille d'un mot fautif propose « Corriger la phrase avec l'IA ».
- **Correcteur plus intelligent** (v1.10) :
  - *Sans IA, hors connexion* — `grammar.js` repère les homophones (« ils son », « il à mangé », « sa va », « quand à moi »), les infinitifs et participes mal terminés
    (« pour mangé », « il a manger », « elle est arriver »), les accords après « des / ces / plusieurs » (« des chat »), « tout les », « quelque soit », « c'est à dire »,
    les mots répétés, les majuscules oubliées, les espaces en trop ou manquantes et, en anglais, « could of », « then/than », « its/it's », « a/an »…
    Chaque repère s'explique (règle en une phrase) ; on peut l'appliquer, l'ignorer ou **ne plus signaler ce type d'erreur** (réactivable dans Outils → Orthographe et grammaire).
    Les règles vérifient le dictionnaire avant de signaler (« des chat » seulement si « chats » existe), évitent les adresses, le code et les dialogues, et attendent la fin de la frappe.
  - *Suggestions classées* : l'accent seul d'abord (« ecole » → « école »), puis les noms propres et termes déjà employés dans le document, puis vos choix précédents.
  - *Correction intelligente (facultative, avec votre clé Claude ou Gemini)* — Paramètres → Édition → « Correction intelligente (IA) ». **Désactivée par défaut** : quand une clé est
    branchée, Plume propose une seule fois de l'activer, puis demande votre accord en disant ce qui part et vers qui. Une fois activée, l'IA relit en arrière-plan, quelques secondes
    après votre dernière frappe, **uniquement les paragraphes que vous écrivez ou modifiez** (ou, au choix, ceux proches de l'écran). Elle repère les fautes que le dictionnaire ne voit pas
    (accords lointains, conjugaisons, mot manquant…) et indique les noms propres et termes techniques corrects pour qu'ils ne soient plus soulignés. Un modèle rapide et économique
    (Haiku / Flash) est utilisé par défaut. Garde-fous : jamais un document chiffré ni un paragraphe contenant des données sensibles ; un extrait signalé doit exister tel quel et
    la correction doit rester une correction (pas une réécriture) ; un paragraphe déjà relu n'est pas renvoyé ; attente croissante après une erreur, pause après quatre échecs,
    plafond de 150 relectures par session. La pastille « ✦ Correction IA » de la barre d'état montre l'état et permet de la couper en un clic.
- **Confidentialité** : seul le texte concerné (sélection ; document entier pour le panneau et la relecture) et votre consigne partent vers `api.anthropic.com` ;
  jamais votre nom ni autre chose. Avant l'envoi, Plume **détecte les données sensibles** (carte, NAS, IBAN…) et demande confirmation, et **refuse** par défaut les
  documents chiffrés. Dans l'application Windows, la clé est chiffrée par le coffre du système (`safeStorage`) et reste dans le processus principal ; la page n'a toujours
  aucun accès réseau. Dans `Plume.html`, la clé est conservée dans le stockage local du navigateur (sans coffre) et la page n'a le droit de contacter que `api.anthropic.com` et `generativelanguage.googleapis.com`.
  Réglages : Paramètres → Intelligence artificielle (fournisseur, clé, modèle, vérifications). Chaque fournisseur a sa propre clé, enregistrée séparément ; le menu du panneau Assistant liste les modèles des deux. **Clé Google gratuite : d'après Google, le contenu envoyé peut alors servir à améliorer ses produits (ce n'est pas le cas avec un compte payant) — Plume l'indique dans les réglages et demande une confirmation la première fois ; évitez d'y envoyer des informations confidentielles.** Les limites gratuites sont fixées par Google et peuvent changer.

**Menus déroulants façon macOS** — les listes (zoom, style de paragraphe, police, réglages, tri de l'accueil…) et la palette de couleurs
(couleur du texte, surlignage) n'utilisent plus les menus du navigateur : même verre dépoli, coins arrondis, coche devant la valeur
choisie et surbrillance de la couleur d'accent que les autres menus. Dans la barre d'outils la liste s'ouvre sous le bouton ; dans les
réglages elle se superpose au bouton, la valeur choisie en face (comme sur un Mac). Les polices s'y affichent dans leur propre police
et les titres à leur taille. Clavier : flèches, Début/Fin, Entrée, Échap, et frappe des premières lettres pour aller à une entrée.

**Pastilles de départ** (v1.11) — dans un document vide, des pastilles apparaissent à droite du curseur, sur la première ligne : **Notes de réunion**, **Brouillon d'e-mail**, **Suivi des tâches** et **Plus**
(liste de tâches, tableau, encadrés, sommaire, image, demander à l'IA, plan généré par l'IA, modèles, et tous les blocs du menu `@`). Un clic insère le bloc ; elles disparaissent dès qu'on écrit et reviennent si le document est vidé.
Elles sont dessinées à part : jamais enregistrées, exportées ni imprimées, et absentes en lecture seule et en mode Suggestion. Réglage : **Paramètres → Édition → Suggestions dans un document vide**. Voir `starter.js`.

**Menu `/`** — tapez `/` dans une ligne vide pour insérer rapidement : titres, listes, tableau, ligne de séparation, saut de page,
**encadrés** colorés (information, astuce, attention, danger), **sommaire automatique** (il se met à jour tout seul et
reste cliquable), etc. Continuez à taper pour filtrer, `Échap` pour fermer.

**Smart Canvas** — tapez `@` pour insérer :
- des *puces* : Personne (carte de contact), Date, Fichier local, Lieu (ouvre une carte), Lien web ;
- des *variables* : une valeur (ex. « Nom du client ») modifiée une fois, mise à jour partout. Les modèles (lettre, CV, rapport,
  proposition, plan, facture) arrivent avec leurs champs prêts à remplir : **Insertion → Remplir les champs** les propose tous d'un coup ;
- des *blocs* : notes de réunion, brouillon de courriel (s'ouvre dans votre messagerie), suivi de projet
  avec statuts, liste de tâches, tableau.

**Révision** — trois modes (liste en haut à droite) :
- **Édition** ;
- **Suggestion** : ce que vous tapez, collez ou supprimez est proposé (ajout en vert, suppression barrée en rouge)
  et peut être accepté ou refusé un par un ou en bloc ;
- **Lecture seule**.

Les **commentaires** sont attachés à un passage, avec réponses, résolution et **assignation** à une personne
(bouton « Notifier » : ouvre un courriel dans votre messagerie). Raccourci : `Ctrl+Alt+M`.

**Historique des versions** — une version à chaque enregistrement et toutes les 10 minutes si le document a changé
(les 40 dernières sont gardées dans le fichier) ; versions nommées, aperçu, restauration sans perte.

**Sécurité**
- **Mot de passe** : chiffrement AES-256-GCM (clé dérivée par scrypt). Sans le mot de passe, personne — Plume
  non plus — ne peut rouvrir le fichier.
- **Données sensibles** : avant toute exportation ou impression, Plume détecte les numéros de carte de paiement,
  NAS, assurance maladie (RAMQ), IBAN, mots de passe et clés d'accès écrits dans le document, et vous avertit.
- **Récupération automatique** après une fermeture imprévue, pour tous les onglets modifiés (sauf les documents chiffrés, volontairement).
- Un document ouvert ne peut exécuter aucun code ni charger d'image externe, et ses liens sont limités à
  `http(s)`, `mailto` et « afficher dans le dossier ». La page de l'application n'a aucun accès réseau (CSP `connect-src 'none'`) : l'IA, si vous l'activez, passe par le processus principal.

**Exportation** — Word (`.docx`, avec **modifications suivies**, **commentaires**, encadrés et sommaire), PDF, HTML (sommaire cliquable),
**Markdown** (`.md`, format GitHub : tableaux, listes de tâches, encadrés `> [!NOTE]`, images extraites dans un dossier à côté du fichier), impression.
Ouverture de fichiers `.plume`, `.html` et `.txt`.

## Ce que Plume ne fait pas (volontairement ou pas encore)

| Dans la liste Google Docs | Dans Plume |
|---|---|
| Édition simultanée à plusieurs, curseurs des autres | **Oui, en version simplifiée** (avec le compte en ligne) : curseurs et modifications rafraîchis toutes les ~2 secondes (pas à la milliseconde), fusion par paragraphes ; pas de fusion lettre par lettre dans un même paragraphe. |
| Graphe de connaissances Google (profils, Drive, Agenda, Maps) | **Non.** Les puces utilisent des contacts et des fichiers locaux. |
| Apps Script, modules complémentaires, API REST | **Non** pour l'instant. |
| Droits Propriétaire/Éditeur/Commentateur/Lecteur par utilisateur | **Oui pour les documents en ligne** : Propriétaire, Édition, Suggestion, Lecture (le serveur refuse l'écriture à un lecteur ; le caractère « suggestion seulement » est appliqué par l'application, pas par le serveur). Pour un fichier local, les modes restent des *modes de travail* : utilisez le mot de passe pour restreindre l'accès. |
| Chiffrement côté client avec clés de l'entreprise, DLP par apprentissage automatique | **Non.** Plume a un chiffrement par mot de passe et une détection par motifs (des faux positifs et des oublis sont possibles). |
| Rendu sur `<canvas>` | **Non**, par choix : le rendu standard garde la saisie, l'orthographe et les accents natifs de Windows. |
| Ouvrir un fichier Word (`.docx`) | **Pas encore.** On peut exporter *vers* Word, pas l'ouvrir. Astuce : dans Word, enregistrez en `.html` puis ouvrez-le dans Plume. |

Limites connues : en mode Suggestion, seuls le texte tapé, collé et supprimé est suivi (pas la mise en forme, les
objets insérés ni les sauts de paragraphe) ; les en-têtes et pieds de page ne sont pas encore pris en charge et une ligne de tableau plus haute qu'une page déborde ; annuler (`Ctrl+Z`) ne défait pas les actions faites dans les panneaux (commentaire résolu,
suggestion acceptée) — utilisez l'historique des versions. L'historique d'annulation d'un document est aussi remis à zéro
quand on change d'onglet (le contenu, lui, est conservé intact), et quand le texte d'un paragraphe est remplacé par une modification venue d'une autre personne.
Partage : il faut au moins deux comptes ; un document protégé par mot de passe ne peut pas être partagé ; les curseurs ne sont pas instantanés (~2 s) ; un document partagé n'est lisible qu'avec une connexion.

## Raccourcis

`Ctrl+N` / `Ctrl+T` Nouveau · `Ctrl+O` Ouvrir · `Ctrl+S` Enregistrer · `F12` / `Ctrl+Alt+S` Enregistrer sous · `Ctrl+P` Imprimer ·
`Ctrl+W` Fermer l'onglet · `Ctrl+Tab` Onglet suivant · `Alt+Début` Accueil · `Ctrl+F` / `Ctrl+H` Rechercher / remplacer ·
`Ctrl+K` Lien · `Ctrl+\` Effacer la mise en forme · `Ctrl+Alt+M` Commenter · `@` Insérer · `/` Blocs ·
`Ctrl+Maj+P` Palette de commandes · `Ctrl+Alt+C` Mode concentration · `Ctrl+Maj+C` Nombre de mots · `Ctrl+Maj+S` Saisie vocale ·
`Ctrl+Maj+Y` Définir · `Ctrl+Alt+X` Vérification de l'orthographe ·
`Ctrl++` / `Ctrl+-` / `Ctrl+0` Zoom de la page · `Ctrl+Maj+F` Mode compact · `F11` Plein écran · `Ctrl+/` Liste des raccourcis

## Organisation du code

```
main.js        processus principal Electron : fenêtre (barre de titre intégrée), fichiers, récents, chiffrement, PDF, récupération
preload.js     passerelle sécurisée entre l'interface et le processus principal
renderer/      l'interface (HTML/CSS/JavaScript sans dépendance)
  index.html   structure : barre d'onglets, accueil, document, icônes SVG
  boot.js      applique le thème avant le premier affichage
  styles.css   variables de couleurs (clair/sombre/accents), éditeur, panneaux, impression
  chrome.css   habillage : onglets, accueil, menus, barre d'outils en capsules, profil, réglages
  ui.js        outils communs : DOM, fenêtres de dialogue, fenêtres contextuelles, assainissement du HTML
  settings.js  paramètres, carte de profil, fenêtre « Paramètres »
  templates.js modèles de documents
  editor.js    mise en forme, tableaux, images, menus @ et /, puces, encadrés, sommaire, champs, recherche
  markdown.js  export Markdown (GitHub)
  palette.js   palette de commandes
  emoji.js     sélecteur d'émojis (recherche, catégories)
  selbar.js    barre flottante de mise en forme
  starter.js   pastilles de départ d'un document vide (Notes de réunion, Brouillon d'e-mail, Suivi des tâches, Plus)
  ctxmenu.js   menu contextuel du texte (orthographe, tableaux)
  ctxui.js     menus contextuels du reste de l'interface (onglets, accueil, panneaux, champs…)
  glass.js     verre liquide : filtre de réfraction SVG appliqué à tout ce qui flotte (menus, fenêtres, bulles)
  drag.js      fenêtres flottantes déplaçables (propriété CSS translate, bornes d'écran, positions mémorisées)
  hunspell.js  moteur de correction compatible Hunspell · dict-fr.js / dict-en.js : dictionnaires intégrés
  spell.js     soulignement ondulé (rouge : orthographe, bleu : grammaire), pastille de correction, carte « Vérification », classement des suggestions
  grammar.js   règles de grammaire et de ponctuation (français et anglais), classement des suggestions (module pur, testable sous Node)
  proof.js     balayage des règles par bloc, correction intelligente par l'IA (consentement, lots, garde-fous, erreurs), pastille « ✦ » de la barre d'état
  cursors.js   curseurs dessinés (taille et couleur réglables)
  selects.js   listes déroulantes (<select>) au style macOS · colorpop.js : palette de couleurs
  ai.js        noyau de l'assistant IA (consignes, garde-fous, insertion) · ai-ui.js : cartes, panneau flottant de l'Assistant, relecture
  focus.js     mode concentration
  tour.js      tutoriel guidé en surbrillance (étapes, projecteur, carte, navigation accueil ↔ document, restauration)
web/           version navigateur : native-web.js (remplace le pont Electron) et build.js (assemble Plume.html)
  review.js    commentaires et mode Suggestion
  store.js     format de fichier .plume, images dédupliquées, versions
  panels.js    plan, historique des versions, variables
  dlp.js       détection de données sensibles
  docx.js      générateur Word (.docx), sans dépendance
  app.js       onglets, fichiers, modes, exports, mot de passe, récupération
  menus.js     barre de menus et menus déroulants
  home.js      page d'accueil (dont « Partagés avec moi »)
  collab.js    fusion à trois par blocs, curseurs des autres, pastilles de présence
  share.js     dialogue Partager
  start.js     démarrage
```

Le format `.plume` est du JSON lisible (HTML du document, commentaires, variables, versions, images).

### Si l'installateur Windows échoue

Chaque version est aussi publiée **sans installateur** : `Plume-Windows-<version>.zip`. Décompressez-le (clic droit → Extraire tout) dans un dossier de votre choix, puis double-cliquez sur `Plume.exe` ; rien d'autre à installer.
Pour l'installateur lui-même, le message « Error launching installer » (Nullsoft) vient presque toujours de l'ordinateur : téléchargement incomplet (retéléchargez), fichier bloqué
(clic droit sur l'.exe → Propriétés → cocher « Débloquer »), antivirus ou Windows Defender qui isole le fichier non signé, ou moins de 600 Mo libres dans le dossier temporaire.
