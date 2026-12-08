# Phase 2 — comptes, pseudos et amis communs à tous les jeux (voie B)

Décisions de Victor (08/12/2026) :
- **Comme SMOUT** : sans compte, un joueur anonyme par appareil ; « Créer un compte » (e-mail + mot de passe)
  rattache ce joueur à l'e-mail (même identifiant) ; amis par code ami, demande puis acceptation.
- **Voie B, « vraie transformation »** : pseudo, code ami, profil, amis, demandes et invitations quittent le
  dossier de SMOUT (`/v7`) pour le socle (`/socle`). Même compte, mêmes amis dans tous les jeux.
- Ce canal fait le socle et RÉMOMY. SMOUT reste en lecture seule : son passage au socle est fait par
  l'agent SMOUT, avec un prompt rédigé ici quand le socle est prêt.
- Statistiques et réglages liés au compte, comme SMOUT (synchronisés).
- Aucun nouveau bug : chaque étape est testée contre les vraies règles, SMOUT n'est jamais cassé (il garde
  `/v7` tant que son agent ne l'a pas basculé).

## Données sous `/socle` (même forme que `/v7`, pour un passage de SMOUT sans surprise)
- `pseudos/$P` = uid ; `codes_amis/$C` = uid (6 caractères A-Z, 2-9).
- `profils/$uid` = { pseudo, code, vu, cree, jeu, salon } (`jeu` : id du jeu ouvert, pour « joue à RÉMOMY »).
- `amis/$uid/$ami` = true ; `amis_demandes/$cible/$de` = { pseudo, t }.
- `invitations/$cible/$jeu_$code` = { de, pseudo, t, jeu, salon } (règles complétées en phase 3).
- `comptes/$uid/$jeu` = { maj, donnees } (avancement d'un jeu, lisible par son seul propriétaire).
- `horloge/$uid` (heure du serveur).

## Reprise des données de SMOUT (lecture seule de `/v7`, jamais d'écriture)
- **À la connexion** (paresseuse) : si `/socle/profils/<uid>` n'existe pas, le socle lit `/v7/profils/<uid>`,
  `/v7/amis/<uid>` et `/v7/amis_demandes/<uid>` et les recopie sous `/socle` (son pseudo, son code, ses amis).
- Tant que SMOUT n'est pas basculé, un pseudo ou un code ami pris dans `/v7` par un autre joueur est refusé
  (les règles de `/socle` le vérifient) : pas de doublon à la fusion.
- **Au basculement de SMOUT** : workflow de SOCLE_JEUX (secret `FIREBASE_SA`) qui recopie en une fois les
  joueurs de `/v7` pas encore repris, puis l'agent SMOUT publie la version qui lit `/socle`.

## Étapes (une version par étape, captures avant chaque push visible)
1. **Socle — banc d'essai** : faux serveur Firebase en Node qui applique *n'importe quelles* règles
   (évaluateur générique des expressions `.read/.write/.validate`), faux service de connexion (anonyme,
   e-mail, mot de passe oublié, renouvellement) repris de SMOUT `tests/fb_regles.py`.
2. **Socle — règles `/socle`** (`database.rules.json`, clé `socle` seule), tests des règles, workflow de
   publication en fusion (repris de SMOUT `outils/publier_regles.py`), secret `FIREBASE_SA` à ajouter par Victor.
3. **Socle — client** : `Socle.FB` (REST, jeton, horloge), `Socle.Compte` (anonyme, créer, connecter,
   mot de passe oublié, déconnecter, synchronisation par jeu), `Socle.Pseudos`, `Socle.Amis` (code, demandes,
   accepter, refuser, retirer, présence, flux), reprise de `/v7`.
4. **Socle — écrans identiques à SMOUT** : avatar sur l'accueil, panneau Amis/Profil, fenêtre « Mon compte »,
   choix du pseudo obligatoire, bandeau des demandes. Captures téléphone et ordinateur à valider.
5. **RÉMOMY** : branchement (id du jeu, présence, synchro des stats et réglages sous `comptes/<uid>/remomy`).
6. **Prompt pour l'agent SMOUT** : remplacer `v7/{pseudos,codes_amis,profils,amis,amis_demandes,invitations,
   comptes}` par `/socle`, migration en une fois, puis plus tard adoption complète du socle.

## Ce que Victor doit faire
- Ajouter le secret `FIREBASE_SA` (même clé que SMOUT) dans SOCLE_JEUX : Settings → Secrets and variables →
  Actions → New repository secret.
