# REMOMY — état du projet

_Mis à jour à la fin de chaque tâche (voir `CLAUDE.md`, règle F2). Historique des versions : `claude/feuille-de-route.md`._

**Dernière mise à jour : 08/12/2026**

## En ligne
- **RÉMOMY 1.2** (solo, appli installable ; thème par jeu) : https://vicovert.github.io/REMOMY/ (déployé et vérifié le 08/12/2026,
  release GitHub « 1.2 », ouverture hors connexion vérifiée sur le site réel). Socle : commit `6f1f5a8` de `SOCLE_JEUX`.
- Sauvegardes : `sauvegarde/20261208-1428` (avant la 1.0), `sauvegarde/20261208-1526` (avant la 1.1).

## En cours
- Rien. Prochaine étape : phase 2 (compte et amis dans le socle), puis phase 3 (multijoueur).

## À faire par Victor
- [x] GitHub Pages en « GitHub Actions », branche par défaut `main`, `main` autorisée sur l'environnement github-pages.
- [ ] Mettre `main` comme branche par défaut de `SOCLE_JEUX` (Settings → General → Default branch).
- [ ] Supprimer les branches `travail-1.0` (REMOMY et SOCLE_JEUX) et `claude/epic-pascal-o7h5cy` (REMOMY), devenues inutiles.
- [ ] Phase 3 seulement : ajouter le secret `FIREBASE_SA` dans REMOMY (et SOCLE_JEUX pour la phase 2).
