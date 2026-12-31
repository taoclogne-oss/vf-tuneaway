/* =====================================================================
   MES VINYLES : un seul endroit pour ses disques. Le rayon en relief (shelf3d.ts), le disque de devant avec son édition et son prix,
   ce que coûterait de tout racheter, puis la liste où l'on cherche, trie, ajoute et importe.
   Dans la Collection : le rayon et le total (vinylShelf) ; « Tout voir » ouvre le reste (openEtagere).
   « Quel disque ce soir ? » fait tourner le rayon jusqu'à un disque oublié et dit pourquoi (soir.ts). « Je le pose » note que le vrai vinyle tourne.
   Prix : le moins cher en vente sur Discogs pour l'édition précise, moins de 6 h, jamais une cote (value.ts).
   ===================================================================== */
import "../genres/genres.css";
import "./etagere.css";
import {btn, closeSheet, cover, el, emptyState, eur, ICON, sec, svgBtn, toast} from "../../core/dom";
import {editionOf, isOwned, log, onChange, owned, SET, saveSet, spunToday, toggleOwned, toggleSpin} from "../../core/store";
import {ukey} from "../../core/util";
import type {Album} from "../../core/types";
import {NAV} from "../../app/nav";
import {lamp} from "../../app/aura";
import {hear} from "../../shared/hear";
import {openLayer} from "../../shared/layer";
import {albumSheet} from "../../shared/ui-common";
import {P, on, warmDisc} from "../platine/player";
import {price, priceCached, type Price} from "../../services/discogs";
import {importSheet} from "../shop/ui-import";
import {dgsAttrLink, editionLine, listSearch, myCover, playRow, row2, withDgsLink, type ListQ} from "../shop/rows";
import {calm} from "../genres/disc";
import {shareFile} from "../../shared/poster";
import {famName, shelfOf, sureYear, tintOf, veinOf} from "./mine";
import {shelf3d, type Shelf3D} from "./shelf3d";
import {shelfPNG} from "./image";
import {missing, refreshShelf, shelfItems, shelfValue} from "./value";
import {arrange, MONTH, tonight, type Order, type Rec, type Why} from "./soir";
import {fmtNum, locale, t as T, tk, tn} from "../../i18n/i18n";

type By = Order | "price";
const ORDERS: [By, string][] = [["color", tk("Couleur")], ["price", tk("Prix")], ["year", tk("Époque")], ["fam", tk("Genre")], ["artist", tk("Artiste")], ["asleep", tk("Oubliés")]];
const SLEEP = [tk("Jamais sortis"), tk("Plus d'un an"), tk("Plus de 3 mois"), tk("Récents")];
const label = (o: Order, k: string) => o === "fam" ? k ? famName(k) : T("Autres") : o === "asleep" ? T(SLEEP[+k]) : k || T("Sans date");
const ctx = () => ({kind: "shelf", label: T("Mes vinyles")}), ctxOf = () => ({ctx: ctx()});
const months = (m: number) => m >= 12 ? tn(Math.floor(m / 12), "Pas sorti depuis un an", "Pas sorti depuis {n} ans") : tn(m, "Pas sorti depuis un mois", "Pas sorti depuis {n} mois");
const because = (w: Why) => w.id === "never" ? T("Jamais sorti de l'étagère") : w.id === "asleep" ? months(w.months) : w.id === "birthday" ? T("Il a {n} ans cette année", {n: w.years}) : w.id === "vein" ? T("Comme ce que tu écoutes en ce moment") : T("Pour changer");
/** « il y a 8 mois », « hier », dans la langue de l'appli */
function ago(t: number, now = Date.now()) { const f = new Intl.RelativeTimeFormat(locale(), {numeric: "auto"}), d = Math.round((+new Date(new Date(now).toDateString()) - +new Date(new Date(t).toDateString())) / 864e5), m = Math.floor((now - t) / MONTH); return d < 14 ? f.format(-d, "day") : d < 60 ? f.format(-Math.round(d / 7), "week") : m < 12 ? f.format(-m, "month") : f.format(-Math.floor(m / 12), "year"); }
const history = (r: Rec) => r.last ? tn(r.n, "Sorti une fois", "Sorti {n} fois") + " · " + ago(r.last) : T("Jamais sorti");

