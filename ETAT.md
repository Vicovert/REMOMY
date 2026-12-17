# REMOMY — état du projet

_Mis à jour à la fin de chaque tâche (voir `CLAUDE.md`, règle F2). Historique des versions : `claude/feuille-de-route.md`._

**Dernière mise à jour : 17/12/2026** (2.0 en ligne, 2.1 en cours de publication ; socle 1.18, `9947ead`)

## En ligne
- **RÉMOMY 1.19** (Mémoire du jour + classement de la semaine) (socle 1.7 : inviter des amis dans un salon comme SMOUT, puce pseudo, phrase d'accueil, aperçu des thèmes ; solo, multijoueur chacun son tour, sans animation de début, temps par joueur réglable dans les salons du socle, appli installable, compte, pseudo et amis
  communs aux jeux) : https://vicovert.github.io/REMOMY/ (release GitHub « 1.18 »). Socle 1.16 : commit `94ff8bc` de `SOCLE_JEUX`.
- Règles Firebase `/remomy` publiées en fusion par REMOMY (workflow « Règles Firebase »).
- Règles Firebase `/socle` publiées en fusion par SOCLE_JEUX (workflow « Règles Firebase »), dossiers de SMOUT vérifiés intacts.
- Sauvegardes : `sauvegarde/20261208-2207` (avant la 1.8), `sauvegarde/20261208-2051` (avant la 1.7), `sauvegarde/20261208-1428` (avant la 1.0), `sauvegarde/20261208-1526` (avant la 1.1), puis une avant chaque version.

## En cours
- 1.15 en ligne (11/12/2026), rien en cours de développement. Prochaines idées (aucune lancée, en attente de Victor) : notifications dans le socle (page Réglages), nouveau mode de jeu (qui permettra les classements), essai réel du multijoueur sur téléphones.
- **Classements et statistiques dans le socle : reportés (décision de Victor, 10/12/2026)**, pas avant son accord.
- Phase 3 (multijoueur) : étape 1 faite (module Salons du socle 1.4 + multijoueur de RÉMOMY 1.7). Pas encore essayé
  avec de vrais joueurs. Étape 5 : prompt à l'agent SMOUT (`docs/prompts/smout-adoption-socle.md`, donné à Victor). Étapes 3 et 4 du plan (invitations, classements, statistiques dans le socle) pas commencées.

- Socle 1.5 (demandé par l'agent SMOUT) : fusionné dans `main` de SOCLE_JEUX le 09/12/2026, commit `f9ad6f27402ca224ce195031d0ddeaac2c4e8062`
  (sauvegarde `sauvegarde/20261209-0846`), tests en ligne verts, règles `/socle` inchangées. Socle 1.6 (invitations, emplacements du salon, spectateur sans écriture) fusionné le 09/12/2026, commit `21d504b` ; RÉMOMY l'adopte en 1.9.
  Avis sur les salons de SMOUT : `docs/avis-salons-smout.md` (socle 1.6 à décider avec Victor).

## À faire par Victor
- [x] GitHub Pages en « GitHub Actions », branche par défaut `main`, `main` autorisée sur l'environnement github-pages.
- [x] Mettre `main` comme branche par défaut de `SOCLE_JEUX`.
- [ ] Supprimer les branches `travail-1.0` (REMOMY et SOCLE_JEUX) et `claude/epic-pascal-o7h5cy` (REMOMY), devenues inutiles.
- [x] Secret `FIREBASE_SA` dans SOCLE_JEUX.
- [x] Secret `FIREBASE_SA` dans REMOMY.
- [x] Étape 1 de SMOUT faite (SMOUT 11.5 : compte public sous /socle) ; SMOUT 11.6 (/v7 → /smout) en cours.
