"""Outils d'administration de la Mémoire du jour (déblocage, correction d'un jour), lancés par Victor depuis GitHub Actions (debloquer-jour.yml,
corriger-jour.yml). Ce module contient la logique ; `python outils/jour_admin.py debloquer|corriger …` est le point d'entrée.
Données touchées : /remomy/jour/<date>/<uid>, /remomy/grilles/<date>/<uid>, /remomy/encours/<uid>, /remomy/series/<uid> (données de RÉMOMY),
l'avancement synchronisé du joueur /socle/comptes/<uid>/remomy (remomy_config : jours, jour_hist, jour_resultat, jour_encours ; le reste du compte,
dont ses statistiques, est gardé tel quel) et son rappel du soir /socle/push/<uid>/joue/remomy. L'appareil du joueur garde aussi ses propres jours :
la correction est datée (remomy_config.jour_corrections) pour l'emporter sur eux à sa prochaine ouverture du jeu.
La clé du compte de service est dans le secret GitHub FIREBASE_SA : jamais dans le dépôt ni dans une conversation.
Usage : FIREBASE_SA='{...}' python outils/jour_admin.py debloquer PSEUDO [--simulation]
        FIREBASE_SA='{...}' python outils/jour_admin.py corriger PSEUDO DATE|aujourd'hui trouvé|abandon|supprimer [--erreurs N] [--temps mm:ss] [--simulation]"""
import datetime, json, os, re, sys, time
from urllib.parse import quote

BASE = "https://smout-multi-default-rtdb.europe-west1.firebasedatabase.app"
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
JOURS_MAX = 1000   # jours terminés gardés (comme Remomy.JOURS_MAX, web/logique.js)


def jour_suivant(d, n=1):
    return (datetime.date.fromisoformat(d) + datetime.timedelta(days=n)).isoformat()


def aujourdhui_paris():
    from zoneinfo import ZoneInfo
    return datetime.datetime.now(ZoneInfo("Europe/Paris")).date().isoformat()


def semaine_de(d):
    """Les 7 dates (lundi → dimanche) de la semaine qui contient d."""
    lundi = jour_suivant(d, -datetime.date.fromisoformat(d).weekday())
    return [jour_suivant(lundi, i) for i in range(7)]


def resoudre_date(texte, auj):
    t = (texte or "").strip().lower().replace("’", "'")
    if t in ("aujourd'hui", "aujourdhui", ""): return auj
    if not DATE.match(t): raise ValueError("Date : AAAA-MM-JJ ou « aujourd'hui ».")
    if t not in semaine_de(auj): raise ValueError("Seuls les jours de la semaine en cours se corrigent.")
    return t


def temps_en_secondes(txt):
    m = re.fullmatch(r"(\d{1,3}):([0-5]\d)", (txt or "").strip())
    if not m: raise ValueError("Temps : mm:ss (ex. 01:23).")
    return int(m.group(1)) * 60 + int(m.group(2))


def statistiques_serie(hist, auj, jours=()):
    """{n: série en cours, j: jours terminés, m: meilleure série} depuis l'historique { date: [erreurs, secondes, 1 si abandon] } et la liste des
    jours terminés (plus longue que l'historique : elle contient aussi les parties d'avant lui)."""
    dates = sorted({d for d, r in hist.items() if not (len(r) > 2 and r[2])} | set(jours))
    s = set(dates); d = auj if auj in s else jour_suivant(auj, -1); n = 0
    while d in s: n += 1; d = jour_suivant(d, -1)
    m = c = 0; prec = None
    for d in dates:
        c = c + 1 if prec and jour_suivant(prec) == d else 1; m = max(m, c); prec = d
    return {"n": n, "j": len(dates), "m": m}, (dates[-1] if dates else None)


