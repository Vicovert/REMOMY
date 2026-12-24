// Multijoueur dans les cas difficiles : nouvelle partie lancée pendant une mise en veille, cartes retournées vite, coupure de réseau pendant son tour,
// premières secondes d'une partie, joueur parti. (Partie normale : multi.js.)
const assert = require("node:assert");
const { preparer, sleep } = require("../robots");

(async () => {
  const T = await preparer("multi fiable", { parallele: 3 });
  const memeGrille = async (A, B) => JSON.stringify(await A.evaluate(() => REMOMY_MULTI.cases)) === JSON.stringify(await B.evaluate(() => REMOMY_MULTI.cases));
  const paires = p => p.evaluate(() => { const m = {}; REMOMY_MULTI.cases.forEach((c, i) => (m[c] = m[c] || []).push(i)); return Object.values(m); });
  const points = (p, uid) => p.evaluate(u => REMOMY_MULTI.pm.points[u], uid);
  const visibles = p => p.evaluate(() => [...document.querySelectorAll('.carte[data-etat="visible"]')].map(e => +e.dataset.i));
  const message = p => p.evaluate(() => { const e = document.querySelector(".jeu-msg:not(.cache)"); return e ? e.textContent : ""; });
  const solo = p => p.evaluate(() => localStorage.setItem("remomy_config", JSON.stringify({ n: 2, grille: [3, 4], animation: false, temps_multi: 60 })));   // petite grille, 60 s par tour

  // ---- l'hôte ramène au salon et relance pendant que B est en veille : B rejoint la nouvelle partie, pas l'ancienne
  T.bloc("nouvelle partie pendant une veille", async () => {
    const [A, B] = await Promise.all([T.joueur("Ana", { compte: false }), T.joueur("Bob", { compte: false })]); await T.salon(A, B); await T.partie(A, B); assert.ok(await memeGrille(A, B));
    await B.evaluate(() => { const l = Socle.Salons.lireSalon.bind(Socle.Salons); window.__veille = true; Socle.Salons.lireSalon = async () => { while (window.__veille) await new Promise(r => setTimeout(r, 50)); return l(); }; }); await sleep(600);
    await A.evaluate(() => { window.REMOMY_MULTI = null; Socle.Salons.ramenerAuSalon(); }); await T.partie(A); await sleep(300);
    await B.evaluate(() => { window.__veille = false; }); const t0 = Date.now(); while (Date.now() - t0 < 5000 && !(await memeGrille(A, B))) await sleep(100);
    assert.ok(await memeGrille(A, B), "au réveil, B a la grille de la partie en cours");
  });

  // ---- deux cartes touchées coup sur coup : la deuxième n'est pas perdue, même avec un réseau lent
  T.bloc("cartes retournées vite", async () => {
    const [A, B] = await Promise.all([T.joueur("Eva", { compte: false }), T.joueur("Flo", { compte: false })]); await solo(A); await T.salon(A, B); await T.partie(A, B);
    await T.reseau(A, { motif: "/partie/log/", methode: "PUT", delai: 300 }); const P = await paires(A);
    await T.clic(A, P[0][0]); await sleep(60); await T.clic(A, P[0][1]);
    for (const p of [A, B]) await T.attendre(p, u => REMOMY_MULTI.pm.points[u] === 1, `${p.nom} : série trouvée`, 6000, A.uid);
    // trois cartes d'un coup, les deux premières différentes : la troisième ne compte pas (elles se recachent, la main passe)
    await T.clic(A, P[1][0]); await T.clic(A, P[2][0]); await T.clic(A, P[1][1]);
    await T.attendre(B, u => REMOMY_MULTI.pm.actif === u, "la main passe à Flo", 8000, B.uid); assert.strictEqual(await points(A, A.uid), 1); assert.deepStrictEqual(await visibles(B), []);
  });

  // ---- coupure pendant son tour : on le dit, la carte touchée se retourne au retour du réseau (une seule), sans attendre un nouvel appui
  T.bloc("coupure pendant son tour", async () => {
    const [A, B] = await Promise.all([T.joueur("Gus", { compte: false }), T.joueur("Hal", { compte: false })]); await solo(A); await T.salon(A, B); await T.partie(A, B); const P = await paires(A);
    await A.setOfflineMode(true); await T.clic(A, P[0][0]); await T.attendre(A, () => !!document.querySelector(".jeu-msg:not(.cache)"), "message hors ligne", 5000);
    assert.match(await message(A), /Pas de connexion/); assert.deepStrictEqual(await visibles(A), [], "rien n'est montré hors ligne");
    await T.clic(A, P[1][0]); await T.clic(A, P[2][0]);
    await A.setOfflineMode(false); await T.attendre(A, i => document.querySelector(`.carte[data-i="${i}"]`).dataset.etat === "visible", "carte retournée au retour du réseau", 6000, P[0][0]);
    await T.attendre(A, () => !document.querySelector(".jeu-msg:not(.cache)"), "message retiré"); await sleep(700); assert.deepStrictEqual(await visibles(A), [P[0][0]], "les autres appuis hors ligne ne comptent pas");
    await T.clic(A, P[0][1]); for (const p of [A, B]) await T.attendre(p, u => REMOMY_MULTI.pm.points[u] === 1, `${p.nom} : série trouvée`, 6000, A.uid);
    // réponse perdue (la carte est bien enregistrée) : elle n'est pas rejouée deux fois
    await A.evaluate(() => { const f = window.fetch; let une = true; window.fetch = async (u, o) => { const r = await f(u, o); if (une && o && o.method === "PUT" && /partie\/log/.test(u)) { une = false; throw new TypeError("Failed to fetch"); } return r; }; });
    await T.clic(A, P[1][0]); await T.attendre(B, i => document.querySelector(`.carte[data-i="${i}"]`).dataset.etat === "visible", "carte vue par Hal", 6000, P[1][0]); await sleep(1500);
    assert.deepStrictEqual([await visibles(A), await visibles(B), await message(A)], [[P[1][0]], [P[1][0]], ""]);
  });

  // ---- premières secondes : jamais « Déconnecté » ni « ? » avant la première lecture ; un joueur parti garde son nom, même après un rechargement
  T.bloc("noms des joueurs", async () => {
    const [A, B, C] = await Promise.all(["Ivy", "Jo", "Kim"].map(n => T.joueur(n, { compte: false }))); await solo(A); const code = await T.salon(A, B, C);
    for (const p of [A, B]) await p.evaluate(() => { window.VUS = new Set(); new MutationObserver(() => document.querySelectorAll(".mj-etat, .mj-nom .n, .qui").forEach(e => window.VUS.add(e.textContent))).observe(document.getElementById("app"), { childList: true, subtree: true, characterData: true }); });
    await T.partie(A, B, C); await sleep(800);
    for (const p of [A, B]) { const l = await p.evaluate(() => [...window.VUS]); assert.ok(l.length >= 3 && !l.some(t => /Déconnecté|A quitté|\?/.test(t)), `${p.nom} a vu : ${l.join(", ")}`); }
    await C.evaluate(async () => { await Socle.Salons.quitter(); Socle.Salons.accueil(); }); await T.attendreEtat(s => !s.remomy.lobbies[code].players[C.uid], "Kim est parti");
    await B.reload({ waitUntil: "load" }); await T.menu(B, "Multijoueur"); await T.attendre(B, () => !!document.querySelector(".reprise button"), "Reprendre"); await B.evaluate(() => { [...document.querySelectorAll(".reprise button")].find(b => /Reprendre/.test(b.textContent)).click(); });
    await T.attendre(B, () => !!document.querySelector(".mj-barre"), "partie reprise"); await T.attendre(B, u => /Kim/.test(document.querySelector(`.mj-j[data-uid="${u}"]`).textContent), "Kim, pas « ? »", 4000, C.uid);
  });

  // ---- partie terminée, page fermée aussitôt (avant l'écran des résultats) : elle compte dans les statistiques, une seule fois ; de même en solo
  T.bloc("partie finie, page fermée", async () => {
    const [A, B] = await Promise.all([T.joueur("Nat", { compte: false }), T.joueur("Oli", { compte: false })]), parties = p => p.evaluate(() => JSON.parse(localStorage.remomy_stats || '{"parties":[]}').parties);
    await solo(A); await A.evaluate(() => { Remomy.lancerPartie(); }); const P = await T.paires(A); for (const s of P) for (const i of s) await T.clic(A, i); await A.reload({ waitUntil: "load" });
    assert.strictEqual((await parties(A)).length, 1, "solo : partie comptée");
    await T.salon(A, B); await T.partie(A, B); for (const s of await paires(A)) for (const i of s) await T.retourner(A, i);
    await T.attendre(B, () => REMOMY_MULTI.pm.fin(), "partie finie chez B"); await B.reload({ waitUntil: "load" }); const l = await parties(B); assert.deepStrictEqual(l.map(x => [x.mode, x.points]), [["multi", 0]], "multijoueur : partie comptée");
    await T.attendre(A, () => !!document.querySelector(".podium"), "résultats"); assert.strictEqual((await parties(A)).filter(x => x.mode === "multi").length, 1, "une seule fois");
  });

  // ---- la bulle du chat ne cache aucune carte, quels que soient le téléphone (droit ou couché) et la grille
  T.bloc("bulle de chat", async () => {
    const [A, B] = await Promise.all([T.joueur("Lou", { compte: false }), T.joueur("Max", { compte: false })]), caches = [];
    for (const [n, g] of [[2, [4, 4]], [2, [6, 4]], [3, [6, 6]], [4, [4, 5]], [4, [6, 8]]]) {
      await A.evaluate((n, g) => Socle.configJeu("remomy").maj({ n, grille: g, grilles: { [n]: g } }), n, g); await T.salon(A, B); await T.partie(A, B); await T.attendre(A, () => !!document.querySelector(".chat-bouton"), "bulle");
      for (const [width, height] of [[390, 844], [375, 667], [360, 640], [320, 568], [667, 375], [844, 390], [768, 1024]]) {
        await A.setViewport({ width, height }); await sleep(120);
        const r = await A.evaluate(() => { const r = document.querySelector(".chat-bouton").getBoundingClientRect(); return { visible: r.width > 0, sous: [...document.querySelectorAll(".carte")].filter(e => { const q = e.getBoundingClientRect(); return q.right > r.left && q.left < r.right && q.bottom > r.top && q.top < r.bottom; }).length, taille: Math.round(document.querySelector(".carte").getBoundingClientRect().width), deborde: [...document.querySelectorAll(".page-jeu button, .mj-barre")].filter(e => e.offsetParent && !e.closest(".mj-joueurs") && !e.closest(".jeu-grille") && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.getAttribute("aria-label") || e.className) }; });
        if (r.deborde.length) caches.push(`${width}×${height} : hors de l'écran : ${r.deborde.join(", ")}`);
        assert.ok(r.visible, "bulle visible"); if (r.sous || r.taille < 22) caches.push(`${width}×${height}, grille ${g.join("×")} : ${r.sous} carte(s) cachée(s), cartes de ${r.taille} px`);
      }
      for (const p of [A, B]) await p.evaluate(async () => { await Socle.Salons.quitter(); Socle.accueil(); });
    }
    assert.deepStrictEqual(caches, []);
  });
  await T.lancer();
})().catch(e => { console.error(e); process.exit(1); });
