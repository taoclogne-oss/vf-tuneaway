/* « MES GOÛTS » : le bilan, page par page, fait seulement de TES réponses (aucun compteur d'écoute), puis une image à partager.
   Une réponse = un disque : il sort de sa pochette, il tourne pendant son extrait. Tes mots prennent toute la page.
   Trois étages fixes : le fil en haut, la page au milieu (elle seule défile), ce qu'on entend et les boutons en bas. */
import "../collection/recap.css";
import "../racines/racines.css";
import "./portrait.css";
import {el, btn, svgBtn, link, outArrow, ICON} from "../../core/dom";
import {SET} from "../../core/store";
import {ukey} from "../../core/util";
import {sceneById} from "../discovery/discover";
import {COUNTRIES} from "../../data/countries";
import {appleAff} from "../money/money";
import {coverAt, faceOf} from "../racines/faces";
import {genreDisc} from "../racines/disc";
import {drawMap, screenCop, loadLand, poster, foot, text, jpg, loadPic, drawable, round, shareFile, INK, MUT, FAINT, type LL} from "../../shared/poster";
import {t as T, quote, countryName} from "../../i18n/i18n";
import {portrait, ofYear, posterPick, questionById, type Answer} from "./tastes";
import {answerPic, answerText} from "./ui-tastes";
import {hear, hearing, hush, onEnded, warm, clipName} from "./sound";
import {lamp} from "../../app/aura";

const FR = new Map((COUNTRIES as unknown as {c: string; name: string}[]).map(c => [c.c, c.name]));
const label = (a: Answer) => T(questionById(a.q)!.s);
const placeOf = (id?: string) => { const s = id ? sceneById(id) : null; return s ? s.lieu.split(" · ")[0] + " · " + countryName(s.pays, FR.get(s.pays) || s.pays) : ""; };
/** ce qu'on entend : le morceau, un titre de l'artiste, ou le disque qui représente le genre */
const face = (a: Answer) => a.k === "genre" && a.g ? faceOf(a.g) : null;
const clip = (a: Answer): Pick<Answer, "k" | "am"> => { const al = face(a); return al ? {k: "artist", am: Number(al.id) || undefined} : a; };
/** les pochettes jetées en tas : décalage (en largeurs de pochette) et angle ; la première réponse est sur le dessus */
const PILE: [number, number, number][] = [[0, .06, -4], [-.54, -.36, 9], [.52, -.42, -8], [-.58, .48, -12], [.56, .52, 10], [.02, -.72, 4], [-.04, .84, -6], [-1.02, .06, 6], [1.02, .04, -5]];

/** un vinyle avec cette image au centre */
function disc(cover?: string | null): HTMLElement {
  const d = el("i", "ra-d"); d.setAttribute("aria-hidden", "true"); d.style.setProperty("--a", "var(--cop)");
  if (cover) { const im = new Image(); im.alt = ""; im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.onload = () => im.classList.add("ok"); im.onerror = () => im.remove(); im.src = cover.replace(/\/\d+x\d+bb\./, "/600x600bb."); d.appendChild(im); }
  return d;
}
/** des mots sur toute la page : plus c'est court, plus c'est grand, et le mot le plus long tient toujours */
function words(s: string): HTMLElement {
  const h = el("h1", "pt-say", s), long = /[\u3040-\u30ff\u4e00-\u9fff]/.test(s) ? 4 : Math.max(...s.split(/\s+/).map(w => w.length));
  h.style.setProperty("--w", String(Math.max(4, long))); h.dataset.z = String(s.length < 16 ? 1 : s.length < 40 ? 2 : s.length < 90 ? 3 : 4); return h;
}

/** un titre : court, il tient sur une ligne ; long, il se resserre */
function title(s: string, slim: boolean): HTMLElement { const h = el("h1", s.length > 26 ? "long" : slim ? "slim" : s.length < 14 ? "one" : "", s.replace(/-/g, "-\u2060")); h.style.setProperty("--w", String(Math.max(6, s.length))); return h; }

