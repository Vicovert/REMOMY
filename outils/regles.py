#!/usr/bin/env python3
"""Écrit database.rules.json (clé remomy seulement) : modèle commun du socle (salons…) au commit de socle.lock,
complété par les règles de la partie de RÉMOMY (regles/partie.json) et celles de ses données hors salons (regles/racine.json : défi du jour).
Usage : python3 outils/regles.py [--socle <dossier>] [--verifier]   (--verifier : échoue si le fichier n'est pas à jour)"""
import os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def generer(socle):
    r = subprocess.run([sys.executable, os.path.join(socle, "outils", "regles_jeu.py"), "remomy", "--partie", os.path.join(RACINE, "regles", "partie.json"), "--racine", os.path.join(RACINE, "regles", "racine.json")],
                       check=True, capture_output=True, text=True)
    return r.stdout


def main():
    a = sys.argv[1:]
    from construire_site import trouver_socle
    socle = trouver_socle(a[a.index("--socle") + 1] if "--socle" in a else None)
    texte, f = generer(socle), os.path.join(RACINE, "database.rules.json")
    if "--verifier" in a:
        if not os.path.exists(f) or open(f, encoding="utf-8").read() != texte: sys.exit("database.rules.json n'est pas à jour : lance python3 outils/regles.py")
        print("database.rules.json à jour"); return
    open(f, "w", encoding="utf-8").write(texte); print("database.rules.json écrit")


if __name__ == "__main__":
    main()
