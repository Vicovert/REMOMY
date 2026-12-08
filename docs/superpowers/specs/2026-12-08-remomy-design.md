# REMOMY — conception (08/12/2026)

## Intention
REMOMY est le deuxième jeu en ligne de Victor, après SMOUT (Motus revisité) : un **Memory revisité**, joué sur
le web, entre proches (environ 15 joueurs au plus, rarement en même temps).
Victor veut que ses jeux forment un ensemble cohérent : **mêmes menus, même apparence, un seul compte, une
seule liste d'amis** pour tous les jeux. D'où un **socle commun**, séparé de SMOUT et de REMOMY, réutilisable
par chaque futur jeu.

## Objectifs
- Un mode **solo** et un premier mode **multijoueur**, jouables sur ordinateur et sur téléphone.
- Les **menus de SMOUT** (accueil, réglages, thèmes, compte, amis, profil, salons), qui fonctionnent déjà
  bien, repris à l'identique et adaptés au Memory.
- Un **socle commun** : menus, thèmes, composants d'interface, compte, profil, pseudo unique, code ami, amis,
  invitations, présence.
- Des statistiques enregistrées dès le début (pour des stats futures).

## Non-objectifs (pour l'instant)
- Aucune version PC (pas de Tkinter, pas d'exe) : web uniquement.
- Cartes autres que des couleurs unies (symboles, images : plus tard).
- Autres modes multijoueur (plus tard), notifications push (plus tard, avec le socle).
- Brancher SMOUT sur le socle : décision de l'agent SMOUT, plus tard, sur prompt de Victor.

## Anti-objectifs (ce qui serait un échec même si ça marche)
- Toucher au dépôt GitHub SMOUT, ou aux dossiers `/lobbies`, `/v5`, `/v7` de la base (règles ou données).
- Des couleurs qu'on ne distingue pas : le jeu deviendrait de la chance, plus de la mémoire.
- Un menu qui diffère de SMOUT sans raison : Victor veut la cohérence.
- Une partie multijoueur bloquée par un joueur parti ou inactif.

## Contraintes
- **Firebase sans forfait Blaze** : une seule Realtime Database, celle du projet `smout-multi` (les comptes
  y existent déjà : un joueur SMOUT garde son compte). Chaque dépôt possède ses dossiers racine et publie ses
  règles **en fusion** (lire les règles en ligne, remplacer seulement ses dossiers) : SMOUT = `lobbies`, `v5`,
  `v7` (déjà en place côté SMOUT) ; socle = `socle` ; REMOMY = `remomy`.
- Limites du forfait gratuit (100 connexions simultanées, 1 Go, 10 Go/mois) : largement suffisantes.
- Sites sur GitHub Pages (gratuit seulement pour un dépôt public).
- SMOUT en lecture seule : tout changement côté SMOUT passe par un prompt écrit pour l'agent SMOUT de Victor.
- Choix graphiques (couleurs, mise en page, animations…) : proposés puis validés par Victor avant le code.

## Approches envisagées
1. **Copier le site de SMOUT et en retirer le Motus.** Le plus rapide, menus identiques d'office ; mais
   `smout.js` est un seul fichier de 3 300 lignes où compte, amis et jeu sont mêlés et liés à `/v7` : il
   faudrait tout démêler au moment de créer le socle.
2. **Socle à part + jeu à part (choisie par Victor, le 08/12/2026).** Les menus, thèmes et composants de
   SMOUT sont recopiés une fois, rangés dans un dépôt « socle » publié à une adresse versionnée ; REMOMY ne
   contient que le jeu. Un peu plus long au départ, mais le jeu suivant réutilise le socle tel quel.
   Victor pourra revenir à l'approche 1 si le résultat ne lui plaît pas.

## Architecture
### Dépôts et sites
- **Socle** : dépôt GitHub public `Vicovert/SOCLE_JEUX` (créé par Victor le 08/12/2026). **Pas de site à
  lui** : les joueurs n'ouvrent que le lien de chaque jeu. Le socle publie des versions (`v1.0`, `v1.1`…,
  marquées dans son dépôt) ; au moment de publier un jeu, son workflow récupère la version du socle choisie
  par ce jeu et copie ses fichiers dans le site du jeu (`/socle/socle.js`, `/socle/socle.css`). Un souci dans
  le socle ne touche donc pas un jeu déjà en ligne ; une correction du socle arrive dans un jeu à sa
  prochaine mise à jour (changer la version du socle utilisée = une mise à jour du jeu).
- **REMOMY** : ce dépôt (public, vérifié le 08/12/2026), site `https://vicovert.github.io/REMOMY/`. `index.html` charge la copie du socle,
  puis `remomy.js` et `remomy.css`.
- Pendant le développement et dans les tests, REMOMY utilise une copie locale du dépôt socle.

