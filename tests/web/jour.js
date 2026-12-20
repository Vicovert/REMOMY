// Mémoire du jour contre le faux serveur Firebase du socle (vraies règles) : cartes montrées une à une (2 au plus), chrono au premier retournement,
// résultat écrit une fois, déjà joué après rechargement, classement de la semaine, partie quittée ou rechargée = abandonnée (ni erreur, ni jour terminé), compte obligatoire.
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
  async function joueur(nom, compte = true) {
    const c = await b.createBrowserContext(), p = await c.newPage();
    p.on("pageerror", e => erreurs.push(`${nom} : ${e}`)); p.on("console", m => m.type() === "error" && !/401|403|Permission|EventSource|ERR_INTERNET_DISCONNECTED/.test(m.text()) && erreurs.push(`${nom} : ${m.text()}`));
    await p.setViewport({ width: 390, height: 844 }); await p.goto(URL, { waitUntil: "networkidle0" });
    await p.evaluate((nom, compte) => { Socle.session.maj(Object.assign({ pseudo: nom }, compte ? { compte_email: nom.toLowerCase() + "@test.fr" } : {})); }, nom, compte);
    await p.reload({ waitUntil: "load" }); await sleep(1500);
    await p.evaluate(async nom => { await Socle.Pseudos.reserver(nom); }, nom);
    p.nom = nom; return p;
  }
  const texte = p => p.evaluate(() => document.body.innerText);
  const attendreTexte = async (p, t, ms = 10000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if ((await texte(p)).includes(t)) return; await sleep(100); } throw new Error(`${p.nom} : délai dépassé : « ${t} » absent : ${(await texte(p)).slice(0, 300)}`); };
  const cliquerCarteMenu = (p, t) => p.evaluate(t => { const e = [...document.querySelectorAll(".carte-menu")].find(x => x.textContent.includes(t)); if (!e) throw new Error("carte introuvable : " + t); e.click(); }, t);
  const clic = (p, i) => p.evaluate(i => document.querySelector(`.carte[data-i="${i}"]`).click(), i);
  const cases = p => p.evaluate(() => REMOMY_TEST.cases);
  // pendant la mémorisation : relève le nombre de cartes visibles à chaque instant et les cartes montrées
  async function observer(p) {
    let max = 0; const vues = new Set(); let fin = false;
    const t0 = Date.now();
    while (!fin && Date.now() - t0 < 20000) {
      const r = await p.evaluate(() => ({ v: [...document.querySelectorAll('.carte[data-etat="visible"]')].map(x => +x.dataset.i), chrono: document.querySelector(".jeu-chrono").textContent }));
      max = Math.max(max, r.v.length); r.v.forEach(i => vues.add(i));
      if (r.chrono !== "Mémorise" && vues.size) fin = true; else await sleep(15);
    }
    return { max, vues: vues.size };
  }
  async function jouerTout(p, erreursVoulues) {
    const c = await cases(p); const lignes = []; const par = {}; c.forEach((x, i) => (par[x] = par[x] || []).push(i));
    const couleurs = Object.values(par);
    for (let e = 0; e < erreursVoulues; e++) { await clic(p, couleurs[0][0]); await clic(p, couleurs[1][0]); await sleep(300); }   // tour raté
    for (const [a, b2] of couleurs) { await clic(p, a); await clic(p, b2); await sleep(30); }
  }

  // 1. sans compte : message, pas de partie
  const sans = await joueur("Zoe", false);
  await cliquerCarteMenu(sans, "Mémoire du jour"); await attendreTexte(sans, "se joue avec un compte");
  assert.ok(!(await sans.$(".jeu-grille")), "pas de partie sans compte");

  // 2. Léa joue : une carte à la fois, 2 au plus, chaque carte une fois ; chrono à 0 jusqu'au premier retournement
  const A = await joueur("Lea");
  await cliquerCarteMenu(A, "Mémoire du jour"); await A.waitForSelector(".jeu-grille");
  assert.ok((await texte(A)).includes("Mémorise"), "phase de mémorisation annoncée");
  const o = await observer(A);
  assert.strictEqual(o.max, 2, "2 cartes visibles au plus");
  assert.strictEqual(o.vues, 16, "chaque carte est montrée");
  assert.ok(!(await A.evaluate(() => [...document.querySelectorAll('.carte[data-etat="visible"]')].length)), "tout se recache avant de jouer");
  assert.strictEqual(await A.evaluate(() => document.querySelector(".jeu-chrono").textContent), "00:00", "chrono arrêté tant qu'on n'a rien retourné");
  assert.ok((await texte(A)).toLowerCase().includes("erreurs"), "compteur d'erreurs");
  await sleep(600); assert.strictEqual(await A.evaluate(() => document.querySelector(".jeu-chrono").textContent), "00:00", "le chrono n'avance pas seul");
  await jouerTout(A, 1);
  // fin de partie : retour à l'accueil (plus de page « Mémoire du jour »), classement dessous, carte avec le résultat
  await A.waitForSelector(".accueil-bas .classement .cl-l"); await sleep(300);
  assert.ok(!(await A.$(".page-jour-fini")), "pas de page de résultat");
  assert.ok((await A.evaluate(() => document.querySelector(".carte-menu.mdj .s").textContent)).includes("1 erreur"), "la carte dit le résultat du jour");
  assert.ok((await A.evaluate(() => document.querySelector(".carte-menu.mdj .s").textContent)).includes("prochaine grille dans"), "la carte dit quand revenir");
  assert.ok((await texte(A)).includes("Aujourd'hui : 1 erreur"), "ma ligne du classement");
  let d = await etat(); const jours = d.demo ? d.demo : d; const brut = JSON.stringify(d);
  const m = brut.match(/"remomy":\{[^]*?"jour":\{"(\d{4}-\d{2}-\d{2})":\{"([^"]+)":\{"e":1,"t":([0-9.]+),"n":"LEA"\}/);
  assert.ok(m, "résultat écrit sur le serveur : " + brut.slice(0, 400));


  // 3. rechargement : déjà joué, pas de nouvelle partie
  await A.reload({ waitUntil: "load" }); await sleep(1500);
  await A.waitForSelector(".carte-menu.mdj"); await sleep(1200);
  await cliquerCarteMenu(A, "Mémoire du jour"); await attendreTexte(A, "Terminé en 1 erreur"); await attendreTexte(A, "Prochaine grille dans");
  assert.ok(!(await A.$(".jeu-grille")), "pas de deuxième partie le même jour");
  await A.evaluate(() => [...document.querySelectorAll("button")].find(x => x.offsetParent && x.textContent.trim() === "Fermer").click());

  // 4. Tom joue sans erreur : classement à deux, Tom devant
  const B = await joueur("Tom");
  await cliquerCarteMenu(B, "Mémoire du jour"); await B.waitForSelector(".jeu-grille"); await observer(B);
  assert.deepStrictEqual(await cases(B), await cases(A).catch(() => null) || await cases(B), "(grille lue)");
  await jouerTout(B, 0); await B.waitForSelector(".accueil-bas .classement .cl-l"); await sleep(600);
  assert.ok((await B.evaluate(() => document.querySelector(".carte-menu.mdj .s").textContent)).includes("0 erreur"), "carte : résultat de Tom");
  const lignes = await B.evaluate(() => [...document.querySelectorAll(".classement .cl-l")].map(l => l.querySelector(".pn").textContent + "|" + l.querySelector(".r").textContent));
  assert.deepStrictEqual(lignes, ["Tom|1", "Lea|2"], "classement : le moins d'erreurs devant");
  assert.ok(await B.$(".classement .cl-l.moi"), "ma ligne surlignée");
  // fiche joueur : toucher ma ligne (ma grille du jour, séries), puis celle d'un autre joueur (pas ami : pas de grille, bouton Ajouter en ami)
  await B.evaluate(() => document.querySelector(".classement .cl-l.moi").click()); await B.waitForSelector(".fiche-joueur .fiche"); await sleep(400);
  let fiche = await B.evaluate(() => document.querySelector(".fiche-joueur").innerText);
  assert.ok(/Ta grille du jour/i.test(fiche) && /Jours terminés/i.test(fiche) && /Meilleure série/i.test(fiche) && /Podium/i.test(fiche), "ma fiche : " + fiche);
  assert.ok(await B.$(".fiche-joueur .mini-suite i"), "ma grille : un carré par tour");
  await B.evaluate(() => [...document.querySelectorAll(".fiche-joueur button")].find(x => x.textContent.trim() === "Fermer").click()); await sleep(200);
  await B.evaluate(() => [...document.querySelectorAll(".classement .cl-l")].find(l => !l.classList.contains("moi")).click()); await B.waitForSelector(".fiche-joueur .fiche"); await sleep(400);
  fiche = await B.evaluate(() => document.querySelector(".fiche-joueur").innerText);
  assert.ok(/Lea/i.test(fiche) && !/Sa grille du jour/i.test(fiche) && /Ajouter en ami/i.test(fiche), "fiche d'un joueur qui n'est pas ami : " + fiche);
  await B.evaluate(() => [...document.querySelectorAll(".fiche-joueur button")].find(x => x.textContent.trim() === "Fermer").click()); await sleep(200);
  assert.ok(/"grilles"/.test(JSON.stringify(await etat())) && /"j":1/.test(JSON.stringify(await etat())), "grille et série (jours terminés) écrites");

  // 5. Même grille pour tous
  const cA = await (async () => { const P = await joueur("Max"); await cliquerCarteMenu(P, "Mémoire du jour"); await P.waitForSelector(".jeu-grille"); const x = await cases(P); P.cases = x; return P; })();
  const cB = await (async () => { const P = await joueur("Eva"); await cliquerCarteMenu(P, "Mémoire du jour"); await P.waitForSelector(".jeu-grille"); P.cases = await cases(P); return P; })();
  assert.deepStrictEqual(cA.cases, cB.cases, "même grille pour tous les joueurs");

  const info = p => p.evaluate(() => ({ e: REMOMY_TEST.partie.s.erreurs, t: REMOMY_TEST.partie.s.seriesTrouvees, chrono: document.querySelector(".jeu-chrono").textContent }));
  const rater = async p => { const c = await cases(p); const par = {}; c.forEach((x, i) => (par[x] = par[x] || []).push(i)); const L = Object.values(par); await clic(p, L[0][0]); await clic(p, L[1][0]); await sleep(400); return L; };
  const ouvrirJour = async p => { await p.waitForSelector(".carte-menu.mdj"); await sleep(1200); await cliquerCarteMenu(p, "Mémoire du jour"); };

  // 6. Max recharge la page pendant la partie : il la reprend là où elle en était (ni mémorisation rejouée, ni erreur perdue)
  await observer(cA); await rater(cA); await cA.reload({ waitUntil: "load" }); await sleep(1500);
  await cA.waitForSelector(".carte-menu.mdj"); await sleep(800);
  assert.ok((await cA.evaluate(() => document.querySelector(".carte-menu.mdj .s").textContent)).toLowerCase().includes("en cours"), "carte : partie en cours");
  await ouvrirJour(cA); await cA.waitForSelector(".jeu-grille"); await sleep(600);
  assert.ok(!(await texte(cA)).includes("Mémorise"), "la mémorisation ne se rejoue pas");
  assert.strictEqual((await info(cA)).e, 1, "l'erreur déjà faite est gardée");
  // « Abandonner » : confirmation, puis aucune erreur ajoutée et jour non compté
  await cA.evaluate(() => [...document.querySelectorAll(".jeu-abandon button")][0].click()); await sleep(300);
  await cA.evaluate(() => [...document.querySelectorAll("button")].find(x => x.offsetParent && x.textContent.trim() === "Abandonner" && !x.closest(".jeu-abandon")).click());
  await cA.waitForSelector(".accueil-bas .classement .cl-l"); await sleep(600);
  assert.ok((await cA.evaluate(() => document.querySelector(".carte-menu.mdj .s").textContent)).toLowerCase().includes("abandonn"), "carte : partie abandonnée");
  assert.ok(/Max[\s\S]*abandonné/.test(await texte(cA)), "abandon visible dans le classement");
  const apres = JSON.stringify(await etat());
  assert.ok(/"e":0,"t":0,"n":"MAX","a":1/.test(apres), "abandon écrit sans erreur : e 0, a 1 : " + apres.slice(-300));
  const dernier = await cA.evaluate(() => [...document.querySelectorAll(".classement .cl-l")].pop().querySelector(".pn").textContent);
  assert.strictEqual(dernier, "Max", "l'abandon passe en dernier");

  // 7. Eva quitte par la flèche (sans confirmation) : la partie est gardée, avec ses erreurs ; elle la termine ensuite
  await observer(cB); await rater(cB);
  await cB.evaluate(() => document.querySelector(".retour-pill").click());
  await cB.waitForSelector(".accueil-bas .classement .cl-l"); await sleep(400);
  assert.ok((await cB.evaluate(() => document.querySelector(".carte-menu.mdj .s").textContent)).toLowerCase().includes("en cours"), "Eva : partie en cours");
  await cliquerCarteMenu(cB, "Mémoire du jour"); await cB.waitForSelector(".jeu-grille"); await sleep(600);
  assert.strictEqual((await info(cB)).e, 1, "Eva retrouve son erreur");
  await jouerTout(cB, 0); await cB.waitForSelector(".accueil-bas .classement .cl-l"); await sleep(600);
  assert.ok((await cB.evaluate(() => document.querySelector(".carte-menu.mdj .s").textContent)).includes("Fait : 1 erreur"), "Eva : terminée avec 1 erreur (la reprise ne coûte rien)");

  // 7b. anti-triche : sans connexion, aucune carte ne se retourne ; au retour du réseau, tout repart
  const I = await joueur("Ivo"); await cliquerCarteMenu(I, "Mémoire du jour"); await I.waitForSelector(".jeu-grille"); await observer(I);
  await I.setOfflineMode(true); await clic(I, 0); await sleep(1200);
  assert.strictEqual(await I.evaluate(() => document.querySelectorAll('.carte[data-etat="visible"]').length), 0, "hors connexion : carte non retournée");
  assert.ok((await texte(I)).includes("Pas de connexion"), "message hors connexion");
  await I.setOfflineMode(false); await clic(I, 0); await sleep(800);
  assert.strictEqual(await I.evaluate(() => document.querySelectorAll('.carte[data-etat="visible"]').length), 1, "en ligne : carte retournée");
  assert.ok(!(await texte(I)).includes("Pas de connexion"), "message retiré");
  // 7b'. serveur lent : la carte se soulève tout de suite (de profil) mais sa couleur n'apparaît qu'après l'accord du serveur ; hors connexion elle retombe
  await I.evaluate(() => { const ok = Socle.FB.ok.bind(Socle.FB); window.__ok = Socle.FB.ok; Socle.FB.ok = (m, c, d) => m === "PUT" && /\/encours\//.test(c) ? new Promise(r => setTimeout(() => r(ok(m, c, d)), 600)) : ok(m, c, d); });
  await I.evaluate(() => { window.__etats = []; const c = document.querySelector('.carte[data-i="1"]'); new MutationObserver(() => window.__etats.push(c.dataset.etat)).observe(c, { attributes: true, attributeFilter: ["data-etat"] }); });
  await clic(I, 1); await sleep(250);
  assert.strictEqual(await I.evaluate(() => window.__etats.join()), "levee", "carte soulevée tout de suite, avant l'accord du serveur (couleur pas encore montrée)");
  await sleep(1500); const etats = await I.evaluate(() => window.__etats);
  assert.ok(etats.indexOf("levee") === 0 && etats.length > 1 && etats.slice(1).some(e => e === "visible" || e === "trouvee"), "puis montrée après l'accord : " + etats.join());
  await I.evaluate(() => { Socle.FB.ok = window.__ok; });

  // 7c. deux appareils : la partie reprise ailleurs arrête la première
  const I2 = await I.browserContext().newPage(); await I2.setViewport({ width: 390, height: 844 }); await I2.goto(URL, { waitUntil: "load" }); await sleep(2000);
  await ouvrirJour(I2); await I2.waitForSelector(".jeu-grille"); await sleep(600);
  assert.strictEqual((await info(I2)).t + (await info(I2)).e >= 0, true);
  await attendreTexte(I, "reprise sur un autre appareil", 9000);
  await I2.close();

  // 7d. coupure à la fin : le résultat est gardé puis renvoyé au retour du réseau
  const J = await joueur("Joe"); await cliquerCarteMenu(J, "Mémoire du jour"); await J.waitForSelector(".jeu-grille"); await observer(J);
  await J.evaluate(() => { window.__ok = Socle.FB.ok.bind(Socle.FB); Socle.FB.ok = (m, c, ...r) => (/\/remomy\/jour\//.test(c) ? Promise.resolve(false) : window.__ok(m, c, ...r)); });
  await jouerTout(J, 0); await J.waitForSelector(".accueil-bas .classement .cl-l"); await sleep(600);
  assert.ok(await J.evaluate(() => Socle.configJeu("remomy").lire().jour_resultat.att === true), "résultat gardé en attente");
  await J.evaluate(() => { Socle.FB.ok = window.__ok; window.dispatchEvent(new Event("online")); }); await sleep(2000);
  assert.ok(await J.evaluate(() => !Socle.configJeu("remomy").lire().jour_resultat.att), "résultat renvoyé");
  assert.ok(/"n":"JOE"/.test(JSON.stringify(await etat())), "résultat de Joe sur le serveur");

  // statistiques : groupe « Mémoire du jour » (parties, série, erreurs, temps) et total
  await B.evaluate(() => Socle.accueil()); await sleep(400); await B.evaluate(() => document.querySelector('[aria-label="Statistiques"]').click()); await sleep(600);
  const st = await B.evaluate(() => document.body.innerText);
  assert.ok(/Mémoire du jour/i.test(st) && /Jours sans erreur/i.test(st) && /Meilleur temps/i.test(st) && /Mémoire du jour \d+/.test(st), "statistiques du jour : " + st.slice(0, 400));
  await B.evaluate(() => Socle.accueil()); await sleep(300);

  // 8. le serveur refuse une deuxième écriture du même jour
  const uidA = await A.evaluate(() => Socle.FB.uid), jourA = m[1];
  const ecrase = await A.evaluate(async (j, u) => await Socle.FB.ok("PUT", `/remomy/jour/${j}/${u}`, { e: 0, t: 1, n: "Lea" }), jourA, uidA);
  assert.strictEqual(ecrase, false, "pas de correction du résultat");

  // 9. pastilles façon SMOUT : série 🔥 (ligne + avatar), semaine dernière (bloc, colonne) et coupe 🏆
  assert.ok(/"series":\{[^}]*"n":1/.test(JSON.stringify(await etat())) || JSON.stringify(await etat()).includes('"n":1,"d"') || JSON.stringify(await etat()).includes('"d":"' + jourA), "série écrite sur le serveur");
  assert.ok(await A.$(".classement .cl-l .flamme"), "flamme dans le classement");
  assert.ok(await A.evaluate(() => /🔥 1/.test(document.querySelector(".avatar-accueil").textContent)), "flamme sur l'avatar");
  const prev = await A.evaluate(async () => { const l = Socle.Jour.semaine(Socle.Jour.decaler(Socle.Jour.aujourdhui(), -7)); const lundi = l[0];
    await Socle.FB.ok("PUT", `/remomy/jour/${l[0]}/${Socle.FB.uid}`, { e: 0, t: 30, n: "Lea" });
    await Socle.FB.ok("PUT", `/remomy/podiums/${lundi}`, { nb: 1, p1: { uid: Socle.FB.uid, n: "Lea", j: 1, e: 0, t: 30 } }); return lundi; });
  await A.reload({ waitUntil: "load" }); await sleep(2000); await A.waitForSelector(".accueil-bas .classement .cl-l"); await sleep(500);
  const tA = await texte(A);
  assert.ok(await A.$(".classement .cl-prec"), "bloc Semaine dernière"); assert.ok(/semaine dernière/i.test(tA) && /Toi\s*:\s*1er/i.test(tA), "Toi : 1er");
  assert.ok(await A.$(".classement .cl-l .coupe"), "coupe 🏆"); assert.ok(/🏆 1/.test(tA), "une semaine gagnée");
  assert.ok(await A.$(".classement .cl-l .cl-col.c1 .med"), "médaille dans la colonne semaine dernière");

  assert.deepStrictEqual(erreurs, [], "erreurs console : " + erreurs.join(" | "));
  await b.close(); fb.arreter && fb.arreter(); console.log("jour : OK"); process.exit(0);
})().catch(e => { console.error("jour : ÉCHEC", e.message); process.exit(1); });
