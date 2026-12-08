/* REMOMY — accueil, menu solo, paramètres, résultats, statistiques (le jeu lui-même est dans grille.js). */
"use strict";
(function () {
  const { h, ecran, entete, bouton, segments, interrupteur, caseACocher, ligneReglage, groupeReglages, mmss } = Socle.dom;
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

  /* ---- menu solo */
  function menuSolo() {
    const c = Remomy.config();
    ecran(entete("", Socle.accueil),
      h("div.centre.menu-solo", {},
        h("div.rg-titre", {}, "Solo"),
        h("div.t2", { style: { fontSize: "18px", margin: "0 0 18px" } }, resume(c) + (c.animation ? "" : " · sans animation")),
        bouton("Jouer", lancerPartie, { grand: true, largeur: 300 }),
        bouton("Paramètres", parametres, { variante: "discret", largeur: 300 })));
  }
  Socle.nommerEcran(menuSolo, "Solo");

  /* ---- paramètres : cartes identiques, grille, animation de début */
  function parametres() {
    const c = Remomy.config(), liste = Remomy.GRILLES[c.n].map(([a, b]) => `${a}×${b}`);
    const reglerN = v => { const g = Remomy.corrigerGrille(v, c.grille); cfg.maj({ n: v, grille: g }); parametres(); };
    const reglerGrille = txt => { const [a, b] = txt.split("×").map(Number); cfg.maj({ grille: [a, b] }); };
    ecran(entete("", menuSolo), h("div.rg.page-parametres", {}, h("div.rg-titre", {}, "Paramètres"),
      ...groupeReglages("Partie",
        ligneReglage("regle", "Cartes identiques", segments([2, 3, 4], c.n, reglerN), { desc: "Combien de cartes à retrouver à chaque fois" }),
        ligneReglage("lignes", "Grille", segments(liste, `${c.grille[0]}×${c.grille[1]}`, reglerGrille), { desc: "Colonnes × lignes", dessous: true }),
        ligneReglage("rafraichir", "Animation de début", caseACocher("Activée", c.animation, v => cfg.maj({ animation: v })), { desc: "Cartes montrées dans l'ordre, puis mélangées" }))));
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
    const ligne = (nom, v) => ligneReglage("stats", nom, h("div.valeur-stat", {}, String(v)));
    ecran(h("div.centre.resultats", {},
      h("div.rg-titre", {}, "Bravo !"), h("div.t2", { style: { fontSize: "16px" } }, `Par ${r.n} · ${r.colonnes}×${r.lignes}`),
      h("div.temps-final", {}, mmss(Math.floor(r.tempsMs / 1000))),
      h("div.rg", { style: { width: "min(420px, 92vw)" } }, ...groupeReglages("Ta partie",
        ligne("Tentatives", r.tentatives), ligne("Erreurs", r.erreurs), ligne("Erreurs de mémoire", r.erreursMemoire), ligne("Meilleure série", r.meilleureSerie))),
      h("div.ligne", { style: { gap: "12px", marginTop: "22px" } }, bouton("Rejouer", lancerPartie, { grand: true }), bouton("Menu", menuSolo, { variante: "discret", grand: true }))));
  }

  /* ---- statistiques */
  function statistiques() {
    const { parties } = Remomy.lireStats(), groupes = new Map();
    for (const p of parties) { const k = `Par ${p.n} · ${p.colonnes}×${p.lignes}`; if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(p); }
    const moy = (l, f) => Math.round(l.reduce((a, p) => a + (+f(p) || 0), 0) / l.length * 10) / 10;
    const ligne = (nom, v) => ligneReglage("stats", nom, h("div.valeur-stat", {}, String(v)));
    const blocs = [...groupes].map(([titre, l]) => groupeReglages(`${titre} (${l.length} partie${l.length > 1 ? "s" : ""})`,
      ligne("Meilleur temps", mmss(Math.floor(Math.min(...l.map(p => p.tempsMs || 0)) / 1000))),
      ligne("Temps moyen", mmss(Math.floor(moy(l, p => p.tempsMs) / 1000))), ligne("Tentatives en moyenne", moy(l, p => p.tentatives)))).flat();
    const dernieres = parties.slice(0, 10).map(p => h("div.rg-l", {}, h("div.rg-t", {}, h("div.rg-n", {}, `Par ${p.n} · ${p.colonnes}×${p.lignes}`), h("div.rg-d", {}, new Date(p.date).toLocaleDateString("fr-FR"))),
      h("div.valeur-stat", {}, `${mmss(Math.floor((p.tempsMs || 0) / 1000))} · ${p.tentatives} tent.`)));
    ecran(entete("", Socle.accueil), h("div.rg.page-reglages", {}, h("div.rg-titre", {}, "Statistiques"),
      ...groupeReglages("Total", ligne("Parties jouées", parties.length)), ...blocs,
      dernieres.length ? groupeReglages("10 dernières parties", ...dernieres) : null));
  }
  Socle.nommerEcran(statistiques, "Statistiques");

  /* ---- démarrage */
  Remomy.demarrer = async function () {
    const q = new URLSearchParams(location.search), direct = q.get("test") === "1" && q.has("c");
    if (!direct) { try { const r = await fetch("version.json?t=" + Date.now()); if (r.ok) version = (await r.json()).version || version; } catch (e) {} }
    Socle.demarrer({ id: "remomy", nom: "REMOMY", version, slogan: "Le Memory revisité.", logo,
      entrees: [{ titre: "Solo", sousTitre: "Réglages, statistiques", action: menuSolo, classe: ".solo" }],
      statistiques });
    // accès direct aux tests : ?test=1&c=3&l=4&n=2&anim=0 lance tout de suite une partie
    if (direct) Remomy.ecranPartie({ n: +(q.get("n") || 2), colonnes: +q.get("c"), lignes: +(q.get("l") || 4), animation: q.get("anim") !== "0",
      surFin: r => document.body.setAttribute("data-fin", JSON.stringify(r)), surQuitter: menuSolo });
  };
  Remomy.menuSolo = menuSolo; Remomy.parametres = parametres; Remomy.resultats = resultats; Remomy.ecranStats = statistiques; Remomy.lancerPartie = lancerPartie;
})();