### Contenu du socle (repris de `web/smout.js` et `web/style.css` de SMOUT, réorganisé)
- Composants : `ecran`, `bouton`, `tuile`, `entete`, `boutonRetour`, `dialogue`, `superposition`,
  `stepper`, `curseur`, `chips`, `choix`, `caseACocher`, `interrupteur`, `segments`, `fenetreAide`, `avatar`.
- Thèmes : les thèmes de SMOUT, `appliquerTheme`, `calculerPalette`, contrôle de lisibilité (`lisible`,
  rapport de contraste ≥ 3:1), créateur de thème.
- Écrans communs, paramétrés par le jeu (titre, couleurs, entrées de menu) : accueil (gabarit), paramètres,
  thèmes, compte (création, connexion, mot de passe oublié), profil, amis, choix et réservation du pseudo.
- Firebase (phase 2) : connexion anonyme et par e-mail (projet `smout-multi`), accès REST à la base,
  objets `Compte`, `Pseudos`, `Amis`, présence (« Léa joue à REMOMY »), invitations vers un salon de n'importe
  quel jeu.
- Règles de `/socle` et leur publication en fusion (workflow + script, secret `FIREBASE_SA` dans le dépôt
  `SOCLE_JEUX`).
- **Stockage local** (choix de Claude) : tous les sites sont sur `vicovert.github.io`, donc partagent le
  stockage du navigateur. Le socle range sa session et ses réglages communs (thème, pseudo) sous des clés
  `socle_*` : connexion et thème partagés automatiquement entre les jeux branchés sur le socle. Il ne lit
  **jamais** les clés de SMOUT (`smout_config`…) : pas de dépendance à un format que seul l'agent SMOUT fait
  évoluer. Un joueur se connecte donc une fois dans REMOMY même s'il l'est déjà dans SMOUT (même compte).
- Le socle ne connaît aucun jeu : un jeu s'y enregistre (`Socle.demarrer({ jeu: "remomy", nom: "REMOMY", … })`).

### Contenu de REMOMY
- Le jeu : grille, animations, solo, salon et partie multijoueur, résultats, statistiques.
- Règles de `/remomy` et leur publication en fusion (workflow + script, secret `FIREBASE_SA`).
- Banc de test (faux serveur Firebase repris de SMOUT `tests/fb_regles.py`, Chrome sans écran).

## Le jeu
### Réglages
- **Nombre de cartes identiques** : 2, 3 ou 4 (niveau de difficulté).
- **Taille de grille** : uniquement des rectangles (ou carrés) dont le nombre de cases est divisible par ce
  nombre. Proposition (choix de Claude, à confirmer en jouant) :
  - par 2 : 3×4, 4×4, 4×5, 4×6 ;
  - par 3 : 3×4, 3×6, 4×6, 6×6 ;
  - par 4 : 4×4, 4×5, 4×6, 6×6.
  Plafond d'environ **12 couleurs** par grille, tant que les cartes sont des couleurs unies (au-delà, elles se
  distinguent mal, surtout pour un daltonien). Les grilles plus grandes viendront avec les symboles.
- **Animation de début** : case à cocher, activée par défaut. Désactivée : la partie commence directement
  face cachée, mélangée.
- **Palette des cartes (validée par Victor le 08/12/2026)** : palette « A », 12 couleurs lisibles y compris pour
  un daltonien : `#CC79A7 #AAFF66 #117733 #6600CC #882255 #999933 #33BBEE #EE3377 #BBBBBB #0077BB #332288 #AA4499`
  (écart minimal ΔE2000 : 11,6 vue normale, 9,4 deutéranopie, 9,3 protanopie, 11,6 tritanopie ; l'objectif
  initial de 25 est impossible avec 12 couleurs).
- **Aspect validé** : logo REMOMY en 6 cartes colorées ; dos des cartes = couleur « tuile » du thème avec un point
  central ; carte trouvée = sa couleur + une coche ; carte retournée en attente = anneau de la couleur d'accent ;
  aperçu de thème générique (Couleur 1 / Couleur 2 / Couleur discrète).

### Début de partie
1. Au lancement, on tire la position réelle de chaque carte (mélange de Fisher-Yates). C'est la seule
   distribution qui compte.
