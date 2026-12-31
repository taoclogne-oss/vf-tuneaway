import {describe, expect, it, vi} from "vitest";
import {cleanCrates, cleanDates, cleanDiscs, cleanExplore, cleanFollows, cleanHearts, cleanLog, cleanOwned, cleanPast, cleanProfile, cleanReviews, cleanSet, cleanSpins, cleanWanted} from "../src/core/clean";
import {spare} from "../src/core/memory";

/* tout ce qu'une mémoire abîmée peut contenir */
const JUNK: unknown[] = [undefined, null, 12, true, "bonjour", {a: 1}, [], [null], [3, "x", {}, []], [{a: null, t: null}, {a: 5, t: {}}, {k: 1, t: "hier", a: [], al: 4}], [[{a: "Air", t: "Moon Safari"}]]];
const AIR = {id: "1", a: "Air", t: "Moon Safari", cover: "https://x/1.jpg", year: 1998, y0: 1998, src: "apple", at: 5};
const store = async (mem: Record<string, unknown> = {}) => { vi.resetModules(); localStorage.clear(); for (const k in mem) localStorage.setItem("ph17:" + k, JSON.stringify(mem[k])); return import("../src/core/store"); };

describe("relire une mémoire abîmée", () => {
  it("n'importe quoi devient une liste vide, jamais une erreur", () => {
    for (const f of [cleanDiscs, cleanHearts, cleanOwned, cleanWanted, cleanCrates, cleanReviews, cleanLog, cleanSpins, cleanFollows]) for (const j of JUNK) expect(f(j), f.name + " " + JSON.stringify(j)).toEqual([]);
    for (const j of JUNK) { expect(cleanPast(j)).toEqual({a: [], c: [], d: [], g: []}); expect(cleanExplore(j)).toEqual({g: {}, sc: {}, c: {}, fl: 0, stops: 0}); expect(cleanProfile(j)).toEqual({bio: "", status: "", photo: null}); expect(cleanSet(j)).toMatchObject({name: "", dec: null, crackle: true}); }
    expect(cleanDates({a: 1, b: "x", c: null})).toEqual({a: 1});
  });
  it("les bonnes entrées restent, à l'identique et dans l'ordre", () => {
    const B = {...AIR, t: "Talkie Walkie"}; expect(cleanDiscs([null, AIR, 4, B])).toEqual([AIR, B]);
    expect(cleanHearts([{...AIR, tr: {i: 2, t: "Sexy Boy"}}, {...AIR, tr: "abîmé"}])).toEqual([{...AIR, tr: {i: 2, t: "Sexy Boy"}}, {...AIR, tr: null}]);
    expect(cleanOwned([{...AIR, ed: {id: 3}}, {...AIR, ed: 4}, AIR])).toEqual([{...AIR, ed: {id: 3}}, {...AIR, ed: null}, AIR]);
    expect(cleanWanted([{...AIR, target: 20, hit: 1, last: {low: 3, n: 1, at: 2}}])).toEqual([{...AIR, target: 20, hit: null, last: {low: 3, n: 1, at: 2}}]);
    expect(cleanDiscs([{...AIR, cover: 5, sc: {}, year: []}])).toEqual([{...AIR, cover: null, sc: null, year: null}]);
    expect(cleanCrates([{id: "c1", name: 4, by: null, items: [AIR, null]}, {name: "sans numéro", items: []}])).toEqual([{id: "c1", name: "", by: "", items: [AIR]}]);
    expect(cleanReviews([{id: "r1", a: "Air", t: "Moon Safari", tr: null, y: 1998, cover: null, al: null, note: 99, text: 5, at: 3, by: null}])[0]).toMatchObject({note: 10, text: "", at: 3});
    const L = {k: "air|moonsafari", t: 5, a: "Air", al: "Moon Safari", cover: null, y: 1998, c: "FR", sc: "frenchtouch", g: null}; expect(cleanLog([L, {...L, t: "hier"}])).toEqual([L]);
  });
  it("l'appli s'ouvre avec une mémoire abîmée partout", async () => {
    const all = Object.fromEntries(["own", "want", "side", "heart", "reviews", "revin", "crates", "log", "follow", "spins", "shopseen", "seen", "explore", "past", "profile", "set", "onboarding", "quiz", "tastes"].map(k => [k, [null, {a: 1}]]));
    const s = await store(all); expect([s.owned(), s.wanted(), s.side(), s.hearts(), s.myReviews(), s.crates(), s.log(), s.follows(), s.spins(), s.viewed()].every(l => Array.isArray(l) && !l.length)).toBe(true);
    expect(s.toggleHeart({id: "1", a: "Air", t: "Moon Safari"} as never, null)).toBe(true); expect(s.hearts()).toHaveLength(1);
    const q = await import("../src/features/quiz/quiz"); expect(q.daysPlayed()).toBe(0); expect(q.cleanQuiz({days: null, best: null})).toEqual({days: {}, best: {sel: 0, world: 0}, n: 0});
    expect(q.cleanQuiz({days: {"2026-12-30": {s: 50, r: [10, 10, 10, 10, 10], i: "x"}, "2026-12-29": {s: 5}}, best: {sel: 3}, n: 2})).toEqual({days: {"2026-12-30": {s: 50, r: [10, 10, 10, 10, 10]}}, best: {sel: 3, world: 0}, n: 2});
  });
  it("une sauvegarde abîmée est refusée avant de toucher à quoi que ce soit", async () => {
    const s = await store({own: [AIR]}), bad = {kind: s.BACKUP_KIND, v: 1, data: {"ph17:own": {a: 1}, "ph17:lang": "fr"}};
    expect(s.checkBackup(bad)).toMatchObject({ok: false}); expect(() => s.importData(bad)).toThrow(); expect(s.owned()).toHaveLength(1); expect(JSON.parse(localStorage.getItem("ph17:own")!)).toHaveLength(1);
  });
});

