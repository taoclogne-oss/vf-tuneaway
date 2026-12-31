import {describe, expect, it} from "vitest";
import {allMixes, base, baseFor, BASES, crateOf, lucky, mixHash, mixName, mixOf, pairKey, partners, readMix, recipe, songsOf} from "../src/features/melange/mixes";
import {setLang} from "../src/i18n/i18n";
import {WORLD} from "../src/data/mondial";
import {info} from "../src/features/genres/info";

describe("Mélangeur : les données", () => {
  it("chaque mélange a au moins quatre morceaux, un disque ne s'y répète pas, et tout est prêt à jouer", () => {
    expect(allMixes().length).toBeGreaterThan(100);
    for (const m of allMixes()) {
      const S = songsOf(m), k = m.a + "+" + m.b; expect([k, S.length >= 4 && S.length === m.lines.length]).toEqual([k, true]); expect([k, new Set(S.map(x => x.id)).size]).toEqual([k, S.length]);
      for (const al of S) { expect([k, al.hit, !!al.hit && !!al.a && !!al.t && /^\d+$/.test(String(al.appleId)) && /^https:\/\/is\d+-ssl\.mzstatic\.com\//.test(al.cover || "")]).toEqual([k, al.hit, true]); }
      if (m.genre) expect([k, !!info(m.genre)]).toEqual([k, true]);
    }
  });
  it("l'année est celle de la chanson : ni la date d'une compilation, ni une démo, et rien quand on n'est pas sûr", () => {
    const S = allMixes().flatMap(songsOf), year = (who: string, what: RegExp) => { const al = S.find(x => x.a.includes(who) && what.test(x.hit || "")); expect([who, !!al]).toEqual([who, true]); return al!.year || 0; };
    /* Apple date « Toxic » de 1991, « Bailando » de 1998 et « Rivers of Babylon » de 1900 ; MusicBrainz, « Canned Heat » de 1984 et « My Heart Will Go On » de 1993 */
    expect([year("Britney Spears", /Toxic/), year("Enrique Iglesias", /Bailando/), year("Boney M", /Rivers of Babylon/), year("Jamiroquai", /Canned Heat/), year("Céline Dion", /My Heart Will Go On/), year("Janet Kay", /Silly Games/), year("Louis Jordan", /Caldonia/), year("Stranglers", /Golden Brown/)]).toEqual([2003, 2014, 1978, 1999, 1997, 1979, 1945, 1981]);
    expect(year("Fadoul", /Sid Redad/)).toBe(0);   // réédité en 2015, enregistré vers 1970 : pas d'année plutôt qu'une fausse
    const now = new Date().getFullYear(); expect(S.filter(x => x.year && (x.year < 1920 || x.year > now)).map(x => x.a + " " + x.hit + " " + x.year)).toEqual([]);
  });
  it("toujours les mêmes objets : le lecteur reconnaît le morceau qui joue", () => { const m = mixOf("rap", "rock")!; expect(songsOf(m)[0]).toBe(songsOf(m)[0]); });
  it("jamais d'impasse : tout ce qu'une roue propose donne un résultat, dans les deux sens, et chaque son a plusieurs voisins", () => {
    for (const b of BASES) { const P = partners(b.id); expect([b.id, P.length >= 5]).toEqual([b.id, true]); for (const p of P) { expect(mixOf(b.id, p.id)).toBe(mixOf(p.id, b.id)); expect(partners(p.id)).toContain(b); } expect(P).not.toContain(b); }
    expect(mixOf("rap", "rap")).toBeNull(); expect(mixOf("rap", "inconnu")).toBeNull();
  });
  it("les couleurs des disques sont toutes différentes", () => { expect(new Set(BASES.map(b => b.c)).size).toBe(BASES.length); });
});
describe("Mélangeur : trouver un mélange", () => {
  it("au hasard, plusieurs fois de suite : on fait le tour des mélanges avant d'en réentendre un", () => {
    const rich = allMixes().filter(m => m.lines.length >= 5).length; let now = pairKey("rap", "rock"); const seen = new Set<string>(); for (let i = 0; i < 400 && !seen.has(now); i++) { seen.add(now); const m = lucky(now); now = pairKey(m.a, m.b); }
    expect(rich).toBeGreaterThan(60); expect(seen.size).toBeGreaterThanOrEqual(rich - 1);
  });
  it("au hasard : bien fourni, jamais celui qu'on vient d'entendre", () => { for (let i = 0; i < 40; i++) { const m = lucky(pairKey("rap", "rock"), () => i / 40); expect(m.lines.length).toBeGreaterThanOrEqual(5); expect(pairKey(m.a, m.b)).not.toBe(pairKey("rap", "rock")); } });
  it("depuis la fiche d'un genre : sa recette s'il est né d'un mélange, sinon le son qui lui ressemble", () => {
    const r = recipe("raprock")!; expect([r.a, r.b].sort()).toEqual(["rap", "rock"]); expect(mixName(r)).toBe("Rap rock"); expect(crateOf(r)).toBe("raprock");
    expect(baseFor("thrash")).toBe("metal"); expect(baseFor("reggae")).toBe("reggae"); expect(baseFor("bollywood")).toBe("inde"); expect(baseFor("housemusic")).toBe("electro"); expect(baseFor("usjazz")).toBe("jazz"); expect(baseFor("nexistepas")).toBeNull();
    for (const g of WORLD) { const b = baseFor(g.id); if (b) expect([g.id, !!base(b)]).toEqual([g.id, true]); }
  });
  it("le lien partagé se relit ; un lien abîmé ne donne rien", () => {
    const m = mixOf("rap", "rock")!; expect(readMix(mixHash(m))).toEqual(m);
    /* le premier reste à gauche, comme chez la personne qui l'envoie, et ce sont les mêmes disques */
    const turned = readMix("#melange=rock,rap")!; expect([turned.a, turned.b]).toEqual(["rock", "rap"]); expect(songsOf(turned)).toBe(songsOf(m)); for (const bad of ["", "#melange=rap", "#melange=rap,rap", "#melange=<b>,rock", "#melange=rap,nimportequoi"]) expect(readMix(bad)).toBeNull();
  });
  it("le genre garde son nom quand la langue change", () => { setLang("en"); expect(mixName(mixOf("rap", "rock")!)).toBeTruthy(); setLang("fr"); });
});
