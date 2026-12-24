// Outils communs des tests web de RÉMOMY : faux serveur Firebase du socle (vraies règles de /socle et de /remomy) et navigateurs robots.
// const T = await preparer("nom du test") ; T.bloc("…", async () => { … }) (blocs indépendants, lancés ensemble) ; await T.lancer().
const puppeteer = require("puppeteer-core"), path = require("path");
const SOCLE = path.resolve(process.env.SOCLE_DIR || path.join(__dirname, "../../socle_jeux"));
const { demarrer } = require(path.join(SOCLE, "tests/fb/serveur"));
const BASE = process.env.REMOMY_SITE || "http://127.0.0.1:8200/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const REGLES = { rules: Object.assign({}, require(path.join(SOCLE, "tests/fb/regles_v7_extrait.json")).rules, require(path.join(SOCLE, "database.rules.json")).rules, require("../database.rules.json").rules) };

const MALMENER = regles => {
  const f = window.__fetch = window.__fetch || window.fetch;
  window.fetch = async (u, o = {}) => {
    const m = (o.method || "GET").toUpperCase(), r = regles.find(r => new RegExp(r.motif).test(String(u)) && (!r.methode || r.methode === m));
    if (!r) return f(u, o);
    if (r.delai) await new Promise(x => setTimeout(x, r.delai));
    if (r.jamais) return new Promise((_, non) => o.signal && o.signal.addEventListener("abort", () => non(new DOMException("abandon", "AbortError"))));
    if (r.coupure) throw new TypeError("Failed to fetch");
    return r.statut ? new Response(JSON.stringify({ error: "panne" }), { status: r.statut }) : f(u, o);
  };
};
async function preparer(nom, { parallele = 4 } = {}) {
  const fb = await demarrer({ regles: REGLES }), FB = `http://127.0.0.1:${fb.port}/`, URL = BASE + "index.html?test=1&rapide=1&fb=" + encodeURIComponent(FB);
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
  const erreurs = [], blocs = [], T = { FB, URL, b, erreurs, sleep };
  T.bloc = (n, f) => blocs.push([n, f]);
  T.etat = async () => (await fetch(FB + "__admin")).json();
  T.ecrire = (chemin, v) => fetch(FB + "__ecrire?chemin=" + encodeURIComponent(chemin), { method: "POST", body: JSON.stringify(v) });
  T.texte = p => p.evaluate(() => document.body.innerText);
  T.attendre = async (p, f, msg, ms = 10000, ...a) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(f, ...a).catch(() => false)) return; await sleep(60); } throw new Error(`délai dépassé : ${msg}\n   page : ${(await T.texte(p).catch(() => "?")).slice(0, 260).replace(/\n+/g, " / ")}`); };
  T.attendreEtat = async (f, msg, ms = 8000) => { const t0 = Date.now(); let d; while (Date.now() - t0 < ms) { d = await T.etat(); let v = null; try { v = f(d); } catch (e) {} if (v) return v; await sleep(100); } throw new Error(`délai dépassé (serveur) : ${msg}\n   /remomy : ${JSON.stringify(d.remomy || null).slice(0, 400)}`); };
  T.bouton = (p, t, sel = "button") => p.evaluate((t, sel) => { const e = [...document.querySelectorAll(sel)].filter(x => x.offsetParent && x.textContent.trim() === t).pop(); if (!e) throw new Error(`bouton introuvable : ${t} / ${document.body.innerText.slice(0, 200)}`); e.click(); }, t, sel);
  T.menu = (p, t) => p.evaluate(t => { const e = [...document.querySelectorAll(".carte-menu")].find(x => x.textContent.includes(t)); if (!e) throw new Error(`carte introuvable : ${t} / ${document.body.innerText.slice(0, 200)}`); e.click(); }, t);
  T.dialogue = p => p.evaluate(() => (document.querySelector(".dialogue") || {}).innerText || "");
  // joueur : un navigateur séparé ; compte : créé pour de vrai sur le faux serveur ; url : adresse de la page ; avant(p) : à faire avant le chargement
  T.page = async (nom, { contexte = null, vp = { width: 390, height: 844 }, url = URL, avant = null } = {}) => {
    const p = await (contexte || await b.createBrowserContext()).newPage(); p.nom = nom;
    p.on("pageerror", e => erreurs.push(`${nom} : ${e}`)); p.on("console", m => m.type() === "error" && !/40[0134]|50\d|Permission|EventSource|ERR_INTERNET|ERR_FAILED/.test(m.text()) && erreurs.push(`${nom} : ${m.text()}`));
    await p.setViewport(vp); if (avant) await avant(p); await p.goto(url, { waitUntil: "load" }); return p;
  };
  T.joueur = async (nom, { compte = true, ...o } = {}) => {
    const p = await T.page(nom, o);
    p.uid = await p.evaluate(async (nom, compte) => { await Socle.FB.jeton(); const e = await Socle.Pseudos.reserver(nom) || (compte ? await Socle.Compte.creer(nom.toLowerCase() + "@test.fr", "secret1") : null); if (e) throw new Error(e); return Socle.FB.uid; }, nom, compte);
    if (compte) await T.attendre(p, () => Socle.Amis.code.length === 6, "compte prêt"); await p.evaluate(() => Socle.accueil()); return p;
  };
  T.connecter = async (nom, o = {}) => { const p = await T.page(nom, o); p.uid = await p.evaluate(async m => { const e = await Socle.Compte.connecter(m, "secret1"); if (e) throw new Error(e); return Socle.FB.uid; }, nom.toLowerCase() + "@test.fr"); await p.evaluate(() => Socle.accueil()); return p; };
  // Mémoire du jour : ouvrir la partie, attendre la fin de la mémorisation, paires de cartes, retourner une carte (et attendre qu'elle soit montrée)
  T.finMemo = p => T.attendre(p, () => { const c = document.querySelector(".jeu-chrono"); return c && c.textContent !== "Mémorise" && !document.querySelector('.carte[data-etat="visible"]'); }, "fin de la mémorisation", 15000);
  T.jour = async p => { await T.menu(p, "Mémoire du jour"); await T.attendre(p, () => !!document.querySelector(".jeu-grille"), "partie du jour ouverte"); await T.finMemo(p); };
  T.paires = p => p.evaluate(() => { const m = {}; REMOMY_TEST.cases.forEach((c, i) => (m[c] = m[c] || []).push(i)); return Object.values(m); });
  T.clic = (p, i) => p.evaluate(i => document.querySelector(`.carte[data-i="${i}"]`).click(), i);
  T.retourner = async (p, ...l) => { for (const i of l) { await T.attendre(p, i => document.querySelector(`.carte[data-i="${i}"]`).dataset.etat === "cachee", `carte ${i} cachée`, 5000, i); await T.clic(p, i); await T.attendre(p, i => ["visible", "trouvee"].includes(document.querySelector(`.carte[data-i="${i}"]`).dataset.etat), `carte ${i} montrée`, 5000, i); } };
  T.cacher = (p, v, avance = 0) => p.evaluate((v, avance) => { const D = window.__now = window.__now || Date.now; if (avance) Date.now = () => D() + avance; Object.defineProperty(document, "hidden", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, v, avance);
  // réseau malmené : règles { motif (adresse), methode?, delai?, statut? (réponse d'erreur), coupure?, jamais? (aucune réponse) } ; sans règle : réseau normal
  T.reseau = (p, ...regles) => p.evaluate(MALMENER, regles);
  // décale l'horloge de la page (ms) : nouveau jour, retour après un moment
  T.horloge = (p, ecart) => p.evaluate(ecart => { const D = window.__Date = window.__Date || Date; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + ecart); } static now() { return D.now() + ecart; } }; }, ecart);
  // salon : A le crée, les autres le rejoignent
  T.salon = async (A, ...autres) => {
    await A.evaluate(() => Socle.Salons.ecranCreer()); await T.bouton(A, "Créer le salon"); await T.attendre(A, () => !!document.querySelector(".code-salon"), "salon créé"); const code = await A.evaluate(() => Socle.Salons.lobby);
    for (const p of autres) { await p.evaluate(c => Socle.Salons.rejoindre(c, ""), code); await T.attendre(p, () => !!document.querySelector(".code-salon"), "salon rejoint"); }
    await T.attendre(A, n => Socle.Salons.nbJoueurs === n, "tout le monde est là", 9000, autres.length + 1); return code;
  };
  T.partie = async (...ps) => { await T.attendre(ps[0], () => { const b = document.querySelector(".btn-lancer"); return b && !b.disabled; }, "Lancer actif"); await ps[0].evaluate(() => document.querySelector(".btn-lancer").click()); for (const p of ps) await T.attendre(p, () => !!window.REMOMY_MULTI && !!document.querySelector(".mj-barre"), "partie lancée"); };
  T.lancer = async () => {
    const seul = process.env.BLOC, l = blocs.filter(([n]) => !seul || n.includes(seul)), rates = []; let k = 0;
    await Promise.all(Array.from({ length: Math.min(parallele, l.length) }, async () => { while (k < l.length) { const [n, f] = l[k++]; try { await f(); } catch (e) { rates.push(`${n}\n   ${e.message}`); } } }));
    if (erreurs.length) rates.push("erreurs JavaScript : " + erreurs.join(" | "));
    await b.close(); fb.fermer();
    if (rates.length) { console.error(`${nom} : ÉCHEC (${rates.length})\n` + rates.join("\n")); process.exit(1); }
    console.log(`${nom} : OK (${l.length} blocs)`); process.exit(0);
  };
  return T;
}
module.exports = { preparer, sleep, SOCLE, MALMENER };
