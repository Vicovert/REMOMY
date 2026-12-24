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
      this.s = { tentatives: 0, erreurs: 0, erreursMemoire: 0, chance: 0, meilleureSerie: 0, seriesTrouvees: 0, seriesTotal: this.cases.length / n };
      this.serie = 0;
      this.suite = [];           // un caractère par tour : o = série trouvée, x = tour raté (partage du résultat du jour)
    }
    etat(i) { return this._etat[i]; }
    // action : "ignore" (clic sans effet), "attente" (tour en cours), "trouve" (série complète), "rate" (le tour s'arrête)
    retourner(i, maintenantMs) {
      if (!(i >= 0 && i < this.cases.length) || this.bloquee || this._etat[i] !== "cachee") return { action: "ignore", cartes: [...this.tour], fin: false };
      this._etat[i] = "visible"; this.tour.push(i);
      const couleur = this.cases[this.tour[0]];
      if (this.cases[i] !== couleur) {
        this.s.tentatives++; this.s.erreurs++; this.serie = 0;
        // erreur de mémoire : une carte de la même couleur, déjà vue à un tour précédent et toujours cachée, aurait dû être retournée
        // (les cartes du tour en cours ne comptent pas : elles viennent d'être retournées)
        const connue = this.cases.findIndex((c, j) => c === couleur && !this.tour.includes(j) && this.vues.has(j) && this._etat[j] !== "trouvee");
        if (connue >= 0) this.s.erreursMemoire++;
        this.tour.forEach(j => this.vues.add(j)); this.suite.push("x");
        this.bloquee = true;
        return { action: "rate", cartes: [...this.tour], fin: false };
      }
      if (this.tour.length < this.n) return { action: "attente", cartes: [...this.tour], fin: false };
      const cartes = [...this.tour];
      if (!cartes.every(j => this.vues.has(j))) this.s.chance++;  // coup de chance : toutes les cartes de la série n'avaient pas été vues avant ce tour
      cartes.forEach(j => { this._etat[j] = "trouvee"; }); this.tour = [];
      this.suite.push("o"); this.s.tentatives++; this.s.seriesTrouvees++; this.serie++; this.s.meilleureSerie = Math.max(this.s.meilleureSerie, this.serie);
      return { action: "trouve", cartes, fin: this.s.seriesTrouvees === this.s.seriesTotal };
    }
    // à appeler une fois le délai d'un tour raté écoulé : les cartes se recachent, on peut rejouer
    recacher() { this.tour.forEach(j => { this._etat[j] = "cachee"; }); this.tour = []; this.bloquee = false; }
    stats() { return { ...this.s }; }
  }

  /* multijoueur : chaque appareil rejoue le même journal de coups (écrit dans le salon, dans l'ordre) et obtient la même partie.
     Entrée : { y: "c", j, i, t } (le joueur j retourne la carte i) ou { y: "p", j, v, t } (le tour passe de j à v : tour raté,
     temps dépassé, joueur parti). t : heure du serveur (ms). Une entrée incohérente (pas son tour…) est ignorée. */
  const ECHEC_MS = 1000, TOUR_MS = 15000;
  class PartieMulti {
    constructor({ n, colonnes, lignes, cases, ordre, debutMs = 0, tourMs = TOUR_MS }) {
      this.tourMs = tourMs;                           // temps par joueur pour jouer son tour
      this.p = new Partie({ n, colonnes, lignes, cases });
      this.ordre = [...ordre]; this.actif = this.ordre[0] || null;
      this.points = Object.fromEntries(this.ordre.map(u => [u, 0]));
      this.debutMs = debutMs; this.delaiDebut = 0;   // délai de l'animation de début (le premier tour commence après)
      this.segment = null;                            // début du tour en cours (ou depuis la dernière série trouvée)
      this.tDernier = null;                           // heure du dernier coup appliqué
    }
    appliquer(e) {
      const ignore = { action: "ignore", cartes: [], fin: false };
      if (!e || e.j !== this.actif || this.fin()) return ignore;
      if (e.y === "c") {
        const r = this.p.retourner(e.i);
        if (r.action === "ignore") return r;
        this.tDernier = e.t;
        if (r.action === "trouve") { this.points[e.j] = (this.points[e.j] || 0) + 1; this.segment = e.t; }
        return r;
      }
      if (e.y === "p") {
        if (!this.ordre.includes(e.v)) return ignore;
        if (this.p.bloquee || this.p.tour.length) this.p.recacher();
        this.actif = e.v; this.segment = e.t; this.tDernier = e.t;
        return { action: "passe", cartes: [], fin: false };
      }
      return ignore;
    }
    // heure (ms, serveur) à laquelle le tour doit passer : 1 s après un tour raté, sinon `tourMs` après le début du tour (15 s par défaut)
    echeance() {
      if (this.p.bloquee) return this.tDernier + ECHEC_MS;
      return (this.segment === null ? this.debutMs + this.delaiDebut : this.segment) + this.tourMs;
    }
    // joueur suivant dans l'ordre (en boucle) parmi ceux pour qui present(uid) est vrai ; personne d'autre : le joueur actif
    suivant(present) {
      const k = this.ordre.indexOf(this.actif);
      for (let d = 1; d <= this.ordre.length; d++) { const u = this.ordre[(k + d) % this.ordre.length]; if (u !== this.actif && present(u)) return u; }
      return this.actif;
    }
    fin() { return this.p.s.seriesTrouvees === this.p.s.seriesTotal; }
    // du plus de points au moins ; même nombre de points = même rang (égalité)
    classement() {
      const l = this.ordre.map(uid => ({ uid, points: this.points[uid] || 0 })).sort((a, b) => b.points - a.points);
      l.forEach((x, i) => { x.rang = i && x.points === l[i - 1].points ? l[i - 1].rang : i + 1; });
      return l;
    }
  }

  // palette validée par Victor (08/12/2026) : 12 couleurs, écart minimal ΔE2000 11,6 (9,3 pour un daltonien)
  const COULEURS_CARTES = ["#CC79A7","#AAFF66","#117733","#6600CC","#882255","#999933","#33BBEE","#EE3377","#BBBBBB","#0077BB","#332288","#AA4499"];

  Remomy.COULEURS_CARTES = COULEURS_CARTES;
  Remomy.NOMS_N = { 2: "Duo", 3: "Trio", 4: "Quatro" };  // noms des réglages « cartes identiques »
  Remomy.GRILLES = GRILLES; Remomy.grilleValide = grilleValide; Remomy.corrigerGrille = corrigerGrille;
  /* ---- Mémoire du jour : même grille pour tous (Duo 4×4 tiré de la graine du jour) ; les cartes se montrent une à une dans `ordre`,
     deux au plus en même temps. Score = erreurs puis temps. Classement de la semaine (comme le mot du jour de SMOUT) : 1) jours terminés (la série),
     2) erreurs moyennes, 3) temps moyen. Un jour manqué ou abandonné n'ajoute ni erreur ni jour. */
  function defiDuJour(graine) {
    const hasard = aleatoire(graine), cases = tirer(2, 4, 4, hasard); let ordre;
    // deux cartes montrées en même temps ne sont jamais de la même couleur : on re-mélange (même graine, donc même résultat pour tous) jusqu'à ce que ce soit le cas
    for (let essai = 0; essai < 1000; essai++) {
      ordre = cases.map((_, i) => i);
      for (let i = ordre.length - 1; i > 0; i--) { const j = Math.floor(hasard() * (i + 1)); [ordre[i], ordre[j]] = [ordre[j], ordre[i]]; }
      if (ordre.every((o, k) => !k || cases[o] !== cases[ordre[k - 1]])) break;
    }
    return { n: 2, colonnes: 4, lignes: 4, cases, ordre };
  }
  // cartes visibles à l'étape k de la mémorisation : la carte k et la précédente (la 1re se cache quand la 3e se montre) ; après la dernière, plus rien
  const visiblesEtape = (ordre, k) => ordre.slice(Math.max(0, k - 1), k + 1);
  // jours = { "AAAA-MM-JJ": { uid: { e: erreurs, t: secondes, n: pseudo, a?: 1 (abandon) } } } ; semaine = 7 dates ; auj = date du jour
  function classementSemaine(jours, semaine, auj) {
    const joueurs = new Map();
    for (const d of semaine) for (const [uid, r] of Object.entries(jours[d] || {})) if (!joueurs.has(uid)) joueurs.set(uid, { uid, pseudo: r.n });
    const l = [...joueurs.values()].map(j => {
      let erreurs = 0, temps = 0, n = 0;
      for (const d of semaine) { const r = (jours[d] || {})[j.uid]; if (r && !r.a) { erreurs += r.e; temps += r.t; n++; } }
      const r = (jours[auj] || {})[j.uid];
      return { uid: j.uid, pseudo: (r && r.n) || j.pseudo, jours: n, erreurs, erreursMoy: n ? erreurs / n : 0, tempsMoyen: n ? temps / n : 0, aujourdhui: r ? { e: r.e, t: r.t, a: !!r.a } : null };
    }).sort((a, b) => b.jours - a.jours || a.erreursMoy - b.erreursMoy || a.tempsMoyen - b.tempsMoyen);
    l.forEach((x, i) => { x.rang = 1 + l.findIndex(y => y.jours === x.jours && y.erreursMoy === x.erreursMoy && y.tempsMoyen === x.tempsMoyen); });
    return l;
  }
  // podium d'une semaine terminée (3 premiers du classement) tel qu'il est écrit dans /remomy/podiums/<lundi> ; vide si personne n'a terminé un seul jour
  const podiumSemaine = l => {
    l = l.filter(x => x.jours > 0);
    const p = { nb: l.length };
    l.slice(0, 3).forEach((x, i) => { p["p" + (i + 1)] = { uid: x.uid, n: x.pseudo || "?", j: x.jours, e: Math.round(x.erreursMoy * 100) / 100, t: Math.round(x.tempsMoyen) }; });
    return l.length ? p : null;
  };
  // nombre de semaines gagnées par joueur (coupes 🏆) : podiums = { lundi: { p1: { uid } } } ; places(podiums, uid) : [1res, 2es, 3es places] d'un joueur.
  // Une place sans aucun jour terminé (j = 0, enregistrée avant la 2.5) ne compte pas.
  const place = (p, k) => (p && p["p" + k] && p["p" + k].j !== 0 ? p["p" + k].uid : null);
  const coupes = podiums => { const c = {}; for (const p of Object.values(podiums || {})) { const u = place(p, 1); if (u) c[u] = (c[u] || 0) + 1; } return c; };
  const places = (podiums, uid) => [1, 2, 3].map(k => Object.values(podiums || {}).filter(p => place(p, k) === uid).length);
  // série en cours enregistrée { n, d } : valable si le dernier jour joué est aujourd'hui ou hier
  const serieEnCours = (s, auj, hier) => (s && (s.d === auj || s.d === hier) ? +s.n || 0 : 0);
  Remomy.podiumSemaine = podiumSemaine; Remomy.coupes = coupes; Remomy.places = places; Remomy.serieEnCours = serieEnCours;

  /* ---- avancement du jour d'un joueur (remomy_config, synchronisé avec le compte) :
     jours : dates terminées ; jour_hist : { date: [erreurs, secondes, 1 si abandonnée] } (les 400 derniers jours, depuis la 2.0) ;
     jour_resultat : { d, e, t, suite?, ab? } (dernière partie) ; jour_attente : { date: { e, t, suite?, ab? } } (résultats pas encore envoyés au serveur) ;
     jour_encours : date de la partie commencée ; jour_corrections : { date: ms } (jour débloqué ou corrigé par l'administrateur, outils/jour_admin.py). */
  const JOURS_MAX = 1000, HIST_MAX = 400;
  const estDate = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d), objet = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const triees = l => [...new Set(l.filter(estDate))].sort();
  const lireHist = cfg => Object.fromEntries(Object.entries(objet((cfg || {}).jour_hist)).filter(([d, r]) => estDate(d) && Array.isArray(r)));
  const listeJours = cfg => triees(Array.isArray((cfg || {}).jours) ? cfg.jours : []);
  // jours terminés (série 🔥, statistiques, fiche) : la liste, plus ceux de l'historique
  const joursFaits = cfg => triees([...listeJours(cfg), ...Object.entries(lireHist(cfg)).filter(([, r]) => !r[2]).map(([d]) => d)]);
  const histBorne = h => { const cles = Object.keys(h).sort().slice(-HIST_MAX); return Object.fromEntries(cles.map(d => [d, h[d]])); };
  // jour joué (ou abandonné) → champs à enregistrer
  const noterJour = (cfg, d, r) => ({ jours: (r.ab ? joursFaits(cfg).filter(x => x !== d) : triees([...joursFaits(cfg), d])).slice(-JOURS_MAX), jour_hist: histBorne({ ...lireHist(cfg), [d]: [r.e, r.t, ...(r.ab ? [1] : [])] }) });
  const lendemain = d => { const [a, m, j] = d.split("-").map(Number); return new Date(Date.UTC(a, m - 1, j + 1)).toISOString().slice(0, 10); };
  // plus longue suite de jours consécutifs parmi les dates données
  const meilleureSerieJours = dates => { let m = 0, n = 0, prec = null; for (const d of triees(dates)) { n = prec && lendemain(prec) === d ? n + 1 : 1; m = Math.max(m, n); prec = d; } return m; };
  /* deux appareils du même compte (Socle.demarrer({ fusionner })) : les jours joués s'ajoutent. Un jour corrigé par l'administrateur depuis la dernière
     synchronisation : la version du compte l'emporte sur la copie de l'appareil (une seule fois : ce que le joueur refait ensuite est gardé).
     defaut : les champs réunis par le socle. Champ null : à effacer. */
  function reunirJours(local, compte, defaut) {
    const vues = objet(local.jour_corrections), corr = objet(compte.jour_corrections), garder = d => !(corr[d] > (vues[d] || 0));
    const jours = triees([...joursFaits(local).filter(garder), ...joursFaits(compte)]).slice(-JOURS_MAX);
    const hist = histBorne({ ...Object.fromEntries(Object.entries(lireHist(local)).filter(([d]) => garder(d))), ...lireHist(compte) });
    const valide = r => (r && typeof r === "object" && estDate(r.d) ? r : null);
    const ici = valide(local.jour_resultat) && garder(local.jour_resultat.d) ? local.jour_resultat : null, la = valide(compte.jour_resultat);
    let res = !ici || (la && la.d > ici.d) ? la : !la || ici.d > la.d ? ici : null;
    if (!res && ici && la) {   // le même jour des deux côtés : celui qui est déjà sur le serveur, avec la grille si l'un des deux l'a
      const attend = cfg => ici.d in objet(cfg.jour_attente), [a, b] = attend(compte) && !attend(local) ? [ici, la] : [la, ici];
      res = a.suite || !b.suite || a.e !== b.e || a.ab ? a : { ...a, suite: b.suite };
    }
    const enCours = (defaut || {}).jour_encours || null, attente = Object.fromEntries(Object.entries(objet((defaut || {}).jour_attente)).filter(([d]) => garder(d))), corrections = {};
    for (const d of new Set([...Object.keys(vues), ...Object.keys(corr)])) corrections[d] = Math.max(vues[d] || 0, corr[d] || 0);
    const vide = o => (Object.keys(o).length ? o : null);
    return { jours: jours.length ? jours : null, jour_hist: vide(hist), jour_resultat: res, jour_encours: res && res.d === enCours ? null : enCours, jour_attente: vide(attente), jour_corrections: vide(corrections) };
  }
  /* partie du jour en cours, { k (étape de mémorisation), coups, ecoule } : dernier état arrivé au serveur, et état gardé sur l'appareil (plus avancé si le réseau
     a manqué). L'appareil l'emporte seulement s'il continue la partie du serveur ; sinon elle a avancé sur un autre appareil. */
  function partieEnCours(serveur, local) {
    if (!local || !Array.isArray(local.coups) || local.k < serveur.k || !serveur.coups.every((c, i) => local.coups[i] === c)) return serveur;
    return { k: local.k, coups: local.coups, ecoule: Math.max(local.ecoule, serveur.ecoule) };
  }
  Object.assign(Remomy, { JOURS_MAX, partieEnCours, joursFaits, noterJour, lireHist, meilleureSerieJours, reunirJours });
  Remomy.defiDuJour = defiDuJour; Remomy.visiblesEtape = visiblesEtape; Remomy.classementSemaine = classementSemaine;
  Remomy.aleatoire = aleatoire; Remomy.ordreRange = ordreRange; Remomy.tirer = tirer; Remomy.Partie = Partie;
  Remomy.PartieMulti = PartieMulti; Remomy.ECHEC_MS = ECHEC_MS; Remomy.TOUR_MS = TOUR_MS; Remomy.TEMPS_TOUR = [10, 15, 30, 60];
})();
if (typeof module !== "undefined") module.exports = Remomy;