/** say : la réponse elle-même est le titre · fit : l'objet prend toute la place libre · main : le bouton de droite, à la place de « Suite » */
interface Page { kick: string; h: string; say?: true; fit?: true; snd?: Answer; draw?: (stage: HTMLElement, end: HTMLElement) => void; main?: () => HTMLElement }
let layer: HTMLElement | null = null;
export function openPortrait(year: number) {
  if (layer) return;
  const R = portrait(ofYear(year)), w = el("section", "recap"); w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.setAttribute("aria-label", T("Mes goûts"));
  (document.getElementById("app") || document.body).appendChild(w); layer = w;
  const under = ["views", "mini", "tabs"].map(id => document.getElementById(id)).concat([...document.querySelectorAll<HTMLElement>(".tq")]).filter((n): n is HTMLElement => !!n && !n.inert); under.forEach(n => { n.inert = true; });
  const top = el("header", "rc-top"), segs = el("div", "qz-bar"), body = el("div", "rc-body"), dock = el("div", "pt-dock"), nav = el("div", "rc-nav"), glow = lamp(w, "recap"), spots = new Map<Answer, HTMLElement>();
  let i = 0, cur: Answer | null = null;

  /* ---------- les objets ---------- */
  /** le disque d'une réponse, à moitié sorti de sa pochette ; un artiste ou un genre n'a que son disque */
  const record = (a: Answer) => { const r = el("div", "pt-rec" + (a.k === "song" ? "" : " bare")); r.appendChild(a.k === "genre" ? genreDisc(a.g || "", 600) : disc(a.cover)); if (a.k === "song") r.appendChild(answerPic(a, "xl")); spots.set(a, r); return r; };
  /** le même en petit, à toucher pour l'entendre */
  const tile = (a: Answer) => { const b = btn("pt-tile", null, () => { if (cur === a && hearing()) { hush(); mark(false); } else { play(a); } }); b.append(a.k === "song" ? answerPic(a) : a.k === "genre" ? genreDisc(a.g || "", 300) : disc(a.cover), el("b", "", answerText(a)), el("span", "", label(a))); spots.set(a, b); return b; };
  const grid = (L: Answer[], cls = "") => { const g = el("div", "pt-grid" + cls); L.forEach(a => g.appendChild(tile(a))); return g; };
  const why = (a: Answer) => el("p", "pt-why", quote(a.why!));

  /* ---------- 1. toutes les pochettes, en tas ---------- */
  const P: Page[] = [{kick: T("Ce que j'aime vraiment") + " · " + year, h: SET.name || T("Mes goûts"), snd: R.songs[0] || R.artists[0] || R.genres[0], fit: true, draw: (stage, end) => {
    const pics = [...R.songs, ...R.artists].filter(a => a.cover).slice(0, PILE.length), pile = el("div", "pt-pile");
    pics.forEach((a, k) => { const c = answerPic(a), [x, y, r] = PILE[k]; c.style.cssText = `--x:${x * 100}%;--y:${y * 100}%;--r:${r}deg;--d:${(pics.length - 1 - k) * 70}ms;z-index:${20 - k}`; pile.appendChild(c); });
    pile.dataset.n = String(pics.length < 5 ? 1 : pics.length < 7 ? 2 : 3); if (pics.length) stage.appendChild(pile); else if (R.genres[0]) stage.appendChild(record(R.genres[0]));
    /* la richesse : comptée dans tes réponses, jamais dans tes écoutes */
    const names = new Set([...R.songs.map(a => ukey(a.a)), ...R.artists.map(a => ukey(a.t))].filter(Boolean)), g = new Set(R.genres.map(a => a.g)), lands = new Set(R.genres.map(a => sceneById(a.g)?.pays).filter(Boolean)), d = el("div", "pbig tq-rich");
    [[names.size, names.size > 1 ? T("artistes") : T("artiste")], [g.size, g.size > 1 ? T("genres") : T("genre")], [lands.size > 1 ? lands.size : 0, T("pays")]].forEach(([n, l]) => { if (!n) return; const x = el("div"); x.append(el("b", "", String(n)), el("span", "", String(l))); d.appendChild(x); });
    end.appendChild(d);
  }}];
  /* ---------- 2. les moments : une page chacun, avec l'extrait ; à partir de six, les suivants ensemble ---------- */
  const solo = R.songs.length > 5 ? 4 : 5, more = R.songs.slice(solo);
  R.songs.slice(0, solo).forEach(a => P.push({kick: label(a), h: a.t, snd: a, fit: true, draw: (stage, end) => { stage.appendChild(record(a)); if (a.why) end.appendChild(why(a)); }}));
  if (more.length) P.push({kick: "", h: T("Ma bande-son"), snd: more[0], draw: stage => { stage.appendChild(grid(more, more.length === 2 ? " duo" : more.length < 5 ? " two" : "")); }});
  /* ---------- 3. les artistes : le premier en grand, les autres dessous ---------- */
  if (R.artists.length) { const [a, ...others] = R.artists; P.push({kick: label(a), h: a.t, snd: a, fit: true, draw: (stage, end) => { stage.appendChild(record(a)); if (a.why) end.appendChild(why(a)); if (others.length) end.appendChild(grid(others)); }}); }
  /* ---------- 4. les genres : leurs disques, et d'où ils viennent ---------- */
  if (R.genres.length === 1) { const a = R.genres[0]; P.push({kick: label(a), h: answerText(a), snd: a, fit: true, draw: (stage, end) => { stage.appendChild(record(a)); if (a.why) end.appendChild(why(a)); end.appendChild(el("p", "pt-line", placeOf(a.g))); }}); }
  else if (R.genres.length) P.push({kick: "", h: T("Mes genres"), snd: R.genres[0], draw: (stage, end) => {
    const sc = R.genres.map(a => sceneById(a.g)).filter(s => !!s).map(s => s!), cv = el("canvas", "rc-map"); stage.appendChild(grid(R.genres, R.genres.length === 2 ? " two" : ""));
    const box = el("div", "pt-map"); box.appendChild(cv); end.appendChild(box); end.classList.add("grow"); stage.classList.add("top");
    const paint = (l: GeoJSON.FeatureCollection | null) => { const W = Math.round(Math.min(box.clientWidth || 393, (box.clientHeight || 224) / .57)), k = Math.min(3, devicePixelRatio || 1); cv.style.width = W + "px"; cv.width = W * k; cv.height = Math.round(W * .57) * k; drawMap(cv.getContext("2d")!, l, 0, 0, cv.width, sc.map(s => s.ll as LL), k, screenCop()); }; requestAnimationFrame(() => loadLand().then(paint, () => paint(null)));
  }});
  /* ---------- 5. tes mots : une phrase par page ; à partir de cinq, les suivantes ensemble ---------- */
  const said = R.texts.length > 4 ? 3 : 4;
  R.texts.slice(0, said).forEach(a => P.push({kick: label(a), h: a.t, say: true}));
  if (R.texts.length > said) P.push({kick: "", h: T("Avec mes mots"), draw: stage => { stage.classList.add("list"); R.texts.slice(said).forEach(a => { const d = el("div", "pt-word"); d.append(el("p", "", quote(a.t)), el("span", "kick", label(a))); stage.appendChild(d); }); }});
  /* ---------- 6. l'image ---------- */
  let blob: Blob | null = null; P.push({kick: "", h: T("Mes goûts en une image"), fit: true, draw: stage => {
    const im = new Image(); im.className = "rc-img"; im.alt = T("Mes goûts en une image"); im.onload = () => { im.classList.add("in"); URL.revokeObjectURL(im.src); }; stage.appendChild(im);
    const show = (b: Blob | null) => { blob = b; if (!b || !im.isConnected) return; im.src = URL.createObjectURL(b); w.querySelector<HTMLButtonElement>(".pt-share")?.removeAttribute("disabled"); };
    if (blob) show(blob); else void tastesImage(posterPick(R), year).then(show);
  }, main: () => { const go = btn("big cop pt-share", null, async () => { if (blob) await shareFile(blob, "tuneaway-mes-gouts.jpg", "image/jpeg", T("Mes goûts sur Tuneaway")); }) as HTMLButtonElement; go.innerHTML = ICON.share + "<span></span>"; go.querySelector("span")!.textContent = T("Partager l'image"); go.disabled = !blob; return go; }});

  /* ---------- ce qu'on entend : le nom, la source, le bouton (toujours au même endroit) ---------- */
  const hrefOf = (a: Answer) => appleAff("https://music.apple.com/fr/" + (a.k === "song" ? "song/" : a.k === "artist" ? "artist/" : "album/") + clip(a).am);
  const drawDock = () => {
    dock.textContent = ""; const a = cur; dock.hidden = !a; if (!a) return; const own = P[i].h === answerText(a), c = clip(a), al = face(a), d = el("div");
    /* le titre de la page n'est pas répété ici : on y lit le morceau, et qui le joue */
    const t = a.k === "song" ? (own ? a.a || a.t : a.t) : clipName(c) || (al ? al.t : a.t), by = a.k === "song" ? (own ? "" : a.a || "") : al ? al.a : own ? "" : a.t;
    d.appendChild(el("b", "", t)); if (by && by !== t) d.appendChild(el("span", "pt-by", by));
    if (c.am) { const s = el("span", "pt-src"), l = link("", T("Écouter sur Apple Music"), hrefOf(a)); l.append(outArrow()); s.append(T("Extrait 30 s"), " · ", l); d.appendChild(s); }
    dock.appendChild(d); if (c.am) dock.appendChild(svgBtn("pt-pp", ICON.pause, T("Mettre en pause"), () => { if (hearing()) { hush(); mark(false); } else play(a); }));
  };
  /** le bouton et le disque disent la même chose que le son */
  const mark = (on: boolean) => {
    w.classList.toggle("live", on && !!cur && !!clip(cur).am); spots.forEach((n, a) => n.classList.toggle("on", a === cur)); const b = dock.querySelector<HTMLElement>(".pt-pp"); if (!b) return;
    b.innerHTML = on ? ICON.pause : ICON.play; b.setAttribute("aria-label", on ? T("Mettre en pause") : T("Écouter l'extrait"));
  };
  const play = (a: Answer) => {
    const c = clip(a), known = clipName(c); cur = a; drawDock(); glow(a.cover || face(a)?.cover); mark(!!c.am); if (!c.am) { hush(); return; }
    void hear(c).then(ok => { if (cur !== a || layer !== w) return; if (!ok) { mark(false); const s = dock.querySelector(".pt-src"); if (s) s.textContent = T("Pas d'extrait pour ce choix"); } else if (clipName(c) !== known) { drawDock(); mark(hearing()); } });
  };

  /* ---------- tourner les pages ---------- */
  const lit = [...R.songs, ...R.artists].map(a => a.cover).filter(c => !!c); P.forEach(() => segs.appendChild(el("i"))); onEnded(() => { if (layer === w) mark(false); });
  const end = () => { hush(); w.remove(); layer = null; under.forEach(n => { n.inert = false; }); document.removeEventListener("keydown", key, true); };
  top.append(segs, svgBtn("ib", ICON.x, T("Fermer"), end)); w.append(top, body, dock, nav);
  const show = (back = false) => {
    [...segs.children].forEach((x, k) => { x.className = k < i ? "ok" : k === i ? "on" : ""; }); const p = P[i]; spots.clear();
    const pg = el("div", "rc-page pt-page" + (back ? " back" : "")), stage = el("div", "pt-stage"), low = el("div", "pt-end");
    if (p.kick) pg.appendChild(el("div", "kick", p.kick)); if (p.say) stage.appendChild(words(p.h)); else pg.appendChild(title(p.h, !!p.main));
    pg.append(stage, low); body.replaceChildren(pg); body.scrollTop = 0; let room = stage; if (p.fit) { room = el("div", "pt-fit"); stage.classList.add("fit"); stage.appendChild(room); } p.draw?.(room, low); low.hidden = !low.childNodes.length;
    if (p.snd) play(p.snd); else { cur = null; hush(); drawDock(); mark(false); glow(lit[i % Math.max(1, lit.length)]); }        // toujours dans l'appui « Suite » : l'iPhone accepte le son
    const n = P[i + 1]?.snd; if (n) warm(clip(n));
    nav.textContent = ""; if (i) nav.appendChild(btn("big ghost", T("Retour"), () => turn(-1))); nav.appendChild(p.main ? p.main() : btn("big cop", T("Suite"), () => turn(1)));
  };
  const turn = (d: number) => { if (!P[i + d]) return; i += d; show(d < 0); };
  body.addEventListener("click", e => { if ((e.target as Element).closest("button,a")) return; const r = body.getBoundingClientRect(); turn((e.clientX - r.left) / r.width < .3 ? -1 : 1); });
  const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); end(); } else if (e.key === "ArrowRight") turn(1); else if (e.key === "ArrowLeft") turn(-1); };
  document.addEventListener("keydown", key, true); show();
}

