/* REMOMY — accueil, menu solo, paramètres, résultats, statistiques (le jeu lui-même est dans grille.js). */
"use strict";
(function () {
  const { h, ecran, entete, bouton, segments, interrupteur, ligneReglage, groupeReglages, mmss, svg, dialogue, superposition } = Socle.dom;
  const cfg = Socle.configJeu("remomy");
  const VERSION = window.VERSION_APP || "0";   // numéro de la version chargée (écrit dans index.html à la construction du site)

  /* ---- réglages (toujours corrigés : jamais de partie impossible) */
  Remomy.config = function () {
    const c = cfg.lire(), n = [2, 3, 4].includes(c.n) ? c.n : 2;
    return { n, grille: Remomy.grilleMemorisee(n), animation: c.animation !== false };
  };
  // dernière taille de grille choisie pour chaque mode (Duo / Trio / Quatro), sinon la grille générale, sinon 4×4
  Remomy.grilleMemorisee = function (n) {
    const c = cfg.lire(), m = c.grilles && c.grilles[n];
    const g = Array.isArray(m) && m.length === 2 ? m : Array.isArray(c.grille) && c.grille.length === 2 ? c.grille : [4, 4];
    return Remomy.corrigerGrille(n, g);
  };
  Remomy.retenirGrille = function (n, g) { const c = cfg.lire(); cfg.maj({ grille: g, grilles: Object.assign({}, c.grilles, { [n]: g }) }); };

  /* ---- statistiques : remomy_stats = { parties: [...] } (stockage du socle : 500 dernières parties, synchronisé avec le compte).
     Une entrée solo porte tempsMs / tentatives… ; une entrée multijoueur porte mode: "multi", rang, joueurs, points, series. */
  const CLE_STATS = "remomy_stats";
  Remomy.lireStats = () => Socle.Stats.lire(CLE_STATS);
  Remomy.enregistrerPartie = (resultat, id) => Socle.Stats.enregistrer(CLE_STATS, resultat, id == null ? {} : { id });

  /* ---- logo : six cartes de couleur */
  function logo() {
    const C = Remomy.COULEURS_CARTES;
    return h("div.logo-remomy", {}, ...[..."RÉMOMY"].map((lettre, i) => { const col = C[[0, 6, 2, 7, 3, 9][i]];
      return h("div.logo-carte", { style: { background: col, color: Socle.couleurs.contraste(col, "#ffffff", "#14182a") } }, lettre); }));
  }

  const NOMS_N = Remomy.NOMS_N;
  const libelle = (n, c, l) => `${NOMS_N[n] || NOMS_N[2]} · ${c}×${l}`;
  const resume = c => libelle(c.n, c.grille[0], c.grille[1]);
  const tailleTitre = () => `${Math.min(64, Math.floor((window.innerWidth - 80) / 6.4))}px`;
  // un chiffre ou un temps avec son intitulé (comme les stats de SMOUT)
  const stat = (titre, valeur, taille = 34) => h("div.stat", {}, h("div.caps", {}, titre),
    h("div", { style: { whiteSpace: "nowrap" } }, h("span.v", { style: { fontSize: `calc(min(${taille}px, ${(taille / 5.2).toFixed(2)}vw))` } }, String(valeur))));
  const temps = ms => mmss(Math.floor((ms || 0) / 1000));

  /* ---- menu solo : titre en cartes, grand bouton « Jouer », puis Paramètres (comme le menu Solo de SMOUT) */
  function menuSolo() {
    pageActuelle = "menuSolo";
    const c = Remomy.config();
    const carte = (cls, ico, t, sous, f) => h("button.carte-menu" + cls, { onclick: f }, h("span.ico", { html: svg(ico) }), h("div", {}, h("div.t", {}, t), sous ? h("div.s", {}, sous) : null));
    const titre = h("div.logo-remomy.titre-solo", {}, ...[..."SOLO"].map((ch, i) => { const k = i % 2 ? "mal" : "bien";
      return h("div.logo-carte", { style: { background: `var(--${k})`, color: `var(--sur-${k})`, width: tailleTitre() } }, ch); }));
    ecran(entete("", Socle.accueil),
      h("div.centre", { style: { flex: 1, justifyContent: "safe center", gap: "12px", padding: "0 0 40px" } },
        titre,
        h("div.t2", { style: { fontSize: "18px", margin: "6px 0 14px", textAlign: "center" } }, "À votre rythme"),
        h("div.menu-ligne", {}, carte(".hero", "jouer", "Jouer", "Toutes les paires, sans une erreur", lancerPartie)),
        h("div.menu-ligne.petites.seule", {}, carte(".params", "engrenage", "Paramètres", resume(c), parametres))));
  }
  Socle.nommerEcran(menuSolo, "Solo");


  /* ---- Mémoire du jour : même grille (Duo 4×4) pour tous, tirée de la date. Les cartes se montrent une à une (2 au plus), puis on retrouve les paires.
     Score = erreurs, puis temps. Une seule partie par jour, avec un compte : résultat sous /remomy/jour/<date>/<uid> = { e, t, n } (écrit une fois).
     Quitter ou recharger en cours de partie = partie abandonnée (ni erreur, ni jour terminé) : on ne peut pas revoir la grille. */
  const RYTHME_MS = 1200;
  const jourAuj = () => Socle.Jour.aujourdhui();
  const dateLongue = d => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, c => c.toUpperCase());
  const lireJours = () => { const j = cfg.lire().jours; return Array.isArray(j) ? j.filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)) : []; };
  // plus longue suite de jours consécutifs parmi les dates données
  const meilleureSerieJour = dates => { const l = [...new Set(dates)].sort(); let m = 0, n = 0, prec = null; for (const d of l) { n = prec && Socle.Jour.decaler(prec, 1) === d ? n + 1 : 1; m = Math.max(m, n); prec = d; } return m; };
  const noterJour = d => cfg.maj({ jours: [...new Set([...lireJours(), d])].sort().slice(-90) });
  // historique des parties du jour (statistiques, synchronisé avec le compte) : { "AAAA-MM-JJ": [erreurs, secondes, 1 si abandonnée] }, les 400 derniers jours
  const lireHist = () => { const h = cfg.lire().jour_hist; return h && typeof h === "object" && !Array.isArray(h) ? h : {}; };
  const noterHist = (d, r) => { const h = { ...lireHist(), [d]: [r.e, r.t, ...(r.ab ? [1] : [])] }, cles = Object.keys(h).sort().slice(-400); cfg.maj({ jour_hist: Object.fromEntries(cles.map(k => [k, h[k]])) }); };
  const resultatJour = async d => { const r = await Socle.FB.req("GET", `/remomy/jour/${d}/${Socle.FB.uid}`); return r.ok ? { ok: true, r: r.data } : { ok: false }; };
  const ecrireJour = (d, e, t, ab = false) => Socle.FB.ok("PUT", `/remomy/jour/${d}/${Socle.FB.uid}`, { e, t: Math.round(t * 10) / 10, n: Socle.pseudo().slice(0, 40), ...(ab ? { a: 1 } : {}) });

  // partie en cours (reprise, autre appareil) : /remomy/encours/<uid> = { d, k (étape de mémorisation), c (cartes retournées, séparées par des virgules), e (ms écoulées), i (appareil ou onglet) }
  const INSTANCE = Math.random().toString(36).slice(2, 10);
  const cheminEncours = () => `/remomy/encours/${Socle.FB.uid}`;
  const ecrireEncours = (d, st) => Socle.FB.ok("PUT", cheminEncours(), { d, k: st.k, c: st.coups.join(","), e: Math.round(st.ecoule), i: INSTANCE });
  const lireEncours = async () => { const r = await Socle.FB.req("GET", cheminEncours()); return r.ok ? { ok: true, v: r.data } : { ok: false }; };
  const effacerEncours = () => Socle.FB.ok("DELETE", cheminEncours());

  // résultat du jour gardé dans la config (synchronisée avec le compte) : { d, e, t, suite?, ab?, att? } ; att = pas encore enregistré sur le serveur (coupure de réseau)
  const resultatLocal = () => { const r = cfg.lire().jour_resultat; return r && r.d === jourAuj() ? r : null; };
  const garderResultat = (d, r, att = false) => { if (!r.ab) noterJour(d); noterHist(d, r); cfg.maj({ jour_resultat: { d, e: r.e, t: r.t, ...(r.suite ? { suite: r.suite } : {}), ...(r.ab ? { ab: true } : {}), ...(att ? { att: true } : {}) } }); };
  // série en cours, jours terminés et meilleure série du joueur (/remomy/series/<uid>, lue par les autres : classement, fiche) ; grille du jour (suite des tours, visible des amis qui ont fini)
  const ecrireSerie = d => { const dates = Object.entries(lireHist()).filter(([, r]) => !r[2]).map(([k]) => k);
    return Socle.FB.ok("PUT", `/remomy/series/${Socle.FB.uid}`, { n: Socle.Jour.serie(lireJours(), d), d, j: Math.max(dates.length, lireJours().length), m: Math.max(meilleureSerieJour(dates), Socle.Jour.serie(lireJours(), d)) }); };
  const ecrireGrille = (d, r) => r.suite ? Socle.FB.ok("PUT", `/remomy/grilles/${d}/${Socle.FB.uid}`, { s: String(r.suite).slice(0, 60), e: r.e, t: Math.round(r.t * 10) / 10 }) : Promise.resolve(true);
  // renvoie un résultat resté sans réponse du serveur (réseau coupé à la fin de la partie) : appelé à l'accueil et au retour du réseau
  async function envoyerEnAttente() {
    const r = cfg.lire().jour_resultat; if (!r || !r.att || !Socle.Compte.email() || !Socle.FB.uid) return;
    const lu = await resultatJour(r.d); if (!lu.ok) return;
    if (!lu.r && !(await ecrireJour(r.d, r.e, r.t, !!r.ab))) return;
    const { att, ...reste } = cfg.lire().jour_resultat || r; cfg.maj({ jour_resultat: reste });
    if (!r.ab) { await ecrireSerie(r.d); if (r.suite) await ecrireGrille(r.d, r); }
    effacerEncours();
  }
  addEventListener("online", envoyerEnAttente);
  // texte de la carte de l'accueil
  const sousTitreJour = () => {
    const r = resultatLocal(); if (!r) return cfg.lire().jour_encours === jourAuj() ? "Partie en cours : reprends-la" : "Même grille pour tous, une par jour";
    return `${r.ab ? "Abandonnée" : `Fait : ${r.e} erreur${r.e > 1 ? "s" : ""}`} · prochaine grille dans ${Socle.Jour.avantDemain()}`;
  };
  // minuit : le compte à rebours de la carte avance, et le nouveau jour remet l'accueil à jour
  let jourAffiche = jourAuj();
  setInterval(() => {
    const e = document.querySelector(".carte-menu.mdj .s"); if (!e) return;
    if (jourAuj() !== jourAffiche) { jourAffiche = jourAuj(); Socle.accueil(); return; }
    e.textContent = sousTitreJour();
  }, 20000);

  async function abandonnerJour(d) {
    const ok = await ecrireJour(d, 0, 0, true); garderResultat(d, { e: 0, t: 0, ab: true }, !ok);
    cfg.maj({ jour_encours: null }); if (ok) effacerEncours();
    if (Socle.Notifs) Socle.Notifs.publierJoue(d, Socle.Jour.serie(lireJours(), d));   // plus de rappel aujourd'hui
  }

  async function lancerJour() {
    if (!Socle.Compte.email()) {
      if (await dialogue("Mémoire du jour", "La Mémoire du jour se joue avec un compte : ton résultat compte dans le classement de la semaine et te suit sur tous tes appareils.", [["Annuler", false, "discret"], ["Se connecter", true]]))
        Socle.ouvrirCompte(() => (Socle.Compte.email() ? lancerJour() : Socle.accueil()));
      return;
    }
    const d = jourAuj(), horsLigne = () => dialogue("Mémoire du jour", "Connexion au serveur impossible : la partie du jour se joue en ligne, vérifie ta connexion internet.", [["OK", true]]);
    if (resultatLocal()) return resumeJour(d, resultatLocal());
    const lu = await resultatJour(d);
    if (!lu.ok) { await horsLigne(); return; }
    if (lu.r) { const r = { e: lu.r.e, t: lu.r.t, ...(lu.r.a ? { ab: true } : {}) }; garderResultat(d, r); Socle.accueil(); return resumeJour(d, r); }
    // partie commencée (sur cet appareil ou un autre) : on la reprend là où elle en était ; une partie d'un jour passé non terminée est simplement oubliée
    const en = await lireEncours(); if (!en.ok) { await horsLigne(); return; }
    let etat = { k: 0, coups: [], ecoule: 0 };
    if (en.v && en.v.d === d) etat = { k: en.v.k, coups: en.v.c ? String(en.v.c).split(",").map(Number) : [], ecoule: en.v.e };
    if (!(await ecrireEncours(d, etat))) { await horsLigne(); return; }   // prend la main (un autre appareil en jeu s'arrête)
    cfg.maj({ jour_encours: d }); pageActuelle = "jour";
    let dernier = etat, fini = false;
    const defi = Remomy.defiDuJour(Socle.Jour.graine(d));
    const quitter = () => { fini = true; if (pageActuelle === "jour") pageActuelle = null; clearInterval(veille); removeEventListener("pagehide", sortie); document.removeEventListener("visibilitychange", sortie); };
    const sortie = () => { if (!fini) ecrireEncours(d, dernier); };   // en quittant la page : temps et cartes gardés
    addEventListener("pagehide", sortie); document.addEventListener("visibilitychange", sortie);
    // un autre appareil (ou onglet) a repris la partie : celui-ci s'arrête
    const veille = setInterval(async () => {
      if (fini || !document.querySelector(".page-jeu")) return quitter();
      const x = await lireEncours(); if (x.ok && x.v && x.v.i !== INSTANCE && !fini) { quitter(); await dialogue("Mémoire du jour", "Ta partie a été reprise sur un autre appareil.", [["OK", true]]); Socle.accueil(); }
    }, 5000);
    Remomy.ecranPartie({ n: defi.n, colonnes: defi.colonnes, lignes: defi.lignes, animation: false, cases: defi.cases,
      jour: { ordre: defi.ordre, rythmeMs: RYTHME_MS, reprise: etat.k || etat.coups.length ? etat : null,
        avantCoup: async st => { dernier = st; return ecrireEncours(d, st); },
        surProgres: st => { dernier = st; ecrireEncours(d, st); },
        demanderAbandon: async () => { if (await dialogue("Abandonner ?", "La partie du jour ne comptera pas dans ta série et tu ne pourras pas la rejouer aujourd'hui.", [["Continuer", false, "discret"], ["Abandonner", true]])) { quitter(); await abandonnerJour(d); Socle.accueil(); } } },
      surFin: async r => {
        quitter(); document.body.setAttribute("data-fin", JSON.stringify(r));
        const t = r.tempsMs / 1000, ok = await ecrireJour(d, r.erreurs, t); garderResultat(d, { e: r.erreurs, t, suite: r.suite }, !ok); cfg.maj({ jour_encours: null });
        if (ok) { await ecrireSerie(d); await ecrireGrille(d, { e: r.erreurs, t, suite: r.suite }); effacerEncours(); }
        if (Socle.Notifs) Socle.Notifs.publierJoue(d, Socle.Jour.serie(lireJours(), d));
        Socle.accueil();   // le classement de la semaine est sous les cartes de l'accueil
      },
      surQuitter: () => { sortie(); quitter(); Socle.accueil(); } });   // la flèche garde la partie : on la reprend depuis la carte
  }

  // résumé du jour en fenêtre (comme le résumé d'une partie) : résultat, série, partage
  function resumeJour(d, r) {
    const serie = Socle.Jour.serie(lireJours(), d), ab = !!r.ab;
    let o;
    const corps = [h("div.caps", {}, `Mémoire du jour · ${dateLongue(d)}`),
      h("div.titre", { style: { fontSize: "26px" } }, ab ? "Partie abandonnée" : r.e === 0 ? "Sans aucune erreur !" : `Terminé en ${r.e} erreur${r.e > 1 ? "s" : ""}`),
      r.suite ? h("div.mini-suite", {}, ...[...r.suite].map(c => h("i" + (c === "x" ? ".x" : ""), {}))) : null,
      h("div.stats", { style: { gap: "22px", justifyContent: "center" } }, ...(ab ? [] : [stat("Temps", temps(r.t * 1000), 22)]), stat("Erreurs", r.e, 22), stat("Série", `🔥 ${serie}`, 22)),
      h("div.t2", {}, "Prochaine grille dans ", h("b", {}, Socle.Jour.avantDemain())),
      bouton("Fermer", () => o.remove(), { variante: "discret", largeur: 140 })];
    o = superposition(h("div.resume-partie", {}, ...corps.filter(Boolean)), Math.min(460, window.innerWidth - 24)); o.classList.add("voile-resume"); o.onclick = e => { if (e.target === o) o.remove(); }; o.montrer();
  }
  Remomy.resumeJour = resumeJour;

  // classement de la semaine (comme le mot du jour de SMOUT) : jours terminés (la série), puis erreurs moyennes, puis temps moyen
  /* série de jours de chacun : /remomy/series/<uid> = { n, d } (écrite à chaque jour terminé) ; podium de chaque semaine : /remomy/podiums/<lundi>
     (écrit une seule fois, par le premier qui ouvre le jeu après la fin de la semaine) ; sert aux coupes 🏆 (semaines gagnées) */
  /* ---- fiche joueur (même présentation que celle de SMOUT) : ancienneté, jours terminés, podium des semaines, meilleure série, grille du jour d'un ami */
  const COULEURS_COUPES = ["#E8B730", "#AEB6BF", "#C4793A"];
  const coupeSvg = (c, t = 17) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width=".8" d="M6 3h12v2h3v2.5c0 2.6-1.9 4.7-4.4 5A6 6 0 0 1 13 15.9V18h3.5v3h-9v-3H11v-2.1a6 6 0 0 1-3.6-3.4C4.9 12.2 3 10.1 3 7.5V5h3V3Zm0 4H5v.5c0 1.4.8 2.6 2 3.1A6 6 0 0 1 6 9V7Zm12 0v2c0 .6-.1 1.1-.2 1.6 1.2-.5 2.2-1.7 2.2-3.1V7h-2Z"/></svg>`;
  const statPodium = n => h("div.stat", {}, h("div.caps", {}, "Podium"), h("div.podium-coupes", {}, ...[0, 1, 2].map(k => h("div.pc-l", {}, h("span.pc-c", { html: coupeSvg(COULEURS_COUPES[k]) }), h("span.pc-n", {}, String(n[k] || 0))))));
  const blocGrille = (g, moi) => h("div.bloc-grille-ami", {}, h("div.caps", {}, moi ? "Ta grille du jour" : "Sa grille du jour"),
    h("div.gras", {}, `${g.e} erreur${g.e > 1 ? "s" : ""} · ${mmss(Math.round(g.t))}`), h("div.mini-suite", {}, ...[...g.s].map(c => h("i" + (c === "x" ? ".x" : ""), {}))));
  let ficheJeton = 0, ficheOuverte = null;
  async function ficheJoueur(uid) {
    if (!uid) return;
    const mon = ++ficheJeton; if (ficheOuverte) { ficheOuverte.remove(); ficheOuverte = null; }
    const d = jourAuj(), hier = Socle.Jour.decaler(d, -1), moi = uid === Socle.FB.uid, FBg = c => Socle.FB.get(c).catch(() => null);
    const [pr, ser, pods, jour] = await Promise.all([FBg(`/socle/profils/${uid}`), FBg(`/remomy/series/${uid}`), FBg("/remomy/podiums"), FBg(`/remomy/jour/${d}/${uid}`)]);
    if (mon !== ficheJeton) return;
    const p = pr || {}, nom = Socle.capitaliser(p.pseudo || (jour || {}).n || "?");
    const depuis = p.cree ? new Date(p.cree).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : null;
    const msg = h("div.gras", { style: { fontSize: "14px", minHeight: "18px", color: "var(--succes)" } });
    const [ami, envoyee] = moi || !Socle.Compte.email() ? [false, false] : await Promise.all([FBg(`/socle/amis/${Socle.FB.uid}/${uid}`), FBg(`/socle/amis_demandes/${uid}/${Socle.FB.uid}`)]);
    if (mon !== ficheJeton) return;
    const mien = resultatLocal(), fini = !!mien && !mien.ab, places = [0, 0, 0];
    for (const x of Object.values(pods || {})) [1, 2, 3].forEach((k, i) => { if (x && x["p" + k] && x["p" + k].uid === uid) places[i]++; });
    let grille = null;
    if (moi || ami) {
      const g = moi ? (fini ? { e: mien.e, t: mien.t, s: mien.suite || "" } : null) : fini ? await FBg(`/remomy/grilles/${d}/${uid}`) : null;
      if (g && g.s) grille = blocGrille(g, moi);
      else if (moi) grille = h("div.t2.grille-ami-verrou", {}, fini ? "Ta grille apparaîtra dans un instant" : "Tu n'as pas encore terminé la Mémoire du jour");
      else if (jour && !jour.a && !fini) grille = h("div.t2.grille-ami-verrou", {}, "🔒 Termine la Mémoire du jour pour voir sa grille");
      else if (jour && !jour.a && fini) grille = h("div.t2.grille-ami-verrou", {}, "Sa grille apparaîtra à sa prochaine connexion");
    }
    if (mon !== ficheJeton) return;
    const serie = Remomy.serieEnCours(ser, d, hier);
    let o;
    const btns = [bouton("Fermer", () => { o.remove(); if (ficheOuverte === o) ficheOuverte = null; }, { variante: "discret", largeur: 120 })];
    if (ami) msg.textContent = "Vous êtes amis ✓"; else if (envoyee) msg.textContent = "Demande d'ami envoyée ✓";
    else if (!moi && Socle.Compte.email()) { const b = bouton("Ajouter en ami", async () => { const e = await Socle.Amis.demander(uid);
      msg.style.color = e && !e.startsWith("✓") ? "var(--danger)" : "var(--succes)"; msg.textContent = e ? (e.startsWith("✓") ? e.slice(2) + " ✓" : e) : "Demande envoyée ✓"; b.remove(); }, { largeur: 180 }); btns.push(b); }
    o = superposition(h("div.fiche", {}, Socle.avatar(nom, 64, 3), h("div.titre", { style: { fontSize: "26px" } }, nom, h("span.flamme.grande" + (serie ? "" : ".zero"), {}, serie ? "🔥 " + serie : "0")),
      h("div.t2", {}, depuis ? `Joueur depuis ${depuis}` : "Ancienneté inconnue"),
      h("div.stats2", {}, stat("Jours terminés", String((ser || {}).j || 0), 28), statPodium(places), stat("Meilleure série", String((ser || {}).m || 0), 28)), grille, msg,
      h("div.ligne", { style: { gap: "10px", justifyContent: "center" } }, ...btns)), 420);
    o.classList.add("fiche-joueur", "voile-resume"); o.montrer(); ficheOuverte = o;
    o.addEventListener("click", ev => { if (ev.target === o) { o.remove(); if (ficheOuverte === o) ficheOuverte = null; } });
  }
  Remomy.ficheJoueur = ficheJoueur;

  /* Classement de la semaine : dessiné tout de suite depuis la copie gardée sur l'appareil (comme SMOUT : il ne disparaît plus puis ne réapparaît plus
     au chargement), puis remplacé seulement si les données en ligne ont changé. Copie par jour : pas d'ancienne semaine affichée. */
  let classementOuvert = null, masqueDepuis = 0;
  document.addEventListener("visibilitychange", () => {   // retour sur le jeu après plus de 15 s : classement remis à jour (comme SMOUT 11.15)
    if (document.hidden) { masqueDepuis = Date.now(); return; }
    if (masqueDepuis && Date.now() - masqueDepuis > 15000 && classementOuvert && classementOuvert.isConnected && !document.querySelector(".voile:not(.cache)")) classementOuvert.maj();
  });
  function classementJour(d) {
    envoyerEnAttente();
    const dessiner = (...a) => { const e = dessinerClassement(...a); [30, 120, 300].forEach(t => setTimeout(() => e.ajuster && e.ajuster(), t)); requestAnimationFrame(() => e.ajuster && e.ajuster()); return e; };   // cadre de 5 lignes dès que la page est posée
    const cle = "remomy_cl_" + d, boite = h("div.cl-boite");
    let cache = null; try { cache = JSON.parse(localStorage.getItem(cle) || "null"); } catch (e) {}
    try { Object.keys(localStorage).filter(k => k.startsWith("remomy_cl_") && k !== cle).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    if (cache && cache.jours) { boite.append(dessiner(d, cache)); boite.classList.add("cl-cache"); }
    const maj = async () => {
      const donnees = await lireClassement(d).catch(() => null);
      if (!donnees) return;
      try { localStorage.setItem(cle, JSON.stringify(donnees)); } catch (e) {}
      if (!cache || JSON.stringify(cache) !== JSON.stringify(donnees)) boite.replaceChildren(dessiner(d, donnees));   // rien ne bouge si rien n'a changé
      cache = donnees; boite.classList.remove("cl-cache");
    };
    boite.maj = maj; classementOuvert = boite; maj();
    return boite;
  }
  async function lireClassement(d) {
    const semaine = Socle.Jour.semaine(d).filter(x => x <= d), jours = {}, prevJours = {};
    const prevSem = Socle.Jour.semaine(Socle.Jour.decaler(semaine[0], -7));
    let echec = false;
    const lire = async (chemin, dest, cle) => { const r = await Socle.FB.req("GET", chemin); if (!r.ok) echec = true; else if (r.data) dest[cle] = r.data; };
    const series = {}, podiums = {};
    await Promise.all([...semaine.map(x => lire(`/remomy/jour/${x}`, jours, x)), ...prevSem.map(x => lire(`/remomy/jour/${x}`, prevJours, x)),
      lire("/remomy/series", series, "v"), lire("/remomy/podiums", podiums, "v")]);
    if (echec) return null;   // hors ligne : on garde ce qui est affiché
    const pod = Remomy.podiumSemaine(Remomy.classementSemaine(prevJours, prevSem, prevSem[6]));
    if (pod && Socle.Compte.email() && !(podiums.v || {})[prevSem[0]]) { Socle.FB.ok("PUT", `/remomy/podiums/${prevSem[0]}`, pod); (podiums.v = podiums.v || {})[prevSem[0]] = pod; }
    return { jours, prevJours, series: series.v || {}, podiums: podiums.v || {} };
  }
  function dessinerClassement(d, { jours, prevJours, series, podiums }) {
    const semaine = Socle.Jour.semaine(d).filter(x => x <= d), hier = Socle.Jour.decaler(d, -1);
    const prevSem = Socle.Jour.semaine(Socle.Jour.decaler(semaine[0], -7));
    const l = Remomy.classementSemaine(jours, semaine, d), prev = Remomy.classementSemaine(prevJours, prevSem, prevSem[6]);
    const coupes = Remomy.coupes(podiums), rangPrec = Object.fromEntries(prev.map(x => [x.uid, x.rang]));
    const MED = ["🥇", "🥈", "🥉"], ordinal = r => (r === 1 ? "1er" : r + "e");
    const aujourdhui = a => a ? (a.a ? "abandonné" : `${a.e} erreur${a.e > 1 ? "s" : ""}`) : "pas joué";
    const moy = x => x.jours ? String(Math.round(x.erreursMoy * 10) / 10).replace(".", ",") : "–";
    const serieDe = x => Remomy.serieEnCours(series[x.uid], d, hier);
    const moi = prev.find(x => x.uid === Socle.FB.uid);
    return Socle.classement({ titre: "Classement de la semaine", colonnes: ["Sem. dernière", "Jours", "Erreurs moy.", "Temps moy."], vide: "Personne n'a encore joué cette semaine.",
      note: Socle.Compte.email() ? "" : "Crée un compte pour apparaître dans le classement.",
      precedent: prev.length ? { titre: "Semaine dernière", podium: prev.slice(0, 3).map((x, k) => `${MED[k]} ${Socle.capitaliser(x.pseudo || "?")}`), moi: moi ? ordinal(moi.rang) : null } : null,
      lignes: l.map(x => { const r = rangPrec[x.uid], s = serieDe(x), c = coupes[x.uid] || 0;
        return { rang: x.rang, pseudo: x.pseudo || "?", moi: x.uid === Socle.FB.uid, ouvrir: () => ficheJoueur(x.uid), det: `Aujourd'hui : ${aujourdhui(x.aujourdhui)}`, detTon: x.aujourdhui ? (x.aujourdhui.a ? "rate" : x.aujourdhui.e === 0 ? "ok" : undefined) : undefined,
          badges: [{ classe: "flamme" + (s ? "" : ".zero"), texte: s ? "🔥 " + s : "0", titre: "Jours de suite" }, ...(c ? [{ classe: "coupe", texte: "🏆 " + c, titre: "Semaines gagnées" }] : [])],
          cellules: [{ texte: r ? ordinal(r) : "–", medaille: r && r <= 3 ? MED[r - 1] : undefined, brut: true },
            { texte: String(x.jours), ton: "serie" }, { texte: moy(x), ton: !x.jours ? "pas" : x.erreursMoy <= 1.5 ? "ok" : x.erreursMoy <= 3 ? "moyen" : "rate" }, { texte: x.jours ? mmss(Math.round(x.tempsMoyen)) : "–", ton: "temps" }] }; }) });
  }

  /* ---- paramètres : mode (Duo / Trio / Quatro), grille, animation de début */
  function parametres() {
    pageActuelle = "parametres";
    const c = Remomy.config(), liste = Remomy.GRILLES[c.n].map(([a, b]) => `${a}×${b}`);
    const reglerN = v => { cfg.maj({ n: v }); parametres(); };
    const reglerGrille = txt => { const [a, b] = txt.split("×").map(Number); Remomy.retenirGrille(c.n, [a, b]); };
    ecran(entete("", menuSolo), h("div.rg.page-parametres", {}, h("div.rg-titre", {}, "Paramètres"),
      ...groupeReglages("Partie",
        ligneReglage("regle", "Mode", segments(Object.values(NOMS_N), NOMS_N[c.n], nom => reglerN(+Object.keys(NOMS_N).find(k => NOMS_N[k] === nom))), { dessous: true }),
        ligneReglage("lignes", "Grille", segments(liste, `${c.grille[0]}×${c.grille[1]}`, reglerGrille), { dessous: true })),
      ...groupeReglages("Début de partie",
        ligneReglage("rafraichir", "Animation de début", interrupteur(c.animation, v => cfg.maj({ animation: v }))))));
  }
  Socle.nommerEcran(parametres, "Paramètres");

  /* ---- partie */
  function lancerPartie() {
    pageActuelle = "menuSolo";
    const c = Remomy.config();
    document.body.removeAttribute("data-fin");
    Remomy.ecranPartie({ n: c.n, colonnes: c.grille[0], lignes: c.grille[1], animation: c.animation,
      surFin: r => { document.body.setAttribute("data-fin", JSON.stringify(r)); Remomy.enregistrerPartie(r); resultats(r); },
      surQuitter: menuSolo });
  }

  /* ---- résultats */
  function resultats(r) {
    pageActuelle = "menuSolo";
    ecran(entete("", menuSolo), h("div.centre", { style: { flex: 1, justifyContent: "safe center", padding: "0 16px 40px", textAlign: "center" } },
      h("div.t2", { style: { fontSize: "17px" } }, libelle(r.n, r.colonnes, r.lignes)),
      h("div.titre", { style: { fontSize: "min(52px, 10vw)", margin: "6px 0" } }, "Bravo !"),
      h("div.stats", { style: { margin: "22px 0 10px", gap: "min(68px, 7.5vw)" } }, stat("Temps", temps(r.tempsMs)), stat("Tentatives", r.tentatives), stat("Erreurs", r.erreurs)),
      h("div.stats", { style: { margin: "0 0 26px", gap: "min(68px, 7.5vw)" } }, stat("Mauvaise mémoire", r.erreursMemoire, 22), stat("Coups de chance", r.chance || 0, 22), stat("Meilleure série", r.meilleureSerie, 22)),
      h("div.ligne", { style: { gap: "16px", flexWrap: "wrap", justifyContent: "center" } },
        bouton("Rejouer", lancerPartie, { largeur: 210, grand: true }), bouton("Retour", menuSolo, { largeur: 230, grand: true, variante: "discret" }))));
  }

  /* ---- résumé d'une partie de l'historique (même présentation que resumePartie de SMOUT : titre, chiffres, Fermer) */
  function resumePartie(p) {
    const largeur = Math.min(460, window.innerWidth - 24), d = new Date(p.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    const ligneStats = (...l) => h("div.stats", { style: { gap: "18px", flexWrap: "nowrap", justifyContent: "center" } }, ...l);
    const corps = [h("div.caps", {}, `${p.mode === "multi" ? "Multijoueur" : libelle(p.n, p.colonnes, p.lignes)} · ${d}`)];
    if (p.mode === "multi") corps.push(h("div.titre", { style: { fontSize: "26px" } }, p.joueurs > 1 ? `${p.rang === 1 ? "1er" : p.rang + "ème"} sur ${p.joueurs}` : "Partie seul"),
      ligneStats(stat("Points", p.points, 22), stat("Séries de la partie", p.series, 22)));
    else corps.push(h("div.titre", { style: { fontSize: "26px" } }, `${p.seriesTrouvees || ""} séries trouvées`.trim()),
      ligneStats(stat("Temps", temps(p.tempsMs), 22), stat("Tentatives", p.tentatives, 22)),
      ligneStats(stat("Erreurs", p.erreurs, 22), p.v >= 2 ? stat("Mauvaise mémoire", p.erreursMemoire, 22) : null),
      p.v >= 2 ? ligneStats(stat("Coups de chance", p.chance, 22), stat("Meilleure série", p.meilleureSerie, 22)) : h("div.t2", {}, "Détail de mémoire non enregistré (partie jouée avant la 1.15)"),);
    let o; corps.push(bouton("Fermer", () => o.remove(), { variante: "discret", largeur: 140 }));
    o = superposition(h("div.resume-partie", {}, ...corps.filter(Boolean)), largeur); o.classList.add("voile-resume"); o.onclick = e => { if (e.target === o) o.remove(); }; o.montrer();
  }

  /* ---- statistiques (page commune du socle ; les chiffres sont ceux de RÉMOMY) */
  // trous de mémoire pour 100 tentatives, une valeur par partie solo (règle v2 uniquement, toutes tailles confondues)
  const evolution = solo => solo.filter(p => p.v >= 2 && p.tentatives > 0).map(p => ({ t: new Date(p.date).getTime(), v: 100 * p.erreursMemoire / p.tentatives }));
  function statistiques() {
    pageActuelle = "statistiques";
    const { parties } = Remomy.lireStats(), n = x => Socle.Stats.nombre(x), pl = (k, un, plus) => `${n(k)} ${k > 1 ? plus : un}`;
    const solo = parties.filter(p => p.mode !== "multi"), multi = parties.filter(p => p.mode === "multi"), groupes = new Map();
    for (const p of solo) { const k = libelle(p.n, p.colonnes, p.lignes); if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(p); }
    const moy = (l, f) => Math.round(l.reduce((a, p) => a + (+f(p) || 0), 0) / l.length * 10) / 10;
    const ratio = l => { const t = l.reduce((a, p) => a + (+p.tentatives || 0), 0); return t ? Math.round(100 * l.reduce((a, p) => a + (+p.erreurs || 0), 0) / t) : 0; };
    const classees = multi.filter(p => p.joueurs > 1);
    const jourTous = Object.entries(lireHist()), jourFaits = jourTous.filter(([, r]) => !r[2]), jourAbandons = jourTous.length - jourFaits.length;
    const date = p => new Date(p.date).toLocaleDateString("fr-FR");
    Socle.Stats.page({ retour: Socle.accueil, nomRetour: "Accueil",
      groupes: [
        { titre: "Total", lignes: [{ nom: "Parties jouées", valeur: n(parties.length + jourFaits.length), desc: `Solo ${n(solo.length)} · Multijoueur ${n(multi.length)} · Mémoire du jour ${n(jourFaits.length)}` }] },
        jourFaits.length || jourAbandons ? { titre: "Mémoire du jour", lignes: [
          { icone: "calendrier", nom: "Parties", valeur: n(jourFaits.length), desc: jourAbandons ? `${n(jourAbandons)} abandonnée${jourAbandons > 1 ? "s" : ""}` : undefined },
          { icone: "couronne", nom: "Meilleure série", valeur: `${n(meilleureSerieJour(jourFaits.map(([d]) => d)))} jour${meilleureSerieJour(jourFaits.map(([d]) => d)) > 1 ? "s" : ""}`, desc: "Jours de suite sans en manquer un" },
          { nom: "Série en cours", valeur: `${n(Socle.Jour.serie(jourFaits.map(([d]) => d), jourAuj()))} jour${Socle.Jour.serie(jourFaits.map(([d]) => d), jourAuj()) > 1 ? "s" : ""}` },
          { nom: "Erreurs en moyenne", valeur: jourFaits.length ? String(moy(jourFaits, ([, r]) => r[0])).replace(".", ",") : "–" },
          { icone: "couronne", nom: "Jours sans erreur", valeur: n(jourFaits.filter(([, r]) => r[0] === 0).length) },
          { icone: "couronne", nom: "Meilleur temps", valeur: jourFaits.length ? temps(Math.min(...jourFaits.map(([, r]) => r[1])) * 1000) : "–" },
          { nom: "Temps moyen", valeur: jourFaits.length ? temps(moy(jourFaits, ([, r]) => r[1]) * 1000) : "–" }] } : null,
        ...[...groupes].map(([titre, l]) => ({ titre: `Solo · ${titre}`, lignes: [
          { icone: "calendrier", nom: "Parties", valeur: n(l.length) },
          { icone: "couronne", nom: "Meilleur temps", valeur: temps(Math.min(...l.map(p => p.tempsMs || 0))) },
          { nom: "Temps moyen", valeur: temps(moy(l, p => p.tempsMs)) },
          { nom: "Tentatives en moyenne", valeur: moy(l, p => p.tentatives) },
          { nom: "Ratio d'erreurs", valeur: `${ratio(l)} %` },
          ...(l.some(p => p.v >= 2) ? (() => { const m = l.filter(p => p.v >= 2); return [
            { nom: "Mauvaise mémoire par partie", valeur: moy(m, p => p.erreursMemoire) },
            { nom: "Coups de chance par partie", valeur: moy(m, p => p.chance) },
            { icone: "couronne", nom: "Meilleure série", valeur: Math.max(...l.map(p => +p.meilleureSerie || 0)) }]; })() : [])] })),
        multi.length ? { titre: "Multijoueur", lignes: [
          { icone: "calendrier", nom: "Parties", valeur: n(multi.length) },
          { icone: "couronne", nom: "Victoires", valeur: n(classees.filter(p => p.rang === 1).length) },
          { nom: "Podiums", valeur: n(classees.filter(p => p.rang <= 3).length) }] } : null].filter(Boolean),
      graphique: { titre: "Évolution de la mémoire", points: evolution(solo), plage: "30 j", unite: "mauvaise mémoire pour 100 tentatives (plus c'est bas, mieux c'est)", format: v => `${Math.round(v)} %`,
        vide: "Joue au moins deux parties solo pour voir ton évolution." },
      historique: { titre: "10 dernières parties", vide: "Aucune partie pour le moment.", lignes: parties.slice(0, 10).map(p => p.mode === "multi"
        ? { nom: "Multijoueur", desc: date(p), valeur: `${p.rang === 1 ? "1er" : p.rang + "ème"} · ${pl(p.points, "pt", "pts")}`, onclick: () => resumePartie(p) }
        : { nom: libelle(p.n, p.colonnes, p.lignes), desc: date(p), valeur: `${temps(p.tempsMs)} · ${p.tentatives} tent.`, onclick: () => resumePartie(p) }) } });
  }
  Socle.nommerEcran(statistiques, "Statistiques");

  /* ---- mise à jour : une version plus récente est en ligne → proposer de la charger (jamais en pleine partie) */
  const plusRecente = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  let derniere = null, proposee = false;
  async function verifierVersion() {
    try { const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return; const v = (await r.json()).version; if (v && plusRecente(v, VERSION)) { derniere = v; proposer(); } } catch (e) {}
  }
  async function proposer() {
    if (!derniere || proposee || !Socle.enAccueil || document.querySelector(".voile:not(.cache)")) return;
    proposee = true;
    if (await dialogue("Mise à jour", `La version ${derniere} est disponible (tu as la ${VERSION}).`, [["Plus tard", false, "discret"], ["Mettre à jour", true]])) {
      try { const r = await navigator.serviceWorker?.getRegistration(); if (r) await Promise.race([r.update(), new Promise(f => setTimeout(f, 3000))]); } catch (e) {}
      try { for (const k of await caches.keys()) await caches.delete(k); } catch (e) {}
      sessionStorage.setItem("sw_recharge", "1"); location.replace(location.pathname + "?maj=" + Date.now());
    }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) verifierVersion(); });

  /* ---- démarrage */
  // aperçu d'un thème (écran Thèmes) : chrono, grille de cartes (deux paires retournées) et bouton
  function apercuTheme(ctx, p, l) {
    const f = getComputedStyle(document.body);
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = p.texte2; ctx.font = `600 11px ${f.getPropertyValue("--f-texte")}`; ctx.fillText("TEMPS", l / 2, 32);
    ctx.font = `700 28px ${f.getPropertyValue("--f-chiffres")}`; ctx.fillStyle = p.texte; ctx.fillText("01:42", l / 2, 66);
    const t = 52, e = 8, x0 = (l - (4 * t + 3 * e)) / 2, faces = { 0: p.bien, 5: p.bien, 2: p.mal, 11: p.mal };
    for (let i = 0; i < 12; i++) { const x = x0 + (i % 4) * (t + e), y = 92 + Math.floor(i / 4) * (t + e);
      ctx.fillStyle = faces[i] || p.tuile; ctx.beginPath(); ctx.roundRect(x, y, t, t, 8); ctx.fill(); }
    ctx.fillStyle = p.accent; ctx.beginPath(); ctx.roundRect(22, 282, l - 44, 38, 10); ctx.fill();
    ctx.fillStyle = p.sur_accent; ctx.font = `600 14px ${f.getPropertyValue("--f-texte")}`; ctx.textBaseline = "middle"; ctx.fillText("Bouton principal", l / 2, 301);
  }
  /* Page à retrouver après un rechargement (F5, tirer vers le bas sur téléphone), comme SMOUT 11.18 : à la sortie on note où l'on était (sessionStorage :
     survit au rechargement, pas à la fermeture de l'onglet) ; au démarrage on y retourne si c'était il y a moins de 5 minutes, sans passer par l'accueil.
     La Mémoire du jour reprend sa partie gardée ; un salon est rejoint par « Reprendre ». */
  let pageActuelle = null;
  addEventListener("pagehide", () => { try {
    const M = Socle.Salons, p = M && M.lobby && !M.spectateur ? "multi" : Socle.enAccueil ? null : pageActuelle;
    sessionStorage.setItem("remomy_page", JSON.stringify({ p, t: Date.now() })); } catch (e) {} });
  function restaurerPage() {
    let x = null; try { x = JSON.parse(sessionStorage.getItem("remomy_page") || "null"); sessionStorage.removeItem("remomy_page"); } catch (e) {}
    if (!x || !x.p || Date.now() - x.t > 300000 || (/[?&]test=/.test(location.search) && !/[?&]restaurer=1/.test(location.search))) return;
    const pages = { menuSolo, parametres, statistiques, jour: lancerJour,
      multi: () => { Socle.Salons.accueil(); setTimeout(() => { const b = document.querySelector(".reprise button"); if (b) b.click(); }, 600); } };
    try { if (pages[x.p]) pages[x.p](); } catch (e) {}
  }
  Remomy.demarrer = function () {
    const q = new URLSearchParams(location.search), direct = q.get("test") === "1" && q.has("c");
    Socle.demarrer({ id: "remomy", nom: "RÉMOMY", version: VERSION, logo, slogan: "Retrouvez les paires.", lettresTheme: ["R", "É", "M", "O", "Y"], apercuTheme, synchro: ["remomy_stats"],
      entrees: [{ titre: "Solo", sousTitre: "Seul face à ta mémoire", action: menuSolo, classe: ".solo" },
        { titre: "Multijoueur", sousTitre: "Salons publics ou entre amis", action: () => Socle.Salons.accueil(), classe: ".multi" },
        { titre: "Mémoire du jour", sousTitre: sousTitreJour, action: lancerJour, classe: ".mdj" }],
      statistiques, multi: Remomy.multi, amis: { ouvrir: uid => ficheJoueur(uid) }, accueilBas: () => classementJour(jourAuj()), serie: () => Socle.Jour.serie(lireJours(), jourAuj()),   // classement de la semaine sous les cartes, comme SMOUT
      notifications: { rappel: { nom: "Mémoire du jour", alerte: "la Mémoire du jour" }, ouvrir: page => { if (page === "jour") lancerJour(); } } });
    // accès direct aux tests : ?test=1&c=3&l=4&n=2&anim=0 lance tout de suite une partie
    if (!direct) restaurerPage();   // tout de suite après l'accueil, dans le même instant : pas de flash de l'accueil
    if (direct) Remomy.ecranPartie({ n: +(q.get("n") || 2), colonnes: +q.get("c"), lignes: +(q.get("l") || 4), animation: q.get("anim") !== "0",
      surFin: r => document.body.setAttribute("data-fin", JSON.stringify(r)), surQuitter: menuSolo });
    if (!direct) setTimeout(verifierVersion, 1500);
  };
  Remomy.menuSolo = menuSolo; Remomy.parametres = parametres; Remomy.resultats = resultats; Remomy.ecranStats = statistiques; Remomy.lancerPartie = lancerPartie; Remomy.lancerJour = lancerJour;
})();
