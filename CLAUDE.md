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
  ligne, remplacer ses dossiers, garder les autres) : SMOUT = `lobbies`, `v5`, `v7` ; socle = `socle` ;
  REMOMY = `remomy`. REMOMY ne touche jamais aux dossiers de SMOUT (ni règles, ni données).
  SMOUT publie en fusion depuis le 08/12/2026 (vérifié dans sa copie : `DOSSIERS_SMOUT` dans
  `outils/publier_regles.py`) : REMOMY peut publier `remomy` (et le socle `socle`) en fusion lui aussi.

- **Socle commun** : dépôt `Vicovert/SOCLE_JEUX` (copie de travail `/home/user/socle_jeux`), sans site à lui :
  ses fichiers sont copiés dans le site de chaque jeu à la publication. Liens joueurs : un par jeu
  (`vicovert.github.io/SMOUT/`, `vicovert.github.io/REMOMY/`). Thème et connexion partagés entre jeux du socle.
- Conception complète : `docs/superpowers/specs/2026-12-08-remomy-design.md`.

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
  (cela effacerait les règles de SMOUT) : uniquement en fusion, dossiers `remomy` et `socle` (voir plus haut).

## Méthode de travail (reprise de SMOUT)
- « À faire par toi » en fin de message, en étapes numérotées et précises, une seule fois (pas recopiée à
  l'identique ensuite).
- Honnêteté : dire ce qui a été vérifié, ce qui ne l'a pas été, ce qui a échoué.
- Questions graphiques (couleurs, mise en page, polices, animations, icônes) : proposer, attendre la
  validation de Victor avant de coder.
- Indiquer pour chaque tâche le modèle et l'effort conseillés ; si Victor doit en changer, s'arrêter et
  attendre.
- Instruction donnée 2 fois par Victor : l'ajouter à ce fichier.
