/* REMOMY — affichage de la grille : cartes qui se retournent, mélange visuel, chronomètre.
   Remomy.ecranPartie({ n, colonnes, lignes, animation, hasard, surTermine(resultat), surFin(resultat), surQuitter() }) ; surTermine : dès la dernière série trouvée (la page
   peut se fermer pendant l'animation) ; surFin : après l'animation.
   Mémoire du jour : jour = { ordre, rythmeMs, reprise?, avantCoup(etat), demanderAbandon() } : cartes montrées une à une, 2 au plus ; le chrono part au
   premier retournement. etat = { k (étape de mémorisation), coups (cartes retournées, dans l'ordre), ecoule (ms) }. Rien n'est montré avant l'accord du serveur : avantCoup → vrai,
   faux (pas de réseau) ou null (partie arrêtée). L'écran remplit jour.api = { etat() }.
   Multijoueur : cases (tirage commun), partie (celle du joueur en cours), multi : { barre, clic(i), quitter(), pret() } ;
   l'écran remplit multi.api = { partie, afficher(), signaler(suite), remplacer(partie), attendre(f, ms), ms(v) }. */
"use strict";
(function () {
  const { h, ecran, entete, mmss, icone, bouton, ajouterNettoyage } = Socle.dom;
  const APERCU_MS = 1000, ECHEC_MS = 1000, RETOURNEMENT_MS = 300, MELANGE_MS = 1200;
  const ECART = 8, CARTE_MAX = 96;   // taille d'une carte à 100 % (réduite si l'écran est trop petit)
  const cfgJeu = Socle.configJeu("remomy");
  // taille de la grille réglable en jeu (− 100 % +), comme dans SMOUT : de 60 % à 160 %
  Remomy.lireZoom = () => { const z = +cfgJeu.lire().zoom; return z ? Math.max(0.6, Math.min(1.6, z)) : 1; };

  // emplacement de départ (cartes rangées) de chaque carte : la carte i prend une place k où la couleur rangée est la sienne
  function permutationRangee(n, c, l, cases) {
    const rangee = Remomy.ordreRange(n, c, l), libres = new Map();
    rangee.forEach((col, k) => { if (!libres.has(col)) libres.set(col, []); libres.get(col).push(k); });
    return cases.map(col => libres.get(col).shift());
  }

  function ecranPartie({ n, colonnes, lignes, animation, hasard, surTermine, surFin, surQuitter, cases: imposees, partie: imposee, multi, jour }) {
    const params = new URLSearchParams(location.search), test = params.get("test") === "1";
    const rapide = test && params.get("rapide") === "1", k = rapide ? 0.1 : 1;
    const ms = v => Math.round(v * k);
    const rnd = hasard || (test && params.get("graine") ? Remomy.aleatoire(+params.get("graine")) : Math.random);
    const cases = imposees ? [...imposees] : Remomy.tirer(n, colonnes, lignes, rnd);
    let partie = imposee || new Remomy.Partie({ n, colonnes, lignes, cases });
    const depart = permutationRangee(n, colonnes, lignes, cases);
    const total = cases.length;

    let coups = [], base = 0, kMemo = 0;   // Mémoire du jour : cartes retournées dans l'ordre, temps déjà écoulé avant la reprise, dernière étape de mémorisation accordée
    if (jour && jour.reprise) {   // reprise d'une partie quittée : on rejoue les coups déjà faits (la partie est déterministe)
      kMemo = jour.reprise.k || 0; base = jour.reprise.ecoule || 0;
      for (const i of jour.reprise.coups || []) { const r = partie.retourner(i); if (r.action === "rate") partie.recacher(); coups.push(i); }
    }
    let anim = animation, fini = false, t0 = null, tempsMs = 0, minuteurs = [], horloge = null, s = 40, dc = colonnes, dr = lignes, transpose = false;
    const attendre = (f, d) => { const t = setTimeout(f, d); minuteurs.push(t); };

    const elChrono = h("div.jeu-chrono", {}, "00:00");
    const elTent = h("b", {}, "0"), elSeries = h("b", {}, `0/${partie.s.seriesTotal}`), elCarte = h("b", {}, `0 / ${cases.length}`);
    const elStats = h("div.jeu-stats", {}, h("div", {}, jour ? "Erreurs" : "Tentatives", elTent), h("div", {}, "Séries", elSeries));
    const elGrille = h("div.jeu-grille");
    const zone = h("div.jeu-zone", {}, elGrille);
    const boutons = cases.map((col, i) => {
      const couleur = Remomy.COULEURS_CARTES[col];
      const coche = Socle.couleurs.contraste(couleur, "#ffffff", "#14182a");
      const b = h("button.carte", { "data-i": i, "data-etat": "cachee", "aria-label": `Carte ${i + 1}`, onclick: () => cliquer(i) },
        h("div.carte-int", {}, h("div.dos"), h("div.face", { style: { background: couleur, "--coche": coche } })));
      return b;
    });
    elGrille.append(...boutons);

    const elZoom = h("span.t2.zm-pct", { style: { fontSize: "13px", minWidth: "44px", textAlign: "center" } }, `${Math.round(Remomy.lireZoom() * 100)} %`);
    const zoom = d => { const z = Math.round(Math.max(0.6, Math.min(1.6, Remomy.lireZoom() + d)) * 100) / 100; cfgJeu.maj({ zoom: z }); elZoom.textContent = `${Math.round(z * 100)} %`; disposer(); };
    const demanderQuitter = multi ? multi.quitter : jour ? surQuitter : () => fini ? surQuitter() : Socle.quitterAvecConfirmation("La partie en cours sera perdue.", surQuitter);
    const haut = entete("", demanderQuitter, h("div.ligne", {}, icone("moins", () => zoom(-0.1), false, "Réduire"), elZoom, icone("plus", () => zoom(0.1), false, "Agrandir")), multi ? "Quitter" : jour ? "Accueil" : "Solo");
    if (multi && multi.lobby) haut.firstChild.after(multi.lobby);  // bouton « Lobby » de l'hôte, comme SMOUT
    const elMsg = h("div.jeu-msg.cache", {});   // Mémoire du jour et multijoueur, sans réseau
    const signaler = suite => { if (suite) elMsg.textContent = `Pas de connexion : reviens en ligne pour ${suite}.`; elMsg.classList.toggle("cache", !suite); };
    // « Abandonner » : encadré sous la grille, avec confirmation (comme SMOUT) ; quitter par la flèche garde la partie
    const abandon = jour ? h("div.jeu-abandon", {}, bouton("Abandonner", () => jour.demanderAbandon(), { variante: "discret" })) : null;
    const page = ecran(
      haut,
      multi ? multi.barre : h("div.jeu-barre", {}, elChrono, elStats),
      elMsg, zone, abandon);
    page.classList.add("page-jeu"); if (multi) page.classList.add("page-multi");
    Socle.enJeu = true; Socle.quitterJeu = demanderQuitter;   // le retour du téléphone passe par la même confirmation
    if (rapide) page.style.setProperty("--t-ret", ms(RETOURNEMENT_MS) + "ms"); else page.style.setProperty("--t-ret", RETOURNEMENT_MS + "ms");

    // position à l'écran de la place logique p (colonne p%c, ligne p/c), éventuellement transposée
    const place = p => { const x = p % colonnes, y = Math.floor(p / colonnes); return transpose ? [y, x] : [x, y]; };
    const coord = p => { const [x, y] = place(p); return [x * (s + ECART), y * (s + ECART)]; };
    function disposer() {
      const cs = getComputedStyle(zone), larg = zone.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), haut = zone.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      transpose = (larg >= haut) !== (colonnes >= lignes) && colonnes !== lignes;
      dc = transpose ? lignes : colonnes; dr = transpose ? colonnes : lignes;
      const tient = Math.min((larg - ECART * (dc - 1)) / dc, (haut - ECART * (dr - 1)) / dr);
      s = Math.max(16, Math.floor(Math.min(tient, CARTE_MAX) * Remomy.lireZoom()));
      elGrille.style.width = dc * s + (dc - 1) * ECART + "px"; elGrille.style.height = dr * s + (dr - 1) * ECART + "px";
      elGrille.style.setProperty("--s", s + "px");
      boutons.forEach((b, i) => { const [x, y] = coord(i); b.style.left = x + "px"; b.style.top = y + "px"; });
    }
    const ro = new ResizeObserver(disposer); ro.observe(zone); addEventListener("resize", disposer);

    function afficher() {
      boutons.forEach((b, i) => {
        const e = partie.etat(i); b.dataset.etat = e === "trouvee" ? "trouvee" : e === "visible" ? "visible" : "cachee";
        b.classList.toggle("attente", e === "visible");
      });
      elTent.textContent = String(jour ? partie.s.erreurs : partie.s.tentatives); elSeries.textContent = `${partie.s.seriesTrouvees}/${partie.s.seriesTotal}`;
    }
    const ecoule = () => fini ? tempsMs : Math.round(t0 ? performance.now() - t0 : base);
    const majChrono = () => { elChrono.textContent = mmss(Math.floor(ecoule() / 1000)); };
    function demarrerChrono() { t0 = performance.now() - base; horloge = setInterval(majChrono, 250); }
    const etat = () => ({ k: kMemo, coups: [...coups], ecoule: ecoule() });
    // toutes les séries sont trouvées
    function terminer() {
      tempsMs = ecoule(); fini = true; clearInterval(horloge); majChrono();
      const r = { tempsMs, ...partie.stats(), n, colonnes, lignes, animation, v: 2, date: new Date().toISOString(), ...(jour ? { suite: partie.suite.join("") } : {}) };
      if (surTermine) surTermine(r);
      attendre(() => surFin(r), ms(RETOURNEMENT_MS) + 300);
    }

    // Mémoire du jour : les clics se traitent un par un, dans l'ordre (chacun attend l'accord du serveur avant de montrer la carte)
    let chaine = Promise.resolve();
    function cliquer(i) {
      if (multi) { if (!anim) multi.clic(i); return; }
      if (jour) { chaine = chaine.then(() => coup(i)).catch(() => {}); return; }
      coup(i);
    }
    async function coup(i) {
      if (anim || fini) return;
      if (jour) {
        if (partie.bloquee || partie.etat(i) !== "cachee") return;
        // anti-triche : la carte n'est montrée qu'une fois le serveur d'accord (sinon on couperait le réseau pour regarder sans conséquence)
        boutons[i].dataset.etat = "levee";   // pré-levée : la carte se soulève tout de suite, de profil ; sa couleur n'apparaît qu'après l'accord du serveur
        const ok = await jour.avantCoup({ ...etat(), coups: [...coups, i] });
        if (ok === null) return;   // partie arrêtée (reprise sur un autre appareil)
        signaler(ok ? null : "retourner une carte"); if (!ok) { afficher(); return; }
        if (!t0) demarrerChrono();   // le chrono part au premier retournement, après la mémorisation
      }
      const r = partie.retourner(i);
      if (r.action === "ignore") { afficher(); return; }
      if (jour) coups.push(i);
      afficher();
      if (r.action === "rate") attendre(() => { partie.recacher(); afficher(); }, ms(ECHEC_MS));
      if (r.action === "trouve" && r.fin) terminer();
    }

    // mélange visuel : chaque carte glisse de sa place « rangée » vers sa vraie place, avec un petit désordre au milieu
    function melanger() {
      boutons.forEach((b, i) => {
        const [x0, y0] = coord(depart[i]), [x1, y1] = coord(i);
        const dx = x0 - x1, dy = y0 - y1, bx = (hasardVisuel() - .5) * s * 3, by = (hasardVisuel() - .5) * s * 3;
        b.style.transform = "";
        b.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${(dx / 2 + bx).toFixed(1)}px,${(dy / 2 + by).toFixed(1)}px) rotate(${Math.round((hasardVisuel() - .5) * 40)}deg)`, offset: .5 }, { transform: "translate(0,0)" }],
          { duration: ms(MELANGE_MS), easing: "ease-in-out" });
      });
    }
    const hasardVisuel = Math.random;   // le désordre visuel n'a aucun effet sur la partie

    /* Mémoire du jour : les cartes se montrent une à une (2 au plus en même temps, chacune une seule fois), puis on joue. Chaque étape est enregistrée sur le
       serveur avant d'être montrée (demandée pendant la précédente : rien à attendre en temps normal). Sans réseau, la suite attend : sinon il suffirait de
       couper la connexion et de rouvrir la page pour revoir toutes les cartes. */
    async function memoriser() {
      anim = true; disposer();
      const total = jour.ordre.length, rythme = ms(jour.rythmeMs || 1200), pause = d => new Promise(r => attendre(r, d));
      const montrer = vis => boutons.forEach((b, i) => { b.dataset.etat = vis.includes(i) ? "visible" : "cachee"; });
      const accord = async k => { for (;;) { const ok = await jour.avantCoup({ k, coups: [], ecoule: 0 }); if (ok) kMemo = k; if (ok !== false) return ok; signaler("continuer"); await pause(ms(1000)); } };
      elChrono.textContent = "Mémorise"; elStats.replaceChildren(h("div", {}, "Carte", elCarte)); await pause(ms(600));
      for (let k = kMemo; k <= total; k++) {
        montrer(Remomy.visiblesEtape(jour.ordre, k)); elCarte.textContent = `${Math.min(k + 1, total)} / ${total}`;
        let recu = false; const suite = accord(k + 1).then(ok => { recu = true; return ok; });
        await pause(rythme); if (!recu) montrer([]);
        if (!(await suite)) return;
        signaler(null);
      }
      anim = false; jouer();
    }
    // Mémoire du jour, cartes mémorisées : on joue. Partie reprise : le chrono repart aussitôt (sinon on réfléchirait chrono arrêté) ; tout était déjà trouvé : elle se termine
    function jouer() {
      elStats.replaceChildren(h("div", {}, "Erreurs", elTent), h("div", {}, "Séries", elSeries)); afficher(); majChrono();
      if (partie.s.seriesTrouvees === partie.s.seriesTotal) terminer(); else if (coups.length) demarrerChrono();
    }

    function lancer() {
      if (jour && kMemo > jour.ordre.length) { anim = false; disposer(); jouer(); return; }
      if (jour) return memoriser();
      disposer();
      const partir = () => { anim = false; afficher(); if (multi) { if (multi.pret) multi.pret(); } else demarrerChrono(); };
      if (!animation) { partir(); return; }
      // 1. cartes face visible, rangées dans l'ordre
      boutons.forEach((b, i) => { const [x0, y0] = coord(depart[i]), [x1, y1] = coord(i); b.style.transform = `translate(${x0 - x1}px,${y0 - y1}px)`; b.dataset.etat = "visible"; });
      attendre(() => {
        boutons.forEach(b => { b.dataset.etat = "cachee"; });                                   // 2. retournement
        attendre(() => { melanger(); boutons.forEach(b => { b.style.transform = ""; });         // 3. mélange visuel
          attendre(partir, ms(MELANGE_MS)); }, ms(RETOURNEMENT_MS));
      }, ms(APERCU_MS));
    }

    ajouterNettoyage(() => { minuteurs.forEach(clearTimeout); clearInterval(horloge); ro.disconnect(); removeEventListener("resize", disposer); });
    if (test) window.REMOMY_TEST = { cases: [...cases], partie, rapide };
    if (jour) jour.api = { etat };
    if (multi) multi.api = { get partie() { return partie; }, afficher, signaler, attendre, ms, remplacer: p => { partie = p; afficher(); }, get anim() { return anim; } };
    lancer();
  }

  Remomy.ecranPartie = ecranPartie;
  Remomy.APERCU_MS = APERCU_MS; Remomy.ECHEC_MS = ECHEC_MS; Remomy.RETOURNEMENT_MS = RETOURNEMENT_MS; Remomy.MELANGE_MS = MELANGE_MS;
})();
