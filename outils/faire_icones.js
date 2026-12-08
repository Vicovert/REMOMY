// Dessine les icônes de l'appli (SVG → PNG avec Chrome sans écran) : node outils/faire_icones.js <A|B|C> <dossier de sortie>
// Sans argument d'option : écrit un aperçu des trois propositions dans <dossier>/apercu-icones.png.
const puppeteer = require("../tests/node_modules/puppeteer-core");
const fs = require("fs"), path = require("path");
const FOND = "#0B1226", TUILE = "#1B2A55", BORDURE = "#2F3D72", ROSE = "#CC79A7", VERT = "#AAFF66", BLEU = "#33BBEE", ENCRE = "#14182A";
const police = "data:font/ttf;base64," + fs.readFileSync(path.resolve(__dirname, "../../socle_jeux/polices/Titre.ttf")).toString("base64");
const coche = (cx, cy, s, c = ENCRE) => `<path d="M${cx - s * .5} ${cy} l${s * .36} ${s * .38} l${s * .64} ${-s * .78}" fill="none" stroke="${c}" stroke-width="${s * .22}" stroke-linecap="round" stroke-linejoin="round"/>`;
const carte = (x, y, t, f, extra = "") => `<rect x="${x}" y="${y}" width="${t}" height="${t}" rx="${t * .18}" fill="${f}" ${extra}/>`;
const dos = (x, y, t) => carte(x, y, t, TUILE, `stroke="${BORDURE}" stroke-width="5"`) + `<circle cx="${x + t / 2}" cy="${y + t / 2}" r="${t * .16}" fill="#A9B6DA" opacity=".35"/>`;
// m = marge de sécurité (icône « maskable » : tout le dessin reste dans le cercle central)
const OPTIONS = {
  A: m => { const t = 170 * m, g = 26 * m, o = 256 - t - g / 2; return dos(o, o, t) + carte(o + t + g, o, t, VERT) + coche(o + t + g + t / 2, o + t / 2, t * .5) + carte(o, o + t + g, t, VERT) + coche(o + t / 2, o + t + g + t / 2, t * .5) + dos(o + t + g, o + t + g, t); },
  B: m => { const t = 270 * m; return `<g transform="rotate(-9 256 256)">${carte(256 - t / 2 - 40 * m, 256 - t / 2 + 14 * m, t, BLEU)}</g>` + `<g transform="rotate(7 256 256)">${carte(256 - t / 2 + 40 * m, 256 - t / 2 - 8 * m, t, VERT)}</g>` + carte(256 - t / 2, 256 - t / 2, t, ROSE) + `<text x="256" y="${256 + t * .22}" font-family="Titre" font-weight="700" font-size="${t * .66}" text-anchor="middle" fill="${ENCRE}">R</text>`; },
  C: m => { const t = 150 * m, g = 20 * m, w = 3 * t + 2 * g, o = 256 - w / 2; return carte(o, 256 - t / 2, t, ROSE) + carte(o + t + g, 256 - t / 2, t, ROSE) + dos(o + 2 * (t + g), 256 - t / 2, t) + coche(o + t / 2, 256, t * .5) + coche(o + t + g + t / 2, 256, t * .5); },
};
const svg = (opt, { m = 1, rond = 0, fond = true } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><style>@font-face{font-family:Titre;src:url("${police}")}</style>${fond ? `<rect width="512" height="512" rx="${rond}" fill="${FOND}"/>` : ""}${OPTIONS[opt](m)}</svg>`;
async function png(b, contenu, taille, sortie) {
  const p = await b.newPage(); await p.setViewport({ width: taille, height: taille });
  await p.setContent(`<html><body style="margin:0;background:transparent">${contenu.replace('width="512" height="512"', `width="${taille}" height="${taille}"`)}</body></html>`, { waitUntil: "networkidle0" });
  await new Promise(r => setTimeout(r, 300)); await p.screenshot({ path: sortie, omitBackground: true }); await p.close();
}
(async () => {
  const [opt, sortie] = process.argv.slice(2), b = await puppeteer.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--allow-file-access-from-files"] });
  if (!"ABC".includes(opt || "?")) {   // aperçu des 3 propositions
    const dossier = process.argv[3] || opt; const p = await b.newPage(); await p.setViewport({ width: 1700, height: 460 });
    const bloc = o => `<div style="text-align:center;color:#EAF0FF;font:600 22px sans-serif">Option ${o}<div style="display:flex;gap:18px;align-items:center;margin-top:12px"><div style="width:300px">${svg(o, { rond: 112 })}</div><div style="width:120px;border-radius:26px;overflow:hidden">${svg(o)}</div><div style="width:64px;border-radius:14px;overflow:hidden">${svg(o)}</div></div></div>`;
    await p.setContent(`<html><style>svg{width:100%;height:auto;display:block}</style><body style="margin:0;background:#2a2f45;display:flex;gap:40px;padding:30px;height:400px">${["A", "B", "C"].map(bloc).join("")}</body></html>`, { waitUntil: "networkidle0" });
    await new Promise(r => setTimeout(r, 400)); await p.screenshot({ path: path.join(dossier, "apercu-icones.png") });
  } else {
    fs.mkdirSync(sortie, { recursive: true });
    await png(b, svg(opt), 192, path.join(sortie, "icone-192.png")); await png(b, svg(opt), 512, path.join(sortie, "icone-512.png"));
    await png(b, svg(opt, { m: .72 }), 512, path.join(sortie, "icone-maskable-512.png")); await png(b, svg(opt), 180, path.join(sortie, "apple-touch-icon.png"));
  }
  await b.close();
})();
