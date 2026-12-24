# Leçons apprises

- 24/12/2026 : tous les jeux sont à la même adresse (`vicovert.github.io`) : `caches`, `localStorage` et `sessionStorage` sont communs. Toujours préfixer par `remomy` et ne supprimer que les siens.
- 24/12/2026 : une coupure de réseau n'est pas une réponse : ne jamais conclure « absent », « refusé » ou « zéro » quand le serveur n'a pas répondu (`Socle.FB.req` : `statut` 0). La moitié des bugs de la passe 2.5 venait de là.
- 24/12/2026 : service worker : servir depuis son cache seulement les fichiers de sa propre version (`?v=`), et remplir ce cache avec `cache: "reload"` (GitHub Pages garde les fichiers 10 min dans le navigateur).
- 24/12/2026 : enregistrer un résultat au moment où il est acquis, pas après l'animation de fin : la page peut se fermer entre les deux.
- 24/12/2026 : dans un test, `setOfflineMode` ne coupe pas le réseau du service worker : arrêter le serveur du test.
- `socle.lock` est un JSON `{"commit": "<sha>", "version": "X.Y"}` (lu par les workflows et construire_site.py) : ne jamais l'écraser avec un simple `git rev-parse HEAD` (le CI prenait alors silencieusement le socle `main` à la place du commit verrouillé). Après un changement du socle, régénérer aussi `database.rules.json` (`SOCLE_DIR=… python3 outils/regles.py`).
- 08/12/2026 : en multijoueur, ne jamais faire passer le tour dès qu'un joueur disparaît de la liste : un rechargement de page le retire un instant (pagehide) ; laisser un délai (5 s) avant de le juger absent.
- 08/12/2026 : dans p.evaluate de puppeteer, une fonction ne garde pas les variables extérieures (closure non transmise) : passer les valeurs en argument ou écrire des fonctions avec des littéraux.
- 08/12/2026 : textes et intitulés repris de SMOUT tels quels (ex. « Salons publics ou entre amis ») : ne pas en inventer.
- 08/12/2026 : un site ouvert en local sans faux serveur ne doit jamais joindre le vrai Firebase (le socle se met hors ligne sur 127.0.0.1/localhost et avec ?test=1) ; un test de contraste a pu créer quelques comptes anonymes réels avant cette garde.
- 08/12/2026 : une commande enchaînée avec « | tail » garde le code de sortie de tail : vérifier le résultat d'un test AVANT de committer ou pousser.
- 08/12/2026 : ne JAMAIS pousser, même sur la branche de travail, avant d'avoir envoyé les captures (téléphone + ordinateur) et reçu la validation de Victor ; chaque changement visuel est reproposé tant qu'il n'est pas validé (B1, B2, B3). Le « CI avant validation » du plan ne prime pas sur cette règle.
Une ligne par leçon, la plus récente en haut (règle F4 de `CLAUDE.md`).

- 08/12/2026 : sans forfait Blaze, une seule base Firebase par projet : chaque dépôt doit publier ses règles en fusion (sinon il efface celles des autres jeux).
