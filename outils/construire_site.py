#!/usr/bin/env python3
"""Construit le site de REMOMY : python3 outils/construire_site.py <sortie> [--socle <dossier>]
Copie web/, construit le socle dans <sortie>/socle/, écrit version.json et ajoute ?v=<version> aux liens de index.html.
Le socle vient de --socle, sinon de $SOCLE_DIR, sinon d'un clone de Vicovert/SOCLE_JEUX au commit de socle.lock."""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile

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

SW = """// Généré par outils/construire_site.py : met le jeu en cache pour qu'il s'ouvre sans connexion (appli installable).
const CACHE = "__CACHE__", VERSION = "__VERSION__";
const FICHIERS = __FICHIERS__;
importScripts("socle/sw_notifs.js?v=" + VERSION);  // notifications du socle (affichage, notification touchée)
// cache « reload » : fichiers pris sur le site, jamais dans le cache du navigateur (10 min sur GitHub Pages : il rendrait ceux de la version d'avant)
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
// seulement les anciens caches de RÉMOMY : SMOUT est à la même adresse, ses fichiers hors ligne sont dans la même liste
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("remomy-") && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.endsWith("/version.json")) return;  // le numéro de version : toujours en ligne
  // pages : réseau d'abord (dernière version), cache si hors connexion ; fichiers : cache d'abord, sauf ceux d'une autre version (?v=…), demandés par
  // une page plus récente que ce cache : ils viennent du site, sinon la nouvelle page tournerait avec l'ancien code
  const v = u.searchParams.get("v"), garde = (q = e.request) => caches.match(q, { ignoreSearch: true, cacheName: CACHE });
  e.respondWith(e.request.mode === "navigate" ? fetch(u.href, { cache: "no-cache" }).catch(() => garde("./"))
    : v && v !== VERSION ? fetch(e.request).catch(() => garde()) : garde().then(r => r || fetch(e.request)));
});
"""

def ecrire_sw(sortie, version):
    fichiers, empreinte = [], hashlib.sha256()
    for d, _, fs in sorted(os.walk(sortie)):
        for f in sorted(fs):
            chemin = os.path.relpath(os.path.join(d, f), sortie).replace(os.sep, "/")
            if chemin in ("sw.js", "version.json") or chemin.endswith(".txt"):
                continue
            fichiers.append(chemin); empreinte.update(chemin.encode()); empreinte.update(open(os.path.join(d, f), "rb").read())
    cache = f"remomy-{version}-{empreinte.hexdigest()[:10]}"
    liste = ["./"] + [x for x in fichiers if x != "index.html"]
    open(os.path.join(sortie, "sw.js"), "w", encoding="utf-8").write(SW.replace("__CACHE__", cache).replace("__VERSION__", version).replace("__FICHIERS__", json.dumps(liste)))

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
    html = html.replace("__VERSION__", version)
    open(p, "w", encoding="utf-8").write(html)
    # version du code chargé : comparée à celle de la page (index.html) quand un nouveau service worker prend le relais
    open(os.path.join(sortie, "remomy.js"), "a", encoding="utf-8").write(f'\nwindow.CODE_APP = "{version}";\n')
    ecrire_sw(sortie, version)
    print("site construit dans", sortie, "(version " + version + ")")

if __name__ == "__main__":
    main()
