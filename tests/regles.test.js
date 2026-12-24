// Règles de /remomy (database.rules.json : modèle du socle + regles/partie.json), évaluées par la fausse base du socle
// ($SOCLE_DIR/tests/fb/base.js, vraies expressions). Journal des coups : joueurs du salon seulement, partie en cours, une fois.
"use strict";
const test = require("node:test"), assert = require("node:assert"), path = require("path");
const SOCLE = path.resolve(process.env.SOCLE_DIR || path.join(__dirname, "../../socle_jeux"));
const { creer } = require(path.join(SOCLE, "tests/fb/base"));
const REGLES = require("../database.rules.json");
const SV = { ".sv": "timestamp" };
const ok = (b, uid, ch, val) => b.ecrire(uid, [[ch.split("/"), val]]).ok;
const salon = status => ({ status, maj: Date.now(), settings: { host_id: "A", version: "1.7", n: 2 }, players: { A: { name: "A", last_seen: Date.now() }, B: { name: "B", last_seen: Date.now() } } });
const base = (status = "playing") => { const b = creer({ regles: REGLES, donnees: {} }); b.admin(["remomy", "lobbies", "1234"], salon(status)); return b; };
const L = k => `remomy/lobbies/1234/partie/log/${k}`;

test("le dépôt ne publie que la clé remomy", () => assert.deepStrictEqual(Object.keys(REGLES.rules), ["remomy"]));
test("coup : par le joueur lui-même, une seule fois par numéro", () => {
  const b = base();
  assert.ok(ok(b, "A", L("00000"), { y: "c", j: "A", i: 3, t: SV }));
  assert.ok(!ok(b, "B", L("00000"), { y: "c", j: "B", i: 4, t: SV }), "numéro déjà pris");
  assert.ok(!ok(b, "B", L("00001"), { y: "c", j: "A", i: 4, t: SV }), "coup au nom d'un autre");
  assert.ok(ok(b, "B", L("00001"), { y: "c", j: "B", i: 4, t: SV }));
  assert.ok(!ok(b, "B", L("00000"), null), "jamais effacé par un joueur (l'hôte efface la partie au retour au salon)");
});
test("passage du tour : par n'importe quel joueur du salon", () => {
  const b = base();
  assert.ok(ok(b, "B", L("00000"), { y: "p", j: "A", v: "B", t: SV }));
  assert.ok(!ok(b, "Z", L("00001"), { y: "p", j: "A", v: "B", t: SV }), "pas un inconnu");
  assert.ok(!ok(b, null, L("00001"), { y: "p", j: "A", v: "B", t: SV }), "sans connexion");
});
test("format : numéro sur 5 chiffres, champs connus, heure du serveur", () => {
  const b = base();
  assert.ok(!ok(b, "A", L("1"), { y: "c", j: "A", i: 1, t: SV }));
  assert.ok(!ok(b, "A", L("00000"), { y: "x", j: "A", t: SV }));
  assert.ok(!ok(b, "A", L("00000"), { y: "c", j: "A", i: 1, t: SV, triche: 1 }));
  assert.ok(!ok(b, "A", L("00000"), { y: "c", j: "A", i: 1, t: Date.now() + 60000 }), "heure dans le futur");
  assert.ok(!ok(b, "A", L("00000"), { y: "c", j: "A", i: 1 }), "sans heure");
});
test("hors partie : rien n'est écrit dans le journal", () => {
  const b = base("waiting");
  assert.ok(!ok(b, "B", L("00000"), { y: "c", j: "B", i: 1, t: SV }), "salon en attente");
});
test("salon : le reste vient du modèle du socle (hôte, joueurs)", () => {
  const b = base();
  assert.ok(!ok(b, "B", "remomy/lobbies/1234/settings/n", 3), "réglages : hôte seulement");
  assert.ok(ok(b, "A", "remomy/lobbies/1234/settings/n", 3));
  assert.ok(!ok(b, "B", "remomy/lobbies/1234/partie/autre", 1), "rien d'autre dans partie");
});

