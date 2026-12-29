/* =====================================================================
   LA BARRE FLOTTANTE : la lentille suit l'onglet choisi ; on peut aussi la prendre au doigt et la faire glisser jusqu'à un onglet.
   En descendant dans une page, la barre s'amincit (les noms s'effacent) ; elle revient dès qu'on remonte.
   ===================================================================== */
const tabs = () => document.getElementById("tabs");
const list = () => [...document.querySelectorAll<HTMLButtonElement>("#tabs button")];

/** place la lentille sous l'onglet v */
export function dockAt(v: string) { const i = list().findIndex(b => b.dataset.v === v); tabs()?.style.setProperty("--i", String(Math.max(0, i))); wide(); }

/* ---------- amincie en descendant ---------- */
let y0 = 0, run = 0;
export function wide() { run = 0; document.body.classList.remove("slim"); }
/** suit le défilement d'un écran : dir > 0 = on descend */
export function onScroll(s: HTMLElement) {
  const y = Math.max(0, s.scrollTop), d = y - y0; y0 = y; const b = document.body.classList;
  b.toggle("scrolled", y > 6);
  if (!d) return; run = Math.sign(d) === Math.sign(run) ? run + d : d;
  if (y < 60 || run < -26) b.remove("slim"); else if (run > 44 && s.scrollHeight - s.clientHeight > 260) b.add("slim");
}
/** écran affiché : on repart de sa position à lui */
export function dockView(s: HTMLElement | null) { y0 = s ? s.scrollTop : 0; run = 0; document.body.classList.toggle("scrolled", y0 > 6); }

export function initDock(go: (v: string) => void) {
  const t = tabs(), views = document.getElementById("views"); if (!t || !views) return;
  views.addEventListener("scroll", e => { const s = e.target as HTMLElement; if (s.classList?.contains("view") && s.classList.contains("on")) onScroll(s); }, {capture: true, passive: true});
  /* glisser la lentille : au-delà de 9 px, elle quitte sa place et suit le doigt ; au lâcher, elle choisit l'onglet le plus proche */
  let x0 = 0, pid = -1, on = false, i = 0;
  const at = (x: number) => { const r = t.getBoundingClientRect(), n = list().length, w = (r.width - 10) / n; return (x - r.left - 5) / w - .5; };
  const near = (k: number) => list().forEach((b, j) => b.classList.toggle("near", j === k));
  const drop = () => { on = false; pid = -1; t.classList.remove("hold"); near(-1); };
  t.addEventListener("pointerdown", e => { if (pid !== -1 || e.button) return; pid = e.pointerId; x0 = e.clientX; on = false; });
  t.addEventListener("pointermove", e => {
    if (e.pointerId !== pid) return;
    if (!on) { if (Math.abs(e.clientX - x0) < 9) return; on = true; t.classList.add("hold"); try { t.setPointerCapture(pid); } catch (x) { /* */ } }
    const n = list().length - 1; let f = at(e.clientX); f = f < 0 ? f * .25 : f > n ? n + (f - n) * .25 : f;     // au bord, elle résiste
    t.style.setProperty("--i", f.toFixed(3)); const k = Math.max(0, Math.min(n, Math.round(f))); if (k !== i) { i = k; near(k); try { navigator.vibrate?.(4); } catch (x) { /* */ } }
  });
  const end = (ok: boolean) => { if (pid === -1) return; const was = on; drop(); if (!was) return; const l = list(), b = l[i], cur = l.find(x => x.classList.contains("on")); if (ok && b && b !== cur) go(b.dataset.v!); else if (cur) dockAt(cur.dataset.v!); swallow = Date.now(); };
  let swallow = 0;
  t.addEventListener("pointerup", e => { if (e.pointerId === pid) end(true); });
  t.addEventListener("pointercancel", e => { if (e.pointerId === pid) end(false); });
  t.addEventListener("click", e => { if (Date.now() - swallow < 60) { e.stopPropagation(); e.preventDefault(); } }, true);
  /* clavier du téléphone ouvert : la barre lui laisse la place */
  const v = window.visualViewport; let full = v ? v.height : 0;
  v?.addEventListener("resize", () => { const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || ""); if (!typing) full = v.height; document.body.classList.toggle("typing", typing && v.scale < 1.02 && full - v.height > 160); });
}
