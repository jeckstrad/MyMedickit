import { open, save } from "@tauri-apps/plugin-dialog";
import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { ahoraISO, hoyISO } from "../lib/util";
import { transaccion } from "./conexion";

/** Orden de padres a hijos (para restaurar); se invierte para vaciar. */
export const TABLAS = [
  "consultorio",
  "personal_medico",
  "cuenta_consultorio",
  "paciente",
  "plantilla_expediente",
  "expediente",
  "archivo_adjunto",
  "historial_modificacion",
] as const;

type Tabla = (typeof TABLAS)[number];
type Fila = Record<string, string | number | null>;

export interface PaqueteRespaldo {
  aplicacion: "MyMedickit";
  formato_version: number;
  esquema_version: number;
  exportado_en: string;
  tablas: Record<Tabla, Fila[]>;
}

const FORMATO_ACTUAL = 1;
const ESQUEMA_ACTUAL = 1;

/** Exporta todas las tablas a un .json elegido en el Finder. Devuelve la ruta o null si se canceló. */
export async function exportarRespaldo(): Promise<string | null> {
  const tablas = {} as Record<Tabla, Fila[]>;
  await transaccion(async (tx) => {
    for (const t of TABLAS) tablas[t] = await tx.consultar<Fila>(`SELECT * FROM ${t}`);
  });
  const paquete: PaqueteRespaldo = {
    aplicacion: "MyMedickit",
    formato_version: FORMATO_ACTUAL,
    esquema_version: ESQUEMA_ACTUAL,
    exportado_en: ahoraISO(),
    tablas,
  };
  const ruta = await save({
    defaultPath: `MyMedickit-respaldo-${hoyISO()}.json`,
    filters: [{ name: "Respaldo de MyMedickit", extensions: ["json"] }],
  });
  if (!ruta) return null;
  await writeTextFile(ruta, JSON.stringify(paquete, null, 2));
  return ruta;
}

/** Valida estructura y versión; lanza un error claro si algo no cuadra. No toca la base. */
export function validarPaquete(x: unknown): PaqueteRespaldo {
  const falla = (m: string): never => {
    throw new Error(`Respaldo no válido: ${m}`);
  };
  if (typeof x !== "object" || x === null) return falla("el archivo no tiene el formato esperado.");
  const p = x as Record<string, unknown>;
  if (p.aplicacion !== "MyMedickit") return falla("no es un respaldo de MyMedickit.");
  if (typeof p.formato_version !== "number" || p.formato_version > FORMATO_ACTUAL) {
    return falla("fue creado con una versión más reciente de MyMedickit. Actualiza la aplicación.");
  }
  if (typeof p.esquema_version !== "number" || p.esquema_version > ESQUEMA_ACTUAL) {
    return falla("su esquema de datos es más reciente que el de esta aplicación.");
  }
  if (typeof p.tablas !== "object" || p.tablas === null) return falla("faltan las tablas.");
  const tablas = p.tablas as Record<string, unknown>;
  for (const t of TABLAS) {
    const filas = tablas[t];
    if (!Array.isArray(filas)) return falla(`falta la tabla ${t}.`);
    for (const fila of filas) {
      if (typeof fila !== "object" || fila === null || Array.isArray(fila)) return falla(`una fila de ${t} está mal formada.`);
      for (const valor of Object.values(fila)) {
        if (valor !== null && typeof valor !== "string" && typeof valor !== "number") {
          return falla(`una fila de ${t} contiene un valor no permitido.`);
        }
      }
    }
  }
  if ((tablas.consultorio as Fila[]).length === 0) return falla("no incluye ningún consultorio.");
  if ((tablas.cuenta_consultorio as Fila[]).length === 0) return falla("no incluye ninguna cuenta de acceso.");
  for (const fila of tablas.expediente as Fila[]) {
    try {
      JSON.parse(String(fila.datos_clinicos));
    } catch {
      return falla("un expediente tiene datos clínicos ilegibles.");
    }
  }
  return x as PaqueteRespaldo;
}

/** Abre el Finder, lee y valida el .json. Devuelve null si se canceló. */
export async function leerRespaldo(): Promise<PaqueteRespaldo | null> {
  const ruta = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Respaldo de MyMedickit", extensions: ["json"] }],
  });
  if (!ruta) return null;
  let contenido: unknown;
  try {
    contenido = JSON.parse(await readTextFile(ruta));
  } catch {
    throw new Error("Respaldo no válido: el archivo no es un JSON legible.");
  }
  return validarPaquete(contenido);
}

/**
 * Reemplaza todos los datos locales por los del respaldo, en una sola transacción:
 * si algo falla (incluida una llave foránea rota al confirmar), no se cambia nada.
 */
export async function restaurarRespaldo(p: PaqueteRespaldo): Promise<void> {
  await transaccion(async (tx) => {
    await tx.ejecutar("PRAGMA defer_foreign_keys = ON");
    for (const t of [...TABLAS].reverse()) await tx.ejecutar(`DELETE FROM ${t}`);
    for (const t of TABLAS) {
      const columnas = (await tx.consultar<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name);
      for (const fila of p.tablas[t]) {
        const llaves = Object.keys(fila).filter((k) => columnas.includes(k));
        if (llaves.length === 0) throw new Error(`Respaldo no válido: una fila de ${t} no tiene columnas reconocidas.`);
        const marcadores = llaves.map((_, i) => `$${i + 1}`).join(", ");
        await tx.ejecutar(
          `INSERT INTO ${t} (${llaves.join(", ")}) VALUES (${marcadores})`,
          llaves.map((k) => fila[k]),
        );
      }
    }
  });
}
