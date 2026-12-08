# Phase 3 — plateforme commune (socle) et multijoueur de RÉMOMY

Décisions de Victor (08/12/2026) :
- Entrée par le site de chaque jeu (pas de portail pour l'instant).
- Le socle fournit le **fonctionnement** commun ; les **données** restent propres à chaque jeu, identiques mais
  séparées : salons, invitations, notifications, classements, fiche joueur, statistiques, mise à jour de l'appli.
- Seuls le compte, le pseudo et les amis sont communs à tous les jeux (`/socle`, fait en phase 2).
- Firebase : chaque jeu dans son dossier (`/remomy`, plus tard `/smout`…). Le socle fournit le code et un
  **modèle de règles** ; chaque jeu publie ses règles (en fusion, sa clé seulement).
- Ordre : socle d'abord, en construisant le multijoueur de RÉMOMY dessus ; ensuite prompt à l'agent SMOUT.
- Coordination : avant toute écriture dans SOCLE_JEUX, vérifier PR ouvertes, workflows actifs et derniers
  commits (règle de `CLAUDE.md`).

## Modules du socle (paramétrés par l'id du jeu : données sous `/<jeu>/…`)
1. **Salons** (repris de SMOUT) : créer, rejoindre par code (4 chiffres), liste publique, salon privé (mot de
   passe), hôte (transmis s'il part), réglages du salon fournis par le jeu, joueurs (8 max), spectateurs,
   demandes d'entrée en cours de partie, signes de vie, flux temps réel (EventSource), heure du serveur.
   Le jeu fournit : écran des réglages du salon, déroulé de la partie, écran de résultats.
2. **Invitations** : inviter un ami dans son salon (`/<jeu>/invitations/<ami>/<code>`), bandeau « t'invite »,
   bouton « Rejoindre » d'un ami en salon (profil `/socle/profils` : jeu + salon).
3. **Notifications** sur le téléphone : plus tard (le Worker de SMOUT est propre à SMOUT ; un Worker par jeu
   ou un Worker commun paramétré, à décider à ce moment-là).
4. **Classements et fiche joueur** : cadre commun (`/<jeu>/classements/<type>/<uid>`), types fournis par le jeu.
5. **Statistiques et mise à jour de l'appli** : écran de statistiques (contenu fourni par le jeu), vérification de
   version et appli installable (service worker) déplacés de RÉMOMY vers le socle.
6. **Modèle de règles** : `outils/regles_jeu.py <jeu>` produit le bloc de règles commun d'un jeu (salons, index,
   invitations, classements, stats) ; le jeu y ajoute ses propres règles de partie.

## RÉMOMY multijoueur (premier mode, voir la conception)
- Tour par tour ; série trouvée = 1 point et le joueur rejoue ; limite de 15 s par tour ; joueur absent sauté ;
  l'hôte choisit grille, N et animation ; même tirage pour tous ; classement final, égalité possible.
- Règles `/remomy` : modèle commun + partie (seul le joueur actif écrit ses retournements, etc.), publiées par
  un workflow de REMOMY en fusion (secret `FIREBASE_SA` à ajouter dans REMOMY).
- Tests : faux serveur du socle (vraies règles), robots navigateur à 2-4 joueurs, parcours inhabituels
  (rechargement, départ de l'hôte, joueur en veille, spectateur).

## Étapes (une version par étape, captures validées avant chaque push visible)
1. Socle : module Salons + modèle de règles + tests (démo à deux joueurs).
2. RÉMOMY : menu Multijoueur, salon, partie tour par tour, résultats ; règles `/remomy` publiées.
3. Socle : invitations et « Rejoindre » d'un ami ; RÉMOMY les utilise.
4. Socle : classements et fiche joueur ; statistiques et mise à jour déplacées dans le socle.
5. Prompt pour l'agent SMOUT : adoption progressive des modules (sans rien casser, avec ses tests).
6. Notifications (à décider).
