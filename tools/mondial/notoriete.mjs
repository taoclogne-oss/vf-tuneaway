/* Ajoute à chaque artiste vérifié sa notoriété : un seul caractère (base 36) = log2 du nombre de fans Deezer, arrondi.
   Lit tools/mondial/popularite-cache.json (déjà récolté par popularite.mjs : aucune requête ici) et réécrit la 5e case de src/data/mondial-artistes.ts.
   À relancer après verifier-artistes.mjs puis popularite.mjs :  node tools/mondial/notoriete.mjs */
import {readFileSync, writeFileSync} from "node:fs"; import {fileURLToPath} from "node:url"; import path from "node:path";
const ICI = path.dirname(fileURLToPath(import.meta.url)), F = path.join(ICI, "../../src/data/mondial-artistes.ts"), fans = JSON.parse(readFileSync(path.join(ICI, "popularite-cache.json"), "utf8")).fans;
const src = readFileSync(F, "utf8"), [avant, reste] = src.split("const RAW = `\n"), fin = reste.indexOf("\n`;"), lignes = reste.slice(0, fin).split("\n"); let sans = 0, n = 0;
const niveau = f => Math.round(Math.log2(f + 1)).toString(36);
const neuf = lignes.map(l => { const i = l.indexOf("|"); return l.slice(0, i + 1) + l.slice(i + 1).split(";").map(a => { const c = a.split(","), v = fans[c[1]]; n++; if (v == null) sans++; return [c[0], c[1], c[2] || "", c[3] || "", v == null ? "" : niveau(v)].join(","); }).join(";"); });
writeFileSync(F, avant + "const RAW = `\n" + neuf.join("\n") + reste.slice(fin)); console.log(n + " places, " + sans + " sans mesure");
