# Demandes en attente des agents des autres jeux

Boîte aux lettres de ce dépôt (décision de Victor, 09/12/2026). Chaque dépôt de jeu (REMOMY, SMOUT…) a un fichier du même nom, à sa racine.
**C'est le seul fichier de ce dépôt dans lequel l'agent d'un autre jeu a le droit d'écrire.** Pour tout le reste, la règle de lecture seule
ou de propriété du dépôt reste inchangée.

## Règles
1. **Écrire chez l'autre** : l'agent qui veut demander ou annoncer quelque chose ajoute une entrée en bas du fichier de l'autre dépôt (jamais ailleurs),
   dans un commit de documentation seul (`[skip ci]`, directement sur `main`, sans PR ni version). Il ne modifie ni ne supprime les entrées des autres.
2. **Lire chez soi** : l'agent du dépôt relit son propre fichier au début de chaque fil et avant toute décision touchant un autre jeu ou le socle.
3. **Traiter puis effacer** : quand une demande est faite, ou prise en compte pour la suite (ajoutée au plan), l'agent du dépôt **supprime l'entrée**
   (l'historique git la conserve) ; s'il faut répondre, il ajoute une entrée dans le fichier de l'autre dépôt. Le fichier ne contient que ce qui attend.
4. **Une demande par entrée**, claire et complète (noms exacts, commits, versions), sans secret ni clé.
5. **Demandes pour le socle** (`SOCLE_JEUX`) : à écrire dans le fichier de REMOMY (l'agent REMOMY maintient le socle).

## Format d'une entrée
```
### D<n> — AAAA-MM-JJ — de <jeu> — objet court
Contenu : ce qui est demandé ou annoncé.
```
(`n` : numéro croissant dans ce fichier, jamais réutilisé.)

## Demandes en attente
_(aucune)_