/* Mémoire du jour : /remomy/jour/<date>/<uid> = { e: erreurs, t: secondes, n: pseudo } ; chacun écrit le sien, une seule fois ; tout joueur connecté lit */
const J = (d, u) => `remomy/jour/${d}/${u}`;
test("jour : on écrit son résultat une seule fois, jamais celui d'un autre", () => {
  const b = base();
  assert.ok(ok(b, "A", J("2026-12-16", "A"), { e: 2, t: 61.5, n: "Léa" }));
  assert.ok(!ok(b, "A", J("2026-12-16", "A"), { e: 0, t: 30, n: "Léa" }), "pas de deuxième essai (ni de correction)");
  assert.ok(!ok(b, "A", J("2026-12-16", "A"), null), "pas d'effacement");
  assert.ok(!ok(b, "B", J("2026-12-16", "A"), { e: 0, t: 30, n: "Léa" }), "pas au nom d'un autre");
  assert.ok(!ok(b, null, J("2026-12-16", "Z"), { e: 0, t: 30, n: "Z" }), "sans connexion");
  assert.ok(ok(b, "A", J("2026-12-17", "A"), { e: 1, t: 40, n: "Léa" }), "un jour différent : permis");
});
test("jour : format du résultat et de la date", () => {
  const b = base();
  assert.ok(!ok(b, "A", J("hier", "A"), { e: 1, t: 40, n: "L" }), "date invalide");
  assert.ok(!ok(b, "A", J("2026-12-16", "A"), { e: -1, t: 40, n: "L" }), "erreurs négatives");
  assert.ok(!ok(b, "A", J("2026-12-16", "A"), { e: 1, t: 999999, n: "L" }), "temps absurde");
  assert.ok(!ok(b, "A", J("2026-12-16", "A"), { e: 1, t: 40 }), "pseudo manquant");
  assert.ok(!ok(b, "A", J("2026-12-16", "A"), { e: 1, t: 40, n: "L", x: 1 }), "champ inconnu");
  assert.ok(ok(b, "A", J("2026-12-17", "A"), { e: 0, t: 0, n: "L", a: 1 }), "abandon : a = 1");
  assert.ok(!ok(b, "A", J("2026-12-18", "A"), { e: 0, t: 0, n: "L", a: 2 }), "a ne vaut que 1");
});
test("jour : lecture par tout joueur connecté, pas sans connexion", () => {
  const b = base(); ok(b, "A", J("2026-12-16", "A"), { e: 1, t: 40, n: "Léa" });
  assert.ok(b.peutLire("B", ["remomy", "jour", "2026-12-16"]), "lecture connectée");
  assert.ok(!b.peutLire(null, ["remomy", "jour", "2026-12-16"]), "pas sans connexion");
});

/* série de jours en cours (chacun écrit la sienne) et podiums hebdomadaires (écrits une fois, par le premier qui ouvre le jeu après le lundi) */
test("séries : chacun écrit la sienne, tout joueur connecté lit", () => {
  const b = base();
  assert.ok(ok(b, "A", "remomy/series/A", { n: 3, d: "2026-12-16" }));
  assert.ok(ok(b, "A", "remomy/series/A", { n: 4, d: "2026-12-17" }), "elle évolue");
  assert.ok(!ok(b, "B", "remomy/series/A", { n: 99, d: "2026-12-17" }), "pas celle d'un autre");
  assert.ok(!ok(b, "A", "remomy/series/A", { n: -1, d: "2026-12-17" }), "série négative");
  assert.ok(!ok(b, "A", "remomy/series/A", { n: 3, d: "hier" }), "date invalide");
  assert.ok(!ok(b, "A", "remomy/series/A", { n: 3, d: "2026-12-17", x: 1 }), "champ inconnu");
  assert.ok(b.peutLire("B", ["remomy", "series"]) && !b.peutLire(null, ["remomy", "series"]));
});
test("podiums : écrits une seule fois par semaine, format imposé, lecture par tout joueur connecté", () => {
  const b = base(), P = { nb: 3, p1: { uid: "A", n: "Léa", j: 5, e: 0.4, t: 52 }, p2: { uid: "B", n: "Tom", j: 4, e: 1, t: 60 } };
  assert.ok(ok(b, "B", "remomy/podiums/2026-12-07", P));
  assert.ok(!ok(b, "A", "remomy/podiums/2026-12-07", { nb: 1, p1: { uid: "A", n: "Léa", j: 7, e: 0, t: 1 } }), "pas de réécriture");
  assert.ok(!ok(b, "A", "remomy/podiums/2026-12-14", { nb: 1, p9: { uid: "A", n: "Léa", j: 7, e: 0, t: 1 } }), "p1, p2 ou p3 seulement");
  assert.ok(!ok(b, "A", "remomy/podiums/lundi", P), "date invalide");
  assert.ok(!ok(b, "A", "remomy/podiums/2026-12-14", { nb: 1, p1: { uid: "A", n: "Léa", j: 8, e: 0, t: 1 } }), "au plus 7 jours");
  assert.ok(b.peutLire("B", ["remomy", "podiums"]) && !b.peutLire(null, ["remomy", "podiums"]));
});

