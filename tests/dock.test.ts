/* La barre flottante et les libellés : ils s'adaptent sans jamais rien couper ni cacher. */
import {describe, it, expect, beforeEach} from "vitest";
import {dockAt, dockView, onScroll} from "../src/app/dock";
import {fit} from "../src/shared/fit";

const page = (scrollHeight = 3000) => { const d = document.createElement("div"); Object.defineProperty(d, "scrollHeight", {value: scrollHeight}); Object.defineProperty(d, "clientHeight", {value: 800}); return d; };
const slide = (s: HTMLElement, ...ys: number[]) => ys.forEach(y => { s.scrollTop = y; onScroll(s); });
const slim = () => document.body.classList.contains("slim");

describe("la barre flottante", () => {
  beforeEach(() => { document.body.className = ""; document.body.innerHTML = '<nav id="tabs"><button data-v="atlas"></button><button data-v="bac"></button><button data-v="deck"></button></nav>'; });
  it("s'amincit quand on descend, revient dès qu'on remonte", () => {
    const s = page(); dockView(s); slide(s, 40, 90, 140); expect(slim()).toBe(true);
    slide(s, 130, 105); expect(slim()).toBe(false);
  });
  it("revient toujours tout en haut, et ne bouge pas sur une page courte", () => {
    const s = page(); dockView(s); slide(s, 100, 200); expect(slim()).toBe(true); slide(s, 30); expect(slim()).toBe(false);
    const court = page(900); dockView(court); slide(court, 40, 100); expect(slim()).toBe(false);
  });
  it("place la lentille sous l'onglet et rouvre la barre en changeant d'écran", () => {
    document.body.classList.add("slim"); dockAt("deck"); expect(document.getElementById("tabs")!.style.getPropertyValue("--i")).toBe("2"); expect(slim()).toBe(false);
  });
});

describe("un libellé n'est jamais coupé", () => {
  /** bouton de 100 px : le texte demande `need` px, moins à chaque cran */
  const make = (need: number[]) => { const b = document.createElement("button"), s = document.createElement("span"); s.textContent = "Un très long libellé " + need.join(); b.append(s); document.body.append(b);
    Object.defineProperty(s, "clientWidth", {value: 100}); Object.defineProperty(s, "scrollWidth", {get: () => need[["fit1", "fit2", "fit3"].filter(c => b.classList.contains(c)).length]}); return {b, s}; };
  it("ne touche à rien quand tout tient", () => { const {b, s} = make([90, 80, 70, 60]); fit(s); expect(b.className).toBe(""); });
  it("se resserre d'un cran à la fois, et s'arrête dès que ça tient", () => {
    const a = make([120, 98, 90, 80]); fit(a.s); expect(a.b.className).toBe("fit1");
    const c = make([150, 130, 110, 95]); fit(c.s); expect(c.b.className).toBe("fit1 fit2 fit3");
  });
});
