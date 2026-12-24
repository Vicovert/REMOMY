#!/bin/bash
# Usage : tests/lancer.sh [logique|web|themes]   (sans argument : tout)
# Le socle vient de $SOCLE_DIR (obligatoire pour les tests des règles et du multijoueur : faux serveur Firebase du socle),
# sinon du commit de socle.lock pour la construction du site (voir outils/construire_site.py).
set -e
cd "$(dirname "$0")/.."
G="${1:-tout}"
CHROME="${CHROME:-/usr/bin/google-chrome}"; export CHROME
if [ "$G" = "tout" ] || [ "$G" = "logique" ]; then
  node --test tests/*.test.js; python3 tests/test_fusion_regles.py; python3 tests/test_jour_admin.py
  python3 outils/regles.py ${SOCLE_DIR:+--socle "$SOCLE_DIR"} --verifier
fi
if [ "$G" = "tout" ] || [ "$G" = "web" ] || [ "$G" = "themes" ]; then
  python3 outils/construire_site.py _site ${SOCLE_DIR:+--socle "$SOCLE_DIR"} >/dev/null
  [ -d tests/node_modules ] || (cd tests && npm install --silent)
  (cd _site && python3 -m http.server 8200 --bind 127.0.0.1 >/dev/null 2>&1 & echo $! > /tmp/remomy_http.pid)
  trap 'kill $(cat /tmp/remomy_http.pid) 2>/dev/null' EXIT
  sleep 1
  if [ "$G" != "themes" ]; then   # deux tests à la fois (chacun a son faux serveur) ; journal affiché d'un bloc à la fin de chaque test ; un seul échec fait échouer le tout
    ls tests/web/*.js | grep -v themes_contraste | xargs -P 2 -I{} bash -c 'l=$(node {} 2>&1); c=$?; echo "$l"; [ $c = 0 ] || { echo "^^^ ÉCHEC {}"; exit 1; }'
  fi
  if [ "$G" = "tout" ] || [ "$G" = "themes" ]; then [ -f tests/web/themes_contraste.js ] && node tests/web/themes_contraste.js; fi
fi