test("partie du jour en cours : lue et écrite par son joueur seulement, plus écrite une fois le résultat enregistré", () => {
  const b = base(), E = { d: "2026-12-16", k: 17, c: "3,5,3", e: 12000, i: "ab12" };
  assert.ok(ok(b, "A", "remomy/encours/A", E));
  assert.ok(!ok(b, "B", "remomy/encours/A", E), "pas celle d'un autre");
  assert.ok(!b.peutLire("B", ["remomy", "encours", "A"]) && b.peutLire("A", ["remomy", "encours", "A"]));
  assert.ok(!ok(b, "A", "remomy/encours/A", { ...E, x: 1 }), "champ inconnu");
  assert.ok(!ok(b, "A", "remomy/encours/A", { ...E, d: "hier" }), "date invalide");
  // partie interminable (un enfant qui appuie au hasard) : 600 cartes retournées restent acceptées, pas un texte sans fin
  assert.ok(ok(b, "A", "remomy/encours/A", { ...E, c: Array(600).fill(12).join(",") })); assert.ok(!ok(b, "A", "remomy/encours/A", { ...E, c: Array(900).fill(12).join(",") }));
  assert.ok(ok(b, "A", "remomy/jour/2026-12-16/A", { e: 2, t: 50, n: "A" }));
  assert.ok(!ok(b, "A", "remomy/encours/A", E), "résultat déjà écrit : plus de partie en cours");
  assert.ok(ok(b, "A", "remomy/encours/A", null), "mais on peut l'effacer");
});

test("partie du jour en cours sur deux appareils : seul celui qui a la main écrit ; la prendre part du dernier état connu", () => {
  const b = base(), E = (i, c, plus = {}) => ({ d: "2026-12-16", k: 17, c, e: 12000, i, ...plus }), W = v => ok(b, "A", "remomy/encours/A", v);
  assert.ok(W(E("tel", "3,5"))); assert.ok(W(E("tel", "3,5,7")), "l'appareil en jeu continue");
  assert.ok(!W(E("pc", "3,5,7")), "un autre appareil n'écrit pas sans prendre la main");
  assert.ok(!W(E("pc", "3,5", { p: "tel" })), "il a lu un état dépassé : il relit d'abord");
  assert.ok(W(E("pc", "3,5,7", { p: "tel" })), "prise de main"); assert.ok(W(E("pc", "3,5,7,9")), "puis il joue");
  assert.ok(!W(E("tel", "3,5,7")), "l'ancien appareil, réveillé, n'efface plus rien");
  assert.ok(!W(E("tel", "3,5,7,9", { p: "vieux" })), "ni avec une ancienne main");
  assert.ok(ok(b, "A", "remomy/encours/A", { ...E("tel", ""), d: "2026-12-17" }), "un autre jour : nouvelle partie");
  assert.ok(!ok(b, "A", "remomy/encours/A", { ...E("tel", "", { p: "x".repeat(41) }), d: "2026-12-17" }), "format");
});

test("grille du jour : écrite une fois par son joueur, lue par lui et par ses amis qui ont fini le même jour", () => {
  const b = base(), G = { s: "xoooxoo", e: 2, t: 55 };
  b.admin(["socle", "amis", "A", "B"], true); b.admin(["socle", "amis", "B", "A"], true);   // A et B sont amis ; C ne l'est pas
  assert.ok(ok(b, "A", "remomy/grilles/2026-12-16/A", G));
  assert.ok(!ok(b, "A", "remomy/grilles/2026-12-16/A", { ...G, e: 0 }), "pas de réécriture");
  assert.ok(!ok(b, "B", "remomy/grilles/2026-12-16/A", G), "pas celle d'un autre");
  assert.ok(!ok(b, "A", "remomy/grilles/2026-12-17/A", { ...G, s: "xyz" }), "tours : o ou x seulement");
  assert.ok(!ok(b, "A", "remomy/grilles/2026-12-17/A", { ...G, z: 1 }), "champ inconnu");
  assert.ok(b.peutLire("A", ["remomy", "grilles", "2026-12-16", "A"]), "la sienne");
  assert.ok(!b.peutLire("B", ["remomy", "grilles", "2026-12-16", "A"]), "un ami qui n'a pas fini ne voit pas");
  assert.ok(ok(b, "B", "remomy/grilles/2026-12-16/B", G));
  assert.ok(b.peutLire("B", ["remomy", "grilles", "2026-12-16", "A"]), "un ami qui a fini voit");
  assert.ok(ok(b, "C", "remomy/grilles/2026-12-16/C", G));
  assert.ok(!b.peutLire("C", ["remomy", "grilles", "2026-12-16", "A"]), "un inconnu, même après avoir fini, ne voit pas");
});
test("série du joueur : jours terminés et meilleure série facultatifs", () => {
  const b = base();
  assert.ok(ok(b, "A", "remomy/series/A", { n: 3, d: "2026-12-16", j: 12, m: 7 }));
  assert.ok(!ok(b, "A", "remomy/series/A", { n: 3, d: "2026-12-16", j: -1 }), "négatif");
});
