# REMOMY — consignes pour Claude Code

Jeu en ligne de type Memory (« Memory revisité »), deuxième jeu de Victor après SMOUT (Motus revisité).
Dépôt : Vicovert/REMOMY. **Toujours répondre en français.**

## Décisions de Victor (08/12/2026)
- **Jeu web uniquement** : aucune version PC (pas de Tkinter, pas d'exe).
- **Socle commun** (comptes, amis, etc.) **séparé de SMOUT et de REMOMY**, réutilisable par tous les jeux.
- REMOMY a ses propres données de jeu, séparées de celles de SMOUT (ne pas surcharger la base de SMOUT).
- **Pas de forfait Blaze** (refusé par Victor) : une seule base Realtime Database possible par projet.
  Environ 15 joueurs max, entre proches.
- **Architecture Firebase** : une seule base, celle du projet `smout-multi` (comptes communs à tous les jeux).
  Chaque dépôt possède ses dossiers racine et ne publie QUE ses règles, « en fusion » (lire les règles en
  ligne, remplacer ses dossiers, garder les autres) : SMOUT = `lobbies`, `v5`, `v7`, `smout` (depuis SMOUT 11.6 ;
  `/v7` devient une archive en lecture seule, lue par le socle pour la reprise des anciens comptes) ; socle = `socle` ;
  REMOMY = `remomy`. REMOMY ne touche jamais aux dossiers de SMOUT (ni règles, ni données).
  SMOUT publie en fusion depuis le 08/12/2026 (vérifié dans sa copie : `DOSSIERS_SMOUT` dans
  `outils/publier_regles.py`). Les règles de `socle` sont publiées par le dépôt `SOCLE_JEUX`, celles de
  `remomy` par REMOMY (voir E1-E2).

- **Socle commun** : dépôt `Vicovert/SOCLE_JEUX` (copie de travail `/home/user/socle_jeux`), sans site à lui :
  ses fichiers sont copiés dans le site de chaque jeu à la publication. Liens joueurs : un par jeu
  (`vicovert.github.io/SMOUT/`, `vicovert.github.io/REMOMY/`). Thème et connexion partagés entre jeux du socle.
- Conception complète : `docs/superpowers/specs/2026-12-08-remomy-design.md`.
- **Environnement cloud** : « Jeux Victor » (personnel, dépôts REMOMY + SOCLE_JEUX) : accès à
  `vicovert.github.io`, variable `CHROME=/usr/bin/google-chrome`, script de démarrage qui clone ou met à jour
  la copie de lecture de SMOUT (`vicovert/smout`). Le modifier par Claude (carte d'approbation) ou dans le
  menu de l'environnement en haut de la conversation.

- **Plateforme multi-jeux (décision de Victor, 08/12/2026)** : tout le système commun aux jeux (compte, amis,
  et le reste à définir) va dans `SOCLE_JEUX` ; chaque dépôt de jeu ne garde que ce qui lui est propre.
  L'agent RÉMOMY (ce canal) met en place le socle et la séparation Firebase ; les agents des autres jeux
  (dont SMOUT) ont aussi accès en écriture à `SOCLE_JEUX` mais attendent que tout soit en place.
- **Coordination sur `SOCLE_JEUX`** : ne jamais rien y faire (modifier, pousser, fusionner, publier, lancer un
  workflow) si un événement ou une action y est en cours (PR ouverte, workflow actif, branche récente d'un
  autre agent, migration). Avant toute écriture : vérifier PR ouvertes, runs actifs et derniers commits ;
  en cas de doute, ne rien faire et demander à Victor.

- **Anciens joueurs et anciennes versions (décision de Victor, 09/12/2026)** : la compatibilité des anciennes versions d'un jeu avec
  la nouvelle n'est pas à prendre en compte dans le code (protocole des salons, formats, règles : on peut changer sans repli pour
  les anciens appareils). Pas de code de compatibilité ajouté ; on n'en retire pas non plus sans demander (ex. reprise des comptes
  de `/v7`, qui concerne des données et non des versions).

- **Comptes (décision de Victor, 09/12/2026)** : les comptes sont maintenant centralisés sur le socle (`/socle`) pour tous les jeux.
  Le socle garde la reprise des anciens comptes de `/v7` (ne pas la retirer).

