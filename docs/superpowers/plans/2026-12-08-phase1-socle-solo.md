# Phase 1 — Socle visuel + REMOMY solo : plan de construction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un site REMOMY jouable en solo (Memory de couleurs, 2/3/4 cartes identiques), avec les menus et thèmes de SMOUT fournis par un socle commun réutilisable, sans Firebase.

**Architecture:** Deux dépôts. `Vicovert/SOCLE_JEUX` contient le socle (couleurs et thèmes, composants d'interface, écrans communs : accueil, réglages, thèmes), en JavaScript sans framework, assemblé par un script en `socle.js` + `socle.css` + polices. `Vicovert/REMOMY` contient le jeu ; à la publication, son script de construction copie le socle à la version (commit) fixée dans `socle.lock`. Toute la logique de jeu est pure (testable sous Node) ; l'affichage et les animations sont testés dans Chrome sans écran.

**Tech Stack:** JavaScript sans framework (navigateur), CSS, Python 3 (scripts de construction), Node 22 (`node --test`), `puppeteer-core` + Chrome (tests d'affichage), GitHub Actions, GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-12-08-remomy-design.md` (lire aussi `CLAUDE.md`).

## Global Constraints

- **Ne jamais écrire dans `Vicovert/SMOUT`** ni dans sa copie `/home/user/vicovert/smout` (lecture et copie de code seulement). Mettre la copie à jour avant de commencer : `git -C /home/user/vicovert/smout pull --ff-only`.
- Phase 1 : **aucun appel Firebase**, aucune clé, aucun secret.
- Web uniquement. Français partout (textes, noms de fonctions et de fichiers comme dans SMOUT).
- Dépôts : socle dans `/home/user/socle_jeux`, jeu dans `/home/user/REMOMY`. Le code de la version se fait sur la branche `travail-1.0` dans les deux dépôts (règle C2 de `CLAUDE.md`). Ne fusionner dans `main` qu'à la tâche 9, avec le feu vert de Victor (règles B3, C3).
- Stockage local : réglages communs sous la clé `socle_config` (thème, thèmes perso) ; réglages du jeu sous `remomy_config` ; statistiques sous `remomy_stats`. Ne jamais lire ni écrire `smout_config` ni aucune clé `smout_*`.
- Réglages du jeu : N ∈ {2, 3, 4} cartes identiques ; grilles (colonnes × lignes) autorisées :
  - N = 2 : 3×4, 4×4, 4×5, 4×6
  - N = 3 : 3×4, 3×6, 4×6, 6×6
  - N = 4 : 4×4, 4×5, 4×6, 6×6
  - au plus 12 couleurs par grille ; valeurs par défaut : N = 2, grille 4×4, animation activée.
- Début de partie avec animation : cartes face visible **rangées dans l'ordre** 1000 ms, retournement, mélange purement visuel, chaque carte finit à sa vraie place tirée au lancement. Sans animation : grille directement face cachée. Le chronomètre démarre quand la grille est prête.
- Tour : jusqu'à N cartes ; arrêt dès qu'une carte diffère ; série complète = reste visible ; tour raté = visible 1000 ms puis recachée ; clics ignorés pendant les animations et ce délai.
- Textes : contraste ≥ 3:1 sur tous les thèmes (test des thèmes repris de SMOUT).
- Menus Compte, Amis, Profil, Multijoueur **cachés** en phase 1.
- Tout choix graphique nouveau (palette des cartes, logo REMOMY, écran de jeu) : validé par Victor sur aperçu **avant** d'être codé (tâche 5).

## Review Focus

1. Clics très rapides (double clic sur une carte, clic pendant le mélange, pendant le délai de recachage, sur une carte déjà trouvée) : ignorés, jamais de carte bloquée face visible ni de tentative comptée deux fois. → tests `clics_ignores` (tâche 4) et `clics_rapides` (tâche 6).
2. Passage de N = 2 à N = 3 alors que la grille 4×5 était choisie (invalide pour N = 3) : la grille revient à la première grille valide (3×4) au lieu de lancer une partie impossible. → test `grille_corrigee` (tâche 4) et parcours (tâche 7).
3. Stockage local absent, plein ou corrompu (navigation privée, JSON cassé, thème perso incomplet) : le jeu démarre avec les valeurs par défaut. → tests `config_corrompue` (tâche 2) et `stats_corrompues` (tâche 7).
4. Petit téléphone (360×640) avec une grille 6×6 : toute la grille et le chronomètre tiennent à l'écran sans défilement. → test `petit_ecran` (tâche 6).
5. Quitter une partie en cours (bouton retour, touche retour du téléphone) : confirmation demandée ; une partie abandonnée n'est pas enregistrée dans les statistiques. → test `abandon` (tâche 7).

---

## Organisation des fichiers

**Socle (`/home/user/socle_jeux`)**
- `VERSION` : version du socle (`1.0`).
- `src/couleurs.js` : calculs de couleurs et de lisibilité, `calculerPalette` (repris de SMOUT `web/smout.js` l. 40-148).
- `src/themes.js` : généré, `Socle.THEMES`, `Socle.THEME_DEFAUT`, catégories (depuis SMOUT `main.py` et `design.py`).
- `src/config.js` : lecture/écriture du stockage local.
- `src/dom.js` : `h`, `ecran`, icônes SVG, `bouton`, `icone`, `stepper`, `segments`, `interrupteur`, `caseACocher`, `superposition`, `dialogue`, `entete`, `ligneReglage` (repris de SMOUT l. 392-640, 1227-1258).
- `src/ecrans.js` : `demarrer`, accueil gabarit, page Réglages, page Thèmes et créateur de thème (repris de SMOUT `accueil`, `reglages`, `themes`, `createurTheme`, sans ce qui touche au Motus, au compte, aux amis ou à Firebase).
- `src/socle.css` : styles communs (repris de SMOUT `web/style.css`, sans les styles propres au Motus) ; familles de polices renommées `Socle Titre`, `Socle Chiffres`, `Socle Texte`.
- `polices/` : les 4 polices de SMOUT renommées `Titre.ttf`, `Chiffres.ttf`, `Texte.ttf`, `Texte-Bold.ttf` + les 3 licences OFL.
- `outils/importer_themes_smout.py` : génère `src/themes.js` depuis la copie de lecture de SMOUT.
- `outils/construire.py` : assemble `dist/` (`socle.js`, `socle.css`, `polices/`, `VERSION`).
- `demo/index.html` : faux jeu qui utilise le socle (sert aux tests).
- `tests/*.test.js` (Node), `tests/web/*.js` (Chrome), `tests/lancer.sh`, `tests/package.json`.
- `.github/workflows/tests.yml`, `CLAUDE.md`, `README.md`.

**REMOMY (`/home/user/REMOMY`)**
- `VERSION` : `1.0`. `socle.lock` : `{"commit": "<sha>", "version": "1.0"}`.
- `web/index.html`, `web/logique.js` (règles pures), `web/grille.js` (affichage de la grille et animations), `web/remomy.js` (menus, partie solo, résultats, statistiques), `web/remomy.css`.
- `outils/construire_site.py` : construit le site dans un dossier (copie de `web/`, socle assemblé, `version.json`, numéros de version dans les liens).
- `tests/logique.test.js`, `tests/web/*.js`, `tests/lancer.sh`, `tests/package.json`.
- `.github/workflows/tests.yml`, `.github/workflows/pages.yml`, `ETAT.md`, `claude/feuille-de-route.md`.

---

### Tâche 1 : Socle — couleurs et thèmes

**Files:**
- Create: `/home/user/socle_jeux/VERSION`, `src/couleurs.js`, `src/themes.js`, `outils/importer_themes_smout.py`
- Test: `/home/user/socle_jeux/tests/couleurs.test.js`

**Interfaces:**
- Produces (sur `globalThis.Socle`, et `module.exports` sous Node) :
  - `Socle.couleurs = { hexRgb, rgbHex, melanger, luminance, luminanceRel, rapport, contraste, lisible, eclaircir, calculerPalette }`, mêmes signatures que dans SMOUT (`rapport(a: "#rrggbb", b) → number`, `calculerPalette(theme: object) → P`, où `P` a au moins `fond, texte, texte2, panneau, tuile, bordure, bien, mal, accent, sur_accent, danger, succes, mal_t, bien_t, accent_t`).
  - `Socle.THEMES: { [nom]: theme }`, `Socle.THEME_DEFAUT: "PLATEAU DE NUIT"`, `Socle.CATEGORIES`, `Socle.ORDRE_CATEGORIES`, `Socle.NOMS_THEMES`.
- Chaque fichier `src/*.js` commence par `var Socle = globalThis.Socle = globalThis.Socle || {};` et finit par `if (typeof module !== "undefined") module.exports = Socle;`.

- [ ] **Step 1 : écrire `outils/importer_themes_smout.py <chemin_smout>`.** Il lit par `ast` `THEMES`, `THEME_PAR_DEFAUT`, `ORDRE_CATEGORIES` dans `main.py`, et `THEMES_CAT_LIB`, `NOMS_THEMES` dans `design.py` (même méthode que `valeur_ast` de SMOUT `outils/export_web.py`), puis écrit `src/themes.js` (en-tête : « Généré depuis SMOUT, ne pas modifier à la main »). Le lancer sur `/home/user/vicovert/smout`. Résultat attendu : `src/themes.js` contient 40 thèmes.
- [ ] **Step 2 : écrire le test qui échoue** (`tests/couleurs.test.js`, `node:test`) :

```js
const Socle = require("../src/couleurs.js"); require("../src/themes.js");
test("rapport blanc/noir", () => assert.ok(Math.abs(Socle.couleurs.rapport("#ffffff", "#000000") - 21) < 0.01));
test("40 thèmes et thème par défaut présent", () => {
  assert.strictEqual(Object.keys(Socle.THEMES).length, 40);
  assert.ok(Socle.THEMES[Socle.THEME_DEFAUT]);
});
test("palette lisible sur tous les thèmes", () => {
  for (const [nom, t] of Object.entries(Socle.THEMES)) {
    const P = Socle.couleurs.calculerPalette(t);
    for (const k of ["texte", "texte2", "mal_t", "bien_t", "accent_t"])
      for (const f of [P.fond, P.panneau, P.tuile])
        assert.ok(Socle.couleurs.rapport(P[k], f) >= 3, `${nom} ${k}`);
  }
});
```

- [ ] **Step 3 :** `cd /home/user/socle_jeux && node --test tests/` → ÉCHEC (`couleurs.js` absent).
- [ ] **Step 4 : créer `src/couleurs.js`** en recopiant de SMOUT `web/smout.js` les fonctions de couleur des lignes 40 à 148 (`hexRgb` → `couleurValider`), sans `PALETTE_DALTONIEN`, `CLES_THEME` ni `palettePublique` (propres à SMOUT). Créer `VERSION` contenant `1.0`.
- [ ] **Step 5 :** `node --test tests/` → les 3 tests passent.
- [ ] **Step 6 : commit** `Socle : couleurs et 40 thèmes repris de SMOUT`.

### Tâche 2 : Socle — stockage, composants, styles, polices

**Files:**
- Create: `src/config.js`, `src/dom.js`, `src/socle.css`, `polices/*`, `outils/construire.py`, `demo/index.html`, `tests/package.json`, `tests/web/composants.js`, `tests/lancer.sh`
- Test: `tests/config.test.js`, `tests/web/composants.js`

**Interfaces:**
- Consumes : `Socle.couleurs`, `Socle.THEMES` (tâche 1).
- Produces :
  - `Socle.config = { lire(): object, maj(v: object): object, apresMaj(f: (cles: string[]) => void) }` sur `socle_config` ; `Socle.configJeu(jeu: string) → { lire, maj }` sur `${jeu}_config`. Stockage absent ou JSON invalide : `lire()` renvoie `{}`, `maj` ne lève jamais d'erreur.
  - `Socle.appliquerTheme(nom: string)` : pose les variables CSS `--fond`, `--texte`, … (comme SMOUT `appliquerTheme`). `Socle.chargerTheme()` : thème de `socle_config.theme`, sinon `THEME_DEFAUT` ; les thèmes perso (`custom_themes`) sont complétés avec le thème par défaut (piège connu de SMOUT).
  - `Socle.dom = { h, ecran, svg, icone, bouton, stepper, segments, interrupteur, caseACocher, superposition, dialogue, boutonRetour, entete, ligneReglage, mmss }`, mêmes signatures que dans SMOUT.
  - `python3 outils/construire.py <sortie>` → `<sortie>/socle.js` (concaténation dans cet ordre : `couleurs.js`, `themes.js`, `config.js`, `dom.js`, `ecrans.js` s'il existe), `<sortie>/socle.css`, `<sortie>/polices/`, `<sortie>/VERSION`.
  - `tests/lancer.sh` : lance `node --test tests/`, construit `dist/`, sert le dépôt sur `http://127.0.0.1:8100/` (`python3 -m http.server`) et lance chaque `tests/web/*.js`. Chrome : `CHROME` sinon `/usr/bin/google-chrome` sinon `/opt/pw-browsers/chromium-1243/chrome-linux/chrome` (vérifier le chemin exact avec `ls`).

- [ ] **Step 1 : test qui échoue** `tests/config.test.js` : simuler `localStorage` (objet global avec `getItem`/`setItem`).
  - `config_corrompue` : `setItem("socle_config", "{pas du json")` puis `Socle.config.lire()` vaut `{}`.
  - `maj` fusionne : `maj({theme: "X"})` puis `maj({a: 1})`, donc `lire()` vaut `{theme: "X", a: 1}`.
  - Isolation : `Socle.configJeu("remomy").maj({n: 3})` ne modifie pas `socle_config`.
  - `localStorage.setItem` qui lève une erreur : `maj` ne lève pas.
- [ ] **Step 2 :** `node --test tests/` → ÉCHEC.
- [ ] **Step 3 : créer `src/config.js` et `src/dom.js`** en reprenant SMOUT (`lireConfig`/`majConfig` l. 147-149, `chargerTheme`/`changerTheme` l. 641-647, composants l. 392-640 et 1227-1258), sans les dépendances au Motus, au compte ni à Firebase. Les variables globales de SMOUT (`P`, `themeActuel`, `nettoyageEcran`) deviennent `Socle.P`, `Socle.themeActuel`, etc.
- [ ] **Step 4 :** `node --test tests/` → PASS.
- [ ] **Step 5 : créer `src/socle.css`, `polices/` et `outils/construire.py`.** `socle.css` reprend de SMOUT `web/style.css` les styles généraux (page, boutons, cartes de menu, réglages, voiles et dialogues, curseurs, cases, en-têtes, thèmes) ; laisser de côté ceux du clavier, des tuiles de lettres, du salon et du multijoueur. Les polices sont copiées depuis `fichiers/polices/` de SMOUT, renommées, avec leurs licences.
- [ ] **Step 6 : créer `demo/index.html` et le test `tests/web/composants.js`.**
  - `demo/index.html` charge `../dist/socle.css`, `../dist/socle.js`, puis un script qui affiche dans un `ecran` un exemple de chaque composant.
  - Le test ouvre la page et vérifie : aucune erreur dans la console ; un `button.btn` présent ; la variable CSS `--fond` égale `Socle.P.fond`.
- [ ] **Step 7 :** `tests/lancer.sh` → tout passe.
- [ ] **Step 8 : commit** `Socle : stockage, composants, styles et polices`.

### Tâche 3 : Socle — écrans communs, CI, documentation

**Files:**
- Create: `src/ecrans.js`, `tests/web/ecrans.js`, `tests/web/themes_contraste.js`, `.github/workflows/tests.yml`, `CLAUDE.md`, `README.md`
- Modify: `demo/index.html`

**Interfaces:**
- Consumes : tâches 1 et 2.
- Produces :
  - `Socle.demarrer(jeu)`, où `jeu = { id: "remomy", nom: "REMOMY", version: "1.0", slogan: string, logo: () => Element, entrees: [{ titre, sousTitre, action: () => void, classe?: string }], reglagesJeu?: () => Element[], statistiques?: () => void }`. Charge le thème, puis affiche l'accueil.
  - `Socle.accueil()`, qui reproduit la mise en page de l'accueil de SMOUT :
    - en haut : la version à gauche, puis les icônes Thèmes, Statistiques (si `jeu.statistiques`) et Réglages ;
    - au centre : le logo, le slogan et les `entrees` sous forme de cartes de menu ;
    - **pas d'avatar, pas de compte, pas d'amis** en phase 1.
  - `Socle.reglages()` : la page Réglages ; affiche la section « Apparence » (lien vers Thèmes) puis les éléments de `jeu.reglagesJeu()`.
  - `Socle.themes()` et `Socle.createurTheme()` : comme SMOUT. Le thème choisi est enregistré dans `socle_config.theme`.
  - `Socle.quitterAvecConfirmation(message, onOui)` : affiche un `dialogue` Oui/Non. La touche retour du téléphone (`popstate`) ouvre la même confirmation quand `Socle.enJeu` est vrai.
- [ ] **Step 1 : test qui échoue `tests/web/ecrans.js`**, sur `demo/index.html`, où le faux jeu a 2 entrées et une section de réglages :
  - l'accueil affiche le logo, les 2 cartes, et aucun élément `.avatar` ;
  - icône Thèmes → choisir un autre thème → recharger la page → le thème est conservé, et `localStorage.socle_config` contient ce thème ;
  - icône Réglages → la section du faux jeu est affichée ;
  - retour → accueil.
- [ ] **Step 2 :** `tests/lancer.sh` → ÉCHEC.
- [ ] **Step 3 : créer `src/ecrans.js`** en adaptant SMOUT `accueil` (l. 675), `reglages` (l. 1272), `themes` (l. 1338) et `createurTheme` (l. 1374). Retirer le mot du jour, les classements, la mise à jour, les notifications, le compte et les amis.
- [ ] **Step 4 :** `tests/lancer.sh` → PASS.
- [ ] **Step 5 : créer `tests/web/themes_contraste.js`**, adapté de SMOUT `tests/web/themes_contraste.js` (même mesure, seuil 3:1). Pour chaque thème, mesurer l'accueil, les Réglages, les Thèmes et le créateur de la démo. Résultat attendu : 0 échec sur les 40 thèmes.
- [ ] **Step 6 : créer `.github/workflows/tests.yml`** : sur push de `travail-*` et sur pull request, documentation seule ignorée. Jobs en parallèle (règle D1) : `logique` (`node --test tests/`), `web` (tests `tests/web/*.js` sauf contraste), `themes` (`themes_contraste.js`). Chaque job : Node 22, Python 3.12, `cd tests && npm install`, `tests/lancer.sh <groupe>` (`lancer.sh` accepte `logique`, `web`, `themes`, ou rien = tout).
- [ ] **Step 7 : créer `CLAUDE.md` et `README.md` du socle.**
  - `CLAUDE.md` reprend les points suivants :
    - répondre en français ;
    - ne jamais écrire dans SMOUT ;
    - le socle ne connaît aucun jeu ;
    - une version (`VERSION`) par lot de changements ;
    - les jeux fixent le commit dans leur `socle.lock` ;
    - un changement incompatible crée une version majeure ;
    - contraste ≥ 3:1 ;
    - sauvegarde `sauvegarde/AAAAMMJJ-HHMM` avant toute fusion dans `main`.
  - `README.md` explique comment un jeu utilise le socle.
- [ ] **Step 8 :** `tests/lancer.sh` → tout passe. Commit `Socle : écrans communs, test des thèmes, CI`. Push de la branche `travail-1.0` du socle, puis vérifier que le workflow « Tests » est vert : `gh api "repos/Vicovert/SOCLE_JEUX/actions/runs?branch=travail-1.0&per_page=1"`.

### Tâche 4 : REMOMY — règles du jeu (logique pure)

**Files:**
- Create: `/home/user/REMOMY/web/logique.js`, `VERSION` (`1.0`)
- Test: `/home/user/REMOMY/tests/logique.test.js`

**Interfaces:**
- Produces (sur `globalThis.Remomy`, et `module.exports` sous Node) :
  - `Remomy.GRILLES = { 2: [[3,4],[4,4],[4,5],[4,6]], 3: [[3,4],[3,6],[4,6],[6,6]], 4: [[4,4],[4,5],[4,6],[6,6]] }` ([colonnes, lignes]).
  - `Remomy.grilleValide(n, [c, l]) → boolean` ; `Remomy.corrigerGrille(n, [c, l]) → [c, l]` (la grille si elle est valide, sinon `GRILLES[n][0]`).
  - `Remomy.aleatoire(graine: number) → () => number` (générateur mulberry32, pour les tests).
  - `Remomy.tirer(n, c, l, hasard = Math.random) → number[]` : couleur (0..k-1, avec k = c·l/n) de chaque case, mélange de Fisher-Yates.
  - `Remomy.ordreRange(n, c, l) → number[]` : `[0,…,0, 1,…,1, …]` (chaque couleur n fois, dans l'ordre).
  - `new Remomy.Partie({ n, colonnes, lignes, cases })`, avec :
    - `retourner(i, maintenantMs) → { action: "ignore" | "attente" | "trouve" | "rate", cartes: number[], fin: boolean }` ;
    - `recacher()` : à appeler après le délai d'un tour raté ;
    - `etat(i) → "cachee" | "visible" | "trouvee"` ;
    - `bloquee` : vrai entre un « rate » et `recacher()` ;
    - `stats() → { tentatives, erreurs, erreursMemoire, meilleureSerie, seriesTrouvees, seriesTotal }`.
- Définitions (à respecter exactement) :
  - une **tentative** est un tour terminé, trouvé ou raté ;
  - une **erreur** est un tour raté ;
  - une **erreur de mémoire** est un tour raté alors qu'une carte de la couleur de la *première* carte du tour avait été vue face visible lors d'un tour précédent, à une autre case, et n'est pas encore trouvée ;
  - la **meilleure série** est le plus grand nombre de tours trouvés d'affilée.

- [ ] **Step 1 : écrire `tests/logique.test.js`** (`node:test`) avec ces tests :
  - `grilles_valides` : pour chaque N et chaque grille, `c*l % n === 0` et `c*l/n <= 12`.
  - `grille_corrigee` : `corrigerGrille(3, [4,5])` vaut `[3,4]` ; `corrigerGrille(2, [4,5])` vaut `[4,5]`.
  - `tirage_complet` : `tirer(3, 4, 6, aleatoire(1))` a 24 cases et chaque couleur 0..7 exactement 3 fois ; avec la même graine, le même tirage ; avec la graine 2, un autre.
  - `ordre_range` : `ordreRange(2, 3, 4)` vaut `[0,0,1,1,2,2,3,3,4,4,5,5]`.
  - `paire_trouvee` : cases `[0,1,0,1]`, `n=2` ; `retourner(0)` donne `attente`, `retourner(2)` donne `trouve` ; `etat(0)` et `etat(2)` valent `"trouvee"`.
  - `arret_premiere_difference` : `n=3`, cases `[0,0,1,1,0,1]` ; `retourner(0)` donne `attente`, `retourner(2)` donne `rate` avec `cartes=[0,2]` ; ensuite `bloquee===true` et `retourner(1)` donne `ignore` ; après `recacher()`, `etat(0)` vaut `"cachee"`.
  - `clics_ignores` : retourner deux fois la même case pendant un tour donne `ignore` ; une case trouvée donne `ignore` ; ni l'une ni l'autre n'ajoute de tentative.
  - `fin_partie` : retourner toutes les séries donne `fin: true` au dernier `trouve`, et `seriesTrouvees === seriesTotal`.
  - `erreur_memoire` : cases `[0,1,1,0]`.
    1. Tour 1 : 0 puis 1, raté.
    2. Tour 2 : 3 puis 2, raté. Couleur 0 déjà vue en case 0, donc erreur de mémoire.
    3. Attendu : `stats().erreurs===2` et `erreursMemoire===1`. Le tour 1 n'en est pas une, car rien n'avait été vu avant.
  - `meilleure_serie` : la suite trouvé, trouvé, raté, trouvé donne `meilleureSerie===2`.
- [ ] **Step 2 :** `node --test tests/` → ÉCHEC.
- [ ] **Step 3 : implémenter `web/logique.js`.**
- [ ] **Step 4 :** `node --test tests/` → PASS.
- [ ] **Step 5 : commit** `REMOMY : règles du jeu et tests`.

### Tâche 5 : Aperçu à valider par Victor (palette, logo, écran de jeu)

**Files:**
- Create: `/home/user/REMOMY/maquettes/apercu.html` (maquette statique, jetable)

**Interfaces:**
- Produces : `Remomy.COULEURS_CARTES` (12 couleurs hexadécimales, dans l'ordre de la palette validée) et le dessin validé du logo et de l'écran de jeu. Les tâches 6 et 7 les utilisent.

- [ ] **Step 1 : proposer 2 palettes de 12 couleurs.**
  - (a) Une palette pensée pour les daltoniens, par exemple à partir de celle d'Okabe-Ito complétée de nuances claires et foncées.
  - (b) Une palette vive et contrastée.
  - Contrôle : chaque couleur se distingue de chaque autre d'au moins 25 en ΔE (CIEDE2000), et de la couleur du dos des cartes de chaque thème. Si ce n'est pas tenable avec 12 couleurs, le dire à Victor.
- [ ] **Step 2 : faire la maquette `apercu.html`**, qui charge le socle construit (`/home/user/socle_jeux/dist`). Elle montre :
  - l'accueil avec le logo REMOMY (lettres sur des cartes de couleur, dans l'esprit du logo de SMOUT) ;
  - une grille 4×4 avec quelques cartes visibles, des séries trouvées et le chronomètre ;
  - les 12 couleurs de chaque palette, en grille 4×6 ;
  - le dos des cartes dans 3 thèmes : le thème par défaut, un thème clair et « Contraste élevé ».
- [ ] **Step 3 : captures** à `deviceScaleFactor: 2`, en téléphone (390×844) et en ordinateur (1440×900), envoyées à Victor avec `SendUserFile`.
- [ ] **Step 4 : ARRÊT.** Attendre la validation de Victor ou ses changements. Rien d'autre ne se code avant. Reporter ses choix dans la conception (section « Le jeu ») et dans `Remomy.COULEURS_CARTES`, puis commit `REMOMY : palette et aperçu validés`.

### Tâche 6 : REMOMY — affichage de la grille et animations

**Files:**
- Create: `web/grille.js`, `web/remomy.css`, `web/index.html` (version minimale), `tests/package.json`, `tests/web/grille.js`, `tests/lancer.sh`, `outils/construire_site.py`, `socle.lock`
- Modify: `web/logique.js` (ajout de `COULEURS_CARTES`)

**Interfaces:**
- Consumes : `Remomy.Partie`, `tirer`, `ordreRange` (tâche 4) ; `Socle.dom` (tâche 2) ; `COULEURS_CARTES` (tâche 5).
- Produces :
  - `Remomy.ecranPartie({ n, colonnes, lignes, animation, hasard, surFin(resultat), surQuitter() })`. Le `resultat` vaut `{ tempsMs, ...partie.stats(), n, colonnes, lignes, animation, date: ISO }`.
  - Constantes dans `grille.js` : `APERCU_MS = 1000`, `ECHEC_MS = 1000`, `RETOURNEMENT_MS = 300`, `MELANGE_MS = 1200` (les deux dernières sont libres, à ajuster en jouant).
  - Mode test, activé par l'URL `?test=1&graine=<n>` :
    - `window.REMOMY_TEST = { cases, partie, rapide }` ;
    - `&rapide=1` divise toutes les durées par 10 ;
    - les cartes ont l'attribut `data-i`, et `data-etat="cachee|visible|trouvee"`.
  - `python3 outils/construire_site.py <sortie> [--socle <dossier>]` :
    - copie `web/` ;
    - construit le socle dans `<sortie>/socle/`, avec `<dossier>`, sinon `$SOCLE_DIR`, sinon un clone de `Vicovert/SOCLE_JEUX` au commit de `socle.lock` ;
    - écrit `version.json` ;
    - ajoute `?v=<version>` aux liens de `index.html`, comme le fait SMOUT.
  - `socle.lock` : `{"commit": "<sha du dernier commit poussé du socle>", "version": "1.0"}`.
- Affichage :
  - cartes carrées, taille calculée pour que la grille, l'en-tête et le chronomètre tiennent dans la fenêtre ;
  - si la fenêtre est plus large que haute, la grille est **transposée à l'affichage** (plus de colonnes que de lignes). La case `i` de la partie reste la même, seul son emplacement à l'écran change ;
  - retournement en 3D (CSS `transform: rotateY`) ;
  - mélange visuel : chaque carte part de sa place « rangée » et glisse vers sa vraie place (technique FLIP), avec un petit désordre au milieu ;
  - **pendant toute l'animation, les clics sont ignorés.**
- [ ] **Step 1 : écrire le test qui échoue `tests/web/grille.js`** (site construit, servi sur `http://127.0.0.1:8200/`) :
  - `debut_range` : avec `?test=1&graine=5&rapide=1` et l'animation activée, juste après l'ouverture, toutes les cartes sont `visible`, et leurs couleurs à l'écran, de gauche à droite et de haut en bas, suivent `ordreRange`. Ensuite, toutes deviennent `cachee`, et au repos chaque carte `data-i=i` est à l'emplacement de la case `i`.
  - `sans_animation` : avec l'animation désactivée, toutes les cartes sont `cachee` dès le premier affichage.
  - `partie_complete` : 3×4, N = 2. Retourner les cases dans l'ordre de `REMOMY_TEST.cases`, une série à la fois. On voit `surFin` appelé (attribut `data-fin` sur la page) avec `tentatives === 6` et `erreurs === 0`.
  - `tour_rate` : retourner 2 cartes de couleurs différentes. Les deux sont `visible`, puis redeviennent `cachee` après `ECHEC_MS`.
  - `clics_rapides` : 5 clics en 50 ms sur la même carte, puis un clic pendant l'animation de mélange. Résultat : 0 tentative comptée, aucune carte bloquée face visible.
  - `petit_ecran` : fenêtre 360×640, grille 6×6, N = 3. La grille et le chronomètre sont visibles en entier, et `document.scrollingElement.scrollHeight <= 640`.
  - `chrono` : le chronomètre affiche `00:00` pendant l'animation, puis augmente ; il s'arrête à la fin.
- [ ] **Step 2 :** `tests/lancer.sh` → ÉCHEC.
- [ ] **Step 3 : implémenter** `web/grille.js`, `web/remomy.css`, `outils/construire_site.py`, `socle.lock`, et un `web/index.html` qui charge le socle et lance directement `ecranPartie` en mode test.
- [ ] **Step 4 :** `tests/lancer.sh` → PASS.
- [ ] **Step 5 : commit** `REMOMY : grille, retournement, mélange visuel, chronomètre`.

### Tâche 7 : REMOMY — menus, réglages, résultats, statistiques

**Files:**
- Create: `web/remomy.js`, `tests/web/parcours.js`, `tests/web/themes_contraste.js`
- Modify: `web/index.html`

**Interfaces:**
- Consumes : `Socle.demarrer`, `Socle.configJeu`, `Socle.dom`, `Socle.quitterAvecConfirmation` (tâche 3) ; `Remomy.ecranPartie` (tâche 6) ; `Remomy.corrigerGrille` (tâche 4).
- Produces :
  - `Remomy.config() → { n, grille: [c, l], animation }`, lu dans `remomy_config` et toujours corrigé. Par défaut : `{n: 2, grille: [4,4], animation: true}`.
  - `Remomy.enregistrerPartie(resultat)` : ajoute la partie au début de `remomy_stats.parties` et garde les 500 plus récentes. `Remomy.lireStats() → { parties: [] }` ; un stockage corrompu donne `{ parties: [] }`.
  - **Accueil** : `Socle.demarrer` avec une seule entrée, « Solo » (sous-titre « Réglages, statistiques »). Le Multijoueur est caché en phase 1.
  - **Menu solo** : comme `menuSolo` de SMOUT. Il comporte :
    - un grand bouton « Jouer » ;
    - le résumé des réglages (« Par 2 · 4×4 ») ;
    - un accès à « Paramètres ».
  - **Paramètres** : comme la page `parametres` de SMOUT, avec trois réglages :
    - « Cartes identiques » : `segments` 2 / 3 / 4 ;
    - « Grille » : `segments` des grilles valides pour N ; quand N change, la grille est corrigée ;
    - « Animation de début » : `caseACocher`.
  - **Résultats** à la fin de la partie : le temps (mm:ss), les tentatives, les erreurs, les erreurs de mémoire et la meilleure série, avec les boutons « Rejouer » et « Menu ».
  - **Statistiques** (icône de l'accueil) : le nombre de parties, puis pour chaque réglage joué (N et grille) le meilleur temps, le temps moyen et les tentatives moyennes, puis les 10 dernières parties.
  - **Quitter en cours de partie** : `Socle.quitterAvecConfirmation("Abandonner la partie ?", …)`. Une partie abandonnée n'est pas enregistrée.
- [ ] **Step 1 : écrire le test qui échoue `tests/web/parcours.js`**, qui joue au moyen de `REMOMY_TEST` et de `&rapide=1` :
  - Accueil : on voit « Solo » ; on ne voit ni « Multijoueur », ni avatar, ni « Amis ».
  - Solo → Paramètres : choisir N = 2, grille 4×5, puis N = 3 → la grille affichée devient 3×4 (`grille_corrigee`). Après rechargement de la page, N = 3 et 3×4 sont conservés.
  - Décocher l'animation → Jouer → les cartes sont cachées dès le départ.
  - Jouer une partie complète → l'écran de résultats affiche les tentatives attendues → « Menu » → Statistiques montre 1 partie.
  - `abandon` : lancer une partie, retourner 1 carte, appuyer sur retour → « Abandonner la partie ? » → Oui. Statistiques montre toujours 1 partie. Même chose avec `history.back()`.
  - `stats_corrompues` : `localStorage.remomy_stats = "x"` puis rechargement → l'accueil et les Statistiques s'ouvrent (0 partie), sans erreur dans la console.
- [ ] **Step 2 :** `tests/lancer.sh` → ÉCHEC.
- [ ] **Step 3 : implémenter `web/remomy.js`** et le vrai `web/index.html`. Celui-ci charge `socle/socle.css`, `remomy.css`, `socle/socle.js`, `logique.js`, `grille.js` et `remomy.js`, puis appelle `Remomy.demarrer()`.
- [ ] **Step 4 : écrire `tests/web/themes_contraste.js`**, adapté de celui du socle. Il couvre l'accueil, le menu solo, les paramètres, l'écran de jeu en cours, les résultats et les statistiques, sur les 40 thèmes. Les cartes de couleur sont exclues : elles n'ont pas de texte.
- [ ] **Step 5 :** `tests/lancer.sh` → PASS, avec 0 échec de contraste.
- [ ] **Step 6 : commit** `REMOMY : menus, paramètres, résultats et statistiques`.

### Tâche 8 : REMOMY — CI, publication, documentation de suivi

**Files:**
- Create: `.github/workflows/tests.yml`, `.github/workflows/pages.yml`, `ETAT.md`, `claude/feuille-de-route.md`
- Modify: `CLAUDE.md` (sections Structure, Tests, Versions)

**Interfaces:**
- Consumes : `outils/construire_site.py`, `tests/lancer.sh`, `socle.lock`.
- [ ] **Step 1 : `tests.yml`.**
  - Déclenché sur push de `travail-*` et sur pull request ; documentation seule ignorée (règle C6).
  - Jobs en parallèle (règle D1) : `logique`, `web`, `themes` (même découpage que le socle, `tests/lancer.sh <groupe>`).
  - Récupère le socle au commit de `socle.lock` (`actions/checkout` du dépôt public `Vicovert/SOCLE_JEUX`, avec `ref` lu dans `socle.lock`, dans le dossier `socle_jeux`).
  - Lance `SOCLE_DIR=socle_jeux tests/lancer.sh`.
- [ ] **Step 2 : `pages.yml`**, sur le modèle de celui de SMOUT.
  - Déclenché sur push sur `main` (sauf documentation seule) et à la demande.
  - Récupère le socle comme à l'étape 1, puis lance `python3 outils/construire_site.py _site --socle socle_jeux`.
  - Publie avec `upload-pages-artifact` et `deploy-pages`, et fait un 2e essai après 20 s en cas d'échec.
  - Crée ensuite la release GitHub de la version (règle C5) : tag = contenu de `VERSION`, notes = corps du commit ; pas de fichier joint (permission `contents: write`). Si la release existe déjà, ne rien faire.
- [ ] **Step 3 : `CLAUDE.md`, `ETAT.md` et `claude/feuille-de-route.md`.**
  - `CLAUDE.md` gagne trois sections :
    - **Structure** : les fichiers et le rôle de `socle.lock` ;
    - **Tests** : la commande locale et le CI ;
    - **Versions** : comme SMOUT, sans exe. La version est dans `VERSION`. On demande à Victor « On ajoute autre chose à cette version, ou je peux pousser ? », on fait la sauvegarde avant la fusion, et on fait un squash-merge par Claude, avec la note de version dans le commit.
  - `ETAT.md` : version 1.0 en préparation, et la section « À faire par Victor ».
  - `claude/feuille-de-route.md` : une entrée pour la 1.0.
- [ ] **Step 4 : pousser la branche** `travail-1.0`. Vérifier que le workflow « Tests » est vert (`gh api "repos/Vicovert/REMOMY/actions/runs?branch=travail-1.0&per_page=1"`). En cas d'échec, lire le journal du job, corriger, ne relancer que les jobs en échec (règle D2).
- [ ] **Step 5 : commit** `REMOMY : CI, publication, suivi`. Cette étape se fait avant le push de l'étape 4 si des fichiers ont changé.

### Tâche 9 : Validation par Victor et mise en ligne de la 1.0

**Files:**
- Modify: `ETAT.md`, `claude/feuille-de-route.md`

- [ ] **Step 1 : captures de pages complètes**, en téléphone (390×844) et en ordinateur (1440×900), à `deviceScaleFactor: 2` : accueil, menu solo, paramètres, début de partie (aperçu rangé), partie en cours, résultats, statistiques. Les envoyer à Victor et attendre sa validation.
- [ ] **Step 2 : demander à Victor** : « On ajoute autre chose à cette version, ou je peux pousser ? ». N'aller plus loin qu'après son feu vert.
- [ ] **Step 3 : mettre le socle en ligne.**
  - Si `main` existe déjà, créer la sauvegarde : `git push origin origin/main:refs/heads/sauvegarde/AAAAMMJJ-HHMM` (heure de Paris).
  - Ouvrir une PR de la branche vers `main` dans `SOCLE_JEUX`. Si `main` est vide, pousser la branche sur `main`, avec l'accord de Victor.
  - Faire un squash-merge une fois les tests verts.
  - Mettre dans `socle.lock` de REMOMY le commit du socle obtenu sur `main`.
- [ ] **Step 4 : mettre REMOMY en ligne.**
  - Même procédure que pour le socle (sauvegarde, puis squash-merge vers `main`). Le commit sur `main` a pour titre `1.0`, et son corps contient les notes de version au format `-élément`.
  - Vérifier que le workflow de publication du site est vert.
  - Ouvrir `https://vicovert.github.io/REMOMY/` dans Chrome sans écran : l'accueil s'affiche, une partie se lance.
- [ ] **Step 5 : mettre à jour `ETAT.md`** (1.0 en ligne) et la feuille de route. Lister brièvement les modifications pour Victor, puis ajouter la section « À faire par toi » :
  1. Dans le dépôt REMOMY : Settings → Pages → Source : **GitHub Actions**. Cette étape est nécessaire **avant** la première publication. Si la tâche 9 la rencontre, s'arrêter et la demander.
  2. Settings → General → Default branch : **main**, pour REMOMY. Faire de même pour SOCLE_JEUX si besoin.
  3. Jouer sur son téléphone et sur son PC, puis faire ses retours.
