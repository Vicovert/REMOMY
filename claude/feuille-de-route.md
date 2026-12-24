# REMOMY — feuille de route

Une entrée par version, la plus récente en haut (règle F2 de `CLAUDE.md`).

## 2.6 — 24/12/2026
- **Mémoire du jour : plus de vérification de la connexion avant de montrer une carte** (décision de Victor, remplace l'anti-triche de la 1.20) : la couleur s'affiche dès l'appui, en ligne comme hors ligne, et la mémorisation n'attend plus le serveur. Même comportement que SMOUT 11.26.
- L'avancement est gardé sur l'appareil à chaque carte (`remomy_jour_config`, hors du compte) et envoyé au serveur en arrière-plan : rouvrir la page ne remontre pas les cartes et n'efface aucune erreur. À la reprise, l'état de l'appareil l'emporte seulement s'il continue celui du serveur (`Remomy.partieEnCours`).
- Ouvrir la partie du jour demande toujours une connexion (savoir si elle a déjà été jouée ou continuée ailleurs).

## 2.5 — 24/12/2026
Passe globale des bugs de RÉMOMY et du socle (demandée par Victor) : chaque défaut a été reproduit par un test, puis corrigé. Socle 1.21.
- **Mémoire du jour** :
  - résultat jamais perdu : page fermée au dernier coup, coupure de réseau, partie de la veille restée hors ligne (`jour_attente`, renvoyé tout seul) ;
  - deux appareils : un seul a la main (règle `/remomy/encours` : on la prend en citant l'état précédent) ; l'autre s'arrête et le dit ; résultat et grille repris partout ;
  - mémorisation : chaque étape est accordée par le serveur (couper le réseau puis rouvrir la page ne permet plus de revoir les cartes) ; partie reprise : le chrono repart aussitôt (comme SMOUT) ;
  - minuit : l'accueil passe à la nouvelle grille ; double appui sur la carte ; parties très longues (plus de 150 cartes retournées) ; statistiques et série sur tous les jours ;
  - fiche joueur et classement sans réseau : « Hors ligne » ou un message, plus de zéros ni de « ? ».
- **Multijoueur** : l'hôte relance pendant une mise en veille → on rejoint la bonne partie ; deux cartes touchées vite ne se perdent plus ; coupure pendant son tour : message, puis la carte se retourne au retour du réseau ; plus de « Déconnecté » ni de « ? » au début ; un joueur parti garde son nom ; la bulle du chat ne cache plus la dernière carte sur les petits téléphones.
- **Mise à jour de l'appli** : la nouvelle page ne tourne plus avec l'ancien code (service worker) ; plus de rechargement pendant qu'on s'en sert ; proposition refaite au retour à l'accueil ; hors connexion, version toujours entière ; les fichiers hors ligne de SMOUT (même adresse) ne sont plus effacés, et RÉMOMY s'ouvre hors connexion juste après « Mettre à jour » (défauts signalés par l'agent SMOUT).
- Partie solo ou multijoueur comptée dès la dernière série trouvée ; rechargement : retour aussi sur Réglages et Thèmes ; deux appareils d'un même compte : leurs avancements sont réunis.
- Outils « Débloquer » / « Corriger un jour » : ils effaçaient toutes les statistiques du joueur (ne pas s'en servir avec une version d'avant la 2.5).
- Tests : `tests/robots.js` (outils communs), `jour_fiable.js`, `multi_fiable.js`, `maj.js`.

## 2.4 — 20/12/2026
- Fenêtre « Activer les notifications ? » retirée de l'accueil (demande de Victor : elle revenait malgré « Ne plus me demander ») ; les notifications restent activables dans Réglages. Socle 1.20.

## 2.3 — 19/12/2026
- **Mémoire du jour : carte réactive** : au toucher la carte se soulève tout de suite (de profil) et montre sa couleur dès que le serveur a donné son accord (anti-triche conservé : rien n'est visible avant) ; hors connexion elle retombe.
- **Statistiques : ouvrir le résumé d'une partie ne remonte plus en haut de la page** (socle 1.19 : page figée sur `body` et non sur `html`, qui faisait perdre la position de défilement ; même défaut dans SMOUT).
- Socle 1.19.

## 2.2 — 17/12/2026
- Reprises de SMOUT oubliées (demandé par Victor) :
  - **classement de la semaine sans clignotement** (SMOUT 11.3/11.15) : dessiné tout de suite depuis la copie gardée sur l'appareil (`remomy_cl_<jour>`), remplacé seulement si les données en ligne ont changé, jamais vidé hors ligne ; cadre de 5 lignes posé dès l'affichage ;
  - **classement remis à jour** au retour sur le jeu après plus de 15 s (SMOUT 11.15) ;
  - **rechargement (F5, tirer vers le bas)** : retour sur la page où l'on était (menu Solo, Paramètres, statistiques, Mémoire du jour, salon par « Reprendre »), sans flash de l'accueil (SMOUT 11.18) ;
  - **ressenti d'appli** : plus de rebond de la page ni de page entraînée au bout d'une liste (SMOUT 11.21).
  - **multijoueur** : sous le nom d'un joueur, « A quitté la page » (sans nouvelles depuis 12 s : verrouillage, autre appli) puis « Déconnecté » (25 s) (SMOUT 11.12). Pas repris : délai de 1 min 30 de SMOUT (RÉMOMY saute le tour d'un absent après 25 s, c'est voulu) et « un seul appareil par compte » (déjà dans le socle).
- Nouveau test `tests/web/rechargement.js`.

## 2.1 — 17/12/2026
- **Chat de salon** (socle 1.18) activé : panneau à droite sur ordinateur, bouton 💬 + tiroir + bulle sur téléphone, dans le salon, la partie et les résultats.

## 2.0 — 17/12/2026
- **Stats « Mémoire du jour »** : groupe dédié (parties, meilleure série, série en cours, erreurs en moyenne, jours sans erreur, meilleur temps, temps moyen) ; le total des parties détaille Solo · Multijoueur · Mémoire du jour.
- **Fiche joueur** (touche une ligne du classement, un ami ou son propre en-tête) : série, 🏆 podiums de la semaine (coupes or/argent/bronze), statistiques du jour.
- **Grille d'un ami** : la grille du jour d'un ami se voit une fois qu'on a joué la sienne (`/remomy/grilles/<jour>/<uid>`, lisible par le joueur ou un ami ayant lui-même joué ce jour-là).
- **Outils d'administration** (workflows « Débloquer la Mémoire du jour » et « Corriger un jour de la Mémoire du jour », `outils/jour_admin.py`, secret `FIREBASE_SA`, mode simulation par défaut) : testés hors ligne sur une fausse base, jamais sur la vraie.
- Socle 1.18 (chat de salon, fiche depuis l'en-tête, classement ouvrable, `9947ead`). Règles `/remomy` : `series/<uid>` accepte `j` et `m`, nouveau `grilles/`.

## 1.20 — 16/12/2026
- Carte « Mémoire du jour » en bleu clair comme le mot du jour de SMOUT.
- Mémoire du jour, fiabilité (demandée par Victor après comparaison avec le mot du jour de SMOUT) :
  - deux cartes montrées en même temps ne sont jamais de la même couleur ;
  - quitter ou recharger : la partie est reprise là où elle en était (cartes retournées, erreurs, temps ; mémorisation non rejouée), « Abandonner » encadré avec confirmation sous la grille ;
  - anti-triche : une carte ne se retourne qu'après l'accord du serveur (hors connexion : message, rien ne se retourne) ;
  - résultat non envoyé (réseau coupé à la fin) gardé puis renvoyé au retour du réseau ; minuit : compte à rebours de la carte et nouveau jour sur l'accueil ;
  - deux appareils ou onglets : la partie reprise ailleurs arrête la première (`/remomy/encours/<uid>`) ;
  - bouton « Partager » retiré (comme SMOUT 11.22).

## 1.19 — 16/12/2026
- **Mémoire du jour** (carte sous Solo et Multijoueur) : même grille Duo 4×4 pour tous (tirée de la date), cartes montrées une à une (2 au plus, 1,2 s chacune), puis on retrouve les paires ; score = erreurs puis temps ; une partie par jour, avec un compte ; quitter ou recharger en cours = abandon (aucune erreur ajoutée, jour non compté dans la série) ; partage sans révéler la grille, rappel par notification. Pas de page dédiée : résultat dans la carte et une fenêtre.
- **Classement de la semaine sur l'accueil**, façon SMOUT : 1) jours terminés (la série), 2) erreurs moyennes, 3) temps moyen ; pastilles 🔥 série et 🏆 semaines gagnées, colonne et bloc « Semaine dernière », flamme sur l'avatar. Données : `/remomy/jour`, `/remomy/series`, `/remomy/podiums`.
- Socle 1.17 : bouton « Inviter » de retour après 15 s, tiroirs fermés en touchant à côté (demande de SMOUT), `Socle.Jour`, `Socle.classement`, `regles_jeu --racine`.

## 1.18 — 15/12/2026
- Socle 1.16 : la courbe « Évolution de la mémoire » montre une partie par point, à tous les zooms (plus de moyenne par jour ni par semaine).

## 1.17 — 15/12/2026
- Socle 1.15 : un seul appareil (ou onglet) par compte dans un salon ; le premier sort avec un message quand le même compte reprend sa place ailleurs.

## 1.16 — 15/12/2026
- Socle 1.14 : vraies notifications (demande d'ami, ami accepté, invitation dans un salon), même appli fermée ; page Réglages (roue de l'accueil) avec la section Notifications comme SMOUT ; serveur commun « socle-notifs ».
- Icône de notification Android (`web/icones/badge-96.png`), service worker qui charge `socle/sw_notifs.js`.

## 1.15 — 11/12/2026
- « Cartes identiques » devient « Mode » ; la dernière grille choisie est retenue pour chaque mode (Duo/Trio/Quatro), en solo et en multi.
- Sous-titres du menu : Solo « Seul face à ta mémoire », Jouer « Toutes les paires, sans une erreur ».
- Nouveaux compteurs : « Erreurs » (tours ratés), « Mauvaise mémoire » (raté alors que la bonne carte avait déjà été vue) et « Coups de chance » (série trouvée sans avoir vu toutes ses cartes). Parties marquées `v:2`.
- Statistiques complètes (par format : mauvaise mémoire et coups de chance par partie, meilleure série), courbe d'évolution sur tout l'historique (socle 1.13 : jours glissants 1 j / 7 j / 30 j / 90 j / 1 an / Tout), résumé d'une partie au clic (comme SMOUT) avec flèche.

## 1.14 — 10/12/2026
- Réglages « cartes identiques » renommés Duo / Trio / Quatro (solo et salon).
- Statistiques sur le module du socle (1.12) : total, solo par format (parties, meilleur temps, temps moyen, tentatives, ratio d'erreurs), multijoueur (parties, victoires, podiums, comptées une fois par partie), 10 dernières parties.

## 1.13 — 10/12/2026
- Socle 1.11 : écran de résultats comme SMOUT (barre du haut, titre « X remporte la partie », podium 1er/2ème/3ème, tableau des points, Rejouer / Retour à l'accueil) ; bouton « Lobby » de l'hôte en partie et sur l'écran de fin ; bouton « Quitter » en rouge.

## 1.12 — 10/12/2026
- Socle 1.10 : options de salon pour les jeux (règles joueur/réglages, titre des réglages, texte du bouton de lancement, demandes pour regarder) ; réglages d'une partie précédente limités aux clés du jeu. Pas de changement visible.

## 1.11 — 09/12/2026
- Socle 1.9 : thème de chaque joueur en anneau de couleur autour de sa place dans le salon ; barre du haut du téléphone sur 2 lignes maximum, comme SMOUT.
- Règles Firebase `/remomy` : `players/$uid/theme` (publié en fusion par le workflow).

## 1.10 — 09/12/2026
- Socle 1.7 : « Inviter des amis » comme SMOUT (bouton + tiroir à droite), section Invitations et boutons Rejoindre/Inviter dans le panneau Amis, puce pseudo sur l'écran Multijoueur.
- Accueil : phrase « Retrouvez les paires. » ; carte « Jouer » avec sous-titre ; aperçu et pastilles des thèmes propres à RÉMOMY ; roue Réglages retirée (page vide).

## 1.9 — 09/12/2026
- Socle 1.6 : « Inviter des amis » dans le salon, bandeau d'invitation, « Rejoindre » le salon d'un ami ; un spectateur ne peut rien écrire sous `partie` ni `donnees`.
- Règles Firebase `/remomy` : bloc `invitations` ajouté (publié en fusion par le workflow).

## 1.8 — en ligne (08/12/2026)
- Multijoueur : plus d'animation de début ; « Temps par joueur » réglable par l'hôte (10, 15, 30 ou 60 s, 15 s par défaut).

## 1.7 — en ligne (08/12/2026)
- Multijoueur : salons du socle 1.4 (créer, rejoindre par code ou liste, mot de passe, spectateurs, relais de l'hôte, reprise).
- Réglages du salon = réglages du solo (repris du solo de l'hôte, qui suit les changements faits dans le salon).
- Partie chacun son tour : même tirage pour tous, série trouvée = 1 point et on rejoue, raté = au suivant, 15 s par tour,
  joueur parti sauté ; résultats avec classement et « Rejouer dans ce salon ».
- Règles Firebase `/remomy` (journal des coups écrit une seule fois), publiées en fusion par le workflow « Règles Firebase ».

## 1.1 — en ligne (08/12/2026)
- Appli installable : manifeste, icônes (option B : cartes avec un R), service worker, ouverture hors connexion.
- Fenêtre « Mise à jour » sur l'accueil quand une version plus récente est en ligne.

## 1.0 — en ligne (08/12/2026)
- Socle visuel commun (`SOCLE_JEUX`) : thèmes, menus, composants repris de SMOUT.
- Solo : grille de couleurs, 2/3/4 cartes identiques, animation de début (désactivable), chronomètre,
  résultats et statistiques locales.
- Duo / Trio / Quatro (2, 3 ou 4 cartes identiques), grilles de 3×4 à 6×8, taille de la grille réglable en jeu.

## Plus tard
- 2.x : socle en ligne (compte, amis, profil, présence).
- 3.x : multijoueur (premier mode : chacun son tour, le joueur qui trouve rejoue).

## 1.2 — 08/12/2026
- Nom RÉMOMY (avec accent) ; textes « Le Memory revisité », « À votre rythme », « Retrouvez toutes les paires » retirés.
- Thème retiré des Réglages, propre à chaque jeu (socle `6f1f5a8`) ; texte non sélectionnable sur toutes les pages.

## 1.3 — 08/12/2026
- Compte (e-mail + mot de passe), pseudo unique, amis par code ami (demande puis acceptation), comme SMOUT, dans le socle 1.1.
- Données sous `/socle` ; reprise du pseudo, du code ami, des amis et demandes de SMOUT (`/v7`, lecture seule) à la première connexion.
- Statistiques et réglages de RÉMOMY synchronisés avec le compte.

## 1.4 — 08/12/2026
- Amis qui ne jouent qu'à SMOUT affichés avec leur pseudo SMOUT ; pseudo SMOUT non réservé repris (socle 1.2).

## 1.5 — 08/12/2026
- « À votre rythme » de retour dans le menu Solo.

## 1.6 — 08/12/2026
- Ajout d'un ami par son ancien code de SMOUT (socle 1.3).
