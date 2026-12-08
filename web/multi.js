/* RÉMOMY — multijoueur : réglages du salon (les mêmes que le solo), partie chacun son tour, résultats.
   Les salons (créer, rejoindre, hôte, spectateurs…) viennent du socle (Socle.Salons). Données de la partie, dans le salon :
   settings (n, colonnes, lignes, temps par joueur, graine du tirage, ordre des tours, debut) et partie/log/<00000…> : journal des coups,
   rejoué par chaque appareil (Remomy.PartieMulti). Chaque entrée n'est écrite qu'une fois (règle : !data.exists()). */
"use strict";
(function () {
  const { h, ecran, bouton, segments, ligneReglage, groupeReglages, confirmer } = Socle.dom;
  const S = () => Socle.Salons, FB = Socle.FB, SV = { ".sv": "timestamp" };
  const cfg = Socle.configJeu("remomy");
  const cle = k => String(k).padStart(5, "0");
  const cap = n => Socle.capitaliser(n || "?");

  // réglages du salon = paramètres du solo (ceux de l'hôte) ; changés dans le salon, ils changent aussi son solo
  // pas d'animation de début en multijoueur ; le temps par joueur est propre au multijoueur (retenu pour le prochain salon)
  const tempsOk = t => Remomy.TEMPS_TOUR.includes(+t) ? +t : Remomy.TOUR_MS / 1000;
  const depuisSolo = () => { const c = Remomy.config(); return { n: c.n, colonnes: c.grille[0], lignes: c.grille[1], temps: tempsOk(cfg.lire().temps_multi) }; };
  const corriger = v => { const n = [2, 3, 4].includes(+v.n) ? +v.n : 2, g = Remomy.corrigerGrille(n, [+v.colonnes || 4, +v.lignes || 4]); return { n, colonnes: g[0], lignes: g[1], temps: tempsOk(v.temps) }; };

  function panneau({ valeurs, changer }) {
    let v = corriger(valeurs), hote = true;
    const e = h("div.reglages-salon");
    const regler = x => { v = corriger(Object.assign({}, v, x)); cfg.maj({ n: v.n, grille: [v.colonnes, v.lignes], temps_multi: v.temps }); changer(v); dessiner(); };
    function dessiner() {
      const liste = Remomy.GRILLES[v.n].map(([a, b]) => `${a}×${b}`);
      e.replaceChildren(
        ...groupeReglages("Cartes",
          ligneReglage("regle", "Cartes identiques", segments([2, 3, 4], v.n, n => regler({ n }))),
          ligneReglage("lignes", "Grille", segments(liste, `${v.colonnes}×${v.lignes}`, t => { const [a, b] = t.split("×").map(Number); regler({ colonnes: a, lignes: b }); }), { dessous: true })),
        ...groupeReglages("Tour", ligneReglage("horloge", "Temps par joueur", segments(Remomy.TEMPS_TOUR.map(t => `${t} s`), `${v.temps} s`, t => regler({ temps: parseInt(t, 10) })), { dessous: true })));
      e.querySelectorAll("button").forEach(b => { b.disabled = !hote; });
      e.classList.toggle("lecture", !hote);
    }
    e.maj = (x, estHote) => { const nv = corriger(x); if (estHote === hote && JSON.stringify(nv) === JSON.stringify(v)) return; v = nv; hote = estHote; dessiner(); };
    dessiner(); return e;
  }

  /* ---- partie : chacun son tour */
  function partie() {
    const M = S(), gen = ++M.gen, s = M.reglages || {}, moi = FB.uid;
    const v = corriger(s), ordre = Array.isArray(s.ordre) ? s.ordre.filter(Boolean) : Object.values(s.ordre || {});
    const cases = Remomy.tirer(v.n, v.colonnes, v.lignes, Remomy.aleatoire(+s.graine || 1));
    const debutMs = Math.round((+s.debut || FB.maintenant()) * 1000);
    const pm = new Remomy.PartieMulti({ n: v.n, colonnes: v.colonnes, lignes: v.lignes, cases, ordre, debutMs, tourMs: v.temps * 1000 });
    pm.delaiDebut = 500;
    let applique = 0, envoi = false, essaiPasse = -1, joueurs = {}, serveur = 0, finie = false, pret = true;
    const noms = {}, depuis = {};

    const elQui = h("div.qui"), elTemps = h("div.temps"), elJauge = h("div"), elJoueurs = h("div.mj-joueurs");
    const barre = h("div.mj-barre", {}, h("div.mj-tour", {}, elQui, elTemps), h("div.mj-jauge", {}, elJauge), elJoueurs);
    const present = u => !!joueurs[u] && (!serveur || serveur - (joueurs[u].last_seen || 0) <= 25000);
    function majBarre() {
      const now = FB.maintenant() * 1000, reste = Math.max(0, pm.echeance() - now);
      elQui.textContent = finie ? "Partie terminée" : !pret ? "La partie commence…" : pm.actif === moi ? "À toi de jouer !" : `Tour de ${cap(noms[pm.actif])}`;
      const enTour = pret && !finie && !pm.p.bloquee;
      elTemps.textContent = enTour ? `${Math.ceil(Math.min(reste, pm.tourMs) / 1000)} s` : "";
      elJauge.style.width = enTour ? `${Math.min(100, reste / pm.tourMs * 100)}%` : "0%";
      elJoueurs.replaceChildren(...ordre.map((u, i) => h("div.mj-j" + (u === pm.actif && !finie ? ".actif" : "") + (present(u) ? "" : ".deco"), { "data-uid": u },
        Socle.avatar(noms[u] || "?", 30, i), h("span.n", {}, cap(noms[u]) + (u === moi ? " (toi)" : "")), h("span.p", {}, String(pm.points[u] || 0)))));
      barre.classList.toggle("mon-tour", pm.actif === moi && pret && !finie);
    }
    const ecrire = e => M.ecrire("PUT", `partie/log/${cle(applique)}`, Object.assign(e, { t: SV }));
    const multi = {
      barre,
      clic: async i => {
        if (M.spectateur || finie || !pret || envoi || pm.actif !== moi || pm.p.bloquee || pm.p.etat(i) !== "cachee") return;
        envoi = true; try { await ecrire({ y: "c", j: moi, i }); } finally { envoi = false; } M.reveiller();
      },
      quitter: async () => { if (await confirmer("Quitter la partie ?", "Tu quittes le salon ; les autres joueurs continuent sans toi.", "Quitter")) { await M.quitter(); M.accueil(); } },
      pret: () => { pret = true; majBarre(); },
    };
    Remomy.ecranPartie({ n: v.n, colonnes: v.colonnes, lignes: v.lignes, animation: false, cases, partie: pm.p, multi });
    const api = multi.api;
    if (new URLSearchParams(location.search).get("test") === "1") window.REMOMY_MULTI = { pm, cases };
    // tour qui doit passer : joueur actif parti ou absent (après 5 s), temps dépassé (le joueur actif lui-même, sinon un autre
    // 2,5 s plus tard). Plusieurs écritures possibles : seule la première est acceptée (même numéro d'entrée).
    function verifierEcheance() {
      if (M.spectateur || finie || !pret || essaiPasse === applique) return;
      const now = FB.maintenant() * 1000, ech = pm.echeance();
      // absent : parti ou sans nouvelles depuis 25 s, et toujours absent 5 s plus tard (un rechargement de page ne fait pas perdre la main)
      if (present(pm.actif)) delete depuis[pm.actif]; else depuis[pm.actif] = depuis[pm.actif] || now;
      const absent = !!depuis[pm.actif] && now - depuis[pm.actif] >= 5000;
      if (!(absent || (pm.actif === moi && now >= ech) || now >= ech + 2500)) return;
      essaiPasse = applique;
      ecrire({ y: "p", j: pm.actif, v: pm.suivant(present) }).then(ok => { if (!ok) setTimeout(() => { if (essaiPasse === applique) essaiPasse = -1; }, 1500); });
    }
    const minuteur = setInterval(() => { if (gen !== M.gen) return clearInterval(minuteur); majBarre(); verifierEcheance(); }, 250);
    Socle.dom.ajouterNettoyage(() => clearInterval(minuteur));
    (async () => {
      while (gen === M.gen && M.lobby) {
        const d = await M.lireSalon(); if (gen !== M.gen) return;
        if (d) {
          if (d.status !== "playing") { M.salon(); return; }
          serveur = M.verifierHote(d).serveur; joueurs = d.players || {};
          for (const u of Object.keys(joueurs)) noms[u] = joueurs[u].name;
          const log = (d.partie && d.partie.log) || {};
          let change = false;
          while (log[cle(applique)]) { pm.appliquer(log[cle(applique)]); applique++; change = true; }
          if (change) api.afficher();
          M.score = pm.points[moi] || 0;
          if (pm.fin() && !finie) { finie = true; majBarre(); setTimeout(() => { if (gen === M.gen) resultats(pm, noms, ordre); }, 1400); return; }
          majBarre(); verifierEcheance();
        }
        await M.attendre(400, 60);
      }
    })();
  }

  /* ---- résultats : classement (égalité possible), rejouer dans le même salon ou quitter */
  function resultats(pm, noms, ordre) {
    const M = S(), gen = ++M.gen, moi = FB.uid, cl = pm.classement(), gagnants = cl.filter(x => x.rang === 1);
    const titre = gagnants.length > 1 ? "Égalité !" : gagnants[0] && gagnants[0].uid === moi ? "Tu as gagné !" : `Victoire de ${cap(noms[gagnants[0] && gagnants[0].uid])} !`;
    const lignes = cl.map(x => h("div.mj-ligne" + (x.uid === moi ? ".moi" : ""), {}, h("span.rang", {}, String(x.rang)), Socle.avatar(noms[x.uid] || "?", 36, ordre.indexOf(x.uid)),
      h("span.n", {}, cap(noms[x.uid]) + (x.uid === moi ? " (toi)" : "")), h("span.p", {}, `${x.points} pt${x.points > 1 ? "s" : ""}`)));
    const zoneBoutons = h("div.ligne", { style: { gap: "16px", flexWrap: "wrap", justifyContent: "center", marginTop: "26px" } });
    const note = h("div.t2", { style: { fontSize: "14px", marginTop: "14px" } });
    const majBoutons = () => {
      zoneBoutons.replaceChildren(...[M.estHote ? bouton("Rejouer dans ce salon", () => M.ramenerAuSalon(), { largeur: 260, grand: true }) : null,
        bouton("Quitter", async () => { await M.quitter(); M.accueil(); }, { largeur: 180, grand: true, variante: "discret" })].filter(Boolean));
      note.textContent = M.estHote ? "" : "L'hôte peut relancer une partie dans ce salon.";
    };
    ecran(h("div.entete", {}, h("div"), h("div.milieu"), h("div")), h("div.centre", { style: { flex: 1, justifyContent: "safe center", padding: "0 16px 40px", textAlign: "center" } },
      h("div.t2", { style: { fontSize: "17px" } }, `${pm.p.s.seriesTotal} séries trouvées`),
      h("div.titre.mj-titre", { style: { fontSize: "min(52px, 10vw)", margin: "6px 0 22px" } }, titre),
      h("div.mj-classement", {}, lignes), zoneBoutons, note));
    majBoutons();
    (async () => {
      let hote = M.estHote;
      while (gen === M.gen && M.lobby) {
        const d = await M.lireSalon(); if (gen !== M.gen) return;
        if (d) { M.verifierHote(d); if (d.status !== "playing") { M.salon(); return; } if (hote !== M.estHote) { hote = M.estHote; majBoutons(); } }
        await M.attendre(800);
      }
    })();
  }

  Remomy.multi = {
    reglages: depuisSolo,
    panneau,
    lancer: (valeurs, joueurs) => ({ graine: 1 + Math.floor(Math.random() * 2147483646), ordre: joueurs }),
    partie,
  };
  Remomy.resultatsMulti = resultats;
})();
