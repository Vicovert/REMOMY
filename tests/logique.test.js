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
test("erreur_memoire_trio : les cartes du tour en cours ne comptent pas comme « déjà vues »", () => {
  // couleur 0 en cases 0, 1, 2 ; la case 1 a été vue à un tour précédent, la case 2 jamais
  const p = new R.Partie({ n: 3, colonnes: 3, lignes: 2, cases: [0, 0, 0, 1, 1, 1] });
  joue(p, 1, 3); p.recacher();            // tour 1 : rien de connu avant, pas d'erreur de mémoire
  joue(p, 0, 1, 4); p.recacher();         // tour 2 : 0 puis 1 (connue : bon réflexe) puis une autre couleur ; la case 2 est inconnue → pas d'erreur de mémoire
  assert.strictEqual(p.stats().erreursMemoire, 0);
});
test("erreur_memoire_trio : deux positions connues sur trois, la 1re carte est de cette couleur mais le joueur ne continue pas avec elles", () => {
  const p = new R.Partie({ n: 3, colonnes: 3, lignes: 2, cases: [0, 0, 0, 1, 1, 1] });
  joue(p, 0, 3); p.recacher();            // on voit 0 (couleur 0) et 3 : rien de connu avant, pas d'erreur
  joue(p, 1, 0, 3); p.recacher();         // 1 puis 0 (bon réflexe) puis 3 (autre couleur) : la 3e carte de la couleur 0 est inconnue, pas d'erreur
  assert.strictEqual(p.stats().erreursMemoire, 0);
  joue(p, 2, 4); p.recacher();            // 1re carte = couleur 0, dont les cases 0 et 1 sont connues, puis une autre couleur : erreur de mémoire
  assert.strictEqual(p.stats().erreursMemoire, 1);
});
test("coups_de_chance : série trouvée alors que toutes ses cartes n'avaient pas été vues avant le tour", () => {
  const p = new R.Partie({ n: 2, colonnes: 4, lignes: 2, cases: [0, 1, 0, 1, 2, 3, 2, 3] });
  joue(p, 0, 2);                          // deux cartes jamais vues : coup de chance
  joue(p, 1, 4); p.recacher();            // raté : on voit 1 (couleur 1) et 4 (couleur 2)
  joue(p, 3, 1);                          // 3 jamais vue, 1 connue : pas toutes vues avant le tour → chance
  joue(p, 5, 6); p.recacher();            // raté : on voit 5 (couleur 3) et 6 (couleur 2)
  joue(p, 4, 6);                          // 4 et 6 avaient été vues toutes les deux : mémoire, pas de chance
  assert.strictEqual(p.stats().chance, 2);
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

/* ---- multijoueur : journal des coups rejoué par chaque appareil */
const multi = (ordre = ["A", "B", "C"], extra = {}) => { const cases = [0, 0, 1, 1, 2, 2]; return new R.PartieMulti({ n: 2, colonnes: 3, lignes: 2, cases, ordre, debutMs: 1000, ...extra }); };
const c = (j, i, t = 2000) => ({ y: "c", j, i, t }), pas = (j, v, t = 3000) => ({ y: "p", j, v, t });

test("multi : série trouvée = 1 point et le joueur rejoue", () => {
  const m = multi();
  assert.strictEqual(m.actif, "A");
  assert.strictEqual(m.appliquer(c("A", 0)).action, "attente");
  assert.strictEqual(m.appliquer(c("A", 1, 2500)).action, "trouve");
  assert.deepStrictEqual(m.points, { A: 1, B: 0, C: 0 }); assert.strictEqual(m.actif, "A"); assert.strictEqual(m.segment, 2500, "le temps repart");
});
test("multi : tour raté → cartes visibles jusqu'au passage, puis au suivant", () => {
  const m = multi();
  m.appliquer(c("A", 0)); assert.strictEqual(m.appliquer(c("A", 2, 2200)).action, "rate");
  assert.ok(m.p.bloquee); assert.strictEqual(m.tDernier, 2200);
  assert.strictEqual(m.appliquer(c("A", 3)).action, "ignore", "bloqué jusqu'au passage");
  assert.strictEqual(m.appliquer(pas("A", "B")).action, "passe");
  assert.strictEqual(m.actif, "B"); assert.strictEqual(m.p.etat(0), "cachee"); assert.ok(!m.p.bloquee);
});
test("multi : coups ignorés hors de son tour ; passage seulement depuis le joueur actif", () => {
  const m = multi();
  assert.strictEqual(m.appliquer(c("B", 0)).action, "ignore");
  assert.strictEqual(m.appliquer(pas("B", "C")).action, "ignore");
  assert.strictEqual(m.appliquer(pas("A", "Z")).action, "ignore", "vers un joueur hors de la partie");
  assert.strictEqual(m.appliquer({ y: "x", j: "A" }).action, "ignore");
  assert.strictEqual(m.actif, "A");
});
test("multi : temps dépassé en plein tour → cartes du tour recachées", () => {
  const m = multi(); m.appliquer(c("A", 0)); m.appliquer(pas("A", "B"));
  assert.strictEqual(m.p.etat(0), "cachee"); assert.strictEqual(m.actif, "B");
});
test("multi : joueur suivant parmi les présents, dans l'ordre, en boucle", () => {
  const m = multi(["A", "B", "C", "D"]);
  assert.strictEqual(m.suivant(() => true), "B");
  assert.strictEqual(m.suivant(u => u !== "B"), "C");
  m.appliquer(pas("A", "D"));
  assert.strictEqual(m.suivant(() => true), "A");
  assert.strictEqual(m.suivant(u => u === "D"), "D", "seul présent : il continue");
});
test("multi : fin, classement et égalité", () => {
  const m = multi(["A", "B"]);
  m.appliquer(c("A", 0)); m.appliquer(c("A", 1)); m.appliquer(c("A", 2)); m.appliquer(c("A", 4)); m.appliquer(pas("A", "B"));
  m.appliquer(c("B", 2)); m.appliquer(c("B", 3)); assert.ok(!m.fin());
  m.appliquer(c("B", 4)); assert.strictEqual(m.appliquer(c("B", 5)).fin, true); assert.ok(m.fin());
  assert.deepStrictEqual(m.classement(), [{ uid: "B", points: 2, rang: 1 }, { uid: "A", points: 1, rang: 2 }]);
  const e = multi(["A", "B"]); e.appliquer(c("A", 0)); e.appliquer(c("A", 1)); e.appliquer(c("A", 2)); e.appliquer(c("A", 4)); e.appliquer(pas("A", "B"));
  e.appliquer(c("B", 2)); e.appliquer(c("B", 3));
  assert.deepStrictEqual(e.classement().map(x => x.rang), [1, 1], "égalité : même rang");
});
test("multi : échéance du tour (15 s), plus l'animation au premier tour ; 1 s après un tour raté", () => {
  const m = multi(); m.delaiDebut = 2500;
  assert.strictEqual(m.echeance(), 1000 + 2500 + 15000);
  m.appliquer(c("A", 0, 4000)); assert.strictEqual(m.echeance(), 1000 + 2500 + 15000, "une carte ne relance pas le temps");
  m.appliquer(c("A", 2, 5000)); assert.strictEqual(m.echeance(), 5000 + R.ECHEC_MS);
  m.appliquer(pas("A", "B", 6200)); assert.strictEqual(m.echeance(), 6200 + 15000);
});
test("multi : temps par joueur réglable (tourMs)", () => {
  const m = multi(undefined, { tourMs: 30000 }); assert.strictEqual(m.echeance(), 1000 + 30000);
  m.appliquer(pas("A", "B", 7000)); assert.strictEqual(m.echeance(), 7000 + 30000);
});

/* ---- Mémoire du jour : même grille pour tous, cartes montrées une à une, classement de la semaine */
test("jour : défi reproductible (même graine = même grille), Duo 4×4, ordre de présentation complet", () => {
  const a = R.defiDuJour(12345), b = R.defiDuJour(12345), c = R.defiDuJour(12346);
  assert.deepStrictEqual(a, b); assert.notDeepStrictEqual(a.cases, c.cases);
  assert.deepStrictEqual([a.n, a.colonnes, a.lignes, a.cases.length], [2, 4, 4, 16]);
  for (let k = 0; k < 8; k++) assert.strictEqual(a.cases.filter(x => x === k).length, 2, `couleur ${k} deux fois`);
  assert.deepStrictEqual([...a.ordre].sort((x, y) => x - y), Array.from({ length: 16 }, (_, i) => i), "chaque carte est montrée une fois");
});
test("jour : au plus 2 cartes visibles en même temps (la première se cache quand la 3e se montre)", () => {
  const ordre = [5, 2, 9, 0, 7];
  assert.deepStrictEqual(R.visiblesEtape(ordre, 0), [5]);
  assert.deepStrictEqual(R.visiblesEtape(ordre, 1), [5, 2]);
  assert.deepStrictEqual(R.visiblesEtape(ordre, 2), [2, 9], "la 1re se cache quand la 3e se montre");
  assert.deepStrictEqual(R.visiblesEtape(ordre, 4), [0, 7]);
  assert.deepStrictEqual(R.visiblesEtape(ordre, 5), [7], "dernière carte seule, puis tout se cache");
  assert.deepStrictEqual(R.visiblesEtape(ordre, 6), []);
});
test("jour : classement de la semaine = jours terminés (série), puis erreurs moyennes, puis temps moyen", () => {
  const semaine = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"];
  const jours = {
    "2026-12-14": { A: { e: 0, t: 60, n: "Léa" }, B: { e: 1, t: 50, n: "Tom" }, C: { e: 0, t: 40, n: "Sam" } },
    "2026-12-15": { A: { e: 2, t: 70, n: "Léa" }, B: { e: 1, t: 55, n: "Tom" }, C: { e: 0, t: 0, a: 1, n: "Sam" } },
    "2026-12-16": { A: { e: 1, t: 60, n: "Léa" }, B: { e: 1, t: 45, n: "Tom" }, C: { e: 0, t: 30, n: "Sam" } },
  };
  const l = R.classementSemaine(jours, semaine, "2026-12-16");
  // A et B : 3 jours terminés ; A 1 erreur de moyenne, B 1 aussi mais plus rapide ; C : 2 jours (abandon du 15 = ni jour, ni erreur)
  assert.deepStrictEqual(l.map(x => [x.uid, x.jours, x.rang]), [["B", 3, 1], ["A", 3, 2], ["C", 2, 3]]);
  assert.deepStrictEqual(l.map(x => x.erreursMoy), [1, 1, 0], "moyenne des jours terminés seulement");
  assert.deepStrictEqual(l[0].aujourdhui, { e: 1, t: 45, a: false });
  assert.deepStrictEqual(l[2].tempsMoyen, 35, "le temps de l'abandon ne compte pas");
  assert.strictEqual(R.classementSemaine(jours, semaine, "2026-12-17").find(x => x.uid === "C").aujourdhui, null);
  assert.strictEqual(R.classementSemaine(jours, semaine, "2026-12-15").find(x => x.uid === "C").aujourdhui.a, true, "abandon signalé");
});
test("jour : un jour manqué n'ajoute rien (ni erreur, ni jour) ; moins d'erreurs moyennes à égalité de jours", () => {
  const semaine = ["2026-12-14", "2026-12-15", "2026-12-16"];
  const l = R.classementSemaine({ "2026-12-14": { A: { e: 3, t: 10, n: "A" }, B: { e: 1, t: 90, n: "B" } }, "2026-12-15": { B: { e: 1, t: 90, n: "B" } } }, semaine, "2026-12-16");
  assert.deepStrictEqual(l.map(x => [x.uid, x.jours]), [["B", 2], ["A", 1]], "2 jours terminés devant 1, même avec plus d'erreurs");
  const m = R.classementSemaine({ "2026-12-14": { A: { e: 3, t: 10, n: "A" }, B: { e: 1, t: 90, n: "B" } } }, semaine, "2026-12-14");
  assert.deepStrictEqual(m.map(x => x.uid), ["B", "A"], "à égalité de jours : moins d'erreurs");
});
test("jour : ex aequo (mêmes jours, erreurs et temps) = même rang", () => {
  const l = R.classementSemaine({ "2026-12-14": { A: { e: 1, t: 50, n: "A" }, B: { e: 1, t: 50, n: "B" }, C: { e: 2, t: 10, n: "C" } } }, ["2026-12-14"], "2026-12-14");
  assert.deepStrictEqual(l.map(x => x.rang), [1, 1, 3]);
});
test("jour : la partie garde la suite des tours (o = série trouvée, x = tour raté) pour le partage", () => {
  const p = new R.Partie({ n: 2, colonnes: 2, lignes: 2, cases: [0, 1, 0, 1] });
  p.retourner(0); p.retourner(1); p.recacher(); p.retourner(0); p.retourner(2); p.retourner(1); p.retourner(3);
  assert.strictEqual(p.suite.join(""), "xoo");
});

test("podium de la semaine, coupes et série en cours", () => {
  const l = R.classementSemaine({ "2026-12-07": { A: { e: 1, t: 50, n: "Léa" }, B: { e: 0, t: 90, n: "Tom" }, C: { e: 3, t: 10, n: "Sam" }, D: { e: 5, t: 10, n: "Jade" } }, "2026-12-08": { A: { e: 1, t: 50, n: "Léa" } } }, ["2026-12-07", "2026-12-08"], "2026-12-08");
  const p = R.podiumSemaine(l);
  assert.strictEqual(p.nb, 4); assert.strictEqual(p.p1.uid, "A"); assert.strictEqual(p.p1.j, 2); assert.strictEqual(p.p2.uid, "B"); assert.strictEqual(p.p3.uid, "C"); assert.strictEqual(p.p4, undefined);
  assert.strictEqual(R.podiumSemaine([]), null);
  assert.deepStrictEqual(R.coupes({ s1: { p1: { uid: "A" } }, s2: { p1: { uid: "A" } }, s3: { p1: { uid: "B" } } }), { A: 2, B: 1 });
  assert.deepStrictEqual(R.coupes(null), {});
  assert.strictEqual(R.serieEnCours({ n: 4, d: "2026-12-16" }, "2026-12-16", "2026-12-15"), 4);
  assert.strictEqual(R.serieEnCours({ n: 4, d: "2026-12-15" }, "2026-12-16", "2026-12-15"), 4);
  assert.strictEqual(R.serieEnCours({ n: 4, d: "2026-12-10" }, "2026-12-16", "2026-12-15"), 0);
  assert.strictEqual(R.serieEnCours(null, "2026-12-16", "2026-12-15"), 0);
});

test("Mémoire du jour : deux cartes montrées en même temps ne sont jamais de la même couleur", () => {
  for (let g = 1; g <= 400; g++) {
    const d = R.defiDuJour(g * 7919);
    assert.deepStrictEqual([...d.ordre].sort((a, b) => a - b), d.cases.map((_, i) => i), "toutes les cartes, une fois");
    for (let k = 1; k < d.ordre.length; k++) assert.notStrictEqual(d.cases[d.ordre[k]], d.cases[d.ordre[k - 1]], `graine ${g}, étape ${k}`);
  }
});

/* ---- avancement du jour (remomy_config : jours, jour_hist, jour_resultat, jour_encours, jour_corrections) */
const jourN = i => new Date(Date.UTC(2026, 11, 20 - i)).toISOString().slice(0, 10);   // jourN(0) = 2026-12-20, jourN(1) = la veille…

test("jour : les jours terminés viennent de la liste et de l'historique, sans limite à 90", () => {
  const cfg = { jours: Array.from({ length: 120 }, (_, i) => jourN(i + 1)), jour_hist: { [jourN(1)]: [2, 40], [jourN(300)]: [1, 30], [jourN(5)]: [0, 0, 1], bidon: [1, 1] } };
  const f = R.joursFaits(cfg);
  assert.strictEqual(f.length, 121, "120 jours + un jour connu par l'historique seul"); assert.strictEqual(f[0], jourN(300), "du plus ancien au plus récent");
  assert.ok(f.includes(jourN(5)), "un jour de la liste reste terminé"); assert.ok(!f.includes("bidon"));
  assert.deepStrictEqual(R.joursFaits({}), []); assert.deepStrictEqual(R.joursFaits({ jours: "x", jour_hist: [1] }), []);
  // un jour de plus : rien ne se perd
  const n = R.noterJour(cfg, jourN(0), { e: 1, t: 33 }); assert.strictEqual(n.jours.length, 122); assert.deepStrictEqual(n.jour_hist[jourN(0)], [1, 33]);
  assert.strictEqual(R.joursFaits(n).length, 122);
  // partie abandonnée : dans l'historique, pas dans les jours terminés
  const a = R.noterJour(cfg, jourN(0), { e: 0, t: 0, ab: true }); assert.ok(!a.jours.includes(jourN(0))); assert.deepStrictEqual(a.jour_hist[jourN(0)], [0, 0, 1]); assert.ok(!R.joursFaits(a).includes(jourN(0)));
});

test("jour : meilleure série de jours de suite", () => {
  assert.strictEqual(R.meilleureSerieJours([]), 0);
  assert.strictEqual(R.meilleureSerieJours([jourN(0), jourN(1), jourN(3), jourN(4), jourN(5), jourN(5)]), 3);
  assert.strictEqual(R.meilleureSerieJours(Array.from({ length: 150 }, (_, i) => jourN(i))), 150);
  assert.strictEqual(R.meilleureSerieJours(["2026-03-28", "2026-03-29", "2026-03-30", "2026-10-24", "2026-10-25", "2026-10-26", "2026-10-27"]), 4, "changements d'heure");
});

test("jour : deux appareils du même compte, les jours joués s'ajoutent", () => {
  const D = jourN(0), H = jourN(1), A = jourN(2);
  const local = { jours: [A, D], jour_hist: { [A]: [1, 40], [D]: [2, 50] }, jour_resultat: { d: D, e: 2, t: 50, suite: "xxoooooooo" }, jour_encours: null };
  const compte = { jours: [A, H], jour_hist: { [A]: [1, 40], [H]: [0, 30] }, jour_resultat: { d: H, e: 0, t: 30 }, jour_encours: D };
  const r = R.reunirJours(local, compte, { jour_encours: D });
  assert.deepStrictEqual(r.jours, [A, H, D]); assert.deepStrictEqual(Object.keys(r.jour_hist), [A, H, D]); assert.strictEqual(r.jour_resultat.d, D, "le résultat le plus récent"); assert.strictEqual(r.jour_encours, null, "partie du jour finie : plus rien en cours");
  // dans l'autre sens : pareil
  const s = R.reunirJours(compte, local, { jour_encours: null }); assert.deepStrictEqual([s.jours, s.jour_hist, s.jour_resultat, s.jour_encours], [r.jours, r.jour_hist, r.jour_resultat, null]);
  // même jour des deux côtés : la grille connue d'un seul est gardée ; deux résultats différents : celui déjà envoyé au serveur
  assert.deepStrictEqual(R.reunirJours({ jour_resultat: { d: D, e: 2, t: 50, suite: "xxo" } }, { jour_resultat: { d: D, e: 2, t: 50 } }, {}).jour_resultat, { d: D, e: 2, t: 50, suite: "xxo" });
  const pas = { jour_resultat: { d: D, e: 0, t: 9 }, jour_attente: { [D]: { e: 0, t: 9 } } }, envoye = { jour_resultat: { d: D, e: 2, t: 50 } };
  assert.strictEqual(R.reunirJours(pas, envoye, {}).jour_resultat.e, 2); assert.strictEqual(R.reunirJours(envoye, pas, {}).jour_resultat.e, 2);
  // résultats en attente d'envoi : ceux que le socle a réunis, sauf un jour corrigé entre-temps par l'administrateur
  const att = { [H]: { e: 1, t: 3 }, [D]: { e: 0, t: 9 } };
  assert.deepStrictEqual(R.reunirJours({}, {}, { jour_attente: att }).jour_attente, att);
  assert.deepStrictEqual(R.reunirJours({ jour_attente: att }, { jour_corrections: { [D]: 5 } }, { jour_attente: att }).jour_attente, { [H]: { e: 1, t: 3 } });
  // rien nulle part
  assert.deepStrictEqual(R.reunirJours({}, {}, {}), { jours: null, jour_hist: null, jour_resultat: null, jour_encours: null, jour_attente: null, jour_corrections: null });
});

test("jour : un jour débloqué ou corrigé par l'administrateur l'emporte sur la copie de l'appareil, une seule fois", () => {
  const D = jourN(0), H = jourN(1);
  const local = { jours: [H, D], jour_hist: { [H]: [1, 40], [D]: [2, 50] }, jour_resultat: { d: D, e: 2, t: 50 } };
  const compte = { jours: [H], jour_hist: { [H]: [1, 40] }, jour_corrections: { [D]: 1000 } };   // débloqué
  const r = R.reunirJours(local, compte, {});
  assert.deepStrictEqual([r.jours, Object.keys(r.jour_hist), r.jour_resultat, r.jour_corrections], [[H], [H], null, { [D]: 1000 }]);
  // la partie rejouée ensuite n'est plus touchée
  const rejoue = { ...r, jours: [H, D], jour_hist: { [H]: [1, 40], [D]: [0, 30] }, jour_resultat: { d: D, e: 0, t: 30 } };
  const x = R.reunirJours(rejoue, compte, {}); assert.deepStrictEqual([x.jours, x.jour_hist[D], x.jour_resultat.e], [[H, D], [0, 30], 0]);
  // jour corrigé en « abandon » : il quitte les jours terminés
  const c = R.reunirJours(local, { jours: [H], jour_hist: { [H]: [1, 40], [D]: [0, 0, 1] }, jour_resultat: { d: D, e: 0, t: 0, ab: true }, jour_corrections: { [D]: 5 } }, {});
  assert.deepStrictEqual([c.jours, c.jour_hist[D], c.jour_resultat.ab], [[H], [0, 0, 1], true]);
});

test("jour : partie en cours, l'état de l'appareil l'emporte seulement s'il continue celui du serveur", () => {
  const S = (k, coups, ecoule = 0) => ({ k, coups, ecoule }), f = R.partieEnCours;
  assert.deepStrictEqual(f(S(17, [3, 5], 2000), null), S(17, [3, 5], 2000), "rien sur l'appareil : le serveur");
  assert.deepStrictEqual(f(S(17, [3, 5], 2000), S(17, [3, 5, 1, 2], 9000)), S(17, [3, 5, 1, 2], 9000), "cartes retournées hors connexion : gardées");
  assert.deepStrictEqual(f(S(4, []), S(9, [])), S(9, []), "mémorisation avancée hors connexion : gardée");
  assert.deepStrictEqual(f(S(17, [3, 5, 7, 8], 5000), S(17, [3, 5, 1, 2], 9000)), S(17, [3, 5, 7, 8], 5000), "la partie a continué sur un autre appareil : le serveur");
  assert.deepStrictEqual(f(S(17, [3, 5, 7], 5000), S(17, [3, 5], 4000)), S(17, [3, 5, 7], 5000), "appareil en retard : le serveur");
  assert.deepStrictEqual(f(S(17, [], 0), S(9, [], 0)), S(17, [], 0), "mémorisation finie ailleurs : le serveur");
  assert.deepStrictEqual(f(S(17, [3], 6000), S(17, [3], 4000)), S(17, [3], 6000), "le temps ne recule pas");
});

test("podium de la semaine : un joueur sans aucun jour terminé (abandon) n'y figure pas et ne gagne pas de coupe", () => {
  const l = R.classementSemaine({ "2026-12-07": { A: { e: 0, t: 0, n: "Léa", a: 1 }, B: { e: 1, t: 90, n: "Tom" } } }, ["2026-12-07"], "2026-12-07");
  const p = R.podiumSemaine(l); assert.strictEqual(p.nb, 1); assert.strictEqual(p.p1.uid, "B"); assert.strictEqual(p.p2, undefined);
  assert.strictEqual(R.podiumSemaine(R.classementSemaine({ "2026-12-07": { A: { e: 0, t: 0, n: "Léa", a: 1 } } }, ["2026-12-07"], "2026-12-07")), null, "que des abandons : pas de podium");
  // podiums déjà enregistrés avec un joueur à 0 jour : ni coupe, ni place
  const P = { s1: { p1: { uid: "A", j: 0 }, p2: { uid: "B", j: 0 } }, s2: { p1: { uid: "B", j: 3 }, p2: { uid: "A", j: 1 }, p3: { uid: "C", j: 0 } } };
  assert.deepStrictEqual(R.coupes(P), { B: 1 });
  assert.deepStrictEqual([R.places(P, "A"), R.places(P, "B"), R.places(P, "C"), R.places(null, "A")], [[0, 1, 0], [1, 0, 0], [0, 0, 0], [0, 0, 0]]);
});