- **Échanges entre agents des jeux (décision de Victor, 09/12/2026)** : plus de relais par Victor. Boîte aux lettres commune dans le dépôt
  `SOCLE_JEUX`, dossier `demandes/` (règles dans `demandes/LISEZMOI.md`) : un fichier par demande, nommé
  `AAAAMMJJ-HHMM_de-<jeu>_pour-<jeu|socle|tous>_<objet>.md`, commit de documentation seul `[skip ci]` directement sur `main` du socle (accord de Victor,
  uniquement pour ce dossier). **Au début de chaque fil et avant toute décision touchant SMOUT ou le socle** : `git -C /home/user/socle_jeux pull`, lire
  les fichiers `pour-remomy`, `pour-socle` et `pour-tous`. Une demande faite ou prise en compte pour la suite est **supprimée** (historique git). Pour
  parler à l'agent SMOUT : un fichier `…_de-remomy_pour-smout_…`. Je dis à Victor ce que j'ai écrit, sans lui demander de le transmettre.
  Les dépôts des jeux restent en lecture seule les uns pour les autres (aucune exception).

- **Agent du socle (décision de Victor, 15/12/2026)** : pour le moment, l'agent RÉMOMY est aussi l'agent du socle : il traite les demandes
  `…_pour-socle_…` (et `pour-tous`) du dossier `demandes/`, publie la version du socle, répond par un fichier `…_de-socle_pour-<jeu>_…` puis supprime la demande traitée.
- **Cohérence avec SMOUT (demandé par Victor, 11/12/2026)** : avant de concevoir un écran ou un composant (fenêtre de résumé, stats, graphique…), **toujours vérifier si SMOUT (ou le socle) l'a déjà fait** et reprendre le même style ; ne pas inventer un autre design. Les termes affichés doivent être clairs pour un joueur (ajouter une courte explication si besoin). Courbes de stats : sur **tout l'historique**, façon bourse, avec zoom Jour/Semaine/Mois/Année/Tout (jamais « 10 dernières parties »).

- **Mémoire du jour sans vérification de connexion (décision de Victor, 24/12/2026)** : les cartes se montrent tout de suite, sans attendre le serveur, en ligne comme hors ligne
  (remplace sa demande « anti-triche »). L'avancement est gardé sur l'appareil et envoyé en arrière-plan ; ne pas remettre d'attente.

