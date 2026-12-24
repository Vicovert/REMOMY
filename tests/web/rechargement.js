// Rechargement de la page (comme SMOUT 11.15 et 11.18) : le classement de la semaine est redessiné tout de suite depuis la copie de l'appareil
// (il ne disparaît pas puis ne réapparaît pas), et le rechargement ramène sur la page où l'on était (menu Solo, statistiques, Paramètres).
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
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
  const erreurs = [];
  const c = await b.createBrowserContext(), p = await c.newPage();
  p.on("pageerror", e => erreurs.push(String(e))); p.on("console", m => m.type() === "error" && !/401|403|Permission|EventSource/.test(m.text()) && erreurs.push(m.text()));
  await p.setViewport({ width: 390, height: 844 }); await p.goto(URL, { waitUntil: "networkidle0" });
  await p.evaluate(() => Socle.session.maj({ pseudo: "LEA", compte_email: "lea@test.fr" })); await p.reload({ waitUntil: "load" }); await sleep(1500);
  await p.evaluate(async () => { await Socle.Pseudos.reserver("LEA"); const d = Socle.Jour.aujourdhui(); await Socle.FB.ok("PUT", `/remomy/jour/${d}/${Socle.FB.uid}`, { e: 1, t: 40, n: "LEA" }); });
  const texte = () => p.evaluate(() => document.body.innerText);
  const attendre = async (f, msg, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(f).catch(() => false)) return; await sleep(60); } throw new Error("délai dépassé : " + msg); };

  // 1. première visite : le classement arrive (puis la copie est gardée sur l'appareil)
  await p.reload({ waitUntil: "load" }); await attendre(() => !!document.querySelector(".accueil-bas .cl-l"), "classement affiché");
  await attendre(() => Object.keys(localStorage).some(k => k.startsWith("remomy_cl_")), "copie gardée");
  // 2. rechargement : le classement est là dès le premier dessin et ne disparaît jamais ensuite
  await p.evaluate(() => { sessionStorage.removeItem("remomy_page"); });
  const navigation = p.reload({ waitUntil: "domcontentloaded" });
  await navigation;
  const trace = []; const t0 = Date.now();
  while (Date.now() - t0 < 2500) { trace.push(await p.evaluate(() => !!document.querySelector(".accueil-bas .cl-l")).catch(() => null)); await sleep(15); }
  const premier = trace.indexOf(true); assert.ok(premier >= 0 && premier < 40, "classement dessiné depuis la copie, sans attendre le réseau (" + premier + ")");
  assert.ok(!trace.slice(premier).includes(false), "le classement ne disparaît pas pendant la mise à jour");
  // 3. retour sur la page où l'on était après un rechargement
  const aller = async (carte, marque, url) => {
    await p.evaluate(c => { const e = [...document.querySelectorAll(".carte-menu")].find(x => x.textContent.includes(c)); e.click(); }, carte); await attendre(m => document.body.innerText.toUpperCase().includes(m), "page " + carte, 8000, marque).catch(() => {});
  };
  await p.evaluate(() => [...document.querySelectorAll(".carte-menu")].find(x => x.textContent.includes("Solo")).click());
  await attendre(() => document.body.innerText.toUpperCase().includes("PARAMÈTRES"), "menu Solo");
  await p.goto(URL + "&restaurer=1", { waitUntil: "domcontentloaded" });
  await attendre(() => document.body.innerText.toUpperCase().includes("PARAMÈTRES") && !document.querySelector(".carte-menu.mdj"), "retour sur le menu Solo après rechargement");
  await p.evaluate(() => Remomy.ecranStats()); await attendre(() => /Parties jouées/i.test(document.body.innerText), "stats");
  await p.goto(URL + "&restaurer=1", { waitUntil: "domcontentloaded" });
  await attendre(() => /Parties jouées/i.test(document.body.innerText), "retour sur les statistiques après rechargement");
  // … et sur les pages du socle (Thèmes, Réglages), pas sur celle d'avant
  for (const [ouvrir, titre] of [["themes", "Thèmes"], ["reglages", "Réglages"]]) {
    await p.evaluate(f => { Remomy.ecranStats(); Socle.accueil(); Socle[f](); }, ouvrir); await p.goto(URL + "&restaurer=1", { waitUntil: "domcontentloaded" }); await sleep(400);
    assert.strictEqual(await p.evaluate(() => (document.querySelector(".titre:not(.logo-remomy .titre), .rg-titre") || {}).textContent), titre, "retour sur la page " + titre);
  }
  // 4. de l'accueil : rechargement = accueil
  await p.evaluate(() => Socle.accueil()); await p.goto(URL + "&restaurer=1", { waitUntil: "domcontentloaded" });
  await attendre(() => !!document.querySelector(".carte-menu.mdj"), "accueil après rechargement depuis l'accueil");
  assert.deepStrictEqual(erreurs, [], "aucune erreur : " + erreurs.join(" | "));
  console.log("rechargement : OK (classement sans clignotement, retour sur la page)");
  await b.close(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
