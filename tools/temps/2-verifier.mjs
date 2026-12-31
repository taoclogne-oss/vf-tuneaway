/* =====================================================================
   REMONTER LE TEMPS, étape 2 : chaque chanson de annees.txt est retrouvée chez Apple, puis son année est contrôlée.
   Bonne si Apple (la plus ancienne version vue), Wikidata ou MusicBrainz donne la même année, à un an près ; sinon elle est signalée et n'entre pas dans l'appli.
   node tools/temps/2-verifier.mjs   → tools/temps/verifiees.json   (une année confirmée à la main : ligne « ok année|artiste|titre » dans relues.txt)
   ===================================================================== */
import {existsSync, readFileSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {bare, findSongs, knownArtists, sameWho, ukey} from "../apple/morceaux.mjs";
const at = p => fileURLToPath(new URL(p, import.meta.url)), wait = ms => new Promise(r => setTimeout(r, ms));
export const YEARS = readFileSync(at("annees.txt"), "utf8").split("\n").filter(l => /^\d{4}/.test(l)).map(l => { const [y, r] = l.split(" | "); return {y: +y, songs: r.split(" ; ").map(s => { const m = /^([A-Z]{2}) (.+?) – (.+)$/.exec(s.trim()); if (!m) throw new Error("ligne illisible : " + s); return {cc: m[1], a: m[2], t: m[3], y: +y}; })}; });
const key = x => ukey(x.a) + "|" + ukey(x.t), all = YEARS.flatMap(y => y.songs), got = await findSongs(all, {known: knownArtists()});
const wd = JSON.parse(readFileSync(at("chansons-brutes.json"), "utf8")), MB = existsSync(at("mb.json")) ? JSON.parse(readFileSync(at("mb.json"), "utf8")) : {}, said = existsSync(at("relues.txt")) ? new Set(readFileSync(at("relues.txt"), "utf8").split("\n").filter(l => l.startsWith("ok ")).map(l => { const [y, a, t] = l.slice(3).split("|"); return y + key({a, t}); })) : new Set();
const inWiki = x => [x.y - 1, x.y, x.y + 1].some(y => (wd[y] || []).some(w => bare(w.t) === bare(x.t) && Object.values(w.p).some(p => sameWho(p.n, x.a))));
async function musicBrainz(x) {
  const k = key(x); if (MB[k] !== undefined) return MB[k]; const q = s => s.replace(/["\\]/g, " ").replace(/\s*[([].*?[)\]]/g, "").trim() || s;
  for (let n = 0; n < 4; n++) try {
    await wait(1100); const r = await fetch(`https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(`recording:"${q(x.t)}" AND artist:"${q(x.a.split(/ & | feat/)[0])}"`)}&fmt=json&limit=40`, {headers: {"User-Agent": "music-discovery-data-build/1.0 ( one-off )"}}); if (!r.ok) { await wait(3000); continue; }
    const y = (await r.json()).recordings.filter(m => m["first-release-date"] && bare(m.title) === bare(x.t)).map(m => +m["first-release-date"].slice(0, 4)).filter(Boolean); MB[k] = y.length ? Math.min(...y) : 0; writeFileSync(at("mb.json"), JSON.stringify(MB)); return MB[k];
  } catch (e) { await wait(3000); }
  return 0;
}
const out = [], bad = []; let gone = 0, i = 0;
for (const x of all) {
  const r = got.get(key(x)); if (!r) { gone++; bad.push(`${x.y} ${x.cc} ${x.a} – ${x.t} : introuvable`); continue; }
  const apple = r[8] || r[2]; let why = Math.abs(apple - x.y) <= 1 ? "apple" : inWiki(x) ? "wikidata" : said.has(x.y + key(x)) ? "relue" : "";
  if (!why) { const m = await musicBrainz(x); if (++i % 40 === 0) console.log("MusicBrainz", i); if (m && Math.abs(m - x.y) <= 1) why = "musicbrainz"; else bad.push(`${x.y} ${x.cc} ${x.a} – ${x.t} : Apple ${apple}, MusicBrainz ${m || "?"}`); }
  if (why) out.push({...x, r, why});
}
writeFileSync(at("verifiees.json"), "[\n" + out.map(x => JSON.stringify(x)).join(",\n") + "\n]\n"); writeFileSync(at("a-relire.txt"), bad.join("\n") + "\n");
const n = {}; out.forEach(x => { n[x.why] = (n[x.why] || 0) + 1; }); console.log("chansons", all.length, "gardées", out.length, n, "introuvables", gone, "à relire", bad.length - gone); console.log(YEARS.map(y => y.y + ":" + out.filter(x => x.y === y.y).length).join(" "));
