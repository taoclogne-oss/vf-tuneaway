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
  it("toujours les mêmes objets : le lecteur reconnaît le morceau qui joue", () => { const m = mixOf("rap", "rock")!; expect(songsOf(m)[0]).toBe(songsOf(m)[0]); });
  it("jamais d'impasse : tout ce qu'une roue propose donne un résultat, dans les deux sens, et chaque son a plusieurs voisins", () => {
    for (const b of BASES) { const P = partners(b.id); expect([b.id, P.length >= 5]).toEqual([b.id, true]); for (const p of P) { expect(mixOf(b.id, p.id)).toBe(mixOf(p.id, b.id)); expect(partners(p.id)).toContain(b); } expect(P).not.toContain(b); }
    expect(mixOf("rap", "rap")).toBeNull(); expect(mixOf("rap", "inconnu")).toBeNull();
  });
  it("les couleurs des disques sont toutes différentes", () => { expect(new Set(BASES.map(b => b.c)).size).toBe(BASES.length); });
});
describe("Mélangeur : trouver un mélange", () => {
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
