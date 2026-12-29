/* =====================================================================
   UN LIBELLÉ N'EST JAMAIS COUPÉ : trop long pour son bouton (allemand, texte agrandi, petit téléphone), il se resserre
   (la police sait le faire), puis l'icône s'efface, puis il passe sur deux lignes. Styles : .fit1 .fit2 .fit3 (design/style.css).
   Mesuré au moment où le bouton prend sa taille, avant qu'on le voie : rien ne bouge à l'écran.
   ===================================================================== */
import {tidy} from "./typo";

const LABELS = ".big>span,.tog>span,.scbtn>span,.srcbtn>span,.seg button>span,.pr-num>span,.bac-title>h1,.mu-tab>b";
const STEPS = ["fit1", "fit2", "fit3"];
/** place offerte et texte du dernier calcul : tant qu'ils n'ont pas changé, on ne le refait pas (et on ne tourne pas en rond) */
const done = new WeakMap<Element, string>();
const keyOf = (s: HTMLElement, b: HTMLElement) => [b.parentElement?.clientWidth, s.textContent, document.documentElement.dataset.text].join("|");

export function fit(s: HTMLElement) {
  const b = s.parentElement; if (!b || !s.clientWidth) return;                 // écran caché : on repassera quand il s'affichera
  const key = keyOf(s, b); if (done.get(s) === key) return; done.set(s, key);
  b.classList.remove(...STEPS);
  for (const c of STEPS) { if (s.scrollWidth <= s.clientWidth) break; b.classList.add(c); }
}

/** surveille tous les libellés de l'appli, ceux d'aujourd'hui et ceux qui arriveront */
export function initFit(root: HTMLElement = document.body) {
  if (typeof ResizeObserver === "undefined" || typeof MutationObserver === "undefined") return;
  const ro = new ResizeObserver(L => { for (const e of L) { const s = e.target as HTMLElement; if (s.isConnected) fit(s); else ro.unobserve(s); } });
  const take = (n: Element) => { if (n.matches(LABELS)) ro.observe(n); n.querySelectorAll(LABELS).forEach(s => ro.observe(s)); };
  take(root); tidy(root);
  new MutationObserver(L => {
    for (const m of L) {
      const t = m.target as Element; if (t.matches?.(LABELS)) fit(t as HTMLElement);          // le texte vient de changer
      m.addedNodes.forEach(n => { tidy(n); if (n.nodeType === 1) take(n as Element); });
    }
  }).observe(root, {childList: true, subtree: true});
  document.fonts?.addEventListener?.("loadingdone", () => root.querySelectorAll<HTMLElement>(LABELS).forEach(s => { done.delete(s); fit(s); }));   // la vraie police vient d'arriver
}
