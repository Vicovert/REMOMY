#!/usr/bin/env python3
"""Construit le site de REMOMY : python3 outils/construire_site.py <sortie> [--socle <dossier>]
Copie web/, construit le socle dans <sortie>/socle/, écrit version.json et ajoute ?v=<version> aux liens de index.html.
Le socle vient de --socle, sinon de $SOCLE_DIR, sinon d'un clone de Vicovert/SOCLE_JEUX au commit de socle.lock."""
import json, os, re, shutil, subprocess, sys, tempfile

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def trouver_socle(arg):
    d = arg or os.environ.get("SOCLE_DIR")
    if d:
        return os.path.abspath(d)
    verrou = json.load(open(os.path.join(RACINE, "socle.lock"), encoding="utf-8"))
    d = tempfile.mkdtemp(prefix="socle_jeux_")
    subprocess.run(["git", "init", "-q", d], check=True)
    subprocess.run(["git", "-C", d, "fetch", "-q", "--depth", "1", "https://github.com/Vicovert/SOCLE_JEUX", verrou["commit"]], check=True)
    subprocess.run(["git", "-C", d, "checkout", "-q", "FETCH_HEAD"], check=True)
    return d

def main():
    a = sys.argv[1:]
    if not a:
        sys.exit(__doc__)
    sortie = os.path.abspath(a[0])
    socle = trouver_socle(a[a.index("--socle") + 1] if "--socle" in a else None)
    version = open(os.path.join(RACINE, "VERSION"), encoding="utf-8").read().strip()
    shutil.rmtree(sortie, ignore_errors=True)
    shutil.copytree(os.path.join(RACINE, "web"), sortie)
    subprocess.run([sys.executable, os.path.join(socle, "outils", "construire.py"), os.path.join(sortie, "socle")], check=True, stdout=subprocess.DEVNULL)
    json.dump({"version": version}, open(os.path.join(sortie, "version.json"), "w", encoding="utf-8"))
    p = os.path.join(sortie, "index.html")
    html = open(p, encoding="utf-8").read()
    html = re.sub(r'((?:src|href)="(?!https?:|data:)[^"?]+\.(?:js|css))"', lambda m: m.group(1) + "?v=" + version + '"', html)
    open(p, "w", encoding="utf-8").write(html)
    print("site construit dans", sortie, "(version " + version + ")")

main()
