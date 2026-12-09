> **Mis à jour le 09/12/2026 : décision de Victor — la compatibilité avec les anciens joueurs et leurs anciennes versions n'est pas à prendre
> en compte dans le code.** Les points 1, 2 (arrivée) et 5 ci-dessous sont donc simplifiés : le protocole des salons de SMOUT peut changer
> (ses données de partie passent dans le modèle du socle : `partie` et `donnees/<uid>`), pas de `versionProtocole`, pas de règles « en plus »
> à fusionner, pas de repli pour les anciens appareils, `VERSION_JEU` peut changer. Reste à faire dans le socle 1.6 : invitations, emplacements
> de l'écran du salon (bouton Inviter, données du « Reprendre »), écriture refusée aux spectateurs.

# Avis sur le passage des salons de SMOUT au module Salons du socle (point E de la demande de l'agent SMOUT)

Écrit le 08/12/2026 par l'agent RÉMOMY, sans code. À décider avec Victor avant le socle 1.6.

**Verdict** : faisable sans casser les anciens appareils, avec une version 1.6 du socle et une version SMOUT après la 11.8.
La 1.5 n'y touche pas.

1. **Version de compatibilité des salons** : aujourd'hui le socle compare `Socle.jeu.version` (version de l'appli) à
   `settings.version` et `index.version` (`salons.js`, 4 endroits). Proposition : `multi.versionProtocole` (SMOUT : `"9.1"`), repris
   partout à la place de `jeu.version` ; par défaut = `jeu.version` (RÉMOMY ne change pas). Ainsi une mise à jour de l'appli SMOUT
   ne rend plus les salons incompatibles.
2. **Données de la partie** : le modèle de règles du socle n'interdit pas les clés en plus sous `lobbies/<code>` (pas de `$other`
   refusé) ni sous `players/<uid>`, mais ne les valide pas (types, tailles, qui écrit). Recommandé (aucun changement de
   protocole, les anciens appareils continuent) : `outils/regles_jeu.py <jeu> --lobby f.json --joueur f.json --partie f.json`, où le
   jeu déclare ses clés (`match_data`, `fini_states`, `round_wins`, `piege_*` à la racine du salon ; `frappe`, `theme` chez le
   joueur) avec leurs règles, fusionnées avec le bloc commun sans pouvoir le modifier. Les règles `/smout` actuelles restent en
   place pendant la transition. À trancher : cette option (recommandée) ou un nouveau protocole (les anciens appareils ne rejoignent
   plus les nouveaux salons : déconseillé).
   À vérifier : les anciens joueurs de SMOUT n'écrivent pas `arrivee` (ajouté par le socle pour le relais de l'hôte) : le socle doit
   continuer à fonctionner sans (repli sur `last_seen`/ordre d'arrivée du salon).
3. **Invitations** : `<jeu>/invitations/<uid>/<code>` (les règles y font déjà référence, aucun code ne l'écrit). À faire dans le socle :
   panneau « Inviter des amis » dans le salon, et « Rejoindre » le salon d'un ami. Le bandeau et le bouton passent par les
   options `amis.bandeau` et `amis.actions` du socle 1.5. Entre-temps SMOUT garde son code d'invitations (rien ne change pour lui).
4. **Écran du salon** : ajouter des emplacements fournis par le jeu : `multi.salon.actions(ctx)` (à côté de « Lancer » : bouton Inviter),
   `multi.salon.reglagesSup` (modes, coopératif, marathon, piège : déjà possibles via `panneau`), `multi.reprise()` (données en plus dans
   « Reprendre » : graine du rush). Spectateur : le socle refuse toute écriture sous `partie` et `donnees` pour un spectateur
   (garde-fou de SMOUT repris), en plus des règles.
5. **Règles** : `modele_jeu.json` + extras du jeu (point 2) ; rien qui change `VERSION_JEU` ; les règles `/smout` ne sont pas
   retirées. Test de compatibilité : les tests multijoueur de SMOUT lancés contre le module avant d'adopter.

**Ordre proposé** : SMOUT 11.7 (branchement), 11.8 (compte) avec le socle 1.5 ; puis socle 1.6 (points 1 à 4) ; puis SMOUT 11.9 (salons)
seulement si les tests multijoueur de SMOUT passent sur le module.
