import { open } from "@tauri-apps/plugin-dialog";
import { BaseDirectory, copyFile, mkdir, readFile, remove, stat } from "@tauri-apps/plugin-fs";
import type { Adjunto, EstadoEspacio, Sesion } from "../lib/tipos";
import { ahoraISO, uuid } from "../lib/util";
import { consultar, ejecutar } from "./conexion";

export const MB = 1_048_576;
export const AVISO_ESPACIO = 0.9;

export async function estadoEspacio(idConsultorio: string): Promise<EstadoEspacio> {
  const c = await consultar<{ limite_espacio_mb: number }>(
    "SELECT limite_espacio_mb FROM consultorio WHERE id_consultorio = $1",
    [idConsultorio],
  );
  const u = await consultar<{ usado: number }>(
    "SELECT COALESCE(SUM(tamano_bytes), 0) AS usado FROM archivo_adjunto WHERE id_consultorio = $1 AND deleted_at IS NULL",
    [idConsultorio],
  );
  const limite = (c[0]?.limite_espacio_mb ?? 1024) * MB;
  const usado = u[0]?.usado ?? 0;
  return { usado, limite, porcentaje: limite > 0 ? usado / limite : 1 };
}

export async function actualizarLimiteMb(idConsultorio: string, mb: number): Promise<void> {
  const e = await estadoEspacio(idConsultorio);
  if (!Number.isInteger(mb) || mb < 1 || mb > 1024) throw new Error("El límite debe estar entre 1 y 1024 MB.");
  if (mb * MB < e.usado) throw new Error("El límite no puede ser menor al espacio que ya se usa.");
  await ejecutar("UPDATE consultorio SET limite_espacio_mb = $2, updated_at = $3 WHERE id_consultorio = $1", [
    idConsultorio,
    mb,
    ahoraISO(),
  ]);
}

export async function listarAdjuntos(idExpediente: string): Promise<Adjunto[]> {
  return consultar<Adjunto>(
    "SELECT * FROM archivo_adjunto WHERE id_expediente = $1 AND deleted_at IS NULL ORDER BY created_at ASC",
    [idExpediente],
  );
}

/** Abre el Finder, valida tipo y espacio, copia la foto a la carpeta de datos y la registra. */
export async function adjuntarImagen(idExpediente: string, sesion: Sesion): Promise<Adjunto | null> {
  const ruta = await open({
    multiple: false,
    directory: false,
    filters: [{ name: "Imágenes JPG o PNG", extensions: ["jpg", "jpeg", "png"] }],
  });
  if (!ruta) return null;

  const nombreOriginal = ruta.split(/[\\/]/).pop() ?? "imagen";
  const ext = (nombreOriginal.split(".").pop() ?? "").toLowerCase();
  if (!["jpg", "jpeg", "png"].includes(ext)) throw new Error("Solo se permiten imágenes JPG o PNG.");
  const mime = ext === "png" ? "image/png" : "image/jpeg";

  const info = await stat(ruta);
  const espacio = await estadoEspacio(sesion.idConsultorio);
  if (espacio.usado + info.size > espacio.limite) {
    throw new Error("No hay espacio suficiente: se alcanzó el límite de almacenamiento del consultorio.");
  }

  const id = uuid();
  const relativa = `fotos/${id}.${ext === "jpeg" ? "jpg" : ext}`;
  await mkdir("fotos", { baseDir: BaseDirectory.AppData, recursive: true });
  await copyFile(ruta, relativa, { toPathBaseDir: BaseDirectory.AppData });

  const ahora = ahoraISO();
  try {
    await ejecutar(
      `INSERT INTO archivo_adjunto (id_archivo, id_expediente, id_consultorio, nombre_archivo, tipo_mime, tamano_bytes, ruta_local, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)`,
      [id, idExpediente, sesion.idConsultorio, nombreOriginal, mime, info.size, relativa, ahora],
    );
  } catch (error) {
    await remove(relativa, { baseDir: BaseDirectory.AppData }).catch(() => undefined);
    throw error;
  }
  return {
    id_archivo: id,
    id_expediente: idExpediente,
    id_consultorio: sesion.idConsultorio,
    nombre_archivo: nombreOriginal,
    tipo_mime: mime,
    tamano_bytes: info.size,
    ruta_local: relativa,
    created_at: ahora,
  };
}

/** Baja lógica del registro y borrado del archivo en disco (libera espacio). */
export async function eliminarAdjunto(a: Adjunto): Promise<void> {
  const ahora = ahoraISO();
  await ejecutar("UPDATE archivo_adjunto SET deleted_at = $2, updated_at = $2 WHERE id_archivo = $1", [a.id_archivo, ahora]);
  if (a.ruta_local) await remove(a.ruta_local, { baseDir: BaseDirectory.AppData }).catch(() => undefined);
}

/** Lee la foto desde disco y devuelve una URL temporal para mostrarla (no requiere el protocolo asset). */
export async function urlDeImagen(a: Adjunto): Promise<string> {
  if (!a.ruta_local) throw new Error("La foto no tiene ruta local.");
  const bytes = await readFile(a.ruta_local, { baseDir: BaseDirectory.AppData });
  return URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: a.tipo_mime }));
}