/* ---------- le prix d'un vinyle ---------- */
const edOf = (r: Rec<Album>) => editionOf(r.al as unknown as Parameters<typeof editionOf>[0]);
const cost = (r: Rec<Album>): Price | undefined => { const e = edOf(r); return e ? priceCached(e.id) : undefined; };
const lowOf = (r: Rec<Album>) => { const p = cost(r); return p && p.low != null && p.n > 0 ? p.low : null; };
const costText = (r: Rec<Album>) => { const p = cost(r), low = lowOf(r); return low != null ? T("dès {0}", {0: eur(low)}) : p ? T("aucune en vente") : ""; };
/** rangés comme on veut ; par prix : le plus cher d'abord, puis ceux qu'on ne connaît pas */
const sorted = (L: Rec<Album>[], by: By) => by === "price" ? [...L].sort((a, b) => (lowOf(b) ?? -1) - (lowOf(a) ?? -1)) : arrange(L, by, tintOf).flatMap(g => g.list);

/* ---------- le rayon et le disque de devant ---------- */
let kept: string | null = null;                                                                // le disque de devant, retrouvé quand la page se redessine
interface Front { box: HTMLElement; shelf: Shelf3D; set(L: Rec<Album>[]): void; again(): void; end(): void }
/** `pose` : le bouton « Je le pose » ; `glow` : la lumière de la page suit le disque de devant */
function front(o: {pose?: boolean; glow?(c: string | null): void; moved?(): void}): Front {
  const box = el("div", "mv-front"), card = el("div", "mv-now"), tx = btn("mv-tx", null, () => { if (cur) NAV.shop(cur.al); }), side = el("div", "mv-side"); let cur: Rec<Album> | null = null, ask: ReturnType<typeof setTimeout> | undefined, dead = false;
  const write = (r: Rec<Album>) => { const e = isOwned(r.al) ? edOf(r) : null; tx.replaceChildren(el("b", "", r.al.t), el("span", "", [r.al.a, r.year].filter(Boolean).join(" · ")), el("small", "", !isOwned(r.al) ? T("Mis de côté") : e ? editionLine(e) : T("Préciser l'édition"))); tx.classList.toggle("todo", isOwned(r.al) && !e); tx.setAttribute("aria-label", T("Éditions et prix") + " : " + r.al.t); };
  const buttons = (r: Rec<Album>) => {
    const al = r.al, c = costText(r), play = btn("ra-play cop", null), ic = el("i"), kids: HTMLElement[] = []; play.appendChild(ic); hear(play, "es:" + r.k, al.t, () => ({al, ctx: ctx()}), ic);
    if (c) { const p = el("span", "mv-cost", c); if (lowOf(r) == null) p.classList.add("none"); kids.push(p); } else if (isOwned(al) && edOf(r)) kids.push(el("span", "mv-cost wait", "…"));
    if (o.pose && isOwned(al)) { const done = spunToday(al), b = svgBtn("ib eg-pb" + (done ? " on" : ""), done ? ICON.check : ICON.vinyl, done ? T("Posé aujourd'hui") : T("Je le pose"), () => { toggleSpin(al); toast(spunToday(al) ? T("Posé aujourd'hui") : T("Retiré")); }); b.setAttribute("aria-pressed", String(done)); kids.push(b); }
    side.replaceChildren(...kids, play);
  };
  /* le prix de celui qu'on regarde arrive tout seul, s'il manque */
  const fetchCost = (r: Rec<Album>) => { clearTimeout(ask); const e = isOwned(r.al) ? edOf(r) : null; if (!e || priceCached(e.id)) return; ask = setTimeout(() => { void price(e.id, true).then(() => { if (!dead && cur?.k === r.k) { buttons(r); o.moved?.(); } }, () => { if (!dead && cur?.k === r.k) side.querySelector(".mv-cost.wait")?.remove(); }); }, 450); };
  const live = () => shelf.spin(!!cur && P.al === cur.al && P.state === "playing");
  const shelf = shelf3d({label: T("Mes vinyles"), pass: r => { cur = r; write(r); live(); }, rest: r => { cur = r; kept = r.k; buttons(r); fetchCost(r); void warmDisc(r.al); o.glow?.(r.al.cover || null); live(); }, tap: r => albumSheet(r.al, ctxOf())});
  const offs = [on("state", live), on("load", live)]; card.append(tx, side); box.append(shelf.box, card);
  return {box, shelf, set(L) { box.hidden = !L.length; if (!L.length) return; shelf.set(L, kept); const r = shelf.front() || L.find(x => x.k === kept) || L[0]; cur = r; write(r); buttons(r); }, again() { if (cur) { write(cur); buttons(cur); } }, end() { dead = true; clearTimeout(ask); offs.forEach(f => f()); shelf.end(); }};
}