describe("des milliers de disques", () => {
  const D = (i: number) => ({id: String(i), a: "Artiste " + i % 700, t: "Album " + i, cover: null, year: 1980, src: "apple"}) as never;
  it("savoir si un disque est à soi ne relit pas toute la liste à chaque fois", async () => {
    const L = Array.from({length: 1500}, (_, i) => ({...(D(i) as object), at: i})), s = await store({own: L, side: L.slice(0, 300), want: [{...L[0], t: "Voulu", target: null}]}); expect(s.isOwned(D(3))).toBe(true);
    const n = vi.spyOn(String.prototype, "normalize"); for (let i = 0; i < 1500; i++) if (!s.isOwned(D(i)) || s.isSide(D(i)) !== i < 300) throw new Error("disque " + i); const calls = n.mock.calls.length; n.mockRestore(); expect(calls).toBeLessThan(2e4);
    /* l'index suit chaque changement */
    s.toggleOwned(D(7)); expect(s.isOwned(D(7))).toBe(false); s.toggleOwned(D(9999)); expect([s.isOwned(D(9999)), s.owned().length]).toEqual([true, 1500]);
    s.toggleSide(D(8000)); expect(s.isSide(D(8000))).toBe(true); s.toggleHeart(D(4), {i: 1, t: "Un"}); expect([s.isHeart(D(4), {i: 1, t: "Un"}), s.isHeart(D(4))]).toEqual([true, false]);
  });
  it("importer une grande collection : tout arrive une seule fois, les plus récents d'abord, et la wishlist se vide de ce qu'on a", async () => {
    const s = await store({own: [{...(D(1) as object), at: 5}], want: [{...(D(2) as object), target: 20, at: 1}, {...(D(9000) as object), target: null, at: 2}]}), L = Array.from({length: 1500}, (_, i) => ({...(D(i) as object), at: i, ed: {id: i, y: 1980, c: "", label: "", catno: "", fmt: ""}})) as never[];
    const n = vi.spyOn(String.prototype, "normalize"), r = s.mergeVinyl(L, [D(3), D(9000), D(9001)] as never[]), calls = n.mock.calls.length; n.mockRestore(); expect(calls).toBeLessThan(2e4); expect(r).toEqual({own: 1499, want: 1});
    expect([s.owned().length, s.owned()[0].at, s.wanted().map(x => x.t).sort()]).toEqual([1500, 1499, ["Album 9000", "Album 9001"]]); expect(s.ownedEntry(D(1))!.ed!.id).toBe(1); expect([s.isWanted(D(2)), s.isOwned(D(2))]).toEqual([false, true]);
  });
});

