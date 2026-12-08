# REMOMY — état du projet

_Mis à jour à la fin de chaque tâche (voir `CLAUDE.md`, règle F2). Historique des versions : `claude/feuille-de-route.md`._

**Dernière mise à jour : 08/12/2026**

## En ligne
- **RÉMOMY 1.5** (solo, appli installable, compte, pseudo et amis communs aux jeux) : https://vicovert.github.io/REMOMY/
  (déployé et vérifié le 08/12/2026, release GitHub « 1.5 »). Socle 1.2 : commit `46b9553` de `SOCLE_JEUX`.
- Règles Firebase `/socle` publiées en fusion par SOCLE_JEUX (workflow « Règles Firebase »), dossiers de SMOUT vérifiés intacts.
- Sauvegardes : `sauvegarde/20261208-1428` (avant la 1.0), `sauvegarde/20261208-1526` (avant la 1.1), puis une avant chaque version.

## En cours
- Phase 2 faite côté socle et RÉMOMY. Reste : passage de SMOUT sur `/socle` (par l'agent SMOUT, prompt dans
  `docs/prompts/smout-passage-socle.md`), puis phase 3 (multijoueur).

## À faire par Victor
- [x] GitHub Pages en « GitHub Actions », branche par défaut `main`, `main` autorisée sur l'environnement github-pages.
- [x] Mettre `main` comme branche par défaut de `SOCLE_JEUX`.
- [ ] Supprimer les branches `travail-1.0` (REMOMY et SOCLE_JEUX) et `claude/epic-pascal-o7h5cy` (REMOMY), devenues inutiles.
- [x] Secret `FIREBASE_SA` dans SOCLE_JEUX.
- [x] Secret `FIREBASE_SA` dans REMOMY.
- [ ] Envoyer à l'agent SMOUT le prompt `docs/prompts/smout-passage-socle.md` (étape 1 : compte public sur /socle).
