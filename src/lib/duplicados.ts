import { normalizar } from "./util";

export function distanciaLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previa = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const actual = [i];
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      actual[j] = Math.min(previa[j] + 1, actual[j - 1] + 1, previa[j - 1] + costo);
    }
    previa = actual;
  }
  return previa[b.length];
}

/** Similitud entre 0 y 1 de dos nombres completos, ignorando acentos, mayúsculas y espacios repetidos. */
export function similitudNombres(a: string, b: string): number {
  const x = normalizar(a);
  const y = normalizar(b);
  const largo = Math.max(x.length, y.length);
  if (largo === 0) return 1;
  return 1 - distanciaLevenshtein(x, y) / largo;
}