describe("la même appli ouverte deux fois", () => {
  const other = (k: string, v: unknown) => { localStorage.setItem("ph17:" + k, JSON.stringify(v)); window.dispatchEvent(new StorageEvent("storage", {key: "ph17:" + k})); };
  it("ce que l'autre fenêtre ajoute n'est jamais effacé par celle-ci", async () => {
    const s = await store(), seen: [string, boolean][] = []; s.onChange((w, outside) => { seen.push([w, outside]); });
    other("heart", [{...AIR, tr: null}]); expect(s.hearts().map(h => h.a)).toEqual(["Air"]); expect(seen).toEqual([["heart", true]]);
    s.toggleHeart({id: "2", a: "Fela Kuti", t: "Zombie"} as never, null); expect(JSON.parse(localStorage.getItem("ph17:heart")!).map((h: {a: string}) => h.a)).toEqual(["Fela Kuti", "Air"]); expect(seen.at(-1)).toEqual(["heart", false]);
  });
  it("vaut pour chaque mémoire, même sans avoir été prévenu (fenêtre endormie)", async () => {
    const s = await store(), L = {k: "air|moonsafari", t: 5, a: "Air", al: "Moon Safari", cover: null, y: 1998, c: "FR", sc: null, g: null};
    const put = (k: string, v: unknown) => localStorage.setItem("ph17:" + k, JSON.stringify(v)); put("own", [AIR]); put("want", [{...AIR, t: "Talkie Walkie", target: 9}]); put("side", [AIR]); put("log", [L]); put("spins", [{k: "air|moonsafari", at: 4}]); put("follow", [{n: "Air", am: 3, at: 4}]); put("set", {name: "Léa", year: 1987}); put("explore", {c: {FR: 3}}); put("profile", {bio: "Salut"});
    expect(s.owned()).toHaveLength(0); document.dispatchEvent(new Event("visibilitychange"));
    expect([s.owned().length, s.wanted()[0].target, s.side().length, s.log().length, s.spins().length, s.follows()[0].n, s.SET.name, s.SET.year, s.explore().c.FR, s.profile().bio]).toEqual([1, 9, 1, 1, 1, "Air", "Léa", 1987, 3, "Salut"]);
  });
  it("une playlist ouverte à l'écran reste le même objet : on peut encore y ajouter", async () => {
    const s = await store(), c = s.newCrate("Été"); other("crates", [{...c, items: [AIR]}]); expect(s.crates()[0]).toBe(c); s.toggleInCrate(c, {id: "2", a: "Fela Kuti", t: "Zombie"} as never);
    expect(JSON.parse(localStorage.getItem("ph17:crates")!)[0].items.map((x: {a: string}) => x.a)).toEqual(["Fela Kuti", "Air"]);
  });
  it("Mes goûts et le Défi aussi", async () => {
    await store(); const t = await import("../src/features/tastes/tastes"), q = await import("../src/features/quiz/quiz"); let n = 0; t.onTastes(() => { n++; });
    other("tastes", {list: [{q: "rain", k: "song", t: "So What", a: "Miles Davis", at: Date.now() - 2 * 864e5}]}); expect([t.answers().length, n]).toEqual([1, 1]); t.removeAnswer({...t.answers()[0]}); expect(t.answers()).toHaveLength(0);
    other("quiz", {days: {"2026-12-30": {s: 5, r: [1, 1, 1, 1, 1]}}}); expect(q.daysPlayed()).toBe(1);
  });
  it("après l'import d'une sauvegarde, rien ne réécrit les anciennes listes", async () => {
    const s = await store({heart: [{...AIR, tr: null}]}); s.importData({kind: s.BACKUP_KIND, v: 1, data: {"ph17:heart": [{...AIR, a: "Fela Kuti", t: "Zombie", tr: null}]}}); s.toggleHeart({id: "3", a: "Nina Simone", t: "Pastel Blues"} as never, null);
    expect(JSON.parse(localStorage.getItem("ph17:heart")!).map((h: {a: string}) => h.a)).toEqual(["Nina Simone", "Fela Kuti"]);
  });
});

describe("mémoire refusée par le navigateur", () => {
  it("la mémoire d'appoint se comporte comme la vraie", () => {
    const m = spare(); m.setItem("a", "1"); m.setItem("b", 2 as never); expect([m.length, m.key(1), m.getItem("b"), m.getItem("z")]).toEqual([2, "b", "2", null]); m.removeItem("a"); expect(m.key(0)).toBe("b"); m.clear(); expect(m.length).toBe(0);
  });
  it("ce qu'on ajoute et qui ne peut pas être gardé se dit, une fois par minute au plus", async () => {
    const s = await store(); let n = 0; s.onLost(() => { n++; }); vi.stubGlobal("localStorage", {...spare(), getItem: () => null, setItem: () => { throw new DOMException("plein", "QuotaExceededError"); }});
    s.markSeen({a: "Air", t: "10 000 Hz Legend"}); expect(n).toBe(0); s.toggleHeart({id: "2", a: "Fela Kuti", t: "Zombie"} as never, null); s.toggleSide({id: "2", a: "Fela Kuti", t: "Zombie"} as never); expect(n).toBe(1); vi.unstubAllGlobals();
  });
});