/* ---------- ce que coûterait de tout racheter ---------- */
let asking = false; const AUTO = 12;
/** les prix qui manquent, demandés un par un sans gêner le reste ; `alive` : la page est encore là */
async function fill(alive: () => boolean, step: () => void, most = AUTO) {
  if (asking) return; asking = true; try { for (const x of missing(shelfItems()).filter(x => !x.p).slice(0, most)) { if (!alive()) break; try { await price(x.ed!.id, true); } catch (e) { break; } if (alive()) step(); } } finally { asking = false; }
}
/** une ligne : « Tout racheter · dès 214 € », et d'où vient le chiffre */
function sumLine(wait: boolean): HTMLElement {
  const v = shelfValue(shelfItems()), d = el("div", "mv-sum"); if (!v.onSale) { d.hidden = !v.unknown || !wait; d.append(el("span", "", T("Prix Discogs en cours…"))); return d; }
  d.append(el("span", "", T("Tout racheter")), el("b", "", T("dès {0}", {0: eur(v.total)}))); return d;
}

/** dans la Collection : le rayon, le disque de devant et son prix, le total */
export function vinylShelf(): HTMLElement {
  const box = el("div", "mv"), {own} = shelfOf();
  if (!own.length) {
    const e = el("div", "mv-none"), acts = el("div", "co-ways"); e.append(el("i", "mv-ghost"), el("b", "", T("Range tes vinyles ici"))); acts.append(btn("pill cop", T("Scanner un vinyle"), () => { SET.shopTab = "scan"; saveSet(); NAV.shop(null); }), btn("pill ghost", T("Importer une liste"), () => importSheet("coll"))); e.appendChild(acts); box.appendChild(e); return box;
  }
  const by = (ORDERS.some(o => o[0] === SET.shelfBy) ? SET.shelfBy : "color") as By, foot = el("div", "mv-foot"), draw = (wait = false) => { foot.replaceChildren(sumLine(wait), dgsAttrLink("https://www.discogs.com/")); foot.hidden = !own.some(r => cost(r)) && !wait; }, f = front({moved: draw});
  box.append(f.box, foot); f.set(sorted(own, by)); draw(true); let seen = false;
  const alive = () => { if (box.isConnected) { seen = true; return true; } if (seen) f.end(); return !seen; }, watch = setInterval(() => { if (!alive()) clearInterval(watch); }, 1500);
  setTimeout(() => { if (alive()) void fill(alive, () => { draw(true); f.again(); }).then(() => { if (alive()) draw(); }); }, 900); return box;
}

