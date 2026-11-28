import type { Campo, DatosClinicos, EstructuraPlantilla, ValorCampo } from "./tipos";
import { hoyISO } from "./util";

const CURP = /^[A-Z]{4}\d{6}[HMX][A-Z]{2}[A-Z]{3}[A-Z0-9]\d$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const curpValida = (curp: string): boolean => CURP.test(curp);
export const emailValido = (email: string): boolean => EMAIL.test(email);

export function fechaValida(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

export const fechaNoFutura = (iso: string): boolean => iso <= hoyISO();

function estaVacio(v: ValorCampo | undefined): boolean {
  if (v === undefined || v === null) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  return Number.isNaN(v);
}

function validarCampo(c: Campo, v: ValorCampo | undefined): string | null {
  if (v === undefined || estaVacio(v)) return c.requerido ? "Este campo es obligatorio." : null;
  switch (c.tipo) {
    case "numero":
    case "escala": {
      const n = Number(v);
      if (!Number.isFinite(n)) return "Escribe un número válido.";
      if (c.min !== undefined && n < c.min) return `El valor mínimo es ${c.min}.`;
      if (c.max !== undefined && n > c.max) return `El valor máximo es ${c.max}.`;
      return null;
    }
    case "fecha":
      return typeof v === "string" && fechaValida(v) ? null : "Fecha no válida.";
    case "seleccion":
      return typeof v === "string" && (c.opciones ?? []).includes(v) ? null : "Elige una opción de la lista.";
    case "multiseleccion":
      return Array.isArray(v) && v.every((x) => (c.opciones ?? []).includes(x)) ? null : "Opción no válida.";
    default:
      return null;
  }
}

/** Devuelve un mapa campo → mensaje de error. Vacío si todo es válido. */
export function validarDatos(estructura: EstructuraPlantilla, datos: DatosClinicos): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const s of estructura.secciones) {
    for (const c of s.campos) {
      const e = validarCampo(c, datos[c.id]);
      if (e) errores[c.id] = e;
    }
  }
  return errores;
}

/** Quita campos vacíos y deja solo los definidos en la plantilla. */
export function limpiarDatos(estructura: EstructuraPlantilla, datos: DatosClinicos): DatosClinicos {
  const limpio: DatosClinicos = {};
  for (const s of estructura.secciones) {
    for (const c of s.campos) {
      const v = datos[c.id];
      if (v === undefined || estaVacio(v)) continue;
      limpio[c.id] = c.tipo === "numero" || c.tipo === "escala" ? Number(v) : typeof v === "string" ? v.trim() : v;
    }
  }
  return limpio;
}
