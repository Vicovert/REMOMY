# Prompt pour l'agent SMOUT : passer pseudo, code ami, profil, amis et demandes sur `/socle`

À copier tel quel dans la conversation de l'agent SMOUT.

```
Victor a décidé (08/12/2026) que le compte, le pseudo et les amis sont communs à tous ses jeux. Ils sont
maintenant rangés dans le dossier racine /socle de la base smout-multi (même projet Firebase, même
authentification : même e-mail = même uid). Les règles de /socle sont publiées par le dépôt Vicovert/SOCLE_JEUX
(fichier database.rules.json, à lire pour le détail) ; elles sont déjà en ligne. RÉMOMY les utilise depuis sa 1.3.

Ce qu'il faut faire dans SMOUT (web/smout.js), sans rien changer d'autre au jeu :
1. Lire et écrire sous /socle au lieu de /v7 pour : pseudos, codes_amis, profils, amis, amis_demandes.
   Même forme de données qu'aujourd'hui sous /v7. Différences :
   - profils/<uid> accepte en plus « jeu » (id du jeu ouvert, ici "smout") ; « salon » (8 caractères max).
     Écrire jeu: "smout" à chaque signe de vie (avec vu et salon).
   - invitations, comptes, classements, horloge, push… restent sous /v7 pour l'instant (non concernés).
2. Reprise à la première connexion (comme le fait le socle) : si /socle/profils/<uid> n'existe pas, recopier
   depuis /v7 son pseudo (pseudos/<P> si à lui), son code ami (codes_amis), ses amis (amis/<uid>/*) et ses
   demandes reçues (amis_demandes/<uid>/*). Les règles de /socle l'autorisent seulement si la donnée existe
   bien sous /v7 pour ce joueur. Ne jamais supprimer ni modifier /v7 (retour arrière possible).
3. Un pseudo ou un code ami réservé dans /v7 par un autre joueur est refusé par les règles de /socle : garder
   le message « Ce pseudo est déjà pris. ».
4. Statut d'un ami : « Joue à RÉMOMY » si profils/<uid>/jeu === "remomy" et vu récent ; sinon comme aujourd'hui.
5. Tests : adapter tests/fb_regles.py (dossier socle avec les règles de SOCLE_JEUX) et les tests d'amis et de
   compte ; ajouter un parcours « ancien joueur repris de /v7 » et « ami ajouté depuis RÉMOMY visible dans SMOUT ».
6. Ne pas publier de règles pour /socle (c'est SOCLE_JEUX qui le fait) ; SMOUT ne publie que lobbies, v5, v7.
   Si une règle de /socle manque ou gêne, l'écrire à Victor pour qu'il la transmette à la conversation RÉMOMY/socle.

Procédure habituelle de SMOUT (version, captures, validation de Victor, CI, sauvegarde, fusion).
```