def corriger_config(cfg, date, action, erreurs, secondes, auj, maintenant=None):
    """Nouvelle configuration du joueur (remomy_config) après correction du jour `date` : action = trouvé | abandon | supprimer."""
    c = dict(cfg or {}); hist = dict(c.get("jour_hist") or {}); jours = [d for d in (c.get("jours") or []) if d != date]
    if action == "supprimer": hist.pop(date, None)
    elif action == "abandon": hist[date] = [0, 0, 1]
    else: hist[date] = [erreurs, secondes]; jours.append(date)
    c["jours"] = sorted(set(jours))[-JOURS_MAX:]; c["jour_hist"] = dict(sorted(hist.items())[-400:])
    vieux = jour_suivant(auj, -60)   # correction datée (ms) : l'appareil du joueur, qui a sa propre copie du jour, prend celle du compte (web/logique.js)
    c["jour_corrections"] = {**{d: t for d, t in (c.get("jour_corrections") or {}).items() if d >= vieux}, date: int(time.time() * 1000) if maintenant is None else maintenant}
    attente = {d: r for d, r in (c.pop("jour_attente", None) or {}).items() if d != date}   # résultats pas encore envoyés : celui de ce jour ne doit pas revenir
    if attente: c["jour_attente"] = attente
    if date == auj:
        if action == "supprimer": c.pop("jour_resultat", None)
        else: c["jour_resultat"] = {"d": date, "e": 0 if action == "abandon" else erreurs, "t": 0 if action == "abandon" else secondes, **({"ab": True} if action == "abandon" else {})}
        c.pop("jour_encours", None)
    c.pop("jour_deblocage", None)   # ancien repère, jamais lu par le jeu
    return c


class Base:
    """Accès à la base avec le compte de service (jeton OAuth) ; req(méthode, chemin absolu, données)."""
    def __init__(self, cle):
        import requests
        from google.oauth2 import service_account
        from google.auth.transport.requests import Request
        self.requests = requests
        cred = service_account.Credentials.from_service_account_info(json.loads(cle), scopes=["https://www.googleapis.com/auth/firebase.database", "https://www.googleapis.com/auth/userinfo.email"])
        cred.refresh(Request()); self.h = {"Authorization": f"Bearer {cred.token}"}

    def __call__(self, m, chemin, data=None):
        r = self.requests.request(m, BASE + chemin + ".json", headers=self.h, timeout=30, data=None if data is None else json.dumps(data))
        if r.status_code != 200: sys.exit(f"{m} {chemin} : {r.status_code} {r.text[:200]}")
        return r.json()


def trouver_joueur(req, pseudo):
    """uid du joueur de ce pseudo (pseudo réservé, puis profils publics) ; ValueError si aucun ou plusieurs."""
    p = pseudo.strip().upper(); uids = set()
    u = req("GET", f"/socle/pseudos/{quote(p, safe='')}")
    if isinstance(u, str): uids.add(u)
    for k, v in (req("GET", "/socle/profils") or {}).items():
        if isinstance(v, dict) and str(v.get("pseudo", "")).strip().upper() == p: uids.add(k)
    if not uids: raise ValueError("Aucun joueur de ce pseudo : vérifie l'orthographe (le pseudo affiché dans le jeu).")
    if len(uids) > 1: raise ValueError("Plusieurs joueurs portent ce pseudo : rien n'est modifié.")
    return uids.pop()


def lire_avancement(req, uid):
    """Avancement entier du compte { remomy_config, remomy_stats… } ; None s'il n'y en a pas."""
    s = req("GET", f"/socle/comptes/{uid}/remomy")
    if isinstance(s, dict) and s.get("donnees"):
        d = json.loads(s["donnees"])
        if not isinstance(d, dict) or not isinstance(d.get("remomy_config"), dict): raise ValueError("remomy_config absent : données du compte illisibles, rien n'est modifié.")
        return d
    return None


