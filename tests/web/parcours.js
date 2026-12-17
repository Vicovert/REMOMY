// Parcours d'un joueur : accueil, solo, paramètres (conservés), partie complète, résultats, statistiques, abandon, stockage corrompu.
const puppeteer = require("puppeteer-core");
const assert = require("node:assert");
const BASE = process.env.REMOMY_SITE || "http://127.0.0.1:8200/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
  const p = await b.newPage(); const erreurs = [];
  p.on("pageerror", e => erreurs.push(String(e))); p.on("console", m => m.type() === "error" && erreurs.push(m.text()));
  await p.setViewport({ width: 600, height: 900 });
  const URL = "index.html?test=1&rapide=1&graine=4";
  const texte = () => p.evaluate(() => document.body.innerText);
  const ouvrirAccueil = async () => { await p.goto(BASE + URL, { waitUntil: "networkidle0" }); };
  const cliquerTexte = (t, sel = "button") => p.evaluate((t, sel) => { const e = [...document.querySelectorAll(sel)].find(x => x.textContent.trim() === t || x.textContent.trim().startsWith(t)); if (!e) throw new Error("introuvable : " + t); e.click(); }, t, sel);
  const aria = a => p.click(`[aria-label="${a}"]`);
  const jouerTout = async () => {
    const paires = await p.evaluate(() => { const m = {}; REMOMY_TEST.cases.forEach((c, i) => (m[c] = m[c] || []).push(i)); return Object.values(m); });
    for (const s of paires) for (const i of s) await p.evaluate(i => document.querySelector(`.carte[data-i="${i}"]`).click(), i);
  };
  const nbParties = async () => { await aria("Statistiques"); await sleep(200); const m = (await texte()).match(/Parties jouées\s+Solo \d+ · Multijoueur \d+ · Mémoire du jour \d+\s+(\d+)/i); return m ? +m[1] : -1; };

  await ouvrirAccueil(); await p.evaluate(() => localStorage.clear()); await ouvrirAccueil();

  // accueil : « Solo » et « Multijoueur », avatar du profil et des amis
  let t = await texte();
  assert.ok(t.includes("Solo"), "Solo"); assert.ok(/Multijoueur/.test(t), "multijoueur"); assert.ok(!/\bAmis\b/.test(t), "pas de bouton Amis");
  assert.strictEqual((await p.$$(".bouton-amis .avatar")).length, 1, "avatar du profil"); assert.strictEqual((await p.$$(".carte-menu")).length, 3, "trois entrées : Solo, Multijoueur, Mémoire du jour");
  assert.strictEqual((await p.$$(".logo-carte")).length, 6, "logo RÉMOMY");
  assert.strictEqual(await p.evaluate(() => getComputedStyle(document.body).userSelect), "none", "texte non sélectionnable");
  assert.ok(!/revisité|Retrouvez toutes/.test(await p.evaluate(() => document.body.innerText)), "textes retirés");

  // paramètres : N=2 + 4×5, puis N=3 → grille corrigée en 3×4 ; conservé après rechargement
  await cliquerTexte("Solo", ".carte-menu"); await sleep(150); await cliquerTexte("Paramètres"); await sleep(150);
  await cliquerTexte("4×5"); await sleep(100);
  assert.deepStrictEqual(await p.evaluate(() => Remomy.config()), { n: 2, grille: [4, 5], animation: true });
  await cliquerTexte("Trio", ".rg-seg button"); await sleep(200);
  assert.deepStrictEqual(await p.evaluate(() => Remomy.config()), { n: 3, grille: [3, 4], animation: true }, "grille_corrigee");
  assert.ok((await p.$$eval(".rg-seg button.on", bs => bs.map(x => x.textContent))).includes("3×4"), "3×4 sélectionné à l'écran");
  await ouvrirAccueil();
  assert.deepStrictEqual(await p.evaluate(() => Remomy.config()), { n: 3, grille: [3, 4], animation: true }, "conservé après rechargement");

  // sans animation : cartes cachées dès le départ
  await cliquerTexte("Solo", ".carte-menu"); await sleep(150); await cliquerTexte("Paramètres"); await sleep(150);
  await p.click(".rg-sw"); await sleep(100);
  assert.strictEqual((await p.evaluate(() => Remomy.config())).animation, false);
  await aria("Retour"); await sleep(150); await cliquerTexte("Jouer"); await sleep(100);
  assert.ok(await p.evaluate(() => [...document.querySelectorAll(".carte")].length === 12 && [...document.querySelectorAll(".carte")].every(c => c.dataset.etat === "cachee")), "cachées dès le départ");

  // partie complète → résultats → menu → statistiques : 1 partie
  await jouerTout(); await p.waitForFunction(() => document.body.innerText.includes("Bravo"), { timeout: 8000 });
  t = await texte(); assert.ok(/Tentatives\s+4/i.test(t), "4 tentatives (par 3, 12 cartes) : " + t); assert.ok(/Erreurs\s+0/i.test(t), "0 erreur");
  await cliquerTexte("Retour"); await sleep(150);
  await aria("Retour"); await sleep(150);   // menu solo → accueil
  assert.strictEqual(await nbParties(), 1, "1 partie dans les statistiques");

  // abandon : retour de l'écran → confirmation → Quitter ; idem avec history.back()
  await aria("Retour"); await sleep(150); await cliquerTexte("Solo", ".carte-menu"); await sleep(150);
  for (const methode of ["bouton", "historique"]) {
    await cliquerTexte("Jouer"); await sleep(200);
    await p.evaluate(() => document.querySelector('.carte[data-i="0"]').click());
    if (methode === "bouton") await aria("Retour"); else await p.evaluate(() => history.back());
    await sleep(300);
    assert.ok((await texte()).includes("Quitter la partie ?"), "confirmation (" + methode + ")");
    assert.strictEqual((await p.$$(".voile:not(.cache)")).length, 1, "une seule fenêtre de confirmation");
    await cliquerTexte("Quitter", ".voile button"); await sleep(300);
    assert.ok((await texte()).includes("Trio"), "retour au menu solo (" + methode + ")");
  }
  await aria("Retour"); await sleep(150);   // menu solo → accueil
  assert.strictEqual(await nbParties(), 1, "les parties abandonnées ne sont pas enregistrées");

  // stockage corrompu : accueil et statistiques s'ouvrent sans erreur
  await p.evaluate(() => { localStorage.remomy_stats = "x"; localStorage.remomy_config = "{"; });
  await ouvrirAccueil(); assert.ok((await texte()).includes("Solo"));
  assert.strictEqual(await nbParties(), 0, "0 partie avec un stockage corrompu");
  await p.evaluate(() => { localStorage.remomy_stats = '{"parties":5}'; });
  await ouvrirAccueil(); assert.strictEqual(await nbParties(), 0, "0 partie si « parties » n'est pas une liste");
  // réglages (roue de l'accueil) : section Notifications du socle ; sans compte, on propose d'en créer un ; retour à l'accueil
  await ouvrirAccueil(); await aria("Réglages"); await sleep(200);
  assert.ok((await texte()).includes("Avec un compte seulement"), "section Notifications (sans compte)");
  await aria("Retour"); await sleep(150); assert.ok((await texte()).includes("Solo"), "retour à l'accueil depuis les Réglages");
  assert.deepStrictEqual(erreurs, [], "erreurs console : " + erreurs.join(" | "));
  await b.close(); console.log("parcours : OK");
})().catch(e => { console.error("parcours : ÉCHEC", e.message); process.exit(1); });
