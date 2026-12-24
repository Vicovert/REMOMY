// Mémoire du jour malmenée, contre le faux serveur Firebase (vraies règles) : page fermée au dernier coup, appui avant la connexion, deux appareils,
// double appui, temps gardé, résultat resté sans réponse, minuit, classement et fiche sans réseau, partie très longue.
const assert = require("node:assert");
const { preparer, sleep, MALMENER } = require("../robots");

(async () => {
  const T = await preparer("jour fiable");
  const cfg = p => p.evaluate(() => Socle.configJeu("remomy").lire()), sousTitre = p => p.evaluate(() => (document.querySelector(".carte-menu.mdj .s") || {}).textContent || "");
  const auj = p => p.evaluate(() => Socle.Jour.aujourdhui()), decaler = (p, n) => p.evaluate(n => Socle.Jour.decaler(Socle.Jour.aujourdhui(), n), n);
  const remomy = async () => (await T.etat()).remomy || {}, surAccueil = p => T.attendre(p, () => Socle.enAccueil, "retour à l'accueil");
  const finir = async p => { for (const [a, b] of await T.paires(p)) await T.retourner(p, a, b); };   // toutes les paires, sans erreur
  const rater = async p => { const P = await T.paires(p); await T.retourner(p, P[0][0], P[1][0]); await T.attendre(p, () => !document.querySelector('.carte[data-etat="visible"]'), "cartes recachées"); };
  const recharger = async (p, q = "") => { await p.goto(T.URL + q, { waitUntil: "load" }); };

  // ---- la page se ferme juste après la dernière paire, avant que le résultat soit parti
  T.bloc("page fermée au dernier coup", async () => {
    const A = await T.joueur("Fin"), d = await auj(A); await T.jour(A); await rater(A);
    await T.reseau(A, { motif: "/remomy/jour/", methode: "PUT", jamais: true }); const P = await T.paires(A);
    for (const [a, b] of P) await T.retourner(A, a, b);
    await T.attendre(A, () => document.querySelectorAll('.carte[data-etat="trouvee"]').length === 16, "tout est trouvé"); await recharger(A);
    await T.attendreEtat(s => s.remomy.jour[d][A.uid].e === 1, "résultat parti à la réouverture"); await T.attendre(A, () => /Fait : 1 erreur/.test(document.querySelector(".carte-menu.mdj .s").textContent), "la carte le dit");
    await T.attendreEtat(s => s.remomy.series[A.uid].j === 1, "jour compté dans la série"); assert.deepStrictEqual((await cfg(A)).jours, [d]);
    await T.attendreEtat(s => !(s.remomy.encours || {})[A.uid], "partie en cours effacée");
  });
  T.bloc("dernier coup joué ailleurs", async () => {   // l'autre appareil retrouve une partie où tout est déjà trouvé : elle se termine aussitôt
    const A = await T.joueur("Ailleurs"), d = await auj(A); await T.jour(A); await rater(A); await T.reseau(A, { motif: "/remomy/jour/", methode: "PUT", jamais: true }); await finir(A); await sleep(100); await A.close();
    const B = await T.connecter("Ailleurs"); await T.menu(B, "Mémoire du jour");
    await T.attendreEtat(s => s.remomy.jour[d][A.uid].e === 1, "partie terminée sur l'autre appareil"); await surAccueil(B); assert.match(await sousTitre(B), /Fait : 1 erreur/);
  });

  // ---- appui avant que la connexion soit prête (ouverture de l'appli, rechargement en pleine partie)
  T.bloc("appui avant la connexion", async () => {
    const A = await T.joueur("Presse"), lent = p => p.evaluateOnNewDocument(`(${MALMENER})([{ motif: "v1/token", delai: 1500 }])`);
    await lent(A); await recharger(A); await T.menu(A, "Mémoire du jour"); await sleep(500); assert.strictEqual(await T.dialogue(A), "", "pas de message d'erreur : on attend la connexion");
    await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "la partie s'ouvre dès que la connexion est prête", 6000); await T.finMemo(A); await rater(A);
    await recharger(A, "&restaurer=1"); await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "partie retrouvée après un rechargement", 6000).catch(async e => { throw new Error(e.message + "\n   " + await T.dialogue(A)); });
    assert.strictEqual(await A.evaluate(() => REMOMY_TEST.partie.s.erreurs), 1);
  });

  // ---- deux appareils : celui qui a la main la garde, l'autre s'arrête et le dit
  T.bloc("deux appareils", async () => {
    const A = await T.joueur("Deux"), d = await auj(A); await T.jour(A); await rater(A); await T.cacher(A, true); await sleep(200);
    const B = await T.connecter("Deux"); await T.menu(B, "Mémoire du jour"); await T.attendre(B, () => !!document.querySelector(".jeu-grille"), "reprise sur B"); await T.finMemo(B);
    assert.strictEqual(await B.evaluate(() => REMOMY_TEST.partie.s.erreurs), 1, "B reprend avec l'erreur faite sur A"); await rater(B);
    const coups = async () => ((await remomy()).encours[A.uid] || {}).c; const c = await coups(); assert.strictEqual(c.split(",").length, 4);
    await T.cacher(A, false); await T.attendre(A, () => /reprise sur un autre appareil/.test((document.querySelector(".dialogue") || {}).innerText || ""), "A, revenu au premier plan, s'arrête aussitôt", 1500);
    assert.strictEqual(await coups(), c, "la partie de B n'est pas effacée par A"); await T.bouton(A, "OK"); await surAccueil(A);
    // A la reprend à son tour, avec les coups de B ; B retourne une carte : elle ne se montre pas et B s'arrête
    await T.cacher(B, true); await T.menu(A, "Mémoire du jour"); await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "reprise sur A"); await T.finMemo(A); assert.strictEqual(await A.evaluate(() => REMOMY_TEST.partie.s.erreurs), 2);
    await B.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); }); await T.clic(B, 0);
    await T.attendre(B, () => /reprise sur un autre appareil/.test((document.querySelector(".dialogue") || {}).innerText || ""), "B s'arrête", 3000);
    assert.ok(!/Pas de connexion/.test(await B.evaluate(() => [...document.querySelectorAll(".jeu-msg:not(.cache)")].map(x => x.innerText).join())), "pas de faux message de connexion"); await T.bouton(B, "OK");
    // A termine : B l'apprend en ouvrant la carte, sans nouvelle partie
    await finir(A); await surAccueil(A); await T.menu(B, "Mémoire du jour"); await T.attendre(B, () => /Terminé en 2 erreurs/.test(document.body.innerText), "B voit le résultat"); assert.ok(await B.$(".voile-resume .mini-suite i"), "avec le déroulé de la partie");
    assert.deepStrictEqual((await cfg(B)).jours, [d], "et le jour compte aussi sur B");
  });
  T.bloc("partie finie sur l'autre appareil", async () => {   // A resté ouvert sur la grille pendant que B la termine
    const A = await T.joueur("Reste"); await A.evaluate(() => { window.setInterval = () => 0; }); await T.jour(A);   // (sans la vérification régulière : c'est la carte retournée qui l'apprend)
    const B = await T.connecter("Reste"); await T.menu(B, "Mémoire du jour"); await T.attendre(B, () => !!document.querySelector(".jeu-grille"), "reprise sur B"); await T.finMemo(B); await finir(B); await surAccueil(B);
    assert.strictEqual(await T.dialogue(A), ""); await T.clic(A, 3); await T.attendre(A, () => !!document.querySelector(".dialogue"), "A s'arrête"); assert.match(await T.dialogue(A), /reprise sur un autre appareil/); await T.bouton(A, "OK");
    await T.attendre(A, () => /Fait : 0 erreur/.test((document.querySelector(".carte-menu.mdj .s") || {}).textContent || ""), "A affiche le résultat");
  });

  // ---- hors connexion, la partie continue ; l'avancement est gardé sur l'appareil : rouvrir la page ne remontre rien et n'efface aucune erreur
  const compterVues = p => p.evaluate(() => { window.VUES = new Set(); const f = () => { document.querySelectorAll('.carte[data-etat="visible"]').forEach(e => window.VUES.add(e.dataset.i)); requestAnimationFrame(f); }; f(); }), vues = p => p.evaluate(() => window.VUES.size);
  const sansEncours = { motif: "/remomy/encours/", methode: "PUT", coupure: true };
  T.bloc("mémorisation sans réseau", async () => {
    const A = await T.joueur("Curieux"); await compterVues(A); await T.menu(A, "Mémoire du jour"); await T.attendre(A, () => window.VUES.size >= 2, "mémorisation commencée"); await T.reseau(A, sansEncours);
    await T.finMemo(A); assert.strictEqual(await vues(A), 16, "toutes les cartes sont montrées sans attendre le réseau"); assert.ok(!/Pas de connexion/.test(await T.texte(A)), "aucun message");
    await rater(A); assert.ok((await remomy()).encours[A.uid].k < 17, "le serveur en est resté à la mémorisation"); await recharger(A); await compterVues(A); await T.menu(A, "Mémoire du jour"); await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "reprise"); await sleep(1500);
    assert.strictEqual(await vues(A), 0, "rouvrir la page ne remontre rien"); assert.strictEqual(await A.evaluate(() => REMOMY_TEST.partie.s.erreurs), 1, "l'erreur faite hors connexion est gardée");
    await T.attendreEtat(s => s.remomy.encours[A.uid].c.split(",").length === 2, "et arrive au serveur");
  });
  T.bloc("partie finie hors connexion", async () => {
    const A = await T.joueur("Tunnel"), d = await auj(A); await T.jour(A); await A.setOfflineMode(true); await rater(A); await finir(A); await surAccueil(A); assert.match(await sousTitre(A), /Fait : 1 erreur/);
    await A.setOfflineMode(false); await T.attendreEtat(s => s.remomy.jour[d][A.uid].e === 1 && s.remomy.grilles[d][A.uid].s === "xoooooooo" && s.remomy.series[A.uid].j === 1, "résultat envoyé au retour du réseau");
    await T.attendreEtat(s => !(s.remomy.encours || {})[A.uid], "partie en cours effacée"); assert.strictEqual(await A.evaluate(() => Socle.configJeu("remomy_jour").lire().partie ?? null), null, "rien ne reste sur l'appareil");
  });
  T.bloc("hors connexion ici, continuée ailleurs", async () => {   // la partie qui a continué sur l'autre appareil l'emporte
    const A = await T.joueur("Branche"), d = await auj(A); await T.jour(A); await rater(A); await T.attendreEtat(s => s.remomy.encours[A.uid].c.split(",").length === 2, "première erreur enregistrée"); await T.reseau(A, sansEncours); await rater(A);
    const B = await T.connecter("Branche"); await T.menu(B, "Mémoire du jour"); await T.attendre(B, () => !!document.querySelector(".jeu-grille"), "reprise sur B"); await T.finMemo(B); const P = await T.paires(B); await T.retourner(B, P[2][0], P[2][1]);
    await T.attendreEtat(s => s.remomy.encours[A.uid].c.split(",").length === 4, "B enregistré"); await recharger(A); await T.menu(A, "Mémoire du jour"); await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "reprise sur A"); await T.finMemo(A);
    assert.deepStrictEqual(await A.evaluate(() => [REMOMY_TEST.partie.s.erreurs, REMOMY_TEST.partie.s.seriesTrouvees]), [1, 1], "A reprend la partie de B");
  });

  T.bloc("avancement qui n'est plus bon", async () => {   // celui d'un autre compte, ou d'avant un jour débloqué par l'administrateur : la partie commence du début
    const A = await T.joueur("Voisin"), d = await auj(A), neuve = async (quoi, partie) => {
      await A.evaluate((d, x) => { Socle.configJeu("remomy_jour").maj({ partie: { d, u: Socle.FB.uid, m: Date.now() - 60000, k: 17, coups: [0, 1], ecoule: 5000, ...x } }); }, d, partie);
      await T.menu(A, "Mémoire du jour"); await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "partie ouverte"); assert.deepStrictEqual(await A.evaluate(() => [document.querySelector(".jeu-chrono").textContent, REMOMY_TEST.partie.s.tentatives]), ["Mémorise", 0], quoi);
    };
    await neuve("autre compte", { u: "AUTRE" }); await A.evaluate(() => document.querySelector(".retour-pill").click()); await surAccueil(A); await sleep(300); await T.ecrire(`remomy/encours/${A.uid}`, null);
    await A.evaluate(d => { Socle.configJeu("remomy").maj({ jour_corrections: { [d]: Date.now() } }); }, d); await neuve("jour débloqué", {});
  });

  // ---- double appui sur la carte ; joueur parti ailleurs pendant l'ouverture
  T.bloc("ouverture", async () => {
    const A = await T.joueur("Vite"); await T.reseau(A, { motif: "/remomy/(jour|encours)/", delai: 250 });
    await A.evaluate(() => { window.__p = 0; const f = Remomy.ecranPartie; Remomy.ecranPartie = o => { window.__p++; return f(o); }; });
    await T.menu(A, "Mémoire du jour"); await sleep(120); await T.menu(A, "Mémoire du jour"); await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "partie ouverte"); await sleep(900); assert.strictEqual(await A.evaluate(() => window.__p), 1, "une seule partie ouverte");
    await A.evaluate(() => document.querySelector(".retour-pill").click()); await surAccueil(A); await T.menu(A, "Mémoire du jour"); await sleep(60); await T.menu(A, "Solo"); await sleep(1200);
    assert.ok(!(await A.$(".jeu-grille")) && await A.$(".titre-solo"), "parti dans un autre menu : la partie ne s'ouvre pas par-dessus");
  });

  // ---- temps : gardé en quittant, et il repart tout de suite à la reprise (comme SMOUT : sinon on réfléchirait chrono arrêté)
  T.bloc("temps gardé", async () => {
    const A = await T.joueur("Chrono"); await T.jour(A); await rater(A); await sleep(1600); await A.evaluate(() => document.querySelector(".retour-pill").click()); await surAccueil(A);
    const e = await T.attendreEtat(s => s.remomy.encours[A.uid], "partie gardée"); await sleep(400); const garde = (await remomy()).encours[A.uid].e; assert.ok(garde >= 1500, `temps passé depuis la dernière carte gardé (${garde} ms)`);
    await sleep(1500); await T.menu(A, "Mémoire du jour"); await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "reprise");
    const s = () => A.evaluate(() => document.querySelector(".jeu-chrono").textContent.split(":").reduce((a, x) => a * 60 + +x, 0)), s0 = await s(); assert.ok(s0 >= 1 && s0 <= 3, `le temps passé à l'accueil ne compte pas (${s0} s)`);
    await sleep(2200); assert.ok(await s() >= s0 + 2, "chrono reparti dès la reprise");
  });

  // ---- résultat resté sans réponse (coupure à la fin)
  T.bloc("résultat en attente", async () => {
    const A = await T.joueur("Attente"), d = await auj(A), hier = await decaler(A, -1); await T.jour(A);
    await T.reseau(A, { motif: "/remomy/(jour|series|grilles|encours)/", coupure: true }); const P = await T.paires(A);
    // hors ligne à la fin : la dernière carte a été acceptée avant la coupure
    await T.reseau(A); for (const [a, b] of P.slice(0, 7)) await T.retourner(A, a, b); await T.retourner(A, P[7][0]); await T.reseau(A, { motif: "/remomy/(jour|series|grilles)/", coupure: true }); await T.clic(A, P[7][1]);
    await surAccueil(A); assert.match(await sousTitre(A), /Fait : 0 erreur/); assert.ok(!(((await remomy()).jour || {})[d] || {})[A.uid], "pas encore sur le serveur");
    await T.reseau(A); await recharger(A); await T.attendreEtat(s => s.remomy.jour[d][A.uid] && s.remomy.series[A.uid].n === 1 && s.remomy.grilles[d][A.uid].s === "oooooooo", "envoyé à la réouverture (résultat, série, grille)");
    // résultat d'hier jamais parti, et la partie d'aujourd'hui commence : les deux arrivent
    const B = await T.joueur("Retard"); await B.evaluate(h => { Socle.configJeu("remomy").maj({ ...Remomy.noterJour({}, h, { e: 3, t: 50 }), jour_resultat: { d: h, e: 3, t: 50, suite: "xxxoooooooo" }, jour_attente: { [h]: { e: 3, t: 50, suite: "xxxoooooooo" } } }); }, hier);
    await T.jour(B); await T.attendreEtat(s => s.remomy.jour[hier][B.uid].e === 3 && s.remomy.grilles[hier][B.uid], "résultat d'hier envoyé d'abord"); await finir(B); await surAccueil(B);
    await T.attendreEtat(s => s.remomy.jour[d][B.uid].e === 0 && s.remomy.series[B.uid].n === 2 && s.remomy.series[B.uid].d === d, "puis celui d'aujourd'hui, série de 2 jours"); assert.strictEqual((await cfg(B)).jour_attente ?? null, null);
    // le serveur a déjà un résultat (joué sur un autre appareil) : c'est lui qui compte
    const C = await T.joueur("Deja"); await T.ecrire(`remomy/jour/${d}/${C.uid}`, { e: 4, t: 61, n: "DEJA" }); await C.evaluate(d => { Socle.configJeu("remomy").maj({ ...Remomy.noterJour({}, d, { e: 1, t: 20 }), jour_resultat: { d, e: 1, t: 20 }, jour_attente: { [d]: { e: 1, t: 20 } } }); Socle.accueil(); }, d);
    await T.attendre(C, () => /Fait : 4 erreurs/.test(document.querySelector(".carte-menu.mdj .s").textContent), "le résultat du serveur remplace celui de l'appareil"); assert.deepStrictEqual((await cfg(C)).jour_hist, { [d]: [4, 61] });
  });
  T.bloc("abandon sans réseau", async () => {
    const A = await T.joueur("Lache"), d = await auj(A); await T.jour(A); await A.setOfflineMode(true); await A.evaluate(() => document.querySelector(".jeu-abandon button").click()); await sleep(100); await A.evaluate(() => document.querySelector(".dialogue .dlg-oui").click());
    await surAccueil(A); assert.match(await sousTitre(A), /Abandonnée/); await A.setOfflineMode(false); await T.attendreEtat(s => s.remomy.jour[d][A.uid].a === 1, "abandon envoyé au retour du réseau"); assert.strictEqual((await cfg(A)).jours?.length || 0, 0);
  });

  // ---- minuit : l'accueil laissé ouvert passe au nouveau jour, sans fermer une fenêtre ouverte
  T.bloc("minuit", async () => {
    const A = await T.joueur("Minuit"), d = await auj(A); await T.ecrire(`remomy/jour/${d}/${A.uid}`, { e: 2, t: 40, n: "MINUIT" }); await A.evaluate(d => { Socle.configJeu("remomy").maj({ ...Remomy.noterJour({}, d, { e: 2, t: 40 }), jour_resultat: { d, e: 2, t: 40 } }); Socle.accueil(); }, d);
    await T.attendre(A, () => /Aujourd'hui : 2 erreurs/.test(document.body.innerText), "résultat du jour au classement"); await A.evaluate(() => { Socle.dom.informer("Fenêtre ouverte", "Test"); }); await T.horloge(A, 86400000); await sleep(2600);
    assert.match(await T.dialogue(A), /Fenêtre ouverte/, "la fenêtre ouverte reste"); await T.bouton(A, "OK"); await T.attendre(A, () => /Même grille pour tous/.test(document.querySelector(".carte-menu.mdj .s").textContent), "nouvelle grille à jouer");
    // retour sur l'appli le lendemain : même chose, sans attendre la minuterie
    const B = await T.joueur("Matin"); await B.evaluate(d => { Socle.configJeu("remomy").maj({ jour_resultat: { d, e: 2, t: 40 } }); Socle.accueil(); }, d); await B.evaluate(() => { document.querySelector(".cl-boite").id = "hier"; });
    await T.cacher(B, true); await T.horloge(B, 86400000); await B.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange")); }); await T.attendre(B, () => !document.getElementById("hier") && /Même grille pour tous/.test(document.querySelector(".carte-menu.mdj .s").textContent), "accueil du nouveau jour (classement compris)", 1500);
  });

  // ---- classement : ma ligne dès l'ouverture, première visite sans réseau, semaine où personne n'a rien terminé
  T.bloc("classement", async () => {
    const A = await T.joueur("Rang"), d = await auj(A), passee = await A.evaluate(() => Socle.Jour.semaine(Socle.Jour.decaler(Socle.Jour.aujourdhui(), -7)));
    const X = "ABANDONNEUR"; await T.ecrire(`remomy/jour/${d}/${A.uid}`, { e: 1, t: 30, n: "RANG" }); await T.ecrire(`remomy/jour/${passee[0]}/${A.uid}`, { e: 1, t: 30, n: "RANG" }); await T.ecrire(`remomy/jour/${passee[0]}/${X}`, { e: 0, t: 0, n: "ZERO", a: 1 });
    const voir = () => A.evaluate(() => ({ moi: !!document.querySelector(".classement .cl-l.moi"), toi: /1er/.test((document.querySelector(".cl-prec-m") || {}).textContent || "") })), lignes = p => T.attendre(p, () => !!document.querySelector(".classement .cl-l"), "classement affiché");
    await A.evaluate(() => Socle.accueil()); await T.attendre(A, () => !!document.querySelector(".classement .cl-l.moi"), "ma ligne"); await A.evaluateOnNewDocument(`(${MALMENER})([{ motif: "v1/token", delai: 2500 }])`);
    await recharger(A); await lignes(A); assert.deepStrictEqual(await voir(), { moi: true, toi: true }, "copie de l'appareil : ma ligne et « Toi » tout de suite"); assert.ok(!/Zero/.test(await A.evaluate(() => document.querySelector(".cl-prec").innerText)), "pas de médaille sans un seul jour terminé");
    // autre compte sur le même appareil : la ligne surlignée est la sienne
    const N = await T.joueur("Neuf", { contexte: A.browserContext() }).catch(() => null); if (N) await N.close();
    const B = await T.page("Hors", { avant: p => p.evaluateOnNewDocument(`(${MALMENER})([{ motif: "127.0.0.1:(?!8)|remomy|token|signUp", coupure: true }])`) }); await T.attendre(B, () => /Hors ligne/.test((document.querySelector(".accueil-bas") || {}).innerText || ""), "première visite sans réseau : « Hors ligne »", 4000);
    await T.reseau(B); await B.evaluate(() => window.dispatchEvent(new Event("online"))); await lignes(B);
  });

  // ---- fiche joueur : sans réseau, elle le dit ; ma grille jouée sur un autre appareil est montrée
  T.bloc("fiche", async () => {
    const A = await T.joueur("Fiche"), d = await auj(A), hier = await decaler(A, -1); await T.ecrire("remomy/podiums", { "2026-11-30": { nb: 1, p1: { uid: A.uid, n: "FICHE", j: 0, e: 0, t: 0 } }, "2026-12-07": { nb: 1, p1: { uid: A.uid, n: "FICHE", j: 3, e: 1, t: 30 } } });
    await T.ecrire(`remomy/jour/${d}/${A.uid}`, { e: 1, t: 30, n: "FICHE" }); await T.ecrire(`remomy/grilles/${d}/${A.uid}`, { s: "oxooooooo", e: 1, t: 30 }); await A.evaluate(d => { Socle.configJeu("remomy").maj({ jours: [d], jour_hist: { [d]: [1, 30] }, jour_resultat: { d, e: 1, t: 30 } }); Remomy.ficheJoueur(Socle.FB.uid); }, d);
    await T.attendre(A, () => !!document.querySelector(".fiche-joueur .mini-suite i"), "ma grille lue sur le serveur"); assert.deepStrictEqual(await A.evaluate(() => [...document.querySelectorAll(".fiche-joueur .pc-n")].map(x => x.textContent)), ["1", "0", "0"], "une semaine sans jour terminé ne donne pas de coupe");
    await A.evaluate(() => history.pushState({ socle: 1 }, "")); await A.evaluate(() => history.back()); await sleep(300); assert.ok(!(await A.$(".fiche-joueur")), "le retour du téléphone la ferme vraiment");
    await A.setOfflineMode(true); await A.evaluate(() => { Remomy.ficheJoueur("INCONNU"); }); await T.attendre(A, () => !!document.querySelector(".dialogue, .fiche-joueur"), "quelque chose s'affiche"); assert.match(await T.dialogue(A), /Connexion au serveur impossible/); assert.ok(!(await A.$(".fiche-joueur")), "pas de fausse fiche à zéro");
  });

  // ---- série longue : la même partout ; partie interminable (enfant qui appuie au hasard) ; page laissée ouverte plus d'un jour
  T.bloc("cas extrêmes", async () => {
    const A = await T.joueur("Fidele"), d = await auj(A);
    await A.evaluate(() => { const a = Socle.Jour.aujourdhui(); let c = {}; for (let i = 120; i >= 1; i--) c = { ...c, ...Remomy.noterJour(c, Socle.Jour.decaler(a, -i), { e: 1, t: 30 }) }; Socle.configJeu("remomy").maj(c); Socle.accueil(); });
    assert.match(await A.evaluate(() => document.querySelector(".avatar-accueil").textContent), /🔥 120/); await A.evaluate(() => document.querySelector('[aria-label="Statistiques"]').click()); const st = (await T.texte(A)).replace(/\n+/g, " "); assert.match(st, /Meilleure série.{0,60}120 jours/); assert.match(st, /Série en cours.{0,20}120 jours/); await A.evaluate(() => Socle.accueil());
    await T.jour(A); const P = await T.paires(A), longue = Array.from({ length: 220 }, (_, i) => P[i % 2][0]);
    await A.evaluate(() => document.querySelector(".retour-pill").click()); await surAccueil(A); await sleep(300); const en = (await remomy()).encours[A.uid]; await T.ecrire(`remomy/encours/${A.uid}`, { ...en, c: longue.join(","), e: 86399000 });
    await T.menu(A, "Mémoire du jour"); await T.attendre(A, () => !!document.querySelector(".jeu-grille"), "partie de 220 cartes reprise"); assert.strictEqual(await A.evaluate(() => REMOMY_TEST.partie.s.erreurs), 110); await sleep(1500); await finir(A); await surAccueil(A);
    const r = await T.attendreEtat(s => s.remomy.jour[d][A.uid], "résultat accepté"); assert.deepStrictEqual([r.e, r.t], [110, 86400]); await T.attendreEtat(s => s.remomy.series[A.uid].n === 121 && s.remomy.series[A.uid].j === 121, "série écrite : 121 jours");
  });

  // ---- avancement réuni entre deux appareils du même compte
  T.bloc("même compte, deux appareils", async () => {
    const A = await T.joueur("Compte"), d = await auj(A), h = await decaler(A, -1), h2 = await decaler(A, -2); await A.evaluate(h => { Socle.configJeu("remomy").maj(Remomy.noterJour({}, h, { e: 1, t: 30 })); return Socle.Compte.pousser(); }, h2);
    const B = await T.connecter("Compte"); assert.deepStrictEqual((await cfg(B)).jours, [h2]); await B.evaluate(h => { Socle.configJeu("remomy").maj(Remomy.noterJour(Socle.configJeu("remomy").lire(), h, { e: 2, t: 20 })); return Socle.Compte.pousser(); }, h);
    await T.jour(A); await finir(A); await surAccueil(A); await A.evaluate(() => Socle.Compte.tirer()); assert.deepStrictEqual((await cfg(A)).jours, [h2, h, d], "les jours des deux appareils"); assert.match(await sousTitre(A), /Fait : 0 erreur/); await T.attendre(A, () => /🔥 3/.test(document.querySelector(".avatar-accueil").textContent), "série de 3 jours");
    await A.evaluate(() => Socle.Compte.pousser()); await B.evaluate(() => Socle.Compte.tirer()); assert.deepStrictEqual((await cfg(B)).jours, [h2, h, d]); await T.attendre(B, () => /Fait : 0 erreur/.test(document.querySelector(".carte-menu.mdj .s").textContent), "accueil de B à jour");
    // jour débloqué par l'administrateur : la partie redevient jouable sur l'appareil, une seule fois
    const compte = JSON.parse((await T.etat()).socle.comptes[A.uid].remomy.donnees), c = compte.remomy_config; await T.ecrire(`remomy/jour/${d}/${A.uid}`, null); c.jours = c.jours.filter(x => x !== d); delete c.jour_hist[d]; delete c.jour_resultat; c.jour_corrections = { [d]: Date.now() };
    await T.ecrire(`socle/comptes/${A.uid}/remomy`, { maj: Date.now() + 5000, donnees: JSON.stringify({ ...compte, remomy_config: c }) }); await A.evaluate(() => Socle.Compte.tirer()); await T.attendre(A, () => /Même grille pour tous/.test(document.querySelector(".carte-menu.mdj .s").textContent), "jour débloqué"); assert.deepStrictEqual((await cfg(A)).jours, [h2, h]);
  });

  await T.lancer();
})().catch(e => { console.error("jour fiable : ÉCHEC", e); process.exit(1); });