/* ---------- « Tout voir » ---------- */
const Q: ListQ = {q: "", found: null};
let open = false;
export function openEtagere() {
  if (open) return; let {own, all} = shelfOf(); if (!all.length) return; open = true; closeSheet();
  let every = !own.length || SET.shelfAll === true, by = (ORDERS.some(o => o[0] === SET.shelfBy) ? SET.shelfBy : "color") as By; const offs: (() => void)[] = [], seen = new Set<string>();
  const layer = openLayer("ra eta", T("Mes vinyles"), {closed: () => { open = false; offs.forEach(f => f()); f.end(); }}), w = layer.w, glow = lamp(w, "page"), list = () => every ? all : own, alive = () => w.isConnected;
  const top = el("header", "ra-top"), body = el("div", "ra-body eg-body"); w.append(top, body);
  top.append(svgBtn("ib", ICON.x, T("Fermer"), () => layer.close()), el("span", "ra-gap"));
  if (own.length && all.length > own.length) { const seg = el("div", "togs eg-seg"), draw = () => seg.replaceChildren(...([[false, T("Vinyles")], [true, T("Tout")]] as [boolean, string][]).map(([v, l]) => { const b = btn("tog" + (every === v ? " on" : ""), l, () => { if (every === v) return; every = v; SET.shelfAll = v; saveSet(); draw(); redo(); }); b.setAttribute("aria-pressed", String(every === v)); return b; })); draw(); top.appendChild(seg); }
  const share = svgBtn("ib", ICON.share, T("Partager"), async () => {
    if (share.classList.contains("wait")) return; share.classList.add("wait"); const L = sorted(list(), by), n = L.length;
    try { const img = await shelfPNG({title: T("Mes vinyles"), kick: [SET.name, tn(n, "{n} disque", "{n} disques")].filter(Boolean).join(" · "), list: L, order: by === "price" ? "color" : by, label, star: f.shelf.front()}); if (img) await shareFile(img, "mes-vinyles-tuneaway.png", "image/png", T("Mes vinyles")); }
    finally { share.classList.remove("wait"); }
  });
  top.append(share);

  /* ---------- le rayon, et le disque de ce soir ---------- */
  const h = el("h1", "ra-h", T("Mes vinyles")), n = el("i", "mv-n"), head = el("div", "mv-head"), why = el("p", "mv-why"), f = front({pose: true, glow, moved: () => { value(); rows(); }}); h.tabIndex = -1; h.appendChild(n); why.setAttribute("role", "status");
  const pick = btn("pill mv-pick", null, async () => {
    const L = list(), p = tonight(L.map(r => ({...r, year: sureYear(r.al)})), {vein: veinOf(log()), seen, lastWhy: last}); if (!p) return; if (seen.has(p.r.k)) seen.clear(); seen.add(p.r.k); last = p.why.id; why.textContent = ""; body.scrollTo({top: 0, behavior: calm() ? "auto" : "smooth"});
    await f.shelf.to(p.r.k, 1700); if (alive() && f.shelf.front()?.k === p.r.k) { why.textContent = because(p.why); picked = p.r.k; }
  }); let last: Why["id"] | null = null, picked = ""; pick.innerHTML = ICON.dice; pick.appendChild(el("span", "", T("Quel disque ce soir ?"))); head.append(h, why); body.append(head, f.box, pick);
  /* la raison ne vaut que pour ce disque-là */
  f.shelf.box.addEventListener("scroll", () => { if (picked && f.shelf.front()?.k !== picked) { why.textContent = ""; picked = ""; } }, {capture: true, passive: true});

  /* ---------- ranger ---------- */
  const chips = el("div", "togs eg-by"), drawBy = () => { chips.replaceChildren(...ORDERS.map(([o, l]) => { const b = btn("tog" + (o === by ? " on" : ""), T(l), () => { if (o === by) return; by = o; SET.shelfBy = o; saveSet(); drawBy(); f.set(sorted(list(), by)); void f.shelf.to(sorted(list(), by)[0].k, 700); rows(); }); b.setAttribute("aria-pressed", String(o === by)); return b; })); const on = chips.querySelector<HTMLElement>(".on"); if (on && chips.scrollWidth > chips.clientWidth) chips.scrollTo({left: on.offsetLeft - 60, behavior: "auto"}); };

  /* ---------- ce que ça coûterait ---------- */
  const val = el("section", "valcard"), hot = el("div");
  const value = (progress?: string) => {
    const v = shelfValue(shelfItems()), todo = missing(shelfItems()).length; val.hidden = !own.length; val.classList.toggle("none", !v.onSale);
    val.replaceChildren(el("span", "kick", T("Racheter tes éditions coûterait au minimum")), el("b", "", v.onSale ? eur(v.total) : "—"), el("span", "", [tn(v.onSale, "{n} édition en vente sur Discogs", "{n} éditions en vente sur Discogs"), v.notOnSale ? T("{0} sans exemplaire en vente", {0: v.notOnSale}) : "", v.unknown ? T("{0} prix à vérifier", {0: v.unknown}) : "", v.noEdition ? T("{0} sans édition précisée", {0: v.noEdition}) : ""].filter(Boolean).join(" · ")),
      withDgsLink(el("p", "fine"), T("Ce n'est pas une cote : c'est la somme du moins cher des exemplaires en vente de chacune de tes éditions, hors frais de port (prix de moins de 6 h). Data provided by Discogs."), "https://www.discogs.com/"));
    if (progress) val.appendChild(el("p", "valprog", progress));
    else if (todo && !asking) val.appendChild(btn("pill", T("Mettre à jour les prix (≈ {0} min)", {0: Math.max(1, Math.ceil(todo * 5.2 / 60))}), async () => { if (asking) return; asking = true; try { value(T("Je demande les prix à Discogs… {0}/{1}", {0: 0, 1: todo})); await refreshShelf((k, m) => { if (alive()) value(T("Je demande les prix à Discogs… {0}/{1}", {0: k, 1: m})); }, alive); } finally { asking = false; } if (alive()) { value(); f.again(); rows(); } }));
    if (v.noEdition) val.appendChild(el("p", "fine", T("Pour compter un vinyle, précise son édition : ouvre-le, touche le pressage qui est le tien, puis « Je l'ai — cette édition ».")));
    hot.replaceChildren(...(v.topWanted.length ? [sec("", T("Les plus recherchées")), ...v.topWanted.map((x, i) => { const r = btn("lrow toprow", null, () => NAV.shop(x.al)); r.append(el("i", "rank", String(i + 1)), cover(x.al), row2(x.al.t, x.al.a + " · " + T("{0} la veulent, {1} l'ont", {0: fmtNum(x.r!.want), 1: fmtNum(x.r!.have)}))); return r; })] : []));
  };

  /* ---------- la liste : chercher, ajouter, importer ---------- */
  const book = el("section", "mv-list"); let inner: HTMLElement | null = null, q = "";
  const rows = () => {
    if (!inner) return; const k = ukey(q), L = sorted(list(), by).filter(r => !k || ukey(r.al.t + r.al.a).includes(k) || ukey(r.al.a + r.al.t).includes(k)); inner.replaceChildren(...L.map(r => {
      const al = r.al, e = isOwned(al) ? edOf(r) : null, b = btn("lrow", null, () => NAV.shop(al)), c = isOwned(al) ? costText(r) : "", d = row2(al.t, al.a); d.appendChild(el("small", "", e ? editionLine(e) : isOwned(al) ? T("édition non précisée") : T("Mis de côté"))); if (by === "asleep") d.lastElementChild!.textContent = history(r);
      b.append(myCover(al), d); if (c) b.appendChild(el("em", "mv-p" + (lowOf(r) == null ? " none" : ""), c)); return playRow(b, al, ctxOf); }));
    if (!L.length && !q) inner.appendChild(emptyState({icon: ICON.vinyl, title: T("Aucun vinyle pour l'instant"), text: ""}));
  };
  const imp = btn("big ghost", null, () => importSheet("coll")), scan = btn("big ghost", null, () => { SET.shopTab = "scan"; saveSet(); layer.close(); NAV.shop(null); }); imp.innerHTML = ICON.plus + "<span>" + T("Importer une liste") + "</span>"; scan.innerHTML = ICON.vinyl + "<span>" + T("Scanner un vinyle") + "</span>";
  const redo = () => { ({own, all} = shelfOf()); if (!list().length) { layer.close(); return; } n.textContent = String(list().length); f.set(sorted(list(), by)); value(); rows(); };
  body.append(chips, book, val, hot); drawBy(); f.set(sorted(list(), by)); n.textContent = String(list().length); value();
  listSearch(book, {S: Q, mine: () => owned() as unknown as Album[], draw: (box, s) => { inner = el("div", "olist"); q = s; box.appendChild(inner); rows(); }, open: al => NAV.shop(al), addName: t => T("Ajouter {0} à mes vinyles", {0: t}), add: al => { toggleOwned(al); toast(T("Ajouté à tes vinyles")); }, acts: [imp, scan]});
  offs.push(onChange(what => { if (what === "vinyl" || what === "side" || what === "heart") redo(); }));
  void fill(alive, () => { value(); f.again(); rows(); }, 40).then(() => { if (alive()) value(); }); requestAnimationFrame(() => h.focus({preventScroll: true}));
}
