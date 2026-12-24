"""Outils d'administration de la Mémoire du jour : logique pure et exécution sur une base simulée (aucun accès réseau)."""
import json, os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "outils"))
import jour_admin as J

AUJ = "2026-12-17"   # jeudi


class FausseBase:
    def __init__(self, d): self.d = d; self.appels = []
    def __call__(self, m, chemin, data=None):
        self.appels.append((m, chemin)); cles = [k for k in chemin.split("/") if k]
        if m == "GET":
            x = self.d
            for k in cles:
                if not isinstance(x, dict) or k not in x: return None
                x = x[k]
            return x
        x = self.d
        for k in cles[:-1]: x = x.setdefault(k, {})
        if m == "DELETE": x.pop(cles[-1], None)
        elif m == "PUT": x[cles[-1]] = data
        elif m == "PATCH": x.setdefault(cles[-1], {}).update(data)
        return None


def base(cfg):
    return FausseBase({"socle": {"pseudos": {"LEA": "u1"}, "profils": {"u1": {"pseudo": "Lea"}},
                                 "comptes": {"u1": {"remomy": {"maj": 1, "donnees": json.dumps({"remomy_config": cfg})}}}},
                       "remomy": {"jour": {AUJ: {"u1": {"e": 2, "t": 50, "n": "LEA"}}}, "grilles": {AUJ: {"u1": {"s": "xoo", "e": 2, "t": 50}}}, "encours": {"u1": {"d": AUJ}}}})


