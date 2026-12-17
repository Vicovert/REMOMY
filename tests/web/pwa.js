// Appli installable : manifeste, icônes, service worker, ouverture hors connexion, proposition de mise à jour.
const puppeteer = require("puppeteer-core");
const assert = require("node:assert");
const BASE = process.env.REMOMY_SITE || "http://127.0.0.1:8200/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
  const p = await b.newPage(); const erreurs = [];
  p.on("pageerror", e => erreurs.push(String(e))); p.on("console", m => m.type() === "error" && erreurs.push(m.text()));
  await p.setViewport({ width: 390, height: 844 });
  await p.goto(BASE + "index.html", { waitUntil: "networkidle0" });
  const texte = () => p.evaluate(() => document.body.innerText);

  // manifeste : lié dans la page, complet, avec des icônes qui existent et ont la bonne taille
  assert.ok(await p.$('link[rel="manifest"]'), "manifeste lié"); assert.ok(await p.$('link[rel="apple-touch-icon"]'), "icône iPhone liée");
  const m = await p.evaluate(async () => (await fetch(document.querySelector('link[rel="manifest"]').href)).json());
  assert.strictEqual(m.name, "RÉMOMY"); assert.strictEqual(m.display, "standalone"); assert.ok(m.start_url && m.scope && m.theme_color && m.background_color, "champs du manifeste");
  assert.ok(m.icons.some(i => i.sizes === "192x192") && m.icons.some(i => i.sizes === "512x512") && m.icons.some(i => i.purpose === "maskable"), "icônes 192, 512 et maskable");
  for (const i of m.icons.concat([{ src: "icones/apple-touch-icon.png", sizes: "180x180" }])) {
    const d = await p.evaluate(async src => { const r = await fetch(src); if (!r.ok) return null; const bm = await createImageBitmap(await r.blob()); return bm.width + "x" + bm.height; }, i.src);
    assert.strictEqual(d, i.sizes, "icône " + i.src + " : " + d);
  }

  // service worker : actif, il contrôle la page après rechargement et garde le jeu en cache
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: "networkidle0" });
  assert.ok(await p.evaluate(() => !!navigator.serviceWorker.controller), "la page est contrôlée par le service worker");
  const caches = await p.evaluate(async () => { const out = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(new URL(r.url).pathname); return out; });
  for (const f of ["socle/socle.js", "socle/socle.css", "remomy.js", "grille.js", "logique.js", "icones/icone-192.png"]) assert.ok(caches.some(c => c.endsWith("/" + f)), "en cache : " + f);

  // hors connexion : le jeu s'ouvre et on peut lancer une partie
  await p.setOfflineMode(true); await p.reload({ waitUntil: "load" }); await sleep(500);
  assert.ok((await texte()).includes("Solo"), "accueil hors connexion");
  await p.evaluate(() => Remomy.lancerPartie()); await sleep(300); assert.ok((await p.$$(".carte")).length >= 12, "partie hors connexion");
  await p.setOfflineMode(false);

  // numéro de version affiché = version.json
  const v = await p.evaluate(async () => (await (await fetch("version.json?t=1")).json()).version);
  await p.evaluate(() => addEventListener("pagehide", () => sessionStorage.removeItem("remomy_page")));   /* pas de retour sur la page d'avant : on veut voir l'accueil */ await p.goto(BASE + "index.html", { waitUntil: "networkidle0" }); assert.ok((await texte()).includes("v" + v), "v" + v + " affichée");

  // mise à jour : une version plus récente en ligne → proposée une seule fois, sur l'accueil
  await p.setRequestInterception(true);
  p.on("request", r => r.url().includes("version.json") ? r.respond({ status: 200, contentType: "application/json", body: '{"version":"99.0"}' }) : r.continue());
  await p.goto(BASE + "index.html", { waitUntil: "networkidle0" }); await sleep(2200);
  assert.ok((await texte()).includes("La version 99.0 est disponible"), "mise à jour proposée");
  await p.evaluate(() => [...document.querySelectorAll(".voile button")].find(x => x.textContent.trim() === "Plus tard").click()); await sleep(200);
  assert.strictEqual((await p.$$(".voile:not(.cache)")).length, 0, "fenêtre fermée");
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await sleep(500);
  assert.strictEqual((await p.$$(".voile:not(.cache)")).length, 0, "pas reproposée");

  assert.deepStrictEqual(erreurs, [], "erreurs console : " + erreurs.join(" | "));
  await b.close(); console.log("pwa : OK");
})().catch(e => { console.error("pwa : ÉCHEC", e.message); process.exit(1); });