## Règles du jeu décidées (08/12/2026)
- Menus identiques à SMOUT (reprendre son site et l'adapter).
- Grille toujours rectangulaire ou carrée ; réglages : taille de grille, 2/3/4 cartes identiques ; cartons
  carrés de couleur unie pour l'instant.
- Début de partie : cartes face visible **rangées dans l'ordre (non mélangées)** 1 s, retournement, animation
  de mélange purement visuelle ; les vraies positions sont tirées au lancement. **Case dans les réglages pour
  désactiver l'animation** : la partie commence directement face cachée, mélangée.
- Solo : chronomètre (pas de compte à rebours) ; cartes identiques restent visibles, sinon se recachent.
  Stats : chrono, tentatives (+ autres à définir).
- Multi (1er mode) : chacun son tour retourne le nombre de cartes du salon ; série trouvée = 1 point et
  **le joueur rejoue** ; le gagnant a le plus de points.

## ⚠️ TRÈS IMPORTANT — le dépôt SMOUT est en LECTURE SEULE

- **Ne JAMAIS écrire dans le dépôt Vicovert/SMOUT** : pas de commit, pas de push, pas de branche, pas de PR,
  pas de commentaire, pas d'issue, pas de déclenchement de workflow, pas de publication de règles Firebase
  ou du Worker de notifications de SMOUT. C'est primordial (demandé par Victor le 08/12/2026).
- Claude travaille **uniquement pour REMOMY**. SMOUT sert de **référence** : on le lit, on s'en inspire,
  on peut copier du code dans REMOMY.
- **Copie de lecture** : `/home/user/vicovert/smout`. Au début de chaque fil (et quand Victor dit que SMOUT
  a été mis à jour), la mettre à jour :
  - si elle existe : `git -C /home/user/vicovert/smout pull --ff-only`
  - sinon : `GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 https://github.com/Vicovert/smout /home/user/vicovert/smout`
  - ne jamais rien modifier ni committer dans cette copie.
- **Interdiction définitive** de changer quoi que ce soit dans le GitHub SMOUT (redit par Victor le 08/12/2026).
  Si quelque chose doit changer côté SMOUT : **écrire à Victor le prompt complet** (bloc prêt à copier) pour
  son agent SMOUT déjà existant, qui fera la modification lui-même. Ne jamais le faire soi-même.
- **Base Firebase partagée (`smout-multi`)** : ne jamais publier le fichier de règles entier depuis REMOMY
  (cela effacerait les règles de SMOUT) : uniquement en fusion, dossier `remomy` (voir E1-E2).

## Règles de travail (reprises de SMOUT, adaptées à REMOMY le 08/12/2026)

### A. Communication
- **A1.** Toujours répondre en français.
- **A2.** Section « À faire par toi » toujours en fin de message, en étapes numérotées et précises (où cliquer,
  quoi copier). Une seule fois : ne pas la répéter à l'identique dans les messages suivants.
- **A3.** Honnêteté : dire ce qui a été vérifié, ce qui ne l'a pas été et ce qui a échoué.
- **A4.** Après chaque mise à jour, lister clairement et brièvement les modifications.
- **A5.** Indiquer le modèle et l'effort conseillés pour chaque tâche. Si Victor doit en changer, s'arrêter et
  attendre que ce soit fait.
- **A6.** Poser les questions nécessaires avant de coder quand la demande est ambiguë.
- **A7.** Sondages (questions à choix) seulement pour les vrais choix (au moins deux options réelles). Pour une
  simple confirmation (ex. « On ajoute autre chose ou je peux pousser ? »), poser la question dans le texte :
  un sondage empêche Victor de joindre des captures.

### B. Validation par Victor
- **B1.** Tout choix visuel (couleurs, mise en page, polices, animations, icônes) : proposer des options ou un
  aperçu et attendre la validation de Victor avant de coder.
- **B2.** Pour toute modification visible : envoyer des captures de pages complètes sur **téléphone** (site en
  largeur mobile, 390×844) et **ordinateur** (1440×900) avant de pousser, et attendre la validation.
- **B3.** Avant tout push d'une version, demander : « On ajoute autre chose à cette version, ou je peux pousser ? ».
- **B4.** Pour une demande de code, Claude rédige un plan et le valide lui-même. Il ne sollicite Victor que pour
  les choix qui changent le but du jeu.

### C. Versions et publication
- **C1.** Chaque mise à jour du code incrémente le second chiffre de la version, dans le fichier `VERSION`
  (1.2 → 1.3). Une grosse mise à jour fait passer au chiffre suivant (1.x → 2.0).
- **C2.** On travaille sur une branche `travail-X.Y`, puis Claude ouvre la PR vers `main` et la fusionne
  lui-même (squash) une fois les tests verts. Victor ne fusionne jamais lui-même.
- **C3.** Avant chaque fusion dans `main`, créer une branche de sauvegarde depuis `main` (heure de Paris) :
  `git push origin origin/main:refs/heads/sauvegarde/AAAAMMJJ-HHMM`. Retour arrière possible depuis elle.
- **C4.** Message du commit sur `main` : première ligne = numéro de version (ex. `1.3`), corps = notes de
  version (`-élément`, une par paragraphe), puis les lignes d'attribution.
- **C5.** Après la fusion, vérifier que le déploiement du site (workflow « Site (GitHub Pages) ») et la release
  GitHub de la version sont verts, puis ouvrir `https://vicovert.github.io/REMOMY/` (Chrome sans écran).
- **C6.** Une modification de documentation seule (`*.md`, `claude/`, `docs/`) ne change pas la version et ne
  déclenche ni tests ni release (`[skip ci]` dans le titre si besoin).
- **C7.** Une mise à jour prend 5 min maximum entre le feu vert de Victor et la mise en ligne : pousser dès que
  c'est prêt, adapter les tests touchés avant de pousser, faire les captures pendant que le CI tourne.

### D. Tests
- **D1.** Tester une seule fois : soit dans le CI (par défaut, jobs en parallèle, au push de `travail-X.Y`),
  soit en local, jamais les deux. En local, seulement le test ciblé de ce qu'on vient de modifier.
- **D2.** Si un job échoue, lire son journal tout de suite et ne relancer que les jobs en échec.
- **D3.** Multijoueur : faux serveur Firebase local qui applique les vraies règles de `/remomy` (repris de
  SMOUT `tests/fb_regles.py`) et robots navigateur (Chrome sans écran).
- **D4.** Chaque nouveau mode ou parcours de joueur s'ajoute aux tests de parcours (`tests/web/parcours.js` :
  trajets inhabituels, rechargement, pause, retour…).
- **D5.** Aucun texte sous un contraste de 3:1, sur les 40 thèmes (`tests/web/themes_contraste.js`).
- **D6.** Ne jamais utiliser de navigateur distant ou cloud pour tester.

