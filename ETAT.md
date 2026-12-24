# REMOMY — état du projet

_Mis à jour à la fin de chaque tâche (voir `CLAUDE.md`, règle F2). Historique des versions : `claude/feuille-de-route.md`._

**Dernière mise à jour : 24/12/2026**

## En ligne
- **RÉMOMY 2.4** (socle 1.20, commit `896ad12`) : https://vicovert.github.io/REMOMY/ : solo, multijoueur avec chat, Mémoire du jour (classement de la semaine, fiches, grille d'un ami), notifications, appli installable.
- Règles Firebase : `/remomy` publiées en fusion par REMOMY, `/socle` par SOCLE_JEUX (workflows « Règles Firebase »).
- Une branche `sauvegarde/AAAAMMJJ-HHMM` avant chaque version.

## En cours
- **RÉMOMY 2.5 et socle 1.21 : passe globale des bugs.** Prêts sur `travail-2.5` et `travail-1.21` (commits locaux), pas encore poussés : attendent l'accord de Victor. Ordre : socle d'abord (son commit va dans `socle.lock`), puis RÉMOMY.
- **Classements et statistiques dans le socle : reportés** (décision de Victor, 10/12/2026), pas avant son accord.
- Prochaines idées, aucune lancée : nouveau mode de jeu, bandeau « connexion perdue » en multijoueur (à proposer).

## Jamais vérifié d'ici
- Vrai Firebase, vrais téléphones, partie à plusieurs vrais joueurs ; outils « Débloquer » / « Corriger un jour » sur la vraie base.

## À faire par Victor
- [ ] Décider pour la vérification de connexion de la Mémoire du jour (demande relayée par l'agent SMOUT, `demandes/20261221-0044_…` du socle, contraire à la décision « anti-triche »).
- [ ] Ne pas se servir de « Débloquer » / « Corriger un jour » avant la mise en ligne de la 2.5.
- [ ] Supprimer les branches `travail-1.0` (REMOMY et SOCLE_JEUX) et `claude/epic-pascal-o7h5cy` (REMOMY), devenues inutiles.
