# Prompt pour l'agent SMOUT — étape 2 de la migration : SMOUT s'appuie sur le socle (code commun)

À copier tel quel dans la conversation de l'agent SMOUT (fait suite à `smout-passage-socle.md`, SMOUT 11.5 et 11.6).

```
Victor lance l'étape suivante de la plateforme commune (dépôt Vicovert/SOCLE_JEUX, mis en place par l'agent
RÉMOMY). SMOUT 11.5 (compte public sous /socle) et 11.6 (données sous /smout) sont faites : bravo. Cette étape
fait en sorte que SMOUT utilise le CODE du socle au lieu de ses copies. Tu ne modifies pas SOCLE_JEUX (lecture
seule pour toi : si le socle doit changer, tu écris le prompt à Victor, qui le transmet à l'agent RÉMOMY).
Tu ne touches pas à /socle ni à /remomy dans les règles Firebase.

CONTEXTE (état au 08/12/2026)
- SOCLE_JEUX, version 1.4, commit c867a6ec8ab23870eabb2fcc08aa493b0dca65ce (branche main). Il contient :
  thèmes (40, générés depuis SMOUT), composants d'interface (src/dom.js), écrans communs (accueil, réglages,
  thèmes : src/ecrans.js), compte / pseudo / amis (src/compte.js, src/profil.js), salons (src/salons.js,
  objet Socle.Salons), feuille de style (src/socle.css). Lis CLAUDE.md et README.md du socle en premier.
- Le socle ne connaît aucun jeu : un jeu s'enregistre avec
  Socle.demarrer({ id, nom, version, slogan, logo, entrees, reglagesJeu?, statistiques?, multi? }).
  Aucun texte, couleur ou règle propre à un jeu dans le socle ; SMOUT fournit les siens.
- Le site d'un jeu embarque une COPIE du socle à la publication : fichier socle.lock du jeu = commit du socle utilisé
  (voir REMOMY : socle.lock, outils/construire_site.py (fonction trouver_socle), workflows tests.yml et site).
  Un jeu ne change son socle.lock qu'après que le socle est poussé sur main.
- RÉMOMY (Vicovert/REMOMY, lecture seule pour toi, c'est la référence d'un jeu bâti sur le socle) utilise déjà :
  compte, amis, salons, thèmes. Son multijoueur est dans web/multi.js, ses règles dans regles/ et outils/regles.py.
- Pas encore dans le socle (restent à SMOUT pour l'instant) : invitations, classements, fiche joueur,
  statistiques, notifications, mise à jour de l'appli. Ne les migre pas.

OBJECTIF : même SMOUT pour le joueur (aucun changement visible, aucune perte de compte, de salon ou de partie),
mais bâti sur le code commun, étape par étape, une version par étape, tests verts à chaque fois.

À FAIRE, DANS CET ORDRE (une version SMOUT par étape, ne passe à la suivante qu'avec l'accord de Victor)
A. Plan d'abord : lis le socle et web/smout.js, puis écris à Victor (dans ta réponse, sans coder) la liste précise
   de ce qui est équivalent (à remplacer), de ce qui diffère (comportements propres à SMOUT : modes, coopératif,
   marathon, 8 joueurs, spectateurs, demandes d'entrée, invitations…) et de ce qui manquerait au socle. Pour chaque
   manque : un prompt prêt à copier pour l'agent RÉMOMY. Propose l'ordre des versions et attends son feu vert.
B. Version « branchement » (suggestion, à confirmer dans ton plan) : SMOUT embarque le socle (socle.lock + construction
   du site comme REMOMY), sans rien remplacer encore ; vérifier que le site, le service worker et l'appli installable
   fonctionnent, que les clés de stockage local de SMOUT (smout_*) restent lues (le socle utilise socle_config ; une
   migration unique des réglages vers socle_config est à prévoir et à tester, sans jamais perdre de données).
C. Version « compte » : remplacer l'objet Pseudos, l'objet Amis, le profil et les écrans de compte de SMOUT par ceux du
   socle (Socle.Pseudos, Socle.Amis, panneaux de profil), sans changer les données (/socle est déjà la source).
D. Version « salons » : seulement si ton plan A montre que Socle.Salons couvre les salons de SMOUT sans régression.
   Le jeu fournit multi: { reglages, panneau, lancer, partie } ; les données restent sous /smout (le socle écrit sous
   /<id du jeu>/). Les règles du bloc salons de SMOUT viennent du modèle commun du socle (regles/modele_jeu.json,
   outils/regles_jeu.py <jeu>) : compare-les à tes règles actuelles, le protocole des salons peut changer
   (décision de Victor du 09/12/2026 : la compatibilité avec les anciens joueurs et leurs anciennes versions n'est pas à prendre en compte).
   Si ce n'est pas équivalent : ne fais pas cette version, dis-le à Victor.

RÈGLES (les tiennes, inchangées) : branche travail-X.Y, tests CI verts, sauvegarde avant fusion, captures
téléphone et ordinateur validées par Victor avant tout push visible, ETAT.md et feuille de route à jour.
Ne supprime rien dans /v7 (archive). Réponds en français.
```
