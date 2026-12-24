/* REMOMY — accueil, menu solo, paramètres, résultats, statistiques (le jeu lui-même est dans grille.js). */
"use strict";
(function () {
  const { h, ecran, entete, bouton, segments, interrupteur, ligneReglage, groupeReglages, mmss, svg, dialogue, superposition } = Socle.dom;
  const cfg = Socle.configJeu("remomy");
  const VERSION = window.VERSION_APP || "0";   // numéro de la version chargée (écrit dans index.html à la construction du site)
  // page à retrouver après un rechargement (voir restaurerPage) : notée sur l'écran affiché, elle disparaît avec lui ; le socle note de même ses Réglages et ses Thèmes
  const noterPage = nom => { const e = document.querySelector("#app > .page"); if (e) e.dataset.ecran = nom; };

  /* ---- réglages (toujours corrigés : jamais de partie impossible) */
  Remomy.config = function () {
    const c = cfg.lire(), n = [2, 3, 4].includes(c.n) ? c.n : 2;
    return { n, grille: Remomy.grilleMemorisee(n), animation: c.animation !== false };
  };
  // dernière taille de grille choisie pour chaque mode (Duo / Trio / Quatro), sinon la grille générale, sinon 4×4
  Remomy.grilleMemorisee = function (n) {
    const c = cfg.lire(), m = c.grilles && c.grilles[n];
    const g = Array.isArray(m) && m.length === 2 ? m : Array.isArray(c.grille) && c.grille.length === 2 ? c.grille : [4, 4];
    return Remomy.corrigerGrille(n, g);
  };
  Remomy.retenirGrille = function (n, g) { const c = cfg.lire(); cfg.maj({ grille: g, grilles: Object.assign({}, c.grilles, { [n]: g }) }); };

  /* ---- statistiques : remomy_stats = { parties: [...] } (stockage du socle : 500 dernières parties, synchronisé avec le compte).
     Une entrée solo porte tempsMs / tentatives… ; une entrée multijoueur porte mode: "multi", rang, joueurs, points, series. */
  const CLE_STATS = "remomy_stats";
  Remomy.lireStats = () => Socle.Stats.lire(CLE_STATS);
  Remomy.enregistrerPartie = (resultat, id) => Socle.Stats.enregistrer(CLE_STATS, resultat, id == null ? {} : { id });

  /* ---- logo : six cartes de couleur */
  function logo() {
    const C = Remomy.COULEURS_CARTES;
    return h("div.logo-remomy", {}, ...[..."RÉMOMY"].map((lettre, i) => { const col = C[[0, 6, 2, 7, 3, 9][i]];
      return h("div.logo-carte", { style: { background: col, color: Socle.couleurs.contraste(col, "#ffffff", "#14182a") } }, lettre); }));
  }

  const NOMS_N = Remomy.NOMS_N;
  const libelle = (n, c, l) => `${NOMS_N[n] || NOMS_N[2]} · ${c}×${l}`;
  const resume = c => libelle(c.n, c.grille[0], c.grille[1]);
  const tailleTitre = () => `${Math.min(64, Math.floor((window.innerWidth - 80) / 6.4))}px`;
  // un chiffre ou un temps avec son intitulé (comme les stats de SMOUT)
  const stat = (titre, valeur, taille = 34) => h("div.stat", {}, h("div.caps", {}, titre),
    h("div", { style: { whiteSpace: "nowrap" } }, h("span.v", { style: { fontSize: `calc(min(${taille}px, ${(taille / 5.2).toFixed(2)}vw))` } }, String(valeur))));
  const temps = ms => mmss(Math.floor((ms || 0) / 1000));

  /* ---- menu solo : titre en cartes, grand bouton « Jouer », puis Paramètres (comme le menu Solo de SMOUT) */
  function menuSolo() {
    const c = Remomy.config();
    const carte = (cls, ico, t, sous, f) => h("button.carte-menu" + cls, { onclick: f }, h("span.ico", { html: svg(ico) }), h("div", {}, h("div.t", {}, t), sous ? h("div.s", {}, sous) : null));
    const titre = h("div.logo-remomy.titre-solo", {}, ...[..."SOLO"].map((ch, i) => { const k = i % 2 ? "mal" : "bien";
      return h("div.logo-carte", { style: { background: `var(--${k})`, color: `var(--sur-${k})`, width: tailleTitre() } }, ch); }));
    ecran(entete("", Socle.accueil),
      h("div.centre", { style: { flex: 1, justifyContent: "safe center", gap: "12px", padding: "0 0 40px" } },
        titre,
        h("div.t2", { style: { fontSize: "18px", margin: "6px 0 14px", textAlign: "center" } }, "À votre rythme"),
        h("div.menu-ligne", {}, carte(".hero", "jouer", "Jouer", "Toutes les paires, sans une erreur", lancerPartie)),
        h("div.menu-ligne.petites.seule", {}, carte(".params", "engrenage", "Paramètres", resume(c), parametres))));
    noterPage("menuSolo");
  }
  Socle.nommerEcran(menuSolo, "Solo");


  /* ---- Mémoire du jour : même grille (Duo 4×4) pour tous, tirée de la date. Les cartes se montrent une à une (2 au plus), puis on retrouve les paires.
     Score = erreurs, puis temps. Une seule partie par jour, avec un compte ; quitter ou recharger la garde, elle se reprend sur n'importe quel appareil.
     Sur le serveur, sous /remomy : jour/<date>/<uid> = { e, t, n, a? } (résultat, écrit une fois ; a : abandonnée) ; series/<uid> = { n, d, j, m } (série en cours et son
     dernier jour, jours terminés, meilleure série) ; grilles/<date>/<uid> = { s, e, t } (déroulé, visible des amis qui ont fini) ; encours/<uid> (partie en cours).
     Avancement du joueur (synchronisé avec son compte) : voir logique.js. */
  const RAPIDE = /[?&]test=1/.test(location.search) && /[?&]rapide=1/.test(location.search), duree = ms => (RAPIDE ? ms / 10 : ms);
  const RYTHME_MS = 1200, VEILLE_MS = RAPIDE ? 1000 : 5000;
  const requete = (methode, chemin, valeur) => Socle.FB.req(methode, "/remomy/" + chemin, valeur);
  const jourAuj = () => Socle.Jour.aujourdhui(), moiA = d => `${d}/${Socle.FB.uid}`;
  const dateLongue = d => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }).replace(/^./, c => c.toUpperCase());
  const faits = () => Remomy.joursFaits(cfg.lire()), serieJour = d => Socle.Jour.serie(faits(), d);   // jours terminés, et jours de suite jusqu'à d
  const auPlus = (promesse, ms) => Promise.race([promesse, new Promise(r => setTimeout(r, ms))]);
  const resultatLocal = () => { const r = cfg.lire().jour_resultat; return r && r.d === jourAuj() ? r : null; };

  /* avancement de la partie en cours, gardé sur l'appareil à chaque carte (hors du compte) : { d, u (joueur), m (heure), k, coups, ecoule }. Sans réseau, le serveur
     est en retard : rouvrir la page ne doit ni remontrer les cartes, ni effacer les erreurs. */
  const surAppareil = Socle.configJeu("remomy_jour");
  const garderPartie = (d, etat) => surAppareil.maj({ partie: { d, u: Socle.FB.uid, m: Date.now(), ...etat } });
  function lirePartie(d) {   // pas celle d'un autre compte, ni d'avant une correction de l'administrateur
    const p = surAppareil.lire().partie, corrige = (cfg.lire().jour_corrections || {})[d] || 0;
    return p && p.d === d && p.u === Socle.FB.uid && p.m > corrige ? p : null;
  }
  // résultat d'un jour, gardé sur l'appareil ; attente : pas encore sur le serveur (jour_attente : il partira avec envoyerResultats)
  function garderResultat(d, { e, t, suite, ab }, attente = false) {
    const c = cfg.lire(), r = { e, t, ...(suite ? { suite } : {}), ...(ab ? { ab: true } : {}) }, a = { ...c.jour_attente }; delete a[d]; if (attente) a[d] = r;
    cfg.maj({ ...Remomy.noterJour(c, d, r), ...(c.jour_resultat && c.jour_resultat.d > d ? {} : { jour_resultat: { d, ...r } }),
      jour_attente: Object.keys(a).length ? a : null, ...(c.jour_encours === d ? { jour_encours: null } : {}) });
    if ((surAppareil.lire().partie || {}).d === d) surAppareil.maj({ partie: null });
  }
  // résultat déjà sur le serveur (joué sur un autre appareil) : c'est lui qui compte ici aussi
  async function adopter(d, v) {
    const g = v.a ? null : (await requete("GET", `grilles/${moiA(d)}`)).data, l = cfg.lire().jour_resultat;
    garderResultat(d, { e: v.e, t: v.t, ab: !!v.a, suite: (g && g.s) || (l && l.d === d && l.e === v.e ? l.suite : undefined) });
  }
  const ecrireSerie = async () => {
    const f = faits(), d = f[f.length - 1]; if (!d) return true;
    return Socle.FB.ok("PUT", `/remomy/series/${Socle.FB.uid}`, { n: Socle.Jour.serie(f, d), d, j: f.length, m: Remomy.meilleureSerieJours(f) });
  };
  /* envoie les résultats en attente : à la fin d'une partie, à l'accueil, au retour du réseau et avant une nouvelle partie (vrai : plus rien à envoyer).
     Sans réponse du serveur, le résultat reste en attente : chaque étape peut être refaite (le serveur garde la première écriture). */
  let envoi = Promise.resolve();
  const envoyerResultats = () => (envoi = envoi.then(envoyer).catch(() => false));
  async function envoyer() {
    const premier = () => Object.keys(cfg.lire().jour_attente || {}).sort()[0]; if (!premier()) return true;
    if (!Socle.Compte.email() || !(await Socle.FB.jeton())) return false;
    for (let d; (d = premier());) {
      const r = cfg.lire().jour_attente[d];
      if (r.suite) { const g = await requete("PUT", `grilles/${moiA(d)}`, { s: String(r.suite).slice(0, 60), e: r.e, t: r.t }); if (!g.ok && !g.statut) return false; }
      const x = await requete("PUT", `jour/${moiA(d)}`, { e: r.e, t: r.t, n: Socle.pseudo().slice(0, 40), ...(r.ab ? { a: 1 } : {}) });
      if (!x.ok) {   // pas de réponse, ou refusé : un résultat existe déjà (le mien, dont la réponse s'est perdue, ou celui d'un autre appareil)
        const lu = x.statut ? await requete("GET", `jour/${moiA(d)}`) : x; if (!lu.ok || !lu.data) return false;
        if (lu.data.e !== r.e || lu.data.t !== r.t || !!lu.data.a !== !!r.ab) { await adopter(d, lu.data); Socle.rafraichirAccueil(); continue; }
      }
      await Socle.Compte.actualiser();   // jours joués entre-temps sur un autre appareil : ils comptent dans la série
      if (!(await ecrireSerie())) return false;
      garderResultat(d, r);
      if (d === jourAuj()) { requete("DELETE", `encours/${Socle.FB.uid}`); if (Socle.Notifs) Socle.Notifs.publierJoue(d, serieJour(d)); }   // plus de rappel aujourd'hui
    }
    return true;
  }
  // texte de la carte de l'accueil
  const sousTitreJour = () => {
    const r = resultatLocal(); if (!r) return cfg.lire().jour_encours === jourAuj() ? "Partie en cours : reprends-la" : "Même grille pour tous, une par jour";
    return `${r.ab ? "Abandonnée" : `Fait : ${r.e} erreur${r.e > 1 ? "s" : ""}`} · prochaine grille dans ${Socle.Jour.avantDemain()}`;
  };
  // le compte à rebours de la carte avance ; à minuit, l'accueil passe au nouveau jour (grille et classement), jamais sous une fenêtre ouverte. Vrai : nouveau jour
  let jourAffiche = jourAuj();
  function suivreLeJour() {
    const e = Socle.enAccueil && document.querySelector(".carte-menu.mdj .s"); if (!e) return false;
    if (jourAuj() !== jourAffiche) { Socle.rafraichirAccueil(); return true; }
    e.textContent = sousTitreJour(); return false;
  }
  setInterval(suivreLeJour, duree(20000));

  /* ---- partie en cours : encours/<uid> = { d, k (étape de mémorisation), c (cartes retournées, séparées par des virgules), e (ms écoulées), i, p? }.
     Un seul appareil (ou onglet) a la main, i : lui seul peut écrire. Un autre la prend en partant du dernier état enregistré et en citant l'ancien, p ; sinon
     le serveur refuse (règle), comme pour un jour déjà joué. */
  const INSTANCE = Math.random().toString(36).slice(2, 10);
  const ecrireEncours = (d, st, ancien) => requete("PUT", `encours/${Socle.FB.uid}`, { d, k: st.k, c: st.coups.join(","), e: Math.min(86400000, Math.round(st.ecoule)), i: INSTANCE, ...(ancien ? { p: ancien } : {}) });
  const lireJour = async d => { const [jour, en] = await Promise.all([requete("GET", `jour/${moiA(d)}`), requete("GET", `encours/${Socle.FB.uid}`)]); return jour.ok && en.ok ? { resultat: jour.data, en: en.data } : null; };
  // prend la main sur la partie du jour d : { etat } (à commencer ou à reprendre), { resultat } (déjà jouée ailleurs) ou null (pas de réseau)
  async function prendreMain(d) {
    if (!(await Socle.FB.jeton())) return null;
    for (let essai = 0; essai < 4; essai++) {
      const x = await lireJour(d); if (!x || x.resultat) return x;
      const v = x.en && x.en.d === d ? x.en : null, etat = v ? { k: v.k, coups: String(v.c || "").split(",").filter(Boolean).map(Number), ecoule: v.e } : { k: 0, coups: [], ecoule: 0 };
      const w = await ecrireEncours(d, etat, v && v.i);
      if (w.ok) return { etat: Remomy.partieEnCours(etat, lirePartie(d)) }; if (!w.statut) return null;   // refusé : l'autre appareil vient d'écrire, on relit
    }
    return null;
  }

  let ouverture = false;
  async function lancerJour() {
    if (ouverture) return;   // deuxième appui pendant l'ouverture
    ouverture = true; try { await ouvrirJour(); } finally { ouverture = false; }
  }
  async function ouvrirJour() {
    if (!Socle.Compte.email()) {
      if (await dialogue("Mémoire du jour", "La Mémoire du jour se joue avec un compte : ton résultat compte dans le classement de la semaine et te suit sur tous tes appareils.", [["Annuler", false, "discret"], ["Se connecter", true]]))
        Socle.ouvrirCompte(() => (Socle.Compte.email() ? lancerJour() : Socle.accueil()));
      return;
    }
    const d = jourAuj(), page = document.querySelector("#app > .page"), accueil = Socle.enAccueil;
    const parti = () => Socle.enJeu || (accueil ? !Socle.enAccueil : !page.isConnected);   // le joueur est allé ailleurs pendant l'ouverture : on n'ouvre rien par-dessus
    if (resultatLocal()) return resumeJour(d, resultatLocal());
    await envoyerResultats();   // partie d'un jour passé restée en attente : elle part avant celle d'aujourd'hui
    const x = await prendreMain(d); if (parti()) return;
    if (!x) return void await dialogue("Mémoire du jour", "Connexion au serveur impossible : la partie du jour se joue en ligne, vérifie ta connexion internet.", [["OK", true]]);
    if (x.resultat) { await adopter(d, x.resultat); if (parti()) return; Socle.accueil(); return resumeJour(d, resultatLocal()); }
    jouerJour(d, x.etat);
  }
  function jouerJour(d, depart) {
    cfg.maj({ jour_encours: d });
    const defi = Remomy.defiDuJour(Socle.Jour.graine(d)); let fini = false, enVol = false, aEnvoyer = null;
    const arreter = () => { fini = true; clearInterval(veille); removeEventListener("pagehide", garderVite); document.removeEventListener("visibilitychange", garderVite); };
    // la main est-elle passée à un autre appareil ? (après un refus du serveur) : on s'arrête et on le dit ; vrai : partie arrêtée
    const verifierMain = async () => {
      const x = await lireJour(d); if (fini) return true; if (!x || !(x.resultat || (x.en && x.en.i !== INSTANCE))) return false;
      arreter(); (async () => { if (x.resultat) await adopter(d, x.resultat); await dialogue("Mémoire du jour", "Ta partie a été reprise sur un autre appareil.", [["OK", true]]); Socle.accueil(); })();
      return true;
    };
    /* garde l'état de la partie, temps compris : sur l'appareil tout de suite, puis sur le serveur en arrière-plan (un envoi à la fois, toujours le dernier état ;
       sans réponse, la veille suivante recommence). À chaque carte, régulièrement, en quittant la page et en y revenant (l'autre appareil a pu la reprendre). */
    const garder = () => { if (fini) return; aEnvoyer = jour.api.etat(); garderPartie(d, aEnvoyer); if (!enVol) envoyerEtat(); };
    const envoyerEtat = async () => {
      enVol = true;
      for (let ok = true; ok && aEnvoyer;) { const st = aEnvoyer; aEnvoyer = null; const r = await ecrireEncours(d, st); ok = r.ok; if (r.statut && !ok && !fini) await verifierMain(); }
      enVol = false;
    };
    const garderVite = () => { garder(); if (aEnvoyer) { ecrireEncours(d, aEnvoyer); aEnvoyer = null; } };   // la page se ferme peut-être : sans attendre la fin de l'envoi précédent
    const veille = setInterval(garder, VEILLE_MS);
    const jour = { ordre: defi.ordre, rythmeMs: RYTHME_MS, reprise: depart.k || depart.coups.length ? depart : null, noter: garder,
      demanderAbandon: async () => {
        if (!(await dialogue("Abandonner ?", "La partie du jour ne comptera pas dans ta série et tu ne pourras pas la rejouer aujourd'hui.", [["Continuer", false, "discret"], ["Abandonner", true]])) || fini) return;
        arreter(); garderResultat(d, { e: 0, t: 0, ab: true }, true); await rentrer();
      } };
    // retour à l'accueil, où le classement de la semaine est sous les cartes : une fois le résultat parti, sans attendre longtemps une connexion coupée
    const rentrer = async () => { await auPlus(envoyerResultats(), 2500); if (page.isConnected) Socle.accueil(); };
    Remomy.ecranPartie({ n: defi.n, colonnes: defi.colonnes, lignes: defi.lignes, animation: false, cases: defi.cases, jour, surFin: rentrer,
      surTermine: r => { arreter(); document.body.setAttribute("data-fin", JSON.stringify(r)); garderResultat(d, { e: r.erreurs, t: Math.min(86400, Math.round(r.tempsMs / 100) / 10), suite: r.suite }, true); envoyerResultats(); },
      surQuitter: () => { garderVite(); arreter(); Socle.accueil(); } });   // la flèche garde la partie : on la reprend depuis la carte
    const page = document.querySelector("#app > .page"); noterPage("jour");
    addEventListener("pagehide", garderVite); document.addEventListener("visibilitychange", garderVite); Socle.dom.ajouterNettoyage(arreter);
  }

  // résumé du jour en fenêtre (comme le résumé d'une partie) : résultat, série, partage
  function resumeJour(d, r) {
    const serie = serieJour(d), ab = !!r.ab;
    let o;
    const corps = [h("div.caps", {}, `Mémoire du jour · ${dateLongue(d)}`),
      h("div.titre", { style: { fontSize: "26px" } }, ab ? "Partie abandonnée" : r.e === 0 ? "Sans aucune erreur !" : `Terminé en ${r.e} erreur${r.e > 1 ? "s" : ""}`),
      r.suite ? h("div.mini-suite", {}, ...[...r.suite].map(c => h("i" + (c === "x" ? ".x" : ""), {}))) : null,
      h("div.stats", { style: { gap: "22px", justifyContent: "center" } }, ...(ab ? [] : [stat("Temps", temps(r.t * 1000), 22)]), stat("Erreurs", r.e, 22), stat("Série", `🔥 ${serie}`, 22)),
      h("div.t2", {}, "Prochaine grille dans ", h("b", {}, Socle.Jour.avantDemain())),
      bouton("Fermer", () => o.remove(), { variante: "discret", largeur: 140 })];
    o = superposition(h("div.resume-partie", {}, ...corps.filter(Boolean)), Math.min(460, window.innerWidth - 24)); o.classList.add("voile-resume"); o.onclick = e => { if (e.target === o) o.remove(); }; o.montrer();
  }
  Remomy.resumeJour = resumeJour;

  // classement de la semaine (comme le mot du jour de SMOUT) : jours terminés (la série), puis erreurs moyennes, puis temps moyen
  /* série de jours de chacun : /remomy/series/<uid> = { n, d } (écrite à chaque jour terminé) ; podium de chaque semaine : /remomy/podiums/<lundi>
     (écrit une seule fois, par le premier qui ouvre le jeu après la fin de la semaine) ; sert aux coupes 🏆 (semaines gagnées) */
  /* ---- fiche joueur (même présentation que celle de SMOUT) : ancienneté, jours terminés, podium des semaines, meilleure série, grille du jour d'un ami */
  const COULEURS_COUPES = ["#E8B730", "#AEB6BF", "#C4793A"];
  const coupeSvg = (c, t = 17) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width=".8" d="M6 3h12v2h3v2.5c0 2.6-1.9 4.7-4.4 5A6 6 0 0 1 13 15.9V18h3.5v3h-9v-3H11v-2.1a6 6 0 0 1-3.6-3.4C4.9 12.2 3 10.1 3 7.5V5h3V3Zm0 4H5v.5c0 1.4.8 2.6 2 3.1A6 6 0 0 1 6 9V7Zm12 0v2c0 .6-.1 1.1-.2 1.6 1.2-.5 2.2-1.7 2.2-3.1V7h-2Z"/></svg>`;
  const statPodium = n => h("div.stat", {}, h("div.caps", {}, "Podium"), h("div.podium-coupes", {}, ...[0, 1, 2].map(k => h("div.pc-l", {}, h("span.pc-c", { html: coupeSvg(COULEURS_COUPES[k]) }), h("span.pc-n", {}, String(n[k] || 0))))));
  const blocGrille = (g, moi) => h("div.bloc-grille-ami", {}, h("div.caps", {}, moi ? "Ta grille du jour" : "Sa grille du jour"),
    h("div.gras", {}, `${g.e} erreur${g.e > 1 ? "s" : ""} · ${mmss(Math.round(g.t))}`), h("div.mini-suite", {}, ...[...g.s].map(c => h("i" + (c === "x" ? ".x" : ""), {}))));
  let ficheJeton = 0, ficheOuverte = null;
  const fermerFiche = () => { if (ficheOuverte) ficheOuverte.remove(); ficheOuverte = null; };
  async function ficheJoueur(uid) {
    if (!uid) return;
    const mon = ++ficheJeton; fermerFiche(); await Socle.FB.jeton();
    const d = jourAuj(), moi = uid === Socle.FB.uid, joueur = !moi && !!Socle.Compte.email(), mien = resultatLocal(), fini = !!mien && !mien.ab;
    const lire = c => Socle.FB.req("GET", c), rien = { ok: true, data: null };
    const lus = await Promise.all([lire(`/socle/profils/${uid}`), lire(`/remomy/series/${uid}`), lire("/remomy/podiums"), lire(`/remomy/jour/${d}/${uid}`),
      joueur ? lire(`/socle/amis/${Socle.FB.uid}/${uid}`) : rien, joueur ? lire(`/socle/amis_demandes/${uid}/${Socle.FB.uid}`) : rien]);
    if (mon !== ficheJeton) return;
    if (lus.some(x => !x.ok && !Socle.FB.refuse(x))) return void Socle.dom.informer(Socle.Compte.PAS_DE_RESEAU, "Fiche joueur");   // pas de réponse : ni « ? » ni zéros
    const [pr, ser, pods, jour, ami, envoyee] = lus.map(x => (x.ok ? x.data : null));
    // grille du jour : la mienne (gardée ici, ou lue si j'ai joué sur un autre appareil) ; celle d'un ami quand j'ai fini aussi (vérifié par le serveur)
    let grille = null;
    if (moi || ami) {
      const g = moi && fini && mien.suite ? { e: mien.e, t: mien.t, s: mien.suite } : jour && !jour.a && (moi || fini) ? await Socle.FB.get(`/remomy/grilles/${d}/${uid}`) : null;
      if (mon !== ficheJeton) return;
      const attente = moi ? (fini || (jour && !jour.a) ? "Ta grille apparaîtra dans un instant" : "Tu n'as pas encore terminé la Mémoire du jour")
        : jour && !jour.a ? (fini ? "Sa grille apparaîtra à sa prochaine connexion" : "🔒 Termine la Mémoire du jour pour voir sa grille") : null;
      grille = g && g.s ? blocGrille(g, moi) : attente ? h("div.t2.grille-ami-verrou", {}, attente) : null;
    }
    const p = pr || {}, nom = Socle.capitaliser(p.pseudo || (jour || {}).n || "?"), serie = Remomy.serieEnCours(ser, d, Socle.Jour.decaler(d, -1));
    const depuis = p.cree ? new Date(p.cree).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : null;
    const msg = h("div.gras", { style: { fontSize: "14px", minHeight: "18px", color: "var(--succes)" } }, ami ? "Vous êtes amis ✓" : envoyee ? "Demande d'ami envoyée ✓" : "");
    const btns = [bouton("Fermer", fermerFiche, { variante: "discret", largeur: 120 })];
    if (joueur && !ami && !envoyee) { const b = bouton("Ajouter en ami", async () => { const e = await Socle.Amis.demander(uid);
      msg.style.color = e && !e.startsWith("✓") ? "var(--danger)" : "var(--succes)"; msg.textContent = e ? (e.startsWith("✓") ? e.slice(2) + " ✓" : e) : "Demande envoyée ✓"; b.remove(); }, { largeur: 180 }); btns.push(b); }
    const o = superposition(h("div.fiche", {}, Socle.avatar(nom, 64, 3), h("div.titre", { style: { fontSize: "26px" } }, nom, h("span.flamme.grande" + (serie ? "" : ".zero"), {}, serie ? "🔥 " + serie : "0")),
      h("div.t2", {}, depuis ? `Joueur depuis ${depuis}` : "Ancienneté inconnue"),
      h("div.stats2", {}, stat("Jours terminés", String((ser || {}).j || 0), 28), statPodium(Remomy.places(pods, uid)), stat("Meilleure série", String((ser || {}).m || 0), 28)), grille, msg,
      h("div.ligne", { style: { gap: "10px", justifyContent: "center" } }, ...btns)), 420);
    o.classList.add("fiche-joueur", "voile-resume"); o.fermer = fermerFiche; o.montrer(); ficheOuverte = o;   // fermer : aussi par le retour du téléphone
    o.addEventListener("click", ev => { if (ev.target === o) fermerFiche(); });
  }
  Remomy.ficheJoueur = ficheJoueur;

  /* Classement de la semaine : dessiné tout de suite depuis la copie gardée sur l'appareil (comme SMOUT : il ne disparaît plus puis ne réapparaît plus
     au chargement), puis remplacé seulement si les données en ligne ont changé. Copie par jour : pas d'ancienne semaine affichée. La copie retient aussi
     qui est connecté : ma ligne est surlignée avant même que la connexion soit prête. Première visite sans réseau : « Hors ligne », comme SMOUT. */
  let classementOuvert = null, masqueDepuis = 0;
  const majClassement = () => { if (classementOuvert && classementOuvert.isConnected) classementOuvert.maj(); };
  document.addEventListener("visibilitychange", () => {   // retour sur le jeu : nouveau jour → accueil refait ; sinon, après plus de 15 s, classement remis à jour (comme SMOUT 11.15)
    if (document.hidden) { masqueDepuis = Date.now(); return; }
    if (!suivreLeJour() && masqueDepuis && Date.now() - masqueDepuis > 15000 && !document.querySelector(".voile:not(.cache)")) majClassement();
  });
  addEventListener("online", () => envoyerResultats().then(majClassement));
  function classementJour(d) {
    jourAffiche = d;
    const cle = "remomy_cl_" + d, boite = h("div.cl-boite"); let copie = null, affiche = "";
    try { copie = JSON.parse(localStorage.getItem(cle) || "null"); } catch (e) {}
    try { Object.keys(localStorage).filter(k => k.startsWith("remomy_cl_") && k !== cle).forEach(k => localStorage.removeItem(k)); } catch (e) {}
    const montrer = donnees => {   // donnees : null = hors ligne. Rien ne bouge si rien n'a changé
      const uid = Socle.FB.uid || (Socle.Compte.email() && donnees && donnees.uid) || "", vu = JSON.stringify([donnees, uid]); if (vu === affiche) return; affiche = vu;
      const e = dessinerClassement(d, donnees, uid), ajuster = () => e.ajuster && e.ajuster(); boite.replaceChildren(e);
      [30, 120, 300].forEach(t => setTimeout(ajuster, t)); requestAnimationFrame(ajuster);   // cadre de 5 lignes dès que la page est posée
    };
    if (copie && copie.jours) montrer(copie);
    boite.maj = async () => {
      const donnees = await lireClassement(d).catch(() => null); if (!donnees) { if (!affiche) montrer(null); return; }
      donnees.uid = Socle.FB.uid; try { localStorage.setItem(cle, JSON.stringify(donnees)); } catch (e) {}
      montrer(donnees);
    };
    classementOuvert = boite; boite.maj();
    if (cfg.lire().jour_attente) envoyerResultats().then(ok => ok && boite.isConnected && boite.maj());
    return boite;
  }
  async function lireClassement(d) {
    const semaine = Socle.Jour.semaine(d).filter(x => x <= d), jours = {}, prevJours = {};
    const prevSem = Socle.Jour.semaine(Socle.Jour.decaler(semaine[0], -7));
    let echec = false;
    const lire = async (chemin, dest, cle) => { const r = await Socle.FB.req("GET", chemin); if (!r.ok) echec = true; else if (r.data) dest[cle] = r.data; };
    const series = {}, podiums = {};
    await Promise.all([...semaine.map(x => lire(`/remomy/jour/${x}`, jours, x)), ...prevSem.map(x => lire(`/remomy/jour/${x}`, prevJours, x)),
      lire("/remomy/series", series, "v"), lire("/remomy/podiums", podiums, "v")]);
    if (echec) return null;   // hors ligne : on garde ce qui est affiché
    const pod = Remomy.podiumSemaine(Remomy.classementSemaine(prevJours, prevSem, prevSem[6]));
    if (pod && Socle.Compte.email() && !(podiums.v || {})[prevSem[0]]) { Socle.FB.ok("PUT", `/remomy/podiums/${prevSem[0]}`, pod); (podiums.v = podiums.v || {})[prevSem[0]] = pod; }
    return { jours, prevJours, series: series.v || {}, podiums: podiums.v || {} };
  }
  function dessinerClassement(d, donnees, uid) {   // uid : le joueur (sa ligne est surlignée) ; donnees null : hors ligne
    const cadre = { titre: "Classement de la semaine", colonnes: ["Sem. dernière", "Jours", "Erreurs moy.", "Temps moy."] };
    if (!donnees) return Socle.classement({ ...cadre, lignes: [], vide: "Hors ligne" });
    const { jours, prevJours, series, podiums } = donnees;
    const semaine = Socle.Jour.semaine(d).filter(x => x <= d), hier = Socle.Jour.decaler(d, -1);
    const prevSem = Socle.Jour.semaine(Socle.Jour.decaler(semaine[0], -7));
    const l = Remomy.classementSemaine(jours, semaine, d), prev = Remomy.classementSemaine(prevJours, prevSem, prevSem[6]).filter(x => x.jours);   // semaine dernière : ceux qui ont terminé au moins un jour
    const coupes = Remomy.coupes(podiums), rangPrec = Object.fromEntries(prev.map(x => [x.uid, x.rang]));
    const MED = ["🥇", "🥈", "🥉"], ordinal = r => (r === 1 ? "1er" : r + "e");
    const aujourdhui = a => a ? (a.a ? "abandonné" : `${a.e} erreur${a.e > 1 ? "s" : ""}`) : "pas joué";
    const moy = x => x.jours ? String(Math.round(x.erreursMoy * 10) / 10).replace(".", ",") : "–";
    const serieDe = x => Remomy.serieEnCours(series[x.uid], d, hier);
    const moi = prev.find(x => x.uid === uid);
    return Socle.classement({ ...cadre, vide: "Personne n'a encore joué cette semaine.",
      note: Socle.Compte.email() ? "" : "Crée un compte pour apparaître dans le classement.",
      precedent: prev.length ? { titre: "Semaine dernière", podium: prev.slice(0, 3).map((x, k) => `${MED[k]} ${Socle.capitaliser(x.pseudo || "?")}`), moi: moi ? ordinal(moi.rang) : null } : null,
      lignes: l.map(x => { const r = rangPrec[x.uid], s = serieDe(x), c = coupes[x.uid] || 0;
        return { rang: x.rang, pseudo: x.pseudo || "?", moi: x.uid === uid, ouvrir: () => ficheJoueur(x.uid), det: `Aujourd'hui : ${aujourdhui(x.aujourdhui)}`, detTon: x.aujourdhui ? (x.aujourdhui.a ? "rate" : x.aujourdhui.e === 0 ? "ok" : undefined) : undefined,
          badges: [{ classe: "flamme" + (s ? "" : ".zero"), texte: s ? "🔥 " + s : "0", titre: "Jours de suite" }, ...(c ? [{ classe: "coupe", texte: "🏆 " + c, titre: "Semaines gagnées" }] : [])],
          cellules: [{ texte: r ? ordinal(r) : "–", medaille: r && r <= 3 ? MED[r - 1] : undefined, brut: true },
            { texte: String(x.jours), ton: "serie" }, { texte: moy(x), ton: !x.jours ? "pas" : x.erreursMoy <= 1.5 ? "ok" : x.erreursMoy <= 3 ? "moyen" : "rate" }, { texte: x.jours ? mmss(Math.round(x.tempsMoyen)) : "–", ton: "temps" }] }; }) });
  }

  /* ---- paramètres : mode (Duo / Trio / Quatro), grille, animation de début */
  function parametres() {
    const c = Remomy.config(), liste = Remomy.GRILLES[c.n].map(([a, b]) => `${a}×${b}`);
    const reglerN = v => { cfg.maj({ n: v }); parametres(); };
    const reglerGrille = txt => { const [a, b] = txt.split("×").map(Number); Remomy.retenirGrille(c.n, [a, b]); };
    ecran(entete("", menuSolo), h("div.rg.page-parametres", {}, h("div.rg-titre", {}, "Paramètres"),
      ...groupeReglages("Partie",
        ligneReglage("regle", "Mode", segments(Object.values(NOMS_N), NOMS_N[c.n], nom => reglerN(+Object.keys(NOMS_N).find(k => NOMS_N[k] === nom))), { dessous: true }),
        ligneReglage("lignes", "Grille", segments(liste, `${c.grille[0]}×${c.grille[1]}`, reglerGrille), { dessous: true })),
      ...groupeReglages("Début de partie",
        ligneReglage("rafraichir", "Animation de début", interrupteur(c.animation, v => cfg.maj({ animation: v }))))));
    noterPage("parametres");
  }
  Socle.nommerEcran(parametres, "Paramètres");

  /* ---- partie */
  function lancerPartie() {
    const c = Remomy.config();
    document.body.removeAttribute("data-fin");
    Remomy.ecranPartie({ n: c.n, colonnes: c.grille[0], lignes: c.grille[1], animation: c.animation,
      surTermine: r => { document.body.setAttribute("data-fin", JSON.stringify(r)); Remomy.enregistrerPartie(r); }, surFin: resultats,
      surQuitter: menuSolo });
    noterPage("menuSolo");
  }

  /* ---- résultats */
  function resultats(r) {
    ecran(entete("", menuSolo), h("div.centre", { style: { flex: 1, justifyContent: "safe center", padding: "0 16px 40px", textAlign: "center" } },
      h("div.t2", { style: { fontSize: "17px" } }, libelle(r.n, r.colonnes, r.lignes)),
      h("div.titre", { style: { fontSize: "min(52px, 10vw)", margin: "6px 0" } }, "Bravo !"),
      h("div.stats", { style: { margin: "22px 0 10px", gap: "min(68px, 7.5vw)" } }, stat("Temps", temps(r.tempsMs)), stat("Tentatives", r.tentatives), stat("Erreurs", r.erreurs)),
      h("div.stats", { style: { margin: "0 0 26px", gap: "min(68px, 7.5vw)" } }, stat("Mauvaise mémoire", r.erreursMemoire, 22), stat("Coups de chance", r.chance || 0, 22), stat("Meilleure série", r.meilleureSerie, 22)),
      h("div.ligne", { style: { gap: "16px", flexWrap: "wrap", justifyContent: "center" } },
        bouton("Rejouer", lancerPartie, { largeur: 210, grand: true }), bouton("Retour", menuSolo, { largeur: 230, grand: true, variante: "discret" }))));
    noterPage("menuSolo");
  }

  /* ---- résumé d'une partie de l'historique (même présentation que resumePartie de SMOUT : titre, chiffres, Fermer) */
  function resumePartie(p) {
    const largeur = Math.min(460, window.innerWidth - 24), d = new Date(p.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    const ligneStats = (...l) => h("div.stats", { style: { gap: "18px", flexWrap: "nowrap", justifyContent: "center" } }, ...l);
    const corps = [h("div.caps", {}, `${p.mode === "multi" ? "Multijoueur" : libelle(p.n, p.colonnes, p.lignes)} · ${d}`)];
    if (p.mode === "multi") corps.push(h("div.titre", { style: { fontSize: "26px" } }, p.joueurs > 1 ? `${p.rang === 1 ? "1er" : p.rang + "ème"} sur ${p.joueurs}` : "Partie seul"),
      ligneStats(stat("Points", p.points, 22), stat("Séries de la partie", p.series, 22)));
    else corps.push(h("div.titre", { style: { fontSize: "26px" } }, `${p.seriesTrouvees || ""} séries trouvées`.trim()),
      ligneStats(stat("Temps", temps(p.tempsMs), 22), stat("Tentatives", p.tentatives, 22)),
      ligneStats(stat("Erreurs", p.erreurs, 22), p.v >= 2 ? stat("Mauvaise mémoire", p.erreursMemoire, 22) : null),
      p.v >= 2 ? ligneStats(stat("Coups de chance", p.chance, 22), stat("Meilleure série", p.meilleureSerie, 22)) : h("div.t2", {}, "Détail de mémoire non enregistré (partie jouée avant la 1.15)"),);
    let o; corps.push(bouton("Fermer", () => o.remove(), { variante: "discret", largeur: 140 }));
    o = superposition(h("div.resume-partie", {}, ...corps.filter(Boolean)), largeur); o.classList.add("voile-resume"); o.onclick = e => { if (e.target === o) o.remove(); }; o.montrer();
  }

  /* ---- statistiques (page commune du socle ; les chiffres sont ceux de RÉMOMY) */
  // trous de mémoire pour 100 tentatives, une valeur par partie solo (règle v2 uniquement, toutes tailles confondues)
  const evolution = solo => solo.filter(p => p.v >= 2 && p.tentatives > 0).map(p => ({ t: new Date(p.date).getTime(), v: 100 * p.erreursMemoire / p.tentatives }));
  function statistiques() {
    const { parties } = Remomy.lireStats(), n = x => Socle.Stats.nombre(x), pl = (k, un, plus) => `${n(k)} ${k > 1 ? plus : un}`;
    const solo = parties.filter(p => p.mode !== "multi"), multi = parties.filter(p => p.mode === "multi"), groupes = new Map();
    for (const p of solo) { const k = libelle(p.n, p.colonnes, p.lignes); if (!groupes.has(k)) groupes.set(k, []); groupes.get(k).push(p); }
    const moy = (l, f) => Math.round(l.reduce((a, p) => a + (+f(p) || 0), 0) / l.length * 10) / 10;
    const ratio = l => { const t = l.reduce((a, p) => a + (+p.tentatives || 0), 0); return t ? Math.round(100 * l.reduce((a, p) => a + (+p.erreurs || 0), 0) / t) : 0; };
    const classees = multi.filter(p => p.joueurs > 1);
    // Mémoire du jour : jours terminés (tous) ; erreurs et temps : ceux dont on a le détail
    const termines = faits(), jourTous = Object.entries(Remomy.lireHist(cfg.lire())), jourFaits = jourTous.filter(([, r]) => !r[2]), jourAbandons = jourTous.length - jourFaits.length;
    const jours = k => `${n(k)} jour${k > 1 ? "s" : ""}`;
    const date = p => new Date(p.date).toLocaleDateString("fr-FR");
    Socle.Stats.page({ retour: Socle.accueil, nomRetour: "Accueil",
      groupes: [
        { titre: "Total", lignes: [{ nom: "Parties jouées", valeur: n(parties.length + termines.length), desc: `Solo ${n(solo.length)} · Multijoueur ${n(multi.length)} · Mémoire du jour ${n(termines.length)}` }] },
        termines.length || jourAbandons ? { titre: "Mémoire du jour", lignes: [
          { icone: "calendrier", nom: "Parties", valeur: n(termines.length), desc: jourAbandons ? `${n(jourAbandons)} abandonnée${jourAbandons > 1 ? "s" : ""}` : undefined },
          { icone: "couronne", nom: "Meilleure série", valeur: jours(Remomy.meilleureSerieJours(termines)), desc: "Jours de suite sans en manquer un" },
          { nom: "Série en cours", valeur: jours(serieJour(jourAuj())) },
          { nom: "Erreurs en moyenne", valeur: jourFaits.length ? String(moy(jourFaits, ([, r]) => r[0])).replace(".", ",") : "–" },
          { icone: "couronne", nom: "Jours sans erreur", valeur: n(jourFaits.filter(([, r]) => r[0] === 0).length) },
          { icone: "couronne", nom: "Meilleur temps", valeur: jourFaits.length ? temps(Math.min(...jourFaits.map(([, r]) => r[1])) * 1000) : "–" },
          { nom: "Temps moyen", valeur: jourFaits.length ? temps(moy(jourFaits, ([, r]) => r[1]) * 1000) : "–" }] } : null,
        ...[...groupes].map(([titre, l]) => ({ titre: `Solo · ${titre}`, lignes: [
          { icone: "calendrier", nom: "Parties", valeur: n(l.length) },
          { icone: "couronne", nom: "Meilleur temps", valeur: temps(Math.min(...l.map(p => p.tempsMs || 0))) },
          { nom: "Temps moyen", valeur: temps(moy(l, p => p.tempsMs)) },
          { nom: "Tentatives en moyenne", valeur: moy(l, p => p.tentatives) },
          { nom: "Ratio d'erreurs", valeur: `${ratio(l)} %` },
          ...(l.some(p => p.v >= 2) ? (() => { const m = l.filter(p => p.v >= 2); return [
            { nom: "Mauvaise mémoire par partie", valeur: moy(m, p => p.erreursMemoire) },
            { nom: "Coups de chance par partie", valeur: moy(m, p => p.chance) },
            { icone: "couronne", nom: "Meilleure série", valeur: Math.max(...l.map(p => +p.meilleureSerie || 0)) }]; })() : [])] })),
        multi.length ? { titre: "Multijoueur", lignes: [
          { icone: "calendrier", nom: "Parties", valeur: n(multi.length) },
          { icone: "couronne", nom: "Victoires", valeur: n(classees.filter(p => p.rang === 1).length) },
          { nom: "Podiums", valeur: n(classees.filter(p => p.rang <= 3).length) }] } : null].filter(Boolean),
      graphique: { titre: "Évolution de la mémoire", points: evolution(solo), plage: "30 j", unite: "mauvaise mémoire pour 100 tentatives (plus c'est bas, mieux c'est)", format: v => `${Math.round(v)} %`,
        vide: "Joue au moins deux parties solo pour voir ton évolution." },
      historique: { titre: "10 dernières parties", vide: "Aucune partie pour le moment.", lignes: parties.slice(0, 10).map(p => p.mode === "multi"
        ? { nom: "Multijoueur", desc: date(p), valeur: `${p.rang === 1 ? "1er" : p.rang + "ème"} · ${pl(p.points, "pt", "pts")}`, onclick: () => resumePartie(p) }
        : { nom: libelle(p.n, p.colonnes, p.lignes), desc: date(p), valeur: `${temps(p.tempsMs)} · ${p.tentatives} tent.`, onclick: () => resumePartie(p) }) } });
    noterPage("statistiques");
  }
  Socle.nommerEcran(statistiques, "Statistiques");

  /* ---- mise à jour : une version plus récente est en ligne → proposer de la charger (jamais en pleine partie) */
  const plusRecente = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  let derniere = null, proposee = false;
  async function verifierVersion() {
    try { const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return; const v = (await r.json()).version; if (v && plusRecente(v, VERSION)) { derniere = v; proposer(); } } catch (e) {}
  }
  async function proposer() {
    if (!derniere || proposee || window.majEnAttente || !Socle.enAccueil || document.querySelector(".voile:not(.cache)")) return;
    proposee = true;
    const oui = await dialogue("Mise à jour", `La version ${derniere} est disponible (tu as la ${VERSION}).`, [["Plus tard", false, "discret"], ["Mettre à jour", true]]);
    sessionStorage.setItem("remomy_recharge", "1");   // « Plus tard » : pas de rechargement automatique pendant cette visite non plus
    if (oui) location.replace(location.pathname + "?maj=" + Date.now());   // rien à effacer : page et fichiers de la nouvelle version viennent du site (voir sw.js, construire_site.py)
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) verifierVersion(); });

  /* ---- démarrage */
  // aperçu d'un thème (écran Thèmes) : chrono, grille de cartes (deux paires retournées) et bouton
  function apercuTheme(ctx, p, l) {
    const f = getComputedStyle(document.body);
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = p.texte2; ctx.font = `600 11px ${f.getPropertyValue("--f-texte")}`; ctx.fillText("TEMPS", l / 2, 32);
    ctx.font = `700 28px ${f.getPropertyValue("--f-chiffres")}`; ctx.fillStyle = p.texte; ctx.fillText("01:42", l / 2, 66);
    const t = 52, e = 8, x0 = (l - (4 * t + 3 * e)) / 2, faces = { 0: p.bien, 5: p.bien, 2: p.mal, 11: p.mal };
    for (let i = 0; i < 12; i++) { const x = x0 + (i % 4) * (t + e), y = 92 + Math.floor(i / 4) * (t + e);
      ctx.fillStyle = faces[i] || p.tuile; ctx.beginPath(); ctx.roundRect(x, y, t, t, 8); ctx.fill(); }
    ctx.fillStyle = p.accent; ctx.beginPath(); ctx.roundRect(22, 282, l - 44, 38, 10); ctx.fill();
    ctx.fillStyle = p.sur_accent; ctx.font = `600 14px ${f.getPropertyValue("--f-texte")}`; ctx.textBaseline = "middle"; ctx.fillText("Bouton principal", l / 2, 301);
  }
  /* Page à retrouver après un rechargement (F5, tirer vers le bas sur téléphone), comme SMOUT 11.18 : à la sortie on note où l'on était (sessionStorage :
     survit au rechargement, pas à la fermeture de l'onglet) ; au démarrage on y retourne si c'était il y a moins de 5 minutes, sans passer par l'accueil.
     La Mémoire du jour reprend sa partie gardée ; un salon est rejoint par « Reprendre ». La page est notée par noterPage. */
  addEventListener("pagehide", () => { try {
    const M = Socle.Salons, e = document.querySelector("#app > .page"), p = M && M.lobby && !M.spectateur ? "multi" : (e && e.dataset.ecran) || null;
    sessionStorage.setItem("remomy_page", JSON.stringify({ p, t: Date.now() })); } catch (e) {} });
  function restaurerPage() {
    let x = null; try { x = JSON.parse(sessionStorage.getItem("remomy_page") || "null"); sessionStorage.removeItem("remomy_page"); } catch (e) {}
    if (!x || !x.p || Date.now() - x.t > 300000 || (/[?&]test=/.test(location.search) && !/[?&]restaurer=1/.test(location.search))) return;
    const pages = { menuSolo, parametres, statistiques, reglages: Socle.reglages, themes: () => Socle.themes(), jour: lancerJour,
      multi: () => { Socle.Salons.accueil(); setTimeout(() => { const b = document.querySelector(".reprise button"); if (b) b.click(); }, 600); } };
    try { if (pages[x.p]) pages[x.p](); } catch (e) {}
  }
  Remomy.demarrer = function () {
    const q = new URLSearchParams(location.search), direct = q.get("test") === "1" && q.has("c");
    Socle.demarrer({ id: "remomy", nom: "RÉMOMY", version: VERSION, logo, slogan: "Retrouvez les paires.", lettresTheme: ["R", "É", "M", "O", "Y"], apercuTheme, synchro: ["remomy_stats"],
      // deux appareils du même compte : le socle réunit les réglages et les parties, logique.js les jours joués ; un autre joueur sur cet appareil ne garde rien du précédent
      reunir: true, fusionner: (local, compte, infos) => { const o = infos.defaut(); return infos.autreJoueur ? o : { ...o, ...Remomy.reunirJours(local, compte, o) }; },
      entrees: [{ titre: "Solo", sousTitre: "Seul face à ta mémoire", action: menuSolo, classe: ".solo" },
        { titre: "Multijoueur", sousTitre: "Salons publics ou entre amis", action: () => Socle.Salons.accueil(), classe: ".multi" },
        { titre: "Mémoire du jour", sousTitre: sousTitreJour, action: lancerJour, classe: ".mdj" }],
      statistiques, multi: Remomy.multi, amis: { ouvrir: uid => ficheJoueur(uid) }, accueilBas: () => { setTimeout(proposer, 300); return classementJour(jourAuj()); }, serie: () => serieJour(jourAuj()),   // classement de la semaine sous les cartes, comme SMOUT
      notifications: { rappel: { nom: "Mémoire du jour", alerte: "la Mémoire du jour" }, ouvrir: page => { if (page === "jour") lancerJour(); } } });
    // accès direct aux tests : ?test=1&c=3&l=4&n=2&anim=0 lance tout de suite une partie
    if (!direct) restaurerPage();   // tout de suite après l'accueil, dans le même instant : pas de flash de l'accueil
    if (direct) Remomy.ecranPartie({ n: +(q.get("n") || 2), colonnes: +q.get("c"), lignes: +(q.get("l") || 4), animation: q.get("anim") !== "0",
      surFin: r => document.body.setAttribute("data-fin", JSON.stringify(r)), surQuitter: menuSolo });
    if (!direct) setTimeout(verifierVersion, 1500);
  };
  Remomy.menuSolo = menuSolo; Remomy.parametres = parametres; Remomy.resultats = resultats; Remomy.ecranStats = statistiques; Remomy.lancerPartie = lancerPartie; Remomy.lancerJour = lancerJour;
})();