2. Avec l'animation : les cartes apparaissent **face visible, rangées dans l'ordre** (couleurs regroupées,
   sans mélange) pendant 1 seconde, se retournent, puis une **animation de mélange purement visuelle** les
   fait bouger ; à la fin, chaque carte est à sa vraie place (tirée à l'étape 1). L'animation n'a aucun
   effet sur la partie.
3. Sans l'animation : la grille apparaît directement face cachée.
4. Le chronomètre démarre quand la grille est prête (fin de l'animation).

### Un tour (solo et multi)
- Le joueur retourne les cartes une à une (animation de retournement classique).
- Il retourne jusqu'à N cartes (N = 2, 3 ou 4). **Dès qu'une carte diffère des précédentes, le tour
  s'arrête** (choix de Claude : inutile de retourner les suivantes).
- Si les N cartes sont identiques : elles restent face visible (série trouvée).
- Sinon : les cartes retournées restent visibles un court instant (environ 1 s, réglage interne), puis se
  recachent. Les clics sont ignorés pendant ce temps.
- Une carte déjà trouvée ou déjà retournée pendant ce tour ne peut pas être reprise.

### Solo
- Chronomètre (le temps monte, pas de compte à rebours), affiché pendant la partie.
- Fin : toutes les séries trouvées → écran de résultats (temps, tentatives, erreurs), rejouer ou menu.
- Statistiques enregistrées pour chaque partie (choix de Claude, liste à compléter avec Victor) : date,
  réglages (grille, N, animation), temps, tentatives (tours joués), erreurs (tours ratés), erreurs de mémoire
  (un tour raté alors qu'une carte de la bonne couleur avait déjà été vue), meilleure série de tours réussis
  d'affilée. Phase 1 : sur l'appareil (stockage local). Phase 2 : synchronisées avec le compte.

### Multijoueur (premier mode)
- Salon comme dans SMOUT (créer, rejoindre par code, salon privé ou visible, hôte, réglages du salon,
  liste des joueurs, lancer la partie). L'hôte choisit la grille, N et l'animation. 8 joueurs au plus par salon (comme SMOUT).
- Même grille pour tous, même tirage (fait par l'hôte au lancement, écrit dans le salon).
- Chacun son tour : le joueur actif retourne ses cartes ; tous voient ses retournements en direct.
- **Série trouvée : +1 point et le joueur rejoue.** Tour raté : la main passe au joueur suivant.
- **Limite de temps par tour** (choix de Claude : 15 s, affichée) : dépassée, la main passe au suivant ; un
  joueur déconnecté est sauté. Si l'hôte part, l'hôte passe au joueur suivant (comme dans SMOUT).
- Fin : toutes les séries trouvées. Gagnant : le plus de points ; égalité possible (plusieurs gagnants).
- Écran de résultats : classement, points, puis rejouer (même salon) ou quitter.
- Triche : les positions sont lisibles dans la base par un joueur malin. Accepté entre proches (pas de
  serveur de jeu).

### Données Firebase (phase 3, sous `/remomy`)
Structure proposée (le constructeur peut l'ajuster) :
- `remomy/index/$code` : résumé du salon (hôte, nombre de joueurs, privé/visible, statut, version).
- `remomy/salons/$code` : réglages, joueurs, ordre des tours, grille (couleur de chaque case), cases
  trouvées, tour en cours (joueur, cartes retournées, heure de début), points, statut.
- `remomy/stats/$uid` : statistiques du joueur.
- Règles : lecture du salon par ses joueurs ; seul le joueur actif écrit ses retournements ; les points
  et le passage de tour vérifiés autant que les règles le permettent ; heure serveur pour les limites.

## Phases
1. **Socle visuel + REMOMY solo, sans Firebase** : dépôt socle (composants, thèmes, menus), site REMOMY
   jouable en solo, stats locales, tests. Les entrées Compte, Amis, Profil et Multijoueur sont **cachées**
   tant qu'elles ne fonctionnent pas (décision de Victor) ; elles apparaissent en phase 2 et 3. Avant le code : aperçu des écrans et de la palette à valider.
2. **Socle en ligne** : compte, pseudo unique, code ami, amis, profil, présence, règles `/socle`.
   Question à trancher à ce moment-là : reprendre (copier) les amis et pseudos existants de SMOUT
   (`/v7`, en lecture seule) dans `/socle`, ou repartir de zéro.
3. **Multijoueur REMOMY** : salons, partie, résultats, règles `/remomy`, tests à plusieurs robots.
4. Plus tard : autres modes, symboles et images, notifications, classements ; prompt pour l'agent SMOUT
   s'il veut se brancher sur le socle.

## Façon de travailler (reprise de SMOUT, adaptée au web seul)
- Versions X.Y (second chiffre +1 à chaque mise à jour), branche de travail, PR vers `main`, tests verts,
  sauvegarde `sauvegarde/AAAAMMJJ-HHMM` avant chaque fusion, site publié par GitHub Actions depuis `main`.
- Pas d'exe ni de release à fichier : une « release » = le site en ligne et une note de version.
- Captures téléphone + ordinateur avant chaque mise à jour visible, validées par Victor.
- Contraste des textes ≥ 3:1 sur tous les thèmes (test repris de SMOUT).

## Laissé au constructeur
- Découpage exact des fichiers, noms internes, organisation du banc de test.
- Durées exactes des animations (dans l'esprit décrit, ajustées en jouant).
- Détail de la structure Firebase et des règles, dans les limites ci-dessus.
