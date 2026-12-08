/* REMOMY — règles du jeu (logique pure, sans affichage : testable sous Node).
   Une partie = une grille de cases ; chaque case porte une couleur (0..k-1), chaque couleur existe n fois (n = 2, 3 ou 4). */
"use strict";
var Remomy = globalThis.Remomy = globalThis.Remomy || {};
(function () {
  // grilles autorisées par nombre de cartes identiques : [colonnes, lignes] ; au plus 12 couleurs (au-delà, elles se distinguent mal)
  const GRILLES = {
    2: [[3, 4], [4, 4], [4, 5], [4, 6]],
    3: [[3, 4], [3, 6], [4, 6], [5, 6], [6, 6], [4, 9]],
    4: [[4, 4], [4, 5], [4, 6], [6, 6], [4, 8], [6, 8]],
  };
  const grilleValide = (n, [c, l]) => (GRILLES[n] || []).some(([a, b]) => a === c && b === l);
  // grille demandée si elle est valide pour n, sinon la première grille de n (jamais de partie impossible)
  const corrigerGrille = (n, g) => { const liste = GRILLES[n] || GRILLES[2]; return liste.some(([a, b]) => a === g[0] && b === g[1]) ? [g[0], g[1]] : [...liste[0]]; };

  // générateur pseudo-aléatoire reproductible (mulberry32), pour les tests
  function aleatoire(graine) {
    let a = graine >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // couleurs rangées dans l'ordre : [0, 0, 1, 1, 2, 2, …] (début de partie avec animation : l'impression de mélange vient de là)
  function ordreRange(n, c, l) { const k = (c * l) / n, r = []; for (let i = 0; i < k; i++) for (let j = 0; j < n; j++) r.push(i); return r; }
  // tirage de la partie : couleur de chaque case (mélange de Fisher-Yates), fait une seule fois au lancement
  function tirer(n, c, l, hasard = Math.random) {
    const t = ordreRange(n, c, l);
    for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; }
    return t;
  }

  class Partie {
    constructor({ n, colonnes, lignes, cases }) {
      this.n = n; this.colonnes = colonnes; this.lignes = lignes; this.cases = [...cases];
      this._etat = this.cases.map(() => "cachee");
      this.tour = [];            // cases retournées pendant le tour en cours
      this.bloquee = false;      // vrai entre un tour raté et recacher()
      this.vues = new Set();     // cases vues face visible lors d'un tour précédent
      this.s = { tentatives: 0, erreurs: 0, erreursMemoire: 0, meilleureSerie: 0, seriesTrouvees: 0, seriesTotal: this.cases.length / n };
      this.serie = 0;
    }
    etat(i) { return this._etat[i]; }
    // action : "ignore" (clic sans effet), "attente" (tour en cours), "trouve" (série complète), "rate" (le tour s'arrête)
    retourner(i, maintenantMs) {
      if (!(i >= 0 && i < this.cases.length) || this.bloquee || this._etat[i] !== "cachee") return { action: "ignore", cartes: [...this.tour], fin: false };
      this._etat[i] = "visible"; this.tour.push(i);
      const couleur = this.cases[this.tour[0]];
      if (this.cases[i] !== couleur) {
        this.s.tentatives++; this.s.erreurs++; this.serie = 0;
        const autre = this.cases.findIndex((c, j) => c === couleur && j !== this.tour[0] && this.vues.has(j) && this._etat[j] !== "trouvee");
        if (autre >= 0) this.s.erreursMemoire++;
        this.tour.forEach(j => this.vues.add(j));
        this.bloquee = true;
        return { action: "rate", cartes: [...this.tour], fin: false };
      }
      if (this.tour.length < this.n) return { action: "attente", cartes: [...this.tour], fin: false };
      const cartes = [...this.tour]; cartes.forEach(j => { this._etat[j] = "trouvee"; }); this.tour = [];
      this.s.tentatives++; this.s.seriesTrouvees++; this.serie++; this.s.meilleureSerie = Math.max(this.s.meilleureSerie, this.serie);
      return { action: "trouve", cartes, fin: this.s.seriesTrouvees === this.s.seriesTotal };
    }
    // à appeler une fois le délai d'un tour raté écoulé : les cartes se recachent, on peut rejouer
    recacher() { this.tour.forEach(j => { this._etat[j] = "cachee"; }); this.tour = []; this.bloquee = false; }
    stats() { return { ...this.s }; }
  }

  // palette validée par Victor (08/12/2026) : 12 couleurs, écart minimal ΔE2000 11,6 (9,3 pour un daltonien)
  const COULEURS_CARTES = ["#CC79A7","#AAFF66","#117733","#6600CC","#882255","#999933","#33BBEE","#EE3377","#BBBBBB","#0077BB","#332288","#AA4499"];

  Remomy.COULEURS_CARTES = COULEURS_CARTES;
  Remomy.GRILLES = GRILLES; Remomy.grilleValide = grilleValide; Remomy.corrigerGrille = corrigerGrille;
  Remomy.aleatoire = aleatoire; Remomy.ordreRange = ordreRange; Remomy.tirer = tirer; Remomy.Partie = Partie;
})();
if (typeof module !== "undefined") module.exports = Remomy;
