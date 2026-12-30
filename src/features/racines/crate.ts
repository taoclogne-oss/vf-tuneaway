/* Un bac sur mesure : quelques disques de chaque genre, dans l'ordre voulu, chacun avec sa raison d'être là. Toujours les artistes vérifiés du genre. */
import {makeStream, sceneById, type Stream} from "../discovery/discover";
import {akey} from "../../core/store";
import type {Album} from "../../core/types";
import {faceOf} from "./faces";

/** face = commencer par le disque qui représente le genre ; why = ce que le bac écrit sous le disque */
export interface Part { id: string; n: number; why: string; face?: boolean }
export function mixStream(parts: Part[], given: string[] = [], seenOk = true): Stream {
  const out = new Set(given), left = parts.filter(p => sceneById(p.id)).map(p => ({...p, st: null as Stream | null})); let k = 0;
  const st = {sc: sceneById(left[0]?.id || "") || sceneById("bossa")!, dec: null, adv: 0, seenOk, done: !left.length, give() { /* */ }} as unknown as Stream;
  st.next = async (n = 1) => {
    const got: Album[] = [];
    while (got.length < n && k < left.length) {
      const p = left[k]; if (p.n <= 0) { k++; continue; }
      let al: Album | null = null; const f = p.face ? faceOf(p.id) : null; p.face = false;
      if (f && !out.has(akey(f))) al = f;
      else { p.st = p.st || makeStream({sc: p.id, strict: true, seenOk, exclude: [...out]}); [al = null] = await p.st.next(1); if (!al) { if (p.st.done) k++; else p.n -= .25; continue; } }   // un artiste muet ne bloque pas le genre
      if (out.has(akey(al))) continue; out.add(akey(al)); p.n--; got.push({...al, why: p.why});
    }
    if (k >= left.length || left.slice(k).every(p => p.n <= 0)) st.done = true; return got;
  };
  return st;
}
