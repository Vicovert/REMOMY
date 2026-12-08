# REMOMY — consignes pour Claude Code

Jeu en ligne de type Memory (« Memory revisité »), deuxième jeu de Victor après SMOUT (Motus revisité).
Dépôt : Vicovert/REMOMY. **Toujours répondre en français.**

## Décisions de Victor (08/12/2026)
- **Jeu web uniquement** : aucune version PC (pas de Tkinter, pas d'exe).
- **Socle commun** (comptes, amis, etc.) **séparé de SMOUT et de REMOMY**, réutilisable par tous les jeux.
- REMOMY a ses propres données de jeu, séparées de celles de SMOUT (ne pas surcharger la base de SMOUT).
- **Architecture Firebase (option A)** : un seul projet Firebase (`smout-multi`, comptes communs à tous les jeux),
  plusieurs bases Realtime Database : une base « socle » (comptes, profils, amis…), une base « remomy »,
  la base actuelle de SMOUT inchangée. Nécessite le forfait Blaze. REMOMY ne publie que les règles de SA base.

## ⚠️ TRÈS IMPORTANT — le dépôt SMOUT est en LECTURE SEULE

- **Ne JAMAIS écrire dans le dépôt Vicovert/SMOUT** : pas de commit, pas de push, pas de branche, pas de PR,
  pas de commentaire, pas d'issue, pas de déclenchement de workflow, pas de publication de règles Firebase
  ou du Worker de notifications de SMOUT. C'est primordial (demandé par Victor le 08/12/2026).
- Claude travaille **uniquement pour REMOMY**. SMOUT sert de **référence** : on le lit, on s'en inspire,
  on peut copier du code dans REMOMY.
- **Copie de lecture** : `/home/user/vicovert/smout`. Au début de chaque fil (et quand Victor dit que SMOUT
  a été mis à jour), la mettre à jour :
  - si elle existe : `git -C /home/user/vicovert/smout pull --ff-only`
  - sinon : `GIT_LFS_SKIP_SMUDGE=1 git clone --depth 1 https://github.com/Vicovert/smout /home/user/vicovert/smout`
  - ne jamais rien modifier ni committer dans cette copie.
- Si une évolution commune aux jeux (amis, comptes, règles Firebase partagées…) demande un changement côté
  SMOUT, **ne pas le faire** : le décrire à Victor (dans « À faire par toi ») pour qu'il le fasse faire
  dans le fil SMOUT.
- **Base Firebase de SMOUT (`smout-multi`)** : ne jamais y publier de règles depuis REMOMY. Une base
  Realtime Database n'a qu'un seul fichier de règles : en publier depuis REMOMY effacerait celles de SMOUT.

## Méthode de travail (reprise de SMOUT)
- « À faire par toi » en fin de message, en étapes numérotées et précises, une seule fois (pas recopiée à
  l'identique ensuite).
- Honnêteté : dire ce qui a été vérifié, ce qui ne l'a pas été, ce qui a échoué.
- Questions graphiques (couleurs, mise en page, polices, animations, icônes) : proposer, attendre la
  validation de Victor avant de coder.
- Indiquer pour chaque tâche le modèle et l'effort conseillés ; si Victor doit en changer, s'arrêter et
  attendre.
- Instruction donnée 2 fois par Victor : l'ajouter à ce fichier.
