// Mise à jour de l'appli installée : deux versions du site publiées l'une après l'autre (serveur avec cache de 10 min, comme GitHub Pages).
// La page et son code sont toujours de la même version, rien ne se recharge pendant qu'on s'en sert, et la nouvelle version s'ouvre hors connexion.
// Les jeux sont publiés à la même adresse (vicovert.github.io) : ils voient les caches les uns des autres, RÉMOMY ne touche qu'aux siens.
const http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), { execFileSync } = require("child_process");
const puppeteer = require("puppeteer-core"), assert = require("node:assert");
const RACINE = path.resolve(__dirname, "../.."), SOCLE = path.resolve(process.env.SOCLE_DIR || path.join(RACINE, "../socle_jeux")), sleep = ms => new Promise(r => setTimeout(r, ms));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "remomy_maj_")), TYPES = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", png: "image/png", webmanifest: "application/manifest+json", woff2: "font/woff2" };
// site complet d'une version, avec une marque dans son code
function construire(v) {
  const src = path.join(TMP, "src" + v), site = path.join(TMP, v);
  for (const d of ["web", "outils"]) fs.cpSync(path.join(RACINE, d), path.join(src, d), { recursive: true });
  fs.writeFileSync(path.join(src, "VERSION"), v + "\n"); fs.appendFileSync(path.join(src, "web/logique.js"), `\nglobalThis.MARQUE = "${v}";\n`);
  execFileSync("python3", [path.join(src, "outils/construire_site.py"), site, "--socle", SOCLE], { stdio: "ignore" }); return site;
}
// service worker d'avant la 2.5 : il servait la page en ligne avec les fichiers de son propre cache, quelle que soit leur version
const ANCIEN_SW = `self.addEventListener("install", e => e.waitUntil(caches.open("ancien").then(c => c.addAll(["./", "logique.js", "grille.js", "multi.js", "remomy.js", "remomy.css", "socle/socle.js", "socle/socle.css"])).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => { if (e.request.url.includes("version.json")) return; e.respondWith(e.request.mode === "navigate" ? fetch(e.request.url, { cache: "reload" }) : caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });`;

