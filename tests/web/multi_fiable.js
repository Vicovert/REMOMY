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
  await T.lancer();
})().catch(e => { console.error(e); process.exit(1); });
