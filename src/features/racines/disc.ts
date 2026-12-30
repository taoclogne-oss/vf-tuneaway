/* Le disque d'un genre : un vrai vinyle, la pochette au milieu, la même image en petit et en grand. */
import {el} from "../../core/dom";
import {coverAt, faceOf} from "./faces";
import {info} from "./graph";

export function genreDisc(id: string, px: number, cls = ""): HTMLElement {
  const d = el("i", "ra-d" + (cls ? " " + cls : "")), al = faceOf(id); d.setAttribute("aria-hidden", "true"); d.style.setProperty("--a", info(id)?.color || "#888");
  if (al) { const im = new Image(); im.alt = ""; im.decoding = "async"; im.referrerPolicy = "no-referrer"; im.draggable = false; im.onload = () => im.classList.add("ok"); im.onerror = () => im.remove(); im.src = coverAt(al, px); d.appendChild(im); }
  return d;
}
/** ville · pays · années, sans répéter deux fois le même nom */
export function whereWhen(id: string): string {
  const x = info(id); if (!x) return ""; const same = x.ville.toLowerCase().includes(x.pays.toLowerCase());   // « Sud-Ouest des États-Unis » dit déjà le pays
  return [x.ville !== x.pays ? x.ville : "", same && x.ville !== x.pays ? "" : x.pays, /\d/.test(x.annees) ? x.annees.replace(/\s/g, "") : ""].filter(Boolean).join(" · ");
}
export const WIKI = "https://en.wikipedia.org/wiki/Category:Music_genres";
export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
