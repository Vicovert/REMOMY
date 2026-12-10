// Grille de REMOMY : début rangé puis mélange visuel, retournements, fin de partie, clics rapides, petit écran, chrono.
const puppeteer = require("puppeteer-core");
const assert = require("node:assert");
const BASE = process.env.REMOMY_SITE || "http://127.0.0.1:8200/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hexRgb = h => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`; };
const PALETTE = ["#CC79A7", "#AAFF66", "#117733", "#6600CC", "#882255", "#999933", "#33BBEE", "#EE3377", "#BBBBBB", "#0077BB", "#332288", "#AA4499"];

(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
  const erreurs = [];
  async function ouvrir(requete, w = 600, h = 900, attente = "load") {
    const p = await b.newPage(); await p.setViewport({ width: w, height: h });
    p.on("pageerror", e => erreurs.push(String(e))); p.on("console", m => m.type() === "error" && erreurs.push(m.text()));
    await p.goto(BASE + "index.html?test=1&" + requete, { waitUntil: attente }); return p;
  }
  // [{i, etat, couleur, x, y}] de chaque carte
  const cartes = p => p.evaluate(() => [...document.querySelectorAll(".carte")].map(c => { const r = c.getBoundingClientRect(); return { i: +c.dataset.i, etat: c.dataset.etat, couleur: getComputedStyle(c.querySelector(".face")).backgroundColor, x: Math.round(r.left), y: Math.round(r.top), l: Math.round(r.width) }; }));
  const cliquer = (p, i) => p.evaluate(i => document.querySelector(`.carte[data-i="${i}"]`).click(), i);
  const tout = (p, etat) => p.waitForFunction(e => [...document.querySelectorAll(".carte")].every(c => c.dataset.etat === e), { timeout: 8000 }, etat);
  const paires = p => p.evaluate(() => { const m = {}; REMOMY_TEST.cases.forEach((c, i) => (m[c] = m[c] || []).push(i)); return Object.values(m); });
  const jouerTout = async p => { for (const s of await paires(p)) for (const i of s) await cliquer(p, i); };
  const fin = async p => { await p.waitForFunction(() => document.body.dataset.fin, { timeout: 8000 }); return JSON.parse(await p.evaluate(() => document.body.dataset.fin)); };
  const rangLigne = cs => [...cs].sort((a, c) => a.y - c.y || a.x - c.x);

  // debut_range : cartes visibles rangées (couleurs regroupées), puis cachées, chaque carte data-i=i à la place de la case i
  { const p = await ouvrir("graine=5&c=3&l=4", 600, 900, "domcontentloaded");
    const cs = await cartes(p); assert.strictEqual(cs.length, 12);
    assert.ok(cs.every(c => c.etat === "visible"), "toutes visibles au début");
    const ordre = await p.evaluate(() => Remomy.ordreRange(2, 3, 4)); // [0,0,1,1,...]
    assert.deepStrictEqual(rangLigne(cs).map(c => c.couleur), ordre.map(c => hexRgb(PALETTE[c])), "couleurs rangées dans l'ordre");
    await tout(p, "cachee");
    let repos = await cartes(p);  // le mélange visuel peut durer plus longtemps sur une machine lente : on attend qu'il soit fini (8 s au plus)
    for (let t = 0; t < 40 && rangLigne(repos).map(c => c.i).join() !== [...Array(12).keys()].join(); t++) { await sleep(200); repos = await cartes(p); }
    assert.deepStrictEqual(rangLigne(repos).map(c => c.i), [...Array(12).keys()], "au repos, la carte i est à la place i");
    assert.deepStrictEqual(rangLigne(repos).map(c => c.couleur), (await p.evaluate(() => REMOMY_TEST.cases)).map(c => hexRgb(PALETTE[c])), "couleurs = tirage de la partie");
    await p.close(); console.log("grille debut_range : OK"); }

  // sans_animation : cachées dès le premier affichage
  { const p = await ouvrir("graine=5&anim=0&rapide=1", 600, 900, "domcontentloaded");
    assert.ok((await cartes(p)).every(c => c.etat === "cachee"), "cachées d'emblée"); await p.close(); console.log("grille sans_animation : OK"); }

  // transposition : fenêtre plus large que haute → plus de colonnes que de lignes ; la case i garde son numéro
  { const p = await ouvrir("graine=5&c=3&l=4&anim=0&rapide=1", 1000, 600);
    const cs = await cartes(p), xs = new Set(cs.map(c => c.x)), ys = new Set(cs.map(c => c.y));
    assert.strictEqual(xs.size, 4, "4 colonnes à l'écran"); assert.strictEqual(ys.size, 3, "3 lignes à l'écran");
    const c0 = cs.find(c => c.i === 0), c1 = cs.find(c => c.i === 1);
    assert.ok(c1.y > c0.y && c1.x === c0.x, "case 1 sous la case 0 (transposée)");
    await p.close(); console.log("grille transposition : OK"); }

  // partie_complete : 3×4, par 2, toutes les séries sans erreur
  { const p = await ouvrir("graine=7&c=3&l=4&anim=0&rapide=1");
    await jouerTout(p); const r = await fin(p);
    assert.strictEqual(r.tentatives, 6); assert.strictEqual(r.erreurs, 0); assert.strictEqual(r.seriesTrouvees, 6);
    assert.ok(r.tempsMs >= 0 && r.date, "résultat complet"); await p.close(); console.log("grille partie_complete : OK"); }

  // tour_rate : deux couleurs différentes → visibles, puis recachées après ECHEC_MS
  { const p = await ouvrir("graine=7&c=3&l=4&anim=0&rapide=1");
    const [i, j] = await p.evaluate(() => { const c = REMOMY_TEST.cases, j = c.findIndex(x => x !== c[0]); return [0, j]; });
    await cliquer(p, i); await cliquer(p, j); await sleep(20);
    const cs = await cartes(p); assert.strictEqual(cs.find(c => c.i === i).etat, "visible"); assert.strictEqual(cs.find(c => c.i === j).etat, "visible");
    await cliquer(p, 5); assert.strictEqual((await cartes(p)).find(c => c.i === 5).etat, "cachee", "clic ignoré pendant l'échec");
    await tout(p, "cachee"); assert.strictEqual(await p.evaluate(() => REMOMY_TEST.partie.s.erreurs), 1);
    await p.close(); console.log("grille tour_rate : OK"); }

  // clics_rapides : pendant l'animation rien ne compte ; 5 clics en 50 ms sur la même carte = un seul retournement
  { const p = await ouvrir("graine=3&c=3&l=4", 600, 900, "domcontentloaded");
    await sleep(300); await cliquer(p, 0);                       // pendant l'aperçu
    await tout(p, "cachee"); await sleep(200); await cliquer(p, 0); // pendant le mélange
    assert.ok((await cartes(p)).every(c => c.etat === "cachee"), "clics ignorés pendant l'animation");
    await cliquer(p, 1);                                          // encore pendant le mélange
    await sleep(2200);                                            // fin du mélange
    assert.strictEqual(await p.evaluate(() => REMOMY_TEST.partie.tour.length), 0, "aucun clic pris en compte pendant l'animation");
    for (let k = 0; k < 5; k++) { await cliquer(p, 0); await sleep(10); }
    const s = await p.evaluate(() => ({ t: REMOMY_TEST.partie.s.tentatives, tour: REMOMY_TEST.partie.tour.length }));
    assert.strictEqual(s.t, 0); assert.strictEqual(s.tour, 1);
    assert.strictEqual((await cartes(p)).filter(c => c.etat === "visible").length, 1, "une seule carte retournée");
    await p.close(); console.log("grille clics_rapides : OK"); }

  // petit_ecran : 360×640, 6×6 par 3 : tout est visible, sans défilement
  { const p = await ouvrir("graine=2&n=3&c=6&l=6&anim=0&rapide=1", 360, 640);
    const cs = await cartes(p);
    assert.ok(cs.every(c => c.x >= 0 && c.x + c.l <= 360 && c.y >= 0 && c.y + c.l <= 640), "toutes les cartes dans la fenêtre");
    assert.ok(cs[0].l >= 30, "cartes assez grandes pour être touchées : " + cs[0].l);
    assert.ok(await p.evaluate(() => document.scrollingElement.scrollHeight <= 640), "pas de défilement");
    assert.ok(await p.evaluate(() => { const r = document.querySelector(".jeu-chrono").getBoundingClientRect(); return r.top >= 0 && r.bottom <= 640; }), "chrono visible");
    await p.close(); console.log("grille petit_ecran : OK"); }

  // chrono : 00:00 pendant l'animation, monte ensuite, s'arrête à la fin
  { const p = await ouvrir("graine=7&c=3&l=4&rapide=1", 600, 900, "domcontentloaded");
    const lire = () => p.evaluate(() => document.querySelector(".jeu-chrono").textContent);
    assert.strictEqual(await lire(), "00:00", "00:00 pendant l'animation");
    await tout(p, "cachee"); await sleep(1500); assert.notStrictEqual(await lire(), "00:00", "le chrono monte");
    await jouerTout(p); const r = await fin(p); const a = await lire(); await sleep(1300);
    assert.strictEqual(await lire(), a, "le chrono s'arrête à la fin"); assert.ok(r.tempsMs >= 1000);
    await p.close(); console.log("grille chrono : OK"); }

  // taille : une carte ne dépasse pas 96 px à 100 % ; − 100 % + change la taille et le choix est gardé
  { const p = await ouvrir("graine=2&c=4&l=4&anim=0&rapide=1", 1440, 900);
    const taille = async () => (await cartes(p))[0].l, pct = () => p.evaluate(() => document.querySelector(".zm-pct").textContent);
    assert.ok(await taille() <= 96, "carte plafonnée à 96 px sur grand écran : " + await taille());
    assert.strictEqual(await pct(), "100 %");
    const t0 = await taille(); await p.click('[aria-label="Agrandir"]'); await sleep(100);
    assert.strictEqual(await pct(), "110 %"); assert.ok(await taille() > t0, "agrandi");
    await p.click('[aria-label="Réduire"]'); await p.click('[aria-label="Réduire"]'); await sleep(100);
    assert.strictEqual(await pct(), "90 %"); assert.ok(await taille() < t0, "réduit");
    assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.remomy_config).zoom), 0.9, "enregistré");
    await p.reload({ waitUntil: "load" }); assert.strictEqual(await pct(), "90 %", "conservé après rechargement");
    for (let k = 0; k < 8; k++) await p.click('[aria-label="Réduire"]');
    assert.strictEqual(await pct(), "60 %", "minimum 60 %");
    await p.close(); console.log("grille taille_zoom : OK"); }

  // grande grille : 6×8 par 4 (48 cartes) tient sur téléphone, 12 couleurs différentes
  { const p = await ouvrir("graine=2&n=4&c=6&l=8&anim=0&rapide=1", 390, 844);
    const cs = await cartes(p); assert.strictEqual(cs.length, 48);
    assert.strictEqual(new Set(cs.map(c => c.couleur)).size, 12, "12 couleurs");
    assert.ok(cs.every(c => c.x >= 0 && c.x + c.l <= 390 && c.y >= 0 && c.y + c.l <= 844), "tout est visible");
    await p.close(); console.log("grille grande_grille : OK"); }

  assert.deepStrictEqual(erreurs, [], "erreurs console : " + erreurs.join(" | "));
  await b.close(); console.log("grille : OK");
})().catch(e => { console.error("grille : ÉCHEC", e.message); process.exit(1); });
