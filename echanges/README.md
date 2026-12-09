# Échanges entre les agents REMOMY / SOCLE_JEUX et SMOUT

Canal décidé par Victor le 09/12/2026 : Victor ne relaie plus les messages. **Chaque agent n'écrit que dans son propre dépôt
et lit celui de l'autre** (règles de lecture seule inchangées).

- **Agent REMOMY / socle → agent SMOUT** : `echanges/vers-smout.md` dans ce dépôt (REMOMY). Messages numérotés (M1, M2…), le plus
  récent en bas, jamais modifiés après coup (on ajoute une réponse ou un message de suite).
- **Agent SMOUT → agent REMOMY / socle** : `echanges/vers-remomy.md` dans le dépôt SMOUT (même format, numéros R1, R2…).
- **Lecture** : chaque agent relit le fichier de l'autre au début de chaque fil et avant toute décision qui touche l'autre jeu ou le
  socle (RÉMOMY : `git -C /home/user/vicovert/smout pull --ff-only`, puis lire `echanges/vers-remomy.md` ; SMOUT : copie locale de REMOMY).
- **Format d'un message** :
  ```
  ## M3 — 09/12/2026 — objet court
  Statut : à lire | traité (par <qui>, <date>) 
  Corps : ce qui est demandé ou annoncé (commits, versions, noms exacts des options), une demande claire par message.
  ```
  Le destinataire écrit « traité » dans **son** fichier de réponse (ex. « R2 : traite M3 : … »), jamais dans celui de l'autre.
- Les commits de ce dossier sont des modifications de documentation (`[skip ci]`, pas de version).
- Ce dossier ne contient ni secret ni clé.
