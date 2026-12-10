// Multijoueur de RÉMOMY contre le faux serveur Firebase du socle ($SOCLE_DIR/tests/fb/serveur.js), qui applique les vraies règles
// (/socle du socle + database.rules.json de RÉMOMY ; pas d'animation de début, temps par joueur réglable). Trois robots (navigateurs séparés) : réglages du salon = ceux du solo de
// l'hôte, partie chacun son tour (série trouvée = 1 point et on rejoue, tour raté = au suivant), rechargement en pleine partie,
// joueur qui quitte (sauté), temps du tour dépassé (au suivant), fin, classement, « Rejouer dans ce salon ».
const puppeteer = require("puppeteer-core");
const assert = require("node:assert");
const path = require("path");
const SOCLE = path.resolve(process.env.SOCLE_DIR || path.join(__dirname, "../../../socle_jeux"));
const { demarrer } = require(path.join(SOCLE, "tests/fb/serveur"));
const BASE = process.env.REMOMY_SITE || "http://127.0.0.1:8200/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const REGLES = { rules: Object.assign({}, require(path.join(SOCLE, "database.rules.json")).rules, require("../../database.rules.json").rules) };

(async () => {
  const fb = await demarrer({ regles: REGLES });
  const FB = `http://127.0.0.1:${fb.port}/`, URL = BASE + "index.html?test=1&rapide=1&fb=" + encodeURIComponent(FB);
  const etat = async () => (await fetch(FB + "__admin")).json();
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
  const erreurs = [];
  async function joueur(nom, solo, largeur = 900) {
    const c = await b.createBrowserContext(), p = await c.newPage();
    p.on("pageerror", e => erreurs.push(`${nom} : ${e}`)); p.on("console", m => m.type() === "error" && !/401|Permission|EventSource/.test(m.text()) && erreurs.push(`${nom} : ${m.text()}`));
    await p.setViewport({ width: largeur, height: 820 }); await p.goto(URL, { waitUntil: "networkidle0" });
    await p.evaluate((nom, solo) => { Socle.session.maj({ pseudo: nom }); if (solo) localStorage.setItem("remomy_config", JSON.stringify(solo)); }, nom, solo);
    await p.reload({ waitUntil: "networkidle0" });
    await p.evaluate(async nom => { await Socle.Pseudos.reserver(nom); }, nom);
    p.nom = nom; return p;
  }
  const texte = p => p.evaluate(() => document.body.innerText);
  const cliquerTexte = (p, sel, t) => p.evaluate((sel, t) => { const e = [...document.querySelectorAll(sel)].find(x => x.offsetParent && x.textContent.trim() === t); if (!e) throw new Error("introuvable : " + t); e.click(); }, sel, t);
  const attendreTexte = async (p, t, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await texte(p)).includes(t)) return; await sleep(100); } throw new Error(`${p.nom} : délai dépassé : « ${t} » ; page : ${(await texte(p)).slice(0, 300)}`); };
  const attendre = async (p, f, msg, ms = 10000, arg) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(f, arg).catch(() => false)) return; await sleep(80); } throw new Error(`${p.nom} : délai dépassé : ${msg}`); };
  const uid = p => p.evaluate(() => Socle.FB.uid);
  const actif = p => p.evaluate(() => REMOMY_MULTI.pm.actif);
  const points = p => p.evaluate(() => REMOMY_MULTI.pm.points);
  // cartes d'une même couleur encore cachées (pour jouer juste), et une carte d'une autre couleur (pour rater)
  const serie = p => p.evaluate(() => { const { pm, cases } = REMOMY_MULTI, m = {};
    cases.forEach((c, i) => { if (pm.p.etat(i) === "cachee") (m[c] = m[c] || []).push(i); }); return Object.values(m)[0]; });
  const rate = p => p.evaluate(() => { const { pm, cases } = REMOMY_MULTI, l = cases.map((c, i) => [c, i]).filter(([, i]) => pm.p.etat(i) === "cachee");
    const a = l[0]; return [a[1], l.find(([c]) => c !== a[0])[1]]; });
  const clic = (p, i) => p.evaluate(i => document.querySelector(`.carte[data-i="${i}"]`).click(), i);
  async function jouer(p, cartes, tous) {  // le joueur p retourne ses cartes une à une, chacun attend de voir chaque coup
    for (const i of cartes) {
      const avant = await p.evaluate(() => REMOMY_MULTI.pm.p.s.tentatives * 100 + REMOMY_MULTI.pm.p.tour.length);
      await clic(p, i);
      for (const q of tous) await attendre(q, a => REMOMY_MULTI.pm.p.s.tentatives * 100 + REMOMY_MULTI.pm.p.tour.length !== a || REMOMY_MULTI.pm.fin(), `coup ${i} vu`, 10000, avant);
    }
  }

  // 1. A (hôte, solo réglé en Trio 3×4 sans animation) crée le salon : les réglages du salon sont ceux de son solo
  const A = await joueur("LEA", { n: 3, grille: [3, 4], animation: false });
  await cliquerTexte(A, ".carte-menu .t", "Multijoueur"); await cliquerTexte(A, ".action .t", "Créer un salon");
  await attendreTexte(A, "Visibilité"); await cliquerTexte(A, ".btn", "Créer le salon"); await attendreTexte(A, "Vous êtes l'hôte");
  const code = await A.$eval(".code-salon", e => e.textContent.trim());
  let d = await etat(); let s = d.remomy.lobbies[code].settings;
  assert.deepStrictEqual([s.n, s.colonnes, s.lignes, s.temps], [3, 3, 4, 15], "réglages du salon = solo de l'hôte, 15 s par joueur");
  const t0 = await texte(A);
  assert.ok(t0.includes("Cartes identiques") && t0.includes("Temps par joueur"), "réglages du solo + temps par joueur");
  assert.ok(!t0.includes("Animation de début"), "pas d'animation de début en multijoueur");
  // l'hôte passe en Duo 4×4 dans le salon : son solo suit
  await cliquerTexte(A, ".reglages-salon .rg-seg button", "Duo");
  await attendre(A, () => JSON.parse(localStorage.getItem("remomy_config")).n === 2, "solo de l'hôte mis à jour");
  await cliquerTexte(A, ".reglages-salon .rg-seg button", "3×4");
  await cliquerTexte(A, ".reglages-salon .rg-seg button", "10 s");   // temps par joueur : 10 s
  await attendre(A, () => JSON.parse(localStorage.getItem("remomy_config")).temps_multi === 10, "temps retenu pour le prochain salon");

  // 2. B et C rejoignent par le code ; ils voient les réglages sans pouvoir les changer
  const B = await joueur("BOB", { n: 4, grille: [6, 8], animation: true }, 390), C = await joueur("CAM");
  for (const p of [B, C]) {
    await cliquerTexte(p, ".carte-menu .t", "Multijoueur"); await cliquerTexte(p, ".action .t", "Rejoindre un salon");
    await attendre(p, () => !!document.querySelector(".rejoindre input"), "écran Rejoindre");
    await p.type(".rejoindre input", code); await cliquerTexte(p, ".rejoindre .btn", "Rejoindre"); await attendreTexte(p, "En attente du lancement par l'hôte");
  }
  await attendre(B, () => [...document.querySelectorAll(".reglages-salon .rg-seg button.on")].map(x => x.textContent).join() === "Duo,3×4,10 s", "réglages vus par B");
  assert.ok(await B.$eval(".reglages-salon .rg-seg button", e => e.disabled), "B ne change pas les réglages");
  assert.strictEqual(JSON.parse(await B.evaluate(() => localStorage.getItem("remomy_config"))).n, 4, "le solo de B n'est pas touché");

  // 3. lancement : même tirage pour tous, A commence (premier arrivé)
  await attendre(A, () => !document.querySelector(".btn-lancer").disabled, "Lancer actif");
  await cliquerTexte(A, ".btn", "Lancer la partie");
  for (const p of [A, B, C]) await attendre(p, () => window.REMOMY_MULTI && document.querySelector(".mj-barre"), "écran de partie");
  const [ua, ub, uc] = [await uid(A), await uid(B), await uid(C)];
  const casesA = await A.evaluate(() => REMOMY_MULTI.cases);
  for (const p of [B, C]) assert.deepStrictEqual(await p.evaluate(() => REMOMY_MULTI.cases), casesA, "même tirage");
  assert.strictEqual(casesA.length, 12);
  await attendreTexte(A, "À toi de jouer !"); await attendreTexte(B, "Tour de Lea");
  d = await etat(); assert.deepStrictEqual(d.remomy.lobbies[code].settings.ordre, [ua, ub, uc], "ordre d'arrivée");

  // 4. A trouve une série (1 point, rejoue), puis rate (la main passe à B) ; B ne peut pas jouer avant son tour
  await clic(B, (await serie(B))[0]); await sleep(400);
  assert.strictEqual(await B.evaluate(() => REMOMY_MULTI.pm.p.tour.length), 0, "clic hors de son tour sans effet");
  await jouer(A, await serie(A), [A, B, C]);
  for (const p of [A, B, C]) assert.strictEqual((await points(p))[ua], 1, "1 point pour A");
  assert.strictEqual(await actif(B), ua, "A rejoue");
  await jouer(A, await rate(A), [A, B, C]);
  for (const p of [A, B, C]) await attendre(p, u => REMOMY_MULTI.pm.actif === u, "main à B", 8000, ub);
  await attendreTexte(B, "À toi de jouer !");
  assert.strictEqual(await A.evaluate(() => document.querySelectorAll('.carte[data-etat="visible"]').length), 0, "cartes ratées recachées");

  // 5. B recharge la page en plein tour : « Reprendre » le ramène dans la partie, au même point
  await B.reload({ waitUntil: "networkidle0" });
  await cliquerTexte(B, ".carte-menu .t", "Multijoueur"); await cliquerTexte(B, ".reprise .btn", "Reprendre");
  await attendre(B, () => window.REMOMY_MULTI && REMOMY_MULTI.pm.points && Object.values(REMOMY_MULTI.pm.points).reduce((a, b) => a + b, 0) === 1, "partie reprise");
  assert.strictEqual(await actif(B), ub, "toujours le tour de B");

  // 6. B ne joue pas : au bout de 10 s (temps par joueur du salon), la main passe à C (temps dépassé)
  await attendreTexte(C, "À toi de jouer !", 25000);
  assert.strictEqual(await actif(A), uc);

  // 7. C quitte la partie : il est sauté, la partie continue entre A et B
  await C.evaluate(() => document.querySelector('button.icone[aria-label="Retour"]').click());
  await cliquerTexte(C, ".voile .btn", "Quitter"); await attendreTexte(C, "Créer un salon");
  await attendre(A, u => REMOMY_MULTI.pm.actif === u, "main à A après le départ de C", 15000, ua);
  await attendre(A, u => document.querySelector(`.mj-j[data-uid="${u}"]`).classList.contains("deco"), "C grisé", 8000, uc);

  // 8. fin de partie : A et B trouvent toutes les séries
  for (let n = 0; n < 12; n++) {
    if (await A.evaluate(() => REMOMY_MULTI.pm.fin())) break;
    const qui = (await actif(A)) === ua ? A : B;
    await jouer(qui, await serie(qui), [A, B]);
  }
  for (const p of [A, B]) await attendreTexte(p, "séries trouvées");
  const pa = (await points(A))[ua], pb = (await points(A))[ub];
  assert.strictEqual(pa + pb, 6, "6 séries (Duo 3×4)");
  const titre = await A.$eval(".centre .titre", e => e.textContent);
  assert.ok(pa === pb ? titre.startsWith("Égalité") : titre.includes("remporte la partie"), "titre de fin : " + titre);
  assert.ok(await A.$(".podium .marche") && await A.$(".tableau .r.moi"), "podium et tableau des points");
  assert.ok((await A.$$eval(".podium .rang", l => l.map(e => e.textContent))).includes("1er"), "rang du podium : « 1er »");
  assert.ok((await texte(B)).includes("En attente de l'hôte"), "l'invité attend l'hôte");
  assert.ok(await A.$(".barre-haut .btn-salon"), "bouton Lobby de l'hôte");
  const st = async p => JSON.parse(await p.evaluate(() => localStorage.remomy_stats)).parties;
  const sa = await st(A), sb = await st(B);
  assert.strictEqual(sa.length, 1, "une partie multi comptée une seule fois (hôte)"); assert.strictEqual(sb.length, 1, "une partie multi comptée (invité)");
  assert.deepStrictEqual([sa[0].mode, sa[0].joueurs, sa[0].points], ["multi", Object.keys(await points(A)).length, pa], "statistiques de l'hôte");

  // 9. « Rejouer dans ce salon » : tout le monde revient au salon, mêmes réglages
  await cliquerTexte(A, ".btn", "Rejouer dans ce salon");
  for (const p of [A, B]) await attendreTexte(p, "En attente des joueurs");
  d = await etat(); s = d.remomy.lobbies[code];
  assert.strictEqual(s.status, "waiting"); assert.ok(!s.partie, "partie effacée"); assert.deepStrictEqual([s.settings.n, s.settings.colonnes], [2, 3]);
  assert.ok(!d.smout && !d.v7 && !d.lobbies, "rien hors de /remomy et /socle");

  assert.deepStrictEqual(erreurs, [], "erreurs dans les pages");
  console.log("multijoueur : OK (réglages = solo, tirage commun, tours, série = rejoue, raté = suivant, reprise, temps dépassé, départ, fin, rejouer)");
  await b.close(); fb.fermer(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
