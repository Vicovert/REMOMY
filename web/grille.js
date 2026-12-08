/* REMOMY — affichage de la grille : cartes qui se retournent, mélange visuel, chronomètre.
   Remomy.ecranPartie({ n, colonnes, lignes, animation, hasard, surFin(resultat), surQuitter() }) */
"use strict";
(function () {
  const { h, ecran, entete, mmss, ajouterNettoyage } = Socle.dom;
  const APERCU_MS = 1000, ECHEC_MS = 1000, RETOURNEMENT_MS = 300, MELANGE_MS = 1200;
  const ECART = 8;

  // emplacement de départ (cartes rangées) de chaque carte : la carte i prend une place k où la couleur rangée est la sienne
  function permutationRangee(n, c, l, cases) {
    const rangee = Remomy.ordreRange(n, c, l), libres = new Map();
    rangee.forEach((col, k) => { if (!libres.has(col)) libres.set(col, []); libres.get(col).push(k); });
    return cases.map(col => libres.get(col).shift());
  }

  function ecranPartie({ n, colonnes, lignes, animation, hasard, surFin, surQuitter }) {
    const params = new URLSearchParams(location.search), test = params.get("test") === "1";
    const rapide = test && params.get("rapide") === "1", k = rapide ? 0.1 : 1;
    const ms = v => Math.round(v * k);
    const rnd = hasard || (test && params.get("graine") ? Remomy.aleatoire(+params.get("graine")) : Math.random);
    const cases = Remomy.tirer(n, colonnes, lignes, rnd);
    const partie = new Remomy.Partie({ n, colonnes, lignes, cases });
    const depart = permutationRangee(n, colonnes, lignes, cases);
    const total = cases.length;

    let anim = animation, fini = false, t0 = null, tempsMs = 0, minuteurs = [], horloge = null, s = 40, dc = colonnes, dr = lignes, transpose = false;
    const attendre = (f, d) => { const t = setTimeout(f, d); minuteurs.push(t); };

    const elChrono = h("div.jeu-chrono", {}, "00:00");
    const elTent = h("b", {}, "0"), elSeries = h("b", {}, `0/${partie.s.seriesTotal}`);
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

    const demanderQuitter = () => Socle.quitterAvecConfirmation("La partie en cours sera perdue.", surQuitter);
    const page = ecran(
      entete(h("div.jeu-titre", {}, `Par ${n} · ${colonnes}×${lignes}`), demanderQuitter, null, "Menu"),
      h("div.jeu-barre", {}, elChrono, h("div.jeu-stats", {}, h("div", {}, "Tentatives", elTent), h("div", {}, "Séries", elSeries))),
      zone);
    page.classList.add("page-jeu");
    Socle.enJeu = true; Socle.quitterJeu = demanderQuitter;   // le retour du téléphone passe par la même confirmation
    if (rapide) page.style.setProperty("--t-ret", ms(RETOURNEMENT_MS) + "ms"); else page.style.setProperty("--t-ret", RETOURNEMENT_MS + "ms");

    // position à l'écran de la place logique p (colonne p%c, ligne p/c), éventuellement transposée
    const place = p => { const x = p % colonnes, y = Math.floor(p / colonnes); return transpose ? [y, x] : [x, y]; };
    const coord = p => { const [x, y] = place(p); return [x * (s + ECART), y * (s + ECART)]; };
    function disposer() {
      const larg = zone.clientWidth, haut = zone.clientHeight;
      transpose = (larg >= haut) !== (colonnes >= lignes) && colonnes !== lignes;
      dc = transpose ? lignes : colonnes; dr = transpose ? colonnes : lignes;
      s = Math.max(16, Math.floor(Math.min((larg - ECART * (dc - 1)) / dc, (haut - ECART * (dr - 1)) / dr)));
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
      elTent.textContent = String(partie.s.tentatives); elSeries.textContent = `${partie.s.seriesTrouvees}/${partie.s.seriesTotal}`;
    }
    const majChrono = () => { elChrono.textContent = mmss(Math.floor((fini ? tempsMs : t0 ? performance.now() - t0 : 0) / 1000)); };
    function demarrerChrono() { t0 = performance.now(); horloge = setInterval(majChrono, 250); }

    function cliquer(i) {
      if (anim || fini) return;
      const r = partie.retourner(i);
      if (r.action === "ignore") return;
      afficher();
      if (r.action === "rate") attendre(() => { partie.recacher(); afficher(); }, ms(ECHEC_MS));
      if (r.action === "trouve" && r.fin) {
        fini = true; tempsMs = Math.round(performance.now() - t0); clearInterval(horloge); majChrono();
        attendre(() => surFin({ tempsMs, ...partie.stats(), n, colonnes, lignes, animation, date: new Date().toISOString() }), ms(RETOURNEMENT_MS) + 300);
      }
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

    function lancer() {
      disposer();
      if (!animation) { anim = false; afficher(); demarrerChrono(); return; }
      // 1. cartes face visible, rangées dans l'ordre
      boutons.forEach((b, i) => { const [x0, y0] = coord(depart[i]), [x1, y1] = coord(i); b.style.transform = `translate(${x0 - x1}px,${y0 - y1}px)`; b.dataset.etat = "visible"; });
      attendre(() => {
        boutons.forEach(b => { b.dataset.etat = "cachee"; });                                   // 2. retournement
        attendre(() => { melanger(); boutons.forEach(b => { b.style.transform = ""; });         // 3. mélange visuel
          attendre(() => { anim = false; afficher(); demarrerChrono(); }, ms(MELANGE_MS)); }, ms(RETOURNEMENT_MS));
      }, ms(APERCU_MS));
    }

    ajouterNettoyage(() => { minuteurs.forEach(clearTimeout); clearInterval(horloge); ro.disconnect(); removeEventListener("resize", disposer); });
    if (test) window.REMOMY_TEST = { cases: [...cases], partie, rapide };
    lancer();
  }

  Remomy.ecranPartie = ecranPartie;
  Remomy.APERCU_MS = APERCU_MS; Remomy.ECHEC_MS = ECHEC_MS; Remomy.RETOURNEMENT_MS = RETOURNEMENT_MS; Remomy.MELANGE_MS = MELANGE_MS;
})();
