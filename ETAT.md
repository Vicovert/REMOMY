# REMOMY — état du projet

_Mis à jour à la fin de chaque tâche (voir `CLAUDE.md`, règle F2). Historique des versions : `claude/feuille-de-route.md`._

**Dernière mise à jour : 08/12/2026**

## En ligne
- **RÉMOMY 1.7** (solo, multijoueur chacun son tour dans les salons du socle, appli installable, compte, pseudo et amis
  communs aux jeux) : https://vicovert.github.io/REMOMY/ (release GitHub « 1.7 »). Socle 1.4 : commit `c867a6e` de `SOCLE_JEUX`.
- Règles Firebase `/remomy` publiées en fusion par REMOMY (workflow « Règles Firebase »).
- Règles Firebase `/socle` publiées en fusion par SOCLE_JEUX (workflow « Règles Firebase »), dossiers de SMOUT vérifiés intacts.
- Sauvegardes : `sauvegarde/20261208-2051` (avant la 1.7), `sauvegarde/20261208-1428` (avant la 1.0), `sauvegarde/20261208-1526` (avant la 1.1), puis une avant chaque version.

## En cours
- Phase 3 (multijoueur) : étape 1 faite (module Salons du socle 1.4 + multijoueur de RÉMOMY 1.7). Pas encore essayé
  avec de vrais joueurs. Étape 5 : prompt à l'agent SMOUT pour adopter les modules du socle.

## À faire par Victor
- [x] GitHub Pages en « GitHub Actions », branche par défaut `main`, `main` autorisée sur l'environnement github-pages.
- [x] Mettre `main` comme branche par défaut de `SOCLE_JEUX`.
- [ ] Supprimer les branches `travail-1.0` (REMOMY et SOCLE_JEUX) et `claude/epic-pascal-o7h5cy` (REMOMY), devenues inutiles.
- [x] Secret `FIREBASE_SA` dans SOCLE_JEUX.
- [x] Secret `FIREBASE_SA` dans REMOMY.
- [x] Étape 1 de SMOUT faite (SMOUT 11.5 : compte public sous /socle) ; SMOUT 11.6 (/v7 → /smout) en cours.
