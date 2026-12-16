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
  const noterJour = d => cfg.maj({ jours: [...new Set([...lireJours(), d])].sort().slice(-90) });
  const resultatJour = async d => { const r = await Socle.FB.req("GET", `/remomy/jour/${d}/${Socle.FB.uid}`); return r.ok ? { ok: true, r: r.data } : { ok: false }; };
  const ecrireJour = (d, e, t, ab = false) => Socle.FB.ok("PUT", `/remomy/jour/${d}/${Socle.FB.uid}`, { e, t: Math.round(t * 10) / 10, n: Socle.pseudo().slice(0, 40), ...(ab ? { a: 1 } : {}) });

  // résultat du jour gardé dans la config (synchronisée avec le compte) : { d, e, t, suite?, ab? }
  const resultatLocal = () => { const r = cfg.lire().jour_resultat; return r && r.d === jourAuj() ? r : null; };
  const garderResultat = (d, r) => { if (!r.ab) noterJour(d); cfg.maj({ jour_resultat: { d, e: r.e, t: r.t, ...(r.suite ? { suite: r.suite } : {}), ...(r.ab ? { ab: true } : {}) }, jour_commence: null }); };
  // texte de la carte de l'accueil
  const sousTitreJour = () => {
    const r = resultatLocal(); if (!r) return "Même grille pour tous, une par jour";
    return `${r.ab ? "Abandonnée" : `Fait : ${r.e} erreur${r.e > 1 ? "s" : ""}`} · prochaine grille dans ${Socle.Jour.avantDemain()}`;
  };

  async function abandonnerJour(d) {
    await ecrireJour(d, 0, 0, true); garderResultat(d, { e: 0, t: 0, ab: true });
    if (Socle.Notifs) Socle.Notifs.publierJoue(d, Socle.Jour.serie(lireJours(), d));   // plus de rappel aujourd'hui
  }

  async function lancerJour() {
    if (!Socle.Compte.email()) {
      if (await dialogue("Mémoire du jour", "La Mémoire du jour se joue avec un compte : ton résultat compte dans le classement de la semaine et te suit sur tous tes appareils.", [["Annuler", false, "discret"], ["Se connecter", true]]))
        Socle.ouvrirCompte(() => (Socle.Compte.email() ? lancerJour() : Socle.accueil()));
      return;
    }
    const d = jourAuj();
    if (resultatLocal()) return resumeJour(d, resultatLocal());
    const lu = await resultatJour(d);
    if (!lu.ok) { await dialogue("Mémoire du jour", "Connexion au serveur impossible : vérifie ta connexion internet.", [["OK", true]]); return; }
    if (lu.r) { const r = { e: lu.r.e, t: lu.r.t, ...(lu.r.a ? { ab: true } : {}) }; garderResultat(d, r); Socle.accueil(); return resumeJour(d, r); }
    // commencée puis quittée ou rechargée : perdue (on a vu la grille)
    if (cfg.lire().jour_commence === d) { await abandonnerJour(d); return Socle.accueil(); }
    cfg.maj({ jour_commence: d });
    const defi = Remomy.defiDuJour(Socle.Jour.graine(d));
    Remomy.ecranPartie({ n: defi.n, colonnes: defi.colonnes, lignes: defi.lignes, animation: false, cases: defi.cases, jour: { ordre: defi.ordre, rythmeMs: RYTHME_MS },
      surFin: async r => {
        document.body.setAttribute("data-fin", JSON.stringify(r));
        const t = r.tempsMs / 1000; await ecrireJour(d, r.erreurs, t); garderResultat(d, { e: r.erreurs, t, suite: r.suite }); await ecrireSerie(d);
        if (Socle.Notifs) Socle.Notifs.publierJoue(d, Socle.Jour.serie(lireJours(), d));
        Socle.accueil();   // le classement de la semaine est sous les cartes de l'accueil
      },
      surQuitter: async () => { await abandonnerJour(d); Socle.accueil(); } });
  }

  // texte à partager : un carré par tour (vert = série trouvée, rouge = tour raté), sans révéler la grille
  const texteDePartage = (d, r) => `RÉMOMY · Mémoire du jour ${d.slice(8)}/${d.slice(5, 7)}\n${r.suite ? [...r.suite].map(c => c === "o" ? "🟩" : "🟥").join("") + "\n" : ""}${r.e} erreur${r.e > 1 ? "s" : ""} · ${mmss(Math.round(r.t))}\nhttps://vicovert.github.io/REMOMY/`;

  // résumé du jour en fenêtre (comme le résumé d'une partie) : résultat, série, partage
  function resumeJour(d, r) {
    const serie = Socle.Jour.serie(lireJours(), d), ab = !!r.ab;
    const msg = h("div.t2", { style: { minHeight: "18px" } });
    const partager = async () => {
      const t = texteDePartage(d, r);
      try { if (navigator.share) { await navigator.share({ text: t }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(t); msg.textContent = "Résultat copié !"; } catch (e) { msg.textContent = "Copie impossible sur cet appareil."; }
    };
    let o;
    const corps = [h("div.caps", {}, `Mémoire du jour · ${dateLongue(d)}`),
      h("div.titre", { style: { fontSize: "26px" } }, ab ? "Partie abandonnée" : r.e === 0 ? "Sans aucune erreur !" : `Terminé en ${r.e} erreur${r.e > 1 ? "s" : ""}`),
      r.suite ? h("div.mini-suite", {}, ...[...r.suite].map(c => h("i" + (c === "x" ? ".x" : ""), {}))) : null,
      h("div.stats", { style: { gap: "22px", justifyContent: "center" } }, ...(ab ? [] : [stat("Temps", temps(r.t * 1000), 22)]), stat("Erreurs", r.e, 22), stat("Série", `🔥 ${serie}`, 22)),
      h("div.t2", {}, "Prochaine grille dans ", h("b", {}, Socle.Jour.avantDemain())),
      ab ? null : bouton("Partager mon résultat", partager, { largeur: 240 }), msg,
      bouton("Fermer", () => o.remove(), { variante: "discret", largeur: 140 })];
    o = superposition(h("div.resume-partie", {}, ...corps.filter(Boolean)), Math.min(460, window.innerWidth - 24)); o.classList.add("voile-resume"); o.onclick = e => { if (e.target === o) o.remove(); }; o.montrer();
  }
  Remomy.resumeJour = resumeJour;

  // classement de la semaine (comme le mot du jour de SMOUT) : jours terminés (la série), puis erreurs moyennes, puis temps moyen
  /* série de jours de chacun : /remomy/series/<uid> = { n, d } (écrite à chaque jour terminé) ; podium de chaque semaine : /remomy/podiums/<lundi>
     (écrit une seule fois, par le premier qui ouvre le jeu après la fin de la semaine) ; sert aux coupes 🏆 (semaines gagnées) */
  const ecrireSerie = d => Socle.FB.ok("PUT", `/remomy/series/${Socle.FB.uid}`, { n: Socle.Jour.serie(lireJours(), d), d });
  async function classementJour(d) {
    const semaine = Socle.Jour.semaine(d).filter(x => x <= d), jours = {}, hier = Socle.Jour.decaler(d, -1);
    const prevSem = Socle.Jour.semaine(Socle.Jour.decaler(semaine[0], -7)), prevJours = {};
    const lire = async (chemin, dest, cle) => { const r = await Socle.FB.req("GET", chemin); if (r.ok && r.data) dest[cle] = r.data; };
    const series = {}, podiums = {};
    await Promise.all([...semaine.map(x => lire(`/remomy/jour/${x}`, jours, x)), ...prevSem.map(x => lire(`/remomy/jour/${x}`, prevJours, x)),
      lire("/remomy/series", series, "v"), lire("/remomy/podiums", podiums, "v")]);
    const l = Remomy.classementSemaine(jours, semaine, d), prev = Remomy.classementSemaine(prevJours, prevSem, prevSem[6]);
    const pod = Remomy.podiumSemaine(prev);
    if (pod && Socle.Compte.email() && !(podiums.v || {})[prevSem[0]]) { Socle.FB.ok("PUT", `/remomy/podiums/${prevSem[0]}`, pod); (podiums.v = podiums.v || {})[prevSem[0]] = pod; }
    const coupes = Remomy.coupes(podiums.v), rangPrec = Object.fromEntries(prev.map(x => [x.uid, x.rang]));
    const MED = ["🥇", "🥈", "🥉"], ordinal = r => (r === 1 ? "1er" : r + "e");
    const aujourdhui = a => a ? (a.a ? "abandonné" : `${a.e} erreur${a.e > 1 ? "s" : ""}`) : "pas joué";
    const moy = x => x.jours ? String(Math.round(x.erreursMoy * 10) / 10).replace(".", ",") : "–";
    const serieDe = x => Remomy.serieEnCours((series.v || {})[x.uid], d, hier);
    const moi = prev.find(x => x.uid === Socle.FB.uid);
    return Socle.classement({ titre: "Classement de la semaine", colonnes: ["Sem. dernière", "Jours", "Erreurs moy.", "Temps moy."], vide: "Personne n'a encore joué cette semaine.",
      note: Socle.Compte.email() ? "" : "Crée un compte pour apparaître dans le classement.",
      precedent: prev.length ? { titre: "Semaine dernière", podium: prev.slice(0, 3).map((x, k) => `${MED[k]} ${Socle.capitaliser(x.pseudo || "?")}`), moi: moi ? ordinal(moi.rang) : null } : null,
      lignes: l.map(x => { const r = rangPrec[x.uid], s = serieDe(x), c = coupes[x.uid] || 0;
        return { rang: x.rang, pseudo: x.pseudo || "?", moi: x.uid === Socle.FB.uid, det: `Aujourd'hui : ${aujourdhui(x.aujourdhui)}`, detTon: x.aujourdhui ? (x.aujourdhui.a ? "rate" : x.aujourdhui.e === 0 ? "ok" : undefined) : undefined,
          badges: [{ classe: "flamme" + (s ? "" : ".zero"), texte: s ? "🔥 " + s : "0", titre: "Jours de suite" }, ...(c ? [{ classe: "coupe", texte: "🏆 " + c, titre: "Semaines gagnées" }] : [])],
          cellules: [{ texte: r ? ordinal(r) : "–", medaille: r && r <= 3 ? MED[r - 1] : undefined, brut: true },
            { texte: String(x.jours), ton: "serie" }, { texte: moy(x), ton: !x.jours ? "pas" : x.erreursMoy <= 1.5 ? "ok" : x.erreursMoy <= 3 ? "moyen" : "rate" }, { texte: x.jours ? mmss(Math.round(x.tempsMoyen)) : "–", ton: "temps" }] }; }) });
  }

  /* ---- paramètres : mode (Duo / Trio / Quatro), grille, animation de début */
  function parametres() {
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
    const c = Remomy.config();
    document.body.removeAttribute("data-fin");
    Remomy.ecranPartie({ n: c.n, colonnes: c.grille[0], lignes: c.grille[1], animation: c.animation,
      surFin: r => { document.body.setAttribute("data-fin", JSON.stringify(r)); Remomy.enregistrerPartie(r); resultats(r); },
      surQuitter: menuSolo });
  }

  /* ---- résultats */
  function resultats(r) {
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
    const { parties } = Remomy.lireStats(), n = x => Socle.Stats.nombre(x), pl = (k, un, plus) => `${n(k)} ${k > 1 ? plus : un}`;
    const solo = parties.filter(p => p.mode !== "multi"), multi = parties.filter(p => p.mode === "multi"), groupes = new Map();
    for (const p of solo) { const k = libelle(p.n, p.colonnes, p.lignes); if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(p); }
    const moy = (l, f) => Math.round(l.reduce((a, p) => a + (+f(p) || 0), 0) / l.length * 10) / 10;
    const ratio = l => { const t = l.reduce((a, p) => a + (+p.tentatives || 0), 0); return t ? Math.round(100 * l.reduce((a, p) => a + (+p.erreurs || 0), 0) / t) : 0; };
    const classees = multi.filter(p => p.joueurs > 1);
    const date = p => new Date(p.date).toLocaleDateString("fr-FR");
    Socle.Stats.page({ retour: Socle.accueil, nomRetour: "Accueil",
      groupes: [
        { titre: "Total", lignes: [{ nom: "Parties jouées", valeur: n(parties.length), desc: `Solo ${n(solo.length)} · Multijoueur ${n(multi.length)}` }] },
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
  Remomy.demarrer = function () {
    const q = new URLSearchParams(location.search), direct = q.get("test") === "1" && q.has("c");
    Socle.demarrer({ id: "remomy", nom: "RÉMOMY", version: VERSION, logo, slogan: "Retrouvez les paires.", lettresTheme: ["R", "É", "M", "O", "Y"], apercuTheme, synchro: ["remomy_stats"],
      entrees: [{ titre: "Solo", sousTitre: "Seul face à ta mémoire", action: menuSolo, classe: ".solo" },
        { titre: "Multijoueur", sousTitre: "Salons publics ou entre amis", action: () => Socle.Salons.accueil(), classe: ".multi" },
        { titre: "Mémoire du jour", sousTitre: sousTitreJour, action: lancerJour, classe: ".jour" }],
      statistiques, multi: Remomy.multi, accueilBas: () => classementJour(jourAuj()), serie: () => Socle.Jour.serie(lireJours(), jourAuj()),   // classement de la semaine sous les cartes, comme SMOUT
      notifications: { rappel: { nom: "Mémoire du jour", alerte: "la Mémoire du jour" }, ouvrir: page => { if (page === "jour") lancerJour(); } } });
    // accès direct aux tests : ?test=1&c=3&l=4&n=2&anim=0 lance tout de suite une partie
    if (direct) Remomy.ecranPartie({ n: +(q.get("n") || 2), colonnes: +q.get("c"), lignes: +(q.get("l") || 4), animation: q.get("anim") !== "0",
      surFin: r => document.body.setAttribute("data-fin", JSON.stringify(r)), surQuitter: menuSolo });
    if (!direct) setTimeout(verifierVersion, 1500);
  };
  Remomy.menuSolo = menuSolo; Remomy.parametres = parametres; Remomy.resultats = resultats; Remomy.ecranStats = statistiques; Remomy.lancerPartie = lancerPartie; Remomy.lancerJour = lancerJour;
})();
