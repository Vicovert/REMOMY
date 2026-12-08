# Prompt pour l'agent SMOUT — étape 1 de la migration : pseudo, code ami, profil, amis et demandes sur `/socle`

À copier tel quel dans la conversation de l'agent SMOUT (remplace la version précédente, jamais envoyée).

```
Victor lance la première étape de la migration vers la plateforme commune (dépôt Vicovert/SOCLE_JEUX, mis en
place par l'agent RÉMOMY). Cette étape ne concerne QUE le compte public du joueur : pseudo, code ami, profil,
amis et demandes d'amis. Tout le reste de SMOUT ne bouge pas (salons, invitations, classements, mot du jour,
comptes/<uid> (avancement), push, horloge… restent sous /v7). Tu ne modifies pas SOCLE_JEUX (lecture seule pour
toi : tu peux lire son code et ses règles), ni les règles de /socle (publiées par SOCLE_JEUX, déjà en ligne).

CONTEXTE
- Même projet Firebase (smout-multi), même authentification : même e-mail = même uid dans SMOUT et RÉMOMY.
- Dossier commun /socle (règles : SOCLE_JEUX/database.rules.json, à lire en entier avant de coder) :
  socle/pseudos/<PSEUDO> = uid ; socle/codes_amis/<CODE> = uid ; socle/profils/<uid> = { pseudo, code, vu, cree,
  jeu, salon } (aucun autre champ accepté ; jeu = "smout" ou "remomy", minuscules ; salon ≤ 8 caractères) ;
  socle/amis/<uid>/<ami> = true ; socle/amis_demandes/<cible>/<de> = { pseudo, t }.
  Même forme que tes dossiers /v7 actuels, plus le champ « jeu ».
- RÉMOMY utilise déjà /socle depuis sa 1.3. Code de référence côté socle (à lire, il fait déjà tout ça) :
  SOCLE_JEUX/src/compte.js (objets Pseudos et Amis, fonction reprendreSmout) et tests/web/compte.js.
- Problème actuel : un ami ajouté dans RÉMOMY n'apparaît pas dans SMOUT et inversement ; une demande envoyée
  depuis RÉMOMY à un joueur qui n'utilise que SMOUT ne lui arrive jamais. Cette étape le corrige.

À FAIRE DANS web/smout.js (sans rien changer d'autre au jeu ni à l'affichage)
1. FB.req : permettre un chemin absolu (commençant par « / ») pour viser /socle/... au lieu de /v7/...
   (garder le filtre des spectateurs : ces chemins y sont autorisés comme aujourd'hui pour profils, amis…).
2. Remplacer v7 par socle pour : pseudos, codes_amis, profils, amis, amis_demandes, partout où ils sont lus ou
   écrits : objet Amis (assurerProfil, tic, relever, ecouter (flux amis_demandes), ajouter, demander,
   accepter, refuser, retirer, charger), objet Pseudos (libre, reserver), panneauProfil (« Joueur depuis »,
   demandes), ficheJoueur (profil, ami ?, demande envoyée ?), exigerPseudo, ouvrirCompte.
3. Profil : écrire aussi jeu: "smout" avec pseudo, vu et salon (à chaque signe de vie et dans assurerProfil).
4. Pseudos uniques : lire socle/pseudos ET v7/pseudos ; refuser si l'un des deux appartient à un autre uid ;
   réserver sous socle/pseudos (les règles de /socle refusent un pseudo réservé dans /v7 par un autre).
   Même chose pour un nouveau code ami (vérifier qu'il n'existe ni sous socle/codes_amis ni sous v7/codes_amis).
5. Reprise à la première ouverture (comme reprendreSmout du socle) : pour un compte e-mail dont
   socle/profils/<uid> n'existe pas, recopier depuis /v7 : son pseudo (si v7/pseudos/<P> est à lui OU réservé
   par personne), son code ami (v7/profils/<uid>/code), sa date « cree », ses amis (v7/amis/<uid>/*) et ses
   demandes reçues (v7/amis_demandes/<uid>/*). Les règles de /socle autorisent exactement ces copies
   (vérifiées contre /v7). Ne JAMAIS modifier ni supprimer /v7 (retour arrière possible).
6. Liste d'amis : un ami sans profil sous /socle (il n'a pas encore ouvert un jeu à jour) s'affiche avec son
   profil v7/profils/<uid> (pseudo, vu, salon), jamais « ? ».
7. Statut d'un ami : si profils/<uid>/jeu === "remomy" et vu récent → « Joue à RÉMOMY » (pastille verte, pas
   de bouton Rejoindre) ; sinon comme aujourd'hui (salon SMOUT → « Dans un salon · code » + Rejoindre).

À FAIRE DANS database.rules.json (tes clés v7 seulement, publication en fusion comme d'habitude)
8. invitations/$cible/$code (.write) : l'amitié se vérifie maintenant sous /socle :
   root.child('socle/amis/' + $cible + '/' + auth.uid).exists() (garder || l'ancienne condition v7 pendant la
   transition).
9. mdj_grilles/$jour/$uid (.read) : même remplacement pour root.child('v7/amis/' + auth.uid + '/' + $uid)
   (socle OU v7).
10. Ne pas supprimer les règles v7 de pseudos/codes_amis/profils/amis/amis_demandes (anciens appareils non
    mis à jour, retour arrière) ; elles ne servent simplement plus.

À FAIRE AILLEURS
11. Worker de notifications (serveur/notifs/worker.js) : pour les types « ami » et « accepte », lire
    socle/amis_demandes, socle/amis et socle/profils/<de>/pseudo (BASE est aujourd'hui …/v7 : ajouter un accès à
    la racine). Le reste du Worker ne change pas.
12. Outils d'administration (outils/corriger_jour_mdj.py, debloquer_mdj.py, inspecter_compte.py…) : chercher
    un pseudo sous socle/pseudos puis, à défaut, sous v7/pseudos.

TESTS (obligatoires avant de pousser)
13. tests/fb_regles.py : ajouter le dossier /socle avec ses règles (celles de SOCLE_JEUX/database.rules.json ;
    tu peux t'inspirer de SOCLE_JEUX/tests/fb/base.js, une fausse base qui applique n'importe quelles règles).
14. Adapter les tests d'amis, de compte, de fiche joueur et d'invitations ; ajouter :
    - ancien joueur (données seulement sous /v7, pseudo réservé ou non) : pseudo, code, amis et demandes repris,
      /v7 inchangé ;
    - ami qui n'a encore que /v7 : affiché avec son pseudo ;
    - demande envoyée sous /socle (comme le fait RÉMOMY) : reçue et acceptée dans SMOUT, amis des deux côtés ;
    - invitation à un ami devenu ami sous /socle : acceptée par les règles ;
    - pseudo réservé dans /v7 par un autre : refusé.

PROCÉDURE
Version habituelle de SMOUT (captures si quelque chose change à l'écran — normalement rien, validation de Victor,
CI, sauvegarde, fusion, vérification en ligne). Si une règle de /socle te manque ou te gêne, ne la contourne pas :
écris à Victor le besoin exact pour qu'il le transmette à l'agent RÉMOMY.
Étapes suivantes (pas maintenant) : les salons, invitations, classements, statistiques et la mise à jour de
l'appli deviendront des modules du socle, chaque jeu gardant ses données dans son dossier ; un autre prompt
viendra quand ils seront prêts.
```
