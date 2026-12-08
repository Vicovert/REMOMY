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
