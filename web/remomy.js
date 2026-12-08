/* REMOMY — accueil, menu solo, paramètres, résultats, statistiques (le jeu lui-même est dans grille.js). */
"use strict";
(function () {
  const { h, ecran, entete, bouton, segments, interrupteur, ligneReglage, groupeReglages, mmss, svg } = Socle.dom;
  const cfg = Socle.configJeu("remomy");
  let version = "1.0";

  /* ---- réglages (toujours corrigés : jamais de partie impossible) */
  Remomy.config = function () {
    const c = cfg.lire(), n = [2, 3, 4].includes(c.n) ? c.n : 2;
    const g = Array.isArray(c.grille) && c.grille.length === 2 ? c.grille : [4, 4];
    return { n, grille: Remomy.corrigerGrille(n, g), animation: c.animation !== false };
  };

  /* ---- statistiques : remomy_stats = { parties: [...] }, les 500 dernières parties, la plus récente en premier */
  Remomy.lireStats = function () {
    try { const v = JSON.parse(localStorage.getItem("remomy_stats")); return v && Array.isArray(v.parties) ? { parties: v.parties.filter(p => p && typeof p === "object") } : { parties: [] }; }
    catch (e) { return { parties: [] }; }
  };
  Remomy.enregistrerPartie = function (resultat) {
    const s = Remomy.lireStats(); s.parties.unshift(resultat); s.parties = s.parties.slice(0, 500);
    try { localStorage.setItem("remomy_stats", JSON.stringify(s)); } catch (e) {}
  };

  /* ---- logo : six cartes de couleur */
  function logo() {
    const C = Remomy.COULEURS_CARTES;
    return h("div.logo-remomy", {}, ...[..."REMOMY"].map((lettre, i) => { const col = C[[0, 6, 2, 7, 3, 9][i]];
      return h("div.logo-carte", { style: { background: col, color: Socle.couleurs.contraste(col, "#ffffff", "#14182a") } }, lettre); }));
  }

  const resume = c => `Par ${c.n} · ${c.grille[0]}×${c.grille[1]}`;
  const tailleTitre = () => `${Math.min(64, Math.floor((window.innerWidth - 80) / 6.4))}px`;
  // un chiffre ou un temps avec son intitulé (comme les stats de SMOUT)
  const stat = (titre, valeur, taille = 34) => h("div.stat", {}, h("div.caps", {}, titre),
    h("div", { style: { whiteSpace: "nowrap" } }, h("span.v", { style: { fontSize: `calc(min(${taille}px, ${(taille / 5.2).toFixed(2)}vw))` } }, String(valeur))));
  const temps = ms => mmss(Math.floor((ms || 0) / 1000));

  /* ---- menu solo : titre en cartes, grand bouton « Jouer », puis Paramètres (comme le menu Solo de SMOUT) */
  function menuSolo() {
    const c = Remomy.config();
    const carte = (cls, ico, t, sous, f) => h("button.carte-menu" + cls, { onclick: f }, h("span.ico", { html: svg(ico) }), h("div", {}, h("div.t", {}, t), h("div.s", {}, sous)));
    const titre = h("div.logo-remomy.titre-solo", {}, ...[..."SOLO"].map((ch, i) => { const k = i % 2 ? "mal" : "bien";
      return h("div.logo-carte", { style: { background: `var(--${k})`, color: `var(--sur-${k})`, width: tailleTitre() } }, ch); }));
    ecran(entete("", Socle.accueil),
      h("div.centre", { style: { flex: 1, justifyContent: "safe center", gap: "12px", padding: "0 0 40px" } },
        titre,
        h("div.t2", { style: { fontSize: "18px", margin: "6px 0 14px", textAlign: "center" } }, "À votre rythme"),
        h("div.menu-ligne", {}, carte(".hero", "jouer", "Jouer", "Retrouvez toutes les paires", lancerPartie)),
        h("div.menu-ligne.petites", {}, carte(".params", "engrenage", "Paramètres", resume(c), parametres))));
  }
  Socle.nommerEcran(menuSolo, "Solo");

  /* ---- paramètres : cartes identiques, grille, animation de début */
  function parametres() {
    const c = Remomy.config(), liste = Remomy.GRILLES[c.n].map(([a, b]) => `${a}×${b}`);
    const reglerN = v => { cfg.maj({ n: v, grille: Remomy.corrigerGrille(v, c.grille) }); parametres(); };
    const reglerGrille = txt => { const [a, b] = txt.split("×").map(Number); cfg.maj({ grille: [a, b] }); };
    ecran(entete("", menuSolo), h("div.rg.page-parametres", {}, h("div.rg-titre", {}, "Paramètres"),
      ...groupeReglages("Partie",
        ligneReglage("regle", "Cartes identiques", segments([2, 3, 4], c.n, reglerN)),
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
      h("div.t2", { style: { fontSize: "17px" } }, `Par ${r.n} · ${r.colonnes}×${r.lignes}`),
      h("div.titre", { style: { fontSize: "min(52px, 10vw)", margin: "6px 0" } }, "Bravo !"),
      h("div.stats", { style: { margin: "22px 0 10px", gap: "min(68px, 7.5vw)" } }, stat("Temps", temps(r.tempsMs)), stat("Tentatives", r.tentatives), stat("Erreurs", r.erreurs)),
      h("div.stats", { style: { margin: "0 0 26px", gap: "min(68px, 7.5vw)" } }, stat("Erreurs de mémoire", r.erreursMemoire, 22), stat("Meilleure série", r.meilleureSerie, 22)),
      h("div.ligne", { style: { gap: "16px", flexWrap: "wrap", justifyContent: "center" } },
        bouton("Rejouer", lancerPartie, { largeur: 210, grand: true }), bouton("Retour", menuSolo, { largeur: 230, grand: true, variante: "discret" }))));
  }

  /* ---- statistiques */
  function statistiques() {
    const { parties } = Remomy.lireStats(), groupes = new Map();
    for (const p of parties) { const k = `Par ${p.n} · ${p.colonnes}×${p.lignes}`; if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(p); }
    const moy = (l, f) => Math.round(l.reduce((a, p) => a + (+f(p) || 0), 0) / l.length * 10) / 10;
    const panneau = (titre, ...stats) => h("div.panneau", { style: { padding: "20px", flex: "1 1 280px" } }, h("div.gras", { style: { fontSize: "18px" } }, titre),
      h("div.ligne", { style: { gap: "14px", margin: "8px 0 0", flexWrap: "wrap" } }, ...stats));
    const blocs = [...groupes].map(([titre, l]) => panneau(titre, stat("Parties", l.length, 22), stat("Meilleur", temps(Math.min(...l.map(p => p.tempsMs || 0))), 22),
      stat("Temps moyen", temps(moy(l, p => p.tempsMs)), 22), stat("Tentatives", moy(l, p => p.tentatives), 22)));
    const hist = parties.slice(0, 10).map(p => { const d = new Date(p.date);
      return h("div.r", {}, h("span.chiffres", {}, `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`), h("span", {}, `Par ${p.n} · ${p.colonnes}×${p.lignes}`), h("span"),
        h("span.chiffres", {}, temps(p.tempsMs)), h("span.chiffres", {}, `${p.tentatives} tent.`)); });
    ecran(entete("", Socle.accueil), h("div", { style: { padding: "0 4vw 30px" } },
      h("div.titre", { style: { fontSize: "46px", margin: "0 0 18px" } }, "Statistiques"),
      h("div.ligne", { style: { gap: "16px", flexWrap: "wrap", alignItems: "stretch" } }, panneau("Total", stat("Parties", parties.length, 22)), ...blocs),
      h("div.panneau", { style: { padding: "20px", marginTop: "16px" } }, h("div.gras", { style: { fontSize: "18px", marginBottom: "8px" } }, "Dernières parties"),
        hist.length ? h("div.historique", {}, ...hist) : h("div.t2", {}, "Aucune partie pour le moment."))));
  }
  Socle.nommerEcran(statistiques, "Statistiques");

  /* ---- démarrage */
  Remomy.demarrer = async function () {
    const q = new URLSearchParams(location.search), direct = q.get("test") === "1" && q.has("c");
    if (!direct) { try { const r = await fetch("version.json?t=" + Date.now()); if (r.ok) version = (await r.json()).version || version; } catch (e) {} }
    Socle.demarrer({ id: "remomy", nom: "REMOMY", version, slogan: "Le Memory revisité.", logo,
      entrees: [{ titre: "Solo", sousTitre: "Seul contre le chrono", action: menuSolo, classe: ".solo" }],
      statistiques });
    // accès direct aux tests : ?test=1&c=3&l=4&n=2&anim=0 lance tout de suite une partie
    if (direct) Remomy.ecranPartie({ n: +(q.get("n") || 2), colonnes: +q.get("c"), lignes: +(q.get("l") || 4), animation: q.get("anim") !== "0",
      surFin: r => document.body.setAttribute("data-fin", JSON.stringify(r)), surQuitter: menuSolo });
  };
  Remomy.menuSolo = menuSolo; Remomy.parametres = parametres; Remomy.resultats = resultats; Remomy.ecranStats = statistiques; Remomy.lancerPartie = lancerPartie;
})();