(async () => {
  const sites = Object.fromEntries(["8.1", "8.2"].map(v => [v, construire(v)]));
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] }), rates = [];
  // un serveur et un navigateur par cas ; S.version : version en ligne ; S.swFige : le nouveau service worker n'est pas encore arrivé
  async function cas(nom, f) {
    const S = { version: "8.1", ancienSW: false, swFige: false };
    const srv = http.createServer((q, r) => { const c = decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"), p = path.join(sites[S.swFige && c === "/sw.js" ? "8.1" : S.version], c);
      if (S.ancienSW && c === "/sw.js" && S.version === "8.1") { r.writeHead(200, { "Content-Type": TYPES.js }); return r.end(ANCIEN_SW); }
      fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": TYPES[c.split(".").pop()] || "application/octet-stream", "Cache-Control": "max-age=600" }); r.end(d); }); });
    await new Promise(r => srv.listen(0, "127.0.0.1", r)); const URL = `http://127.0.0.1:${srv.address().port}/`, p = await (await b.createBrowserContext()).newPage(); let charges = 0;
    p.on("load", () => charges++); await p.setViewport({ width: 390, height: 844 });
    const T = { S, p, URL, charges: () => charges, versions: () => p.evaluate(() => [VERSION_APP, globalThis.MARQUE]),
      attendre: async (f, msg, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(f).catch(() => false)) return; await sleep(50); } throw new Error("délai dépassé : " + msg + " / " + (await p.evaluate(() => document.body.innerText.slice(0, 160).replace(/\n+/g, " / ")).catch(() => "?"))); },
      couper: () => new Promise(r => { srv.close(r); srv.closeAllConnections(); }),   // plus de réseau du tout (setOfflineMode ne coupe pas celui du service worker)
      ouvrir: () => p.goto(URL, { waitUntil: "load" }), relais: v => T.attendre(`caches.keys().then(l => (l = l.filter(n => n.startsWith("remomy-")), l.length === 1 && l[0].includes("${v}")))`, "relais du service worker " + v),
      installer: async () => { await T.ouvrir(); await p.evaluate(() => navigator.serviceWorker.ready); await T.attendre(() => !!navigator.serviceWorker.controller, "service worker actif"); await sleep(300); await T.ouvrir(); assert.deepStrictEqual(await T.versions(), ["8.1", "8.1"]); await sleep(300);
        await p.evaluate(async () => { await (await caches.open("smout-11.26-abc")).put("/SMOUT/", new Response("SMOUT")); sessionStorage.setItem("sw_recharge", "1"); }); },   // SMOUT ouvert (et mis à jour) dans le même onglet
      smoutGarde: async () => assert.strictEqual(await p.evaluate(() => caches.open("smout-11.26-abc").then(c => c.match("/SMOUT/")).then(r => r ? r.text() : "effacé")), "SMOUT", "fichiers hors ligne de SMOUT gardés") };
    try { await f(T); } catch (e) { rates.push(`${nom}\n   ${e.message.split("\n").slice(0, 8).join("\n   ")}`); } finally { srv.close(); srv.closeAllConnections(); }
  }
  await Promise.all([
    cas("ouverture après une mise à jour", async T => {
      await T.installer(); T.S.version = "8.2"; const n = T.charges(); await T.ouvrir(); assert.deepStrictEqual(await T.versions(), ["8.2", "8.2"], "page et code de la nouvelle version, tout de suite");
      await T.p.evaluate(() => Remomy.menuSolo()); await T.relais("8.2"); await sleep(1200);
      assert.deepStrictEqual([T.charges() - n, await T.p.evaluate(() => /Paramètres/.test(document.body.innerText))], [1, true], "aucun rechargement : on reste où l'on est"); await T.smoutGarde();
      await T.p.evaluate(() => { addEventListener("pagehide", () => sessionStorage.removeItem("remomy_page")); }); await T.couper(); await T.ouvrir(); assert.deepStrictEqual(await T.versions(), ["8.2", "8.2"], "hors connexion : la nouvelle version entière");
    }),
    cas("coupure avant que la nouvelle version soit gardée", async T => {
      await T.installer(); T.S.swFige = true; T.S.version = "8.2";
      await T.ouvrir(); assert.deepStrictEqual(await T.versions(), ["8.2", "8.2"]); await T.couper(); await T.ouvrir(); assert.deepStrictEqual(await T.versions(), ["8.1", "8.1"], "hors connexion : l'ancienne version entière, pas un mélange");
    }),
    cas("page restée ouverte", async T => {
      await T.installer(); await T.p.evaluate(() => Remomy.menuSolo()); T.S.version = "8.2"; const n = T.charges(); await T.p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await T.relais("8.2"); await sleep(1000);
      assert.strictEqual(T.charges(), n, "pas rechargée sous les doigts du joueur"); await T.p.evaluate(() => Socle.accueil()).catch(() => {}); await T.attendre(() => VERSION_APP === "8.2" && MARQUE === "8.2" && Socle.enAccueil, "nouvelle version au retour à l'accueil"); await sleep(800); assert.strictEqual(T.charges(), n + 1, "rechargée une seule fois");
    }),
    cas("mise à jour proposée au retour à l'accueil", async T => {
      await T.installer(); await T.p.evaluate(() => Remomy.menuSolo()); T.S.swFige = true; T.S.version = "8.2"; await T.p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await sleep(1800); assert.ok(!(await T.p.$(".dialogue")), "pas sur une autre page");
      await T.p.evaluate(() => Socle.accueil()); await T.attendre(() => /La version 8\.2 est disponible \(tu as la 8\.1\)/.test((document.querySelector(".dialogue") || {}).innerText || ""), "proposée à l'accueil");
      await T.p.evaluate(() => [...document.querySelectorAll(".dialogue button")].find(x => x.textContent.trim() === "Mettre à jour").click()); await T.attendre(() => VERSION_APP === "8.2" && MARQUE === "8.2" && Socle.enAccueil, "nouvelle version chargée"); await T.smoutGarde();
    }),
    cas("« Mettre à jour » puis hors connexion", async T => {   // le nouveau service worker est déjà là quand on appuie : ce qu'il vient de garder reste
      await T.installer(); T.S.version = "8.2"; await T.p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await T.attendre(() => !!document.querySelector(".dialogue"), "proposée");
      await T.p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await T.relais("8.2"); await T.p.evaluate(() => [...document.querySelectorAll(".dialogue button")].find(x => x.textContent.trim() === "Mettre à jour").click());
      await T.attendre(() => VERSION_APP === "8.2" && MARQUE === "8.2", "nouvelle version chargée"); await sleep(600); await T.couper(); await T.ouvrir(); assert.deepStrictEqual(await T.versions(), ["8.2", "8.2"], "s'ouvre hors connexion juste après la mise à jour"); await T.smoutGarde();
    }),
    cas("« Plus tard »", async T => {   // le choix est respecté : pas de rechargement pendant cette visite
      await T.installer(); T.S.swFige = true; T.S.version = "8.2"; await T.p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await T.attendre(() => !!document.querySelector(".dialogue"), "proposée"); const n = T.charges();
      T.S.swFige = false; await T.p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await T.relais("8.2"); await sleep(800); assert.strictEqual(T.charges(), n, "pas sous la fenêtre ouverte");
      await T.p.evaluate(() => [...document.querySelectorAll(".dialogue button")].find(x => x.textContent.trim() === "Plus tard").click()); await sleep(1500); assert.deepStrictEqual([T.charges(), await T.versions()], [n, ["8.1", "8.1"]]);
    }),
    cas("ancien service worker", async T => {   // page en ligne servie avec l'ancien code : elle se recharge une fois, sur l'accueil
      T.S.ancienSW = true; await T.installer(); T.S.version = "8.2"; const n = T.charges(); await T.ouvrir(); await T.attendre(() => VERSION_APP === "8.2" && MARQUE === "8.2", "page et code de la même version"); await sleep(1000); assert.strictEqual(T.charges() - n, 2, "un seul rechargement");
    }),
  ]);
  await b.close(); fs.rmSync(TMP, { recursive: true, force: true });
  if (rates.length) { console.error(`mise à jour : ÉCHEC (${rates.length})\n` + rates.join("\n")); process.exit(1); }
  console.log("mise à jour : OK (7 cas)"); process.exit(0);
})().catch(e => { console.error("mise à jour : ÉCHEC", e); process.exit(1); });
