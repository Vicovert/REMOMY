/* RÉMOMY — multijoueur : réglages du salon (les mêmes que le solo), partie chacun son tour, résultats.
   Les salons (créer, rejoindre, hôte, spectateurs…) viennent du socle (Socle.Salons). Données de la partie, dans le salon :
   settings (n, colonnes, lignes, temps par joueur, graine du tirage, ordre des tours, noms des joueurs, debut) et partie/log/<00000…> : journal des coups,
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
    const regler = x => {
      if (x.n && x.n !== v.n && x.colonnes == null) { const g = Remomy.grilleMemorisee(x.n); x = Object.assign({}, x, { colonnes: g[0], lignes: g[1] }); }  // on retrouve la dernière grille de ce mode
      v = corriger(Object.assign({}, v, x)); cfg.maj({ n: v.n, temps_multi: v.temps }); Remomy.retenirGrille(v.n, [v.colonnes, v.lignes]); changer(v); dessiner(); };
    function dessiner() {
      const liste = Remomy.GRILLES[v.n].map(([a, b]) => `${a}×${b}`);
      e.replaceChildren(
        ...groupeReglages("Cartes",
          ligneReglage("regle", "Mode", segments(Object.values(Remomy.NOMS_N), Remomy.NOMS_N[v.n], nom => regler({ n: +Object.keys(Remomy.NOMS_N).find(k => Remomy.NOMS_N[k] === nom) })), { dessous: true }),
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
    let applique = 0, essaiPasse = -1, joueurs = M.joueurs, serveur = 0, finie = false, pret = true, coupure = false;
    const noms = { ...s.noms }, depuis = {};   // s.noms : noms au lancement (un joueur parti garde le sien)
    const retenirNoms = () => { for (const u of Object.keys(joueurs)) noms[u] = joueurs[u].name; }; retenirNoms();

    const elQui = h("div.qui"), elTemps = h("div.temps"), elJauge = h("div"), elJoueurs = h("div.mj-joueurs");
    const barre = h("div.mj-barre", {}, h("div.mj-tour", {}, elQui, elTemps), h("div.mj-jauge", {}, elJauge), elJoueurs);
    const present = u => !!joueurs[u] && (!serveur || serveur - (joueurs[u].last_seen || 0) <= 25000);
    const etat = u => { const ecart = serveur && joueurs[u] ? (serveur - (joueurs[u].last_seen || 0)) / 1000 : 0;   // comme SMOUT 11.12 : « A quitté la page » avant d'être déconnecté
      return !joueurs[u] || ecart > 25 ? "Déconnecté" : ecart > 12 ? "A quitté la page" : ""; };
    function majBarre() {
      const now = FB.maintenant() * 1000, reste = Math.max(0, pm.echeance() - now);
      elQui.textContent = finie ? "Partie terminée" : !pret ? "La partie commence…" : pm.actif === moi ? "À toi de jouer !" : `Tour de ${cap(noms[pm.actif])}`;
      const enTour = pret && !finie && !pm.p.bloquee;
      elTemps.textContent = enTour ? `${Math.ceil(Math.min(reste, pm.tourMs) / 1000)} s` : "";
      elJauge.style.width = enTour ? `${Math.min(100, reste / pm.tourMs * 100)}%` : "0%";
      elJoueurs.replaceChildren(...ordre.map((u, i) => h("div.mj-j" + (u === pm.actif && !finie ? ".actif" : "") + (present(u) ? "" : ".deco"), { "data-uid": u },
        Socle.avatar(noms[u] || "?", 30, i), h("div.mj-nom", {}, h("span.n", {}, cap(noms[u]) + (u === moi ? " (toi)" : "")), etat(u) && u !== moi ? h("span.mj-etat", {}, etat(u)) : null), h("span.p", {}, String(pm.points[u] || 0)))));
      barre.classList.toggle("mon-tour", pm.actif === moi && pret && !finie);
    }
    // coups du journal pas encore appliqués ici (lus dans le salon, ou le sien dès que le serveur l'a enregistré)
    function integrer(log) {
      let change = false;
      while (log[cle(applique)]) { pm.appliquer(log[cle(applique)]); applique++; change = true; }
      if (change) api.afficher();
    }
    async function ecrire(e) {
      const k = cle(applique), r = await M.envoyer("PUT", `partie/log/${k}`, Object.assign(e, { t: SV }));
      if (r.ok && gen === M.gen && r.data && typeof r.data.t === "number") integrer({ [k]: r.data });
      return r;
    }
    // cartes touchées : une par une, dans l'ordre (la deuxième part quand la première est enregistrée). Sans réseau : on le dit et on réessaie celle-ci, tant que c'est son tour
    const jouable = i => gen === M.gen && !M.spectateur && !finie && pret && pm.actif === moi && !pm.p.bloquee && pm.p.etat(i) === "cachee";
    let chaine = Promise.resolve();
    async function coup(i) {
      while (jouable(i)) {
        const r = await ecrire({ y: "c", j: moi, i }); if (r.ok || r.statut) { M.reveiller(); break; }
        coupure = true; api.signaler("retourner une carte"); await new Promise(x => setTimeout(x, 1000));
      }
      if (coupure) { coupure = false; api.signaler(null); }
    }
    const lobby = M.boutonLobby("Ramener tous les joueurs au salon ?"), multi = {
      barre, lobby,
      clic: i => { if (!coupure) chaine = chaine.then(() => coup(i)).catch(() => {}); },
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
      ecrire({ y: "p", j: pm.actif, v: pm.suivant(present) }).then(r => { if (!r.ok) setTimeout(() => { if (essaiPasse === applique) essaiPasse = -1; }, 1500); });
    }
    const minuteur = setInterval(() => { if (gen !== M.gen) return clearInterval(minuteur); majBarre(); verifierEcheance(); }, 250);
    Socle.dom.ajouterNettoyage(() => clearInterval(minuteur));
    (async () => {
      while (gen === M.gen && M.lobby) {
        const d = await M.lireSalon(); if (gen !== M.gen) return;
        if (d) {
          if (d.status !== "playing" || (d.settings || {}).debut !== s.debut) { M.salon(); return; }   // retour au salon, ou partie déjà relancée pendant une mise en veille (le salon y emmène)
          serveur = M.verifierHote(d).serveur; lobby.maj(); joueurs = d.players || {};
          retenirNoms(); integrer((d.partie && d.partie.log) || {});
          M.score = pm.points[moi] || 0;
          if (pm.fin() && !finie) { finie = true; majBarre(); compter(pm); setTimeout(() => { if (gen === M.gen) resultats(pm, noms, ordre); }, 1400); return; }
          majBarre(); verifierEcheance();
        }
        await M.attendre(400, 60);
      }
    })();
  }

  // partie dans les statistiques du joueur, dès qu'elle est finie (une fois par partie)
  function compter(pm) {
    const M = S(), cl = pm.classement(), moi = cl.find(x => x.uid === FB.uid);
    if (moi && !M.spectateur) Remomy.enregistrerPartie({ mode: "multi", date: Date.now(), rang: moi.rang, joueurs: cl.length, points: moi.points, series: pm.p.s.seriesTotal }, `${M.lobby}:${(M.reglages || {}).graine || 0}`);
  }

  /* ---- résultats : classement (égalité possible), rejouer dans le même salon ou quitter */
  function resultats(pm, noms, ordre) {
    const M = S(), cl = pm.classement();
    M.resultats({ classement: cl.map(x => ({ uid: x.uid, nom: noms[x.uid] || "?", points: x.points })), unite: "pt",
      entete: h("div.t2", { style: { fontSize: "17px", marginBottom: "6px" } }, `${pm.p.s.seriesTotal} séries trouvées`) });
  }

  Remomy.multi = {
    reglages: depuisSolo,
    panneau,
    lancer: (valeurs, joueurs, fiches) => ({ graine: 1 + Math.floor(Math.random() * 2147483646), ordre: joueurs, noms: Object.fromEntries(joueurs.map(u => [u, fiches[u].name || "?"])) }),
    partie,
    chat: true,   // chat de salon du socle (salon, partie et résultats)
  };
  Remomy.resultatsMulti = resultats;
})();