/** l'affiche : le tas de pochettes, puis tes réponses en toutes lettres */
async function tastesImage(L: Answer[], year: number) {
  const W = 1080, H = 1920, S = 372, CY = 748, {cv, c} = await poster(W, H, SET.name || "Tuneaway", T("Mes goûts") + " " + year, L.find(a => a.cover)?.cover);
  const urlOf = (a: Answer) => drawable(a.cover || (a.g ? coverAt(faceOf(a.g), 600) : null), 620), withPic = L.filter(a => urlOf(a)).slice(0, PILE.length), pics = await Promise.all(withPic.map(a => loadPic(urlOf(a)))), kept = withPic.map((a, k) => ({a, im: pics[k]})).filter(x => x.im);
  kept.map((x, k) => ({...x, at: PILE[k]})).reverse().forEach(({a, im, at: [dx, dy, r]}) => {
    c.save(); c.translate(W / 2 + dx * S, CY + dy * S); c.rotate(r * Math.PI / 180); c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = 58; c.shadowOffsetY = 24; c.fillStyle = "#0b0b0d"; const h = S / 2;
    if (a.k === "song") { round(c, -h, -h, S, S, 26); c.fill(); c.shadowColor = "transparent"; c.clip(); c.drawImage(im!, -h, -h, S, S); }
    else {
      const q = h * 1.04; c.beginPath(); c.arc(0, 0, q, 0, 7); c.fill(); c.shadowColor = "transparent"; c.lineWidth = 1.2; c.strokeStyle = "rgba(255,255,255,.1)"; for (let k = q * .75; k < q * .985; k += 5) { c.beginPath(); c.arc(0, 0, k, 0, 7); c.stroke(); }
      c.save(); c.beginPath(); c.arc(0, 0, q * .72, 0, 7); c.clip(); c.drawImage(im!, -q * .72, -q * .72, q * 1.44, q * 1.44); c.restore(); c.beginPath(); c.arc(0, 0, q * .032, 0, 7); c.fillStyle = "#000"; c.fill();
    }
    c.restore();
  });
  /* sans aucune image (réseau coupé) : les lignes montent et prennent toute l'affiche */
  const rows = L.slice(0, kept.length ? 6 : 7), y0 = kept.length ? 1326 : 420, step = kept.length ? Math.min(80, 470 / Math.max(1, rows.length)) : 190;
  if (kept.length) { const g = c.createLinearGradient(0, 1080, 0, 1290); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.72)"); c.fillStyle = g; c.fillRect(0, 1080, W, H - 1080); }
  rows.forEach((a, k) => { const y = y0 + k * step; if (k) { c.fillStyle = FAINT; c.fillRect(80, y - step * .64, W - 160, 1.5); } text(c, label(a), 80, y, 500, 30, MUT, {max: 330}); text(c, answerText(a), 430, y, 720, 42, INK, {max: W - 510}); });
  await foot(c, W, H); return jpg(cv);
}