class Outils(unittest.TestCase):
    def test_dates(self):
        self.assertEqual(J.semaine_de(AUJ)[0], "2026-12-14"); self.assertEqual(J.semaine_de(AUJ)[6], "2026-12-20")
        self.assertEqual(J.resoudre_date("aujourd'hui", AUJ), AUJ); self.assertEqual(J.resoudre_date("2026-12-15", AUJ), "2026-12-15")
        for mauvais in ("2026-12-10", "lundi", "2026-12-21"):
            with self.assertRaises(ValueError): J.resoudre_date(mauvais, AUJ)
        self.assertEqual(J.temps_en_secondes("01:23"), 83)
        with self.assertRaises(ValueError): J.temps_en_secondes("1h")

    def test_serie(self):
        h = {"2026-12-14": [0, 10], "2026-12-15": [1, 10], "2026-12-16": [0, 0, 1], "2026-12-17": [2, 9]}
        s, dernier = J.statistiques_serie(h, AUJ)
        self.assertEqual((s["n"], s["j"], s["m"], dernier), (1, 3, 2, "2026-12-17"), "l'abandon casse la série")
        s, _ = J.statistiques_serie({"2026-12-15": [0, 5], "2026-12-16": [0, 5]}, AUJ)
        self.assertEqual((s["n"], s["m"]), (2, 2), "hier compte tant qu'on n'a pas joué aujourd'hui")

    def test_corriger_config(self):
        c = J.corriger_config({"jours": ["2026-12-16", AUJ], "jour_hist": {AUJ: [2, 50]}, "jour_resultat": {"d": AUJ, "e": 2, "t": 50}, "theme": "x"}, AUJ, "supprimer", 0, 0, AUJ)
        self.assertNotIn(AUJ, c["jours"]); self.assertNotIn(AUJ, c["jour_hist"]); self.assertNotIn("jour_resultat", c); self.assertIn(AUJ, c["jour_corrections"]); self.assertEqual(c["theme"], "x")
        c = J.corriger_config({}, "2026-12-15", "trouvé", 3, 70, AUJ)
        self.assertEqual(c["jour_hist"]["2026-12-15"], [3, 70]); self.assertIn("2026-12-15", c["jours"]); self.assertNotIn("jour_resultat", c, "un autre jour que le jour courant")
        c = J.corriger_config({}, AUJ, "abandon", 0, 0, AUJ)
        self.assertEqual(c["jour_resultat"], {"d": AUJ, "e": 0, "t": 0, "ab": True}); self.assertNotIn(AUJ, c["jours"])

    def test_debloquer(self):
        b = base({"jours": [AUJ], "jour_hist": {AUJ: [2, 50]}, "jour_resultat": {"d": AUJ, "e": 2, "t": 50}})
        J.appliquer(b, "u1", AUJ, "supprimer", 0, 0, AUJ, "LEA", journal=lambda *_: None)
        self.assertNotIn("u1", b.d["remomy"]["jour"].get(AUJ, {})); self.assertNotIn("u1", b.d["remomy"]["grilles"].get(AUJ, {})); self.assertNotIn("u1", b.d["remomy"]["encours"])
        cfg = json.loads(b.d["socle"]["comptes"]["u1"]["remomy"]["donnees"])["remomy_config"]
        self.assertIn(AUJ, cfg["jour_corrections"]); self.assertNotIn("jour_resultat", cfg); self.assertEqual(cfg["jours"], [])
        self.assertNotIn("u1", b.d["remomy"].get("series", {}), "plus aucun jour terminé : plus de série")

    def test_simulation_n_ecrit_rien(self):
        b = base({"jours": [AUJ], "jour_hist": {AUJ: [2, 50]}})
        r = J.appliquer(b, "u1", AUJ, "supprimer", 0, 0, AUJ, "LEA", simulation=True, journal=lambda *_: None)
        self.assertTrue(r.startswith("SIMULATION")); self.assertTrue(all(m == "GET" for m, _ in b.appels))

    def test_corriger_un_jour(self):
        b = base({"jours": ["2026-12-15"], "jour_hist": {"2026-12-15": [1, 40]}})
        J.appliquer(b, "u1", "2026-12-16", "trouvé", 0, 33, AUJ, "LEA", journal=lambda *_: None)
        self.assertEqual(b.d["remomy"]["jour"]["2026-12-16"]["u1"], {"e": 0, "t": 33, "n": "LEA"})
        s = b.d["remomy"]["series"]["u1"]; self.assertEqual((s["n"], s["j"], s["m"]), (2, 2, 2))

    def test_joueur(self):
        b = base({}); self.assertEqual(J.trouver_joueur(b, "lea"), "u1")
        with self.assertRaises(ValueError): J.trouver_joueur(b, "inconnu")
        b.d["socle"]["profils"]["u2"] = {"pseudo": "LEA"}
        with self.assertRaises(ValueError): J.trouver_joueur(b, "Lea")

    def test_le_reste_du_compte_est_garde(self):
        """R1 : le compte contient aussi les statistiques (remomy_stats) : corriger un jour ne doit rien effacer d'autre."""
        stats = json.dumps({"parties": [{"id": 1}, {"id": 2}]})
        for action in ("supprimer", "abandon", "trouvé"):
            b = base({"jours": [AUJ], "jour_hist": {AUJ: [2, 50]}, "jour_resultat": {"d": AUJ, "e": 2, "t": 50}})
            b.d["socle"]["comptes"]["u1"]["remomy"]["donnees"] = json.dumps({"remomy_config": {"jours": [AUJ], "jour_hist": {AUJ: [2, 50]}}, "remomy_stats": stats, "socle_config": {"theme": "Nuit"}})
            J.appliquer(b, "u1", AUJ, action, 1, 30, AUJ, "LEA", journal=lambda *_: None)
            d = json.loads(b.d["socle"]["comptes"]["u1"]["remomy"]["donnees"])
            self.assertEqual(d["remomy_stats"], stats, action); self.assertEqual(d["socle_config"], {"theme": "Nuit"}, action); self.assertIn("jour_corrections", d["remomy_config"], action)

    def test_correction_datee(self):
        """L'appareil du joueur garde sa propre copie des jours : la correction est datée pour l'emporter sur elle (« jour_corrections »)."""
        c = J.corriger_config({"jour_corrections": {"2026-12-15": 5, "2025-01-01": 1}}, AUJ, "supprimer", 0, 0, AUJ, maintenant=1234)
        self.assertEqual(c["jour_corrections"], {"2026-12-15": 5, AUJ: 1234}, "les corrections de plus de 60 jours ne servent plus")
        self.assertEqual(J.corriger_config({}, "2026-12-16", "abandon", 0, 0, AUJ, maintenant=7)["jour_corrections"], {"2026-12-16": 7})

    def test_resultat_en_attente(self):
        """Un résultat pas encore envoyé (partie finie sans réseau) ne doit pas revenir après la correction de ce jour."""
        att = {AUJ: {"e": 1, "t": 9}, "2026-12-16": {"e": 0, "t": 8}}
        self.assertEqual(J.corriger_config({"jour_attente": att}, AUJ, "supprimer", 0, 0, AUJ)["jour_attente"], {"2026-12-16": {"e": 0, "t": 8}})
        self.assertNotIn("jour_attente", J.corriger_config({"jour_attente": {AUJ: {"e": 1, "t": 9}}}, AUJ, "trouvé", 2, 30, AUJ))

    def test_grille_des_amis(self):
        """Jour corrigé en « trouvé » : la grille que voient les amis affiche les chiffres corrigés."""
        b = base({}); J.appliquer(b, "u1", AUJ, "trouvé", 1, 30, AUJ, "LEA", journal=lambda *a: None)
        self.assertEqual(b.d["remomy"]["grilles"][AUJ]["u1"], {"s": "xoo", "e": 1, "t": 30})
        b.d["remomy"]["grilles"] = {}; J.appliquer(b, "u1", AUJ, "trouvé", 0, 20, AUJ, "LEA", journal=lambda *a: None)
        self.assertEqual(b.d["remomy"]["grilles"], {}, "pas de grille : on n'en crée pas une incomplète")

    def test_plus_de_90_jours(self):
        """R9 : la série ne se limite pas aux 90 derniers jours, et les jours connus par « jours » seul (parties d'avant l'historique) comptent."""
        import datetime
        dates = [(datetime.date.fromisoformat(AUJ) - datetime.timedelta(days=i)).isoformat() for i in range(120)]
        b = base({"jours": sorted(dates), "jour_hist": {d: [1, 40] for d in dates[:20]}})
        J.appliquer(b, "u1", AUJ, "trouvé", 0, 33, AUJ, "LEA", journal=lambda *_: None)
        s = b.d["remomy"]["series"]["u1"]; self.assertEqual((s["n"], s["j"], s["m"], s["d"]), (120, 120, 120, AUJ))
        cfg = json.loads(b.d["socle"]["comptes"]["u1"]["remomy"]["donnees"])["remomy_config"]; self.assertEqual(len(cfg["jours"]), 120)

    def test_compte_modifie_entre_temps(self):
        """Le joueur joue pendant la correction : son compte est relu juste avant l'écriture."""
        b = base({"jours": [AUJ], "jour_hist": {AUJ: [2, 50]}}); appel = b.__call__
        def req(m, chemin, data=None):
            if m == "DELETE" and chemin.startswith("/remomy/jour/"):   # une partie solo arrive sur le compte pendant la correction
                b.d["socle"]["comptes"]["u1"]["remomy"]["donnees"] = json.dumps({"remomy_config": {"jours": [AUJ], "jour_hist": {AUJ: [2, 50]}, "n": 3}, "remomy_stats": "nouvelle partie"})
            return appel(m, chemin, data)
        J.appliquer(req, "u1", AUJ, "supprimer", 0, 0, AUJ, "LEA", journal=lambda *_: None)
        d = json.loads(b.d["socle"]["comptes"]["u1"]["remomy"]["donnees"]); self.assertEqual(d["remomy_stats"], "nouvelle partie"); self.assertEqual(d["remomy_config"]["n"], 3); self.assertEqual(d["remomy_config"]["jours"], [])

    def test_donnees_illisibles(self):
        b = base({}); b.d["socle"]["comptes"]["u1"]["remomy"]["donnees"] = json.dumps({"autre": 1})
        with self.assertRaises(ValueError): J.lire_avancement(b, "u1")


if __name__ == "__main__":
    unittest.main()