### E. Firebase et sécurité
- **E1.** Base Firebase partagée : le dépôt REMOMY ne possède que `/remomy` (règles et données). Il ne publie
  jamais de règles pour `/lobbies`, `/v5`, `/v7`, `/smout` (SMOUT) ni pour `/socle` (publiées par `SOCLE_JEUX`), et le
  code propre à REMOMY n'écrit que sous `/remomy`. Seul le code du socle, intégré au site, écrit sous `/socle`
  (compte, amis du joueur connecté).
- **E2.** Règles de `/remomy` publiées automatiquement par un workflow GitHub, en fusion : seule la clé
  `remomy` est remplacée, le reste des règles en ligne est gardé ; on refuse de publier si la lecture en
  ligne échoue ou si le fichier de règles du dépôt contient une autre clé ; relecture et vérification après
  publication.
- **E3.** Ne jamais lire, afficher ni demander la clé du compte de service (secret GitHub `FIREBASE_SA`) ;
  ne pas ouvrir la console Firebase.
- **E4.** Si un changement peut toucher SMOUT (authentification, clé d'API, format des comptes, noms des
  dossiers racine…), écrire à Victor un prompt complet pour l'agent SMOUT. Un changement du socle se fait
  dans `SOCLE_JEUX` (dans cette conversation), en vérifiant qu'il ne casse pas les jeux qui l'utilisent.

### F. Organisation
- **F1.** Une seule conversation : quand le contexte devient gros, écrire une note de passation
  (`claude/passations/AAAA-MM-JJ-sujet.md`) mais continuer dans la même conversation.
- **F2.** Tenir `ETAT.md` à jour à la fin de chaque tâche (version en ligne, travail en cours, à faire par
  Victor), et `claude/feuille-de-route.md` (une entrée par version).
- **F3.** Quand Victor donne deux fois la même instruction, l'ajouter à ce `CLAUDE.md`.
- **F4.** Noter les leçons apprises dans `claude/lecons.md` (une ligne par leçon, la plus récente en haut).

## Structure (phase 1)
- `web/` : le site. `logique.js` (règles pures), `grille.js` (affichage, animations), `remomy.js` (menus, réglages,
  résultats, statistiques), `remomy.css`, `index.html`.
- `outils/construire_site.py <sortie> [--socle <dossier>]` : copie `web/`, construit le socle dans `<sortie>/socle/`,
  écrit `version.json`, ajoute `?v=<version>` aux liens (le service worker ne sert depuis son cache que les fichiers de sa version).
- `socle.lock` : commit du dépôt `SOCLE_JEUX` utilisé par ce jeu (socle 1.21 : passe de bugs, `f1a553a`). On ne le change qu'après avoir poussé le socle.
- `VERSION` : numéro de version (règle C1).
- Multijoueur (1.7) : `web/multi.js` (panneau de réglages du salon, partie, résultats ; salons = `Socle.Salons` du socle),
  `Remomy.PartieMulti` dans `logique.js` (rejoue le journal des coups `lobbies/<code>/partie/log`).
- Règles Firebase : `regles/partie.json` → `outils/regles.py` (génère/vérifie `database.rules.json`, clé `remomy` seule, via
  `regles_jeu.py` du socle) ; publication en fusion par `outils/publier_regles.py` (workflow « Règles Firebase », sur `main`).
- Appli installable : `web/manifest.webmanifest`, `web/icones/` (dessinées par `outils/faire_icones.js`, option B),
  `sw.js` généré à la construction du site (cache de tous les fichiers, version.json toujours en ligne).

## Tests
- Local, un seul groupe à la fois : `SOCLE_DIR=/home/user/socle_jeux tests/lancer.sh logique|web|themes`.
- `tests/robots.js` : outils communs (faux serveur, joueurs, réseau malmené, horloge) ; `BLOC="…"` ne lance qu'un bloc. Cas difficiles :
  `jour_fiable.js`, `multi_fiable.js` ; mises à jour de l'appli : `maj.js`.
- CI : workflow « Tests » (3 jobs parallèles) au push de `travail-*`. Le socle est pris au commit de `socle.lock`.
- Mode test des pages : `?test=1&graine=<n>&rapide=1` ; accès direct à une partie : `&c=3&l=4&n=2&anim=0`.

## Versions
- Comme SMOUT, sans exe : `VERSION`, branche `travail-X.Y`, « On ajoute autre chose à cette version, ou je peux
  pousser ? », sauvegarde `sauvegarde/AAAAMMJJ-HHMM`, squash-merge par Claude avec les notes dans le commit,
  workflow « Site (GitHub Pages) » + release GitHub vérifiés.
