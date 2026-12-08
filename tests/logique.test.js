const test = require("node:test");
const assert = require("node:assert");
const R = require("../web/logique.js");

const joue = (p, ...cases) => cases.map(i => p.retourner(i, 0));

test("grilles_valides : cases divisibles par N, 12 couleurs au plus", () => {
  for (const n of [2, 3, 4]) for (const [c, l] of R.GRILLES[n]) {
    assert.strictEqual((c * l) % n, 0, `${c}x${l} par ${n}`);
    assert.ok((c * l) / n <= 12, `${c}x${l} par ${n} : trop de couleurs`);
  }
});
test("grille_corrigee : grille invalide pour N → première grille de N", () => {
  assert.deepStrictEqual(R.corrigerGrille(3, [4, 5]), [3, 4]);
  assert.deepStrictEqual(R.corrigerGrille(2, [4, 5]), [4, 5]);
  assert.deepStrictEqual(R.corrigerGrille(9, [5, 5]), R.GRILLES[2][0]);
});
test("tirage_complet : chaque couleur n fois, reproductible par graine", () => {
  const t = R.tirer(3, 4, 6, R.aleatoire(1));
  assert.strictEqual(t.length, 24);
  for (let k = 0; k < 8; k++) assert.strictEqual(t.filter(x => x === k).length, 3, `couleur ${k}`);
  assert.deepStrictEqual(R.tirer(3, 4, 6, R.aleatoire(1)), t);
  assert.notDeepStrictEqual(R.tirer(3, 4, 6, R.aleatoire(2)), t);
});
test("ordre_range : couleurs regroupées dans l'ordre", () => {
  assert.deepStrictEqual(R.ordreRange(2, 3, 4), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
});
test("paire_trouvee : la paire reste visible", () => {
  const p = new R.Partie({ n: 2, colonnes: 2, lignes: 2, cases: [0, 1, 0, 1] });
  assert.strictEqual(p.retourner(0, 0).action, "attente");
  const r = p.retourner(2, 0);
  assert.strictEqual(r.action, "trouve");
  assert.strictEqual(p.etat(0), "trouvee"); assert.strictEqual(p.etat(2), "trouvee");
});
test("arret_premiere_difference : le tour s'arrête dès qu'une carte diffère", () => {
  const p = new R.Partie({ n: 3, colonnes: 3, lignes: 2, cases: [0, 0, 1, 1, 0, 1] });
  assert.strictEqual(p.retourner(0, 0).action, "attente");
  const r = p.retourner(2, 0);
  assert.strictEqual(r.action, "rate"); assert.deepStrictEqual(r.cartes, [0, 2]);
  assert.strictEqual(p.bloquee, true);
  assert.strictEqual(p.retourner(1, 0).action, "ignore");
  p.recacher();
  assert.strictEqual(p.bloquee, false); assert.strictEqual(p.etat(0), "cachee");
});
test("clics_ignores : même case deux fois, case trouvée : ni tentative ni changement", () => {
  const p = new R.Partie({ n: 2, colonnes: 2, lignes: 2, cases: [0, 1, 0, 1] });
  p.retourner(0, 0);
  assert.strictEqual(p.retourner(0, 0).action, "ignore");
  p.retourner(2, 0);
  assert.strictEqual(p.retourner(0, 0).action, "ignore");
  assert.strictEqual(p.stats().tentatives, 1);
});
test("fin_partie : fin vrai au dernier trouvé", () => {
  const p = new R.Partie({ n: 2, colonnes: 2, lignes: 2, cases: [0, 1, 0, 1] });
  const r = joue(p, 0, 2, 1, 3);
  assert.strictEqual(r[1].fin, false); assert.strictEqual(r[3].fin, true);
  assert.strictEqual(p.stats().seriesTrouvees, p.stats().seriesTotal);
});
test("erreur_memoire : raté alors que la couleur de la 1re carte avait déjà été vue", () => {
  const p = new R.Partie({ n: 2, colonnes: 2, lignes: 2, cases: [0, 1, 1, 0] });
  joue(p, 0, 1); p.recacher();   // tour 1 raté : rien n'avait été vu avant, pas une erreur de mémoire
  joue(p, 3, 2); p.recacher();   // tour 2 raté : la couleur 0 avait été vue en case 0
  const s = p.stats();
  assert.strictEqual(s.erreurs, 2); assert.strictEqual(s.erreursMemoire, 1); assert.strictEqual(s.tentatives, 2);
});
test("meilleure_serie : trouvé, trouvé, raté, trouvé vaut 2", () => {
  const p = new R.Partie({ n: 2, colonnes: 4, lignes: 2, cases: [0, 0, 1, 1, 2, 2, 3, 3] });
  joue(p, 0, 1); joue(p, 2, 3); joue(p, 4, 6); p.recacher(); joue(p, 4, 5);
  assert.strictEqual(p.stats().meilleureSerie, 2);
});

test("grandes_grilles : jusqu'à 36 cartes en Trio, 48 en Quatro, toujours 12 couleurs au plus", () => {
  const a = (n, c, l) => R.GRILLES[n].some(([x, y]) => x === c && y === l);
  assert.ok(a(3, 4, 9) && a(3, 5, 6), "Trio : 4×9 et 5×6");
  assert.ok(a(4, 4, 8) && a(4, 6, 8), "Quatro : 4×8 et 6×8");
  assert.ok(!R.GRILLES[2].some(([c, l]) => c * l > 24), "Duo : 24 cartes au plus (12 couleurs)");
});