def appliquer(req, uid, date, action, erreurs, secondes, auj, pseudo, simulation=False, journal=print):
    """Corrige (ou supprime, pour débloquer) le jour `date` d'un joueur : serveur + avancement du compte + série. Renvoie le texte du résultat."""
    compte = lire_avancement(req, uid)   # (None : aucun avancement synchronisé, donc pas d'historique → série inchangée)
    quoi = {"trouvé": f"{erreurs} erreur(s), {secondes} s", "abandon": "abandonné", "supprimer": "supprimé (le jour peut être rejoué)"}[action]
    journal(f"{pseudo} : {date} → {quoi}." + ("" if compte is not None else " (aucun avancement synchronisé : seul le serveur est corrigé)"))
    if simulation: return "SIMULATION : rien n'est écrit."
    chemin = f"/remomy/jour/{date}/{uid}"
    if action == "supprimer": req("DELETE", chemin); req("DELETE", f"/remomy/grilles/{date}/{uid}")
    else:
        req("PUT", chemin, {"e": 0 if action == "abandon" else erreurs, "t": 0 if action == "abandon" else secondes, "n": pseudo[:40], **({"a": 1} if action == "abandon" else {})})
        grille = f"/remomy/grilles/{date}/{uid}"
        if action == "abandon": req("DELETE", grille)
        elif isinstance(req("GET", grille), dict): req("PATCH", grille, {"e": erreurs, "t": secondes})   # la grille que voient ses amis
    if date == auj: req("DELETE", f"/remomy/encours/{uid}")
    if compte is not None:
        compte = lire_avancement(req, uid) or compte   # relu juste avant d'écrire : le joueur a pu jouer entre-temps
        nouveau = corriger_config(compte["remomy_config"], date, action, erreurs, secondes, auj)
        stats, dernier = statistiques_serie(nouveau["jour_hist"], auj, nouveau["jours"])
        if stats["j"] and dernier: req("PUT", f"/remomy/series/{uid}", {"n": stats["n"], "d": dernier if stats["n"] else auj, "j": stats["j"], "m": stats["m"]})
        else: req("DELETE", f"/remomy/series/{uid}")
        req("PATCH", f"/socle/comptes/{uid}/remomy", {"donnees": json.dumps({**compte, "remomy_config": nouveau}, ensure_ascii=False), "maj": {".sv": "timestamp"}})
    if date == auj and action != "trouvé": req("DELETE", f"/socle/push/{uid}/joue/remomy")   # plus de « déjà joué » : le rappel du soir peut repartir
    return "Fait : le joueur doit rouvrir le jeu (connecté) pour retrouver son avancement corrigé."


def main(argv, env=os.environ):
    simulation = "--simulation" in argv; a = [x for x in argv if x != "--simulation"]
    cle = env.get("FIREBASE_SA", "").strip()
    if not cle: sys.exit("Secret FIREBASE_SA absent.")
    if not a or a[0] not in ("debloquer", "corriger"): sys.exit(__doc__)
    opts = {}
    for i, x in enumerate(a):
        if x in ("--erreurs", "--temps") and i + 1 < len(a): opts[x] = a[i + 1]
    pos = [x for i, x in enumerate(a) if not x.startswith("--") and not (i and a[i - 1] in ("--erreurs", "--temps"))]
    req = Base(cle); auj = aujourdhui_paris()
    try:
        if a[0] == "debloquer":
            if len(pos) < 2: sys.exit("Usage : debloquer PSEUDO")
            uid = trouver_joueur(req, pos[1])
            print(appliquer(req, uid, auj, "supprimer", 0, 0, auj, pos[1].strip().upper(), simulation))
        else:
            if len(pos) < 4: sys.exit("Usage : corriger PSEUDO DATE trouvé|abandon|supprimer [--erreurs N] [--temps mm:ss]")
            action = {"trouve": "trouvé", "trouvé": "trouvé", "abandon": "abandon", "abandonné": "abandon", "supprimer": "supprimer"}.get(pos[3].lower())
            if not action: sys.exit("Action : trouvé, abandon ou supprimer.")
            date = resoudre_date(pos[2], auj)
            erreurs = int(opts.get("--erreurs", "0")) if action == "trouvé" else 0
            if not 0 <= erreurs <= 500: sys.exit("Erreurs : de 0 à 500.")
            secondes = temps_en_secondes(opts["--temps"]) if action == "trouvé" else 0
            uid = trouver_joueur(req, pos[1])
            print(appliquer(req, uid, date, action, erreurs, secondes, auj, pos[1].strip().upper(), simulation))
    except ValueError as e:
        sys.exit(str(e))


if __name__ == "__main__":
    main(sys.argv[1:])
