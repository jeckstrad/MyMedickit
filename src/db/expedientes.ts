import type {
  DatosClinicos,
  Expediente,
  ExpedienteReciente,
  EstructuraPlantilla,
  Plantilla,
  Sesion,
  TipoRegistro,
  Version,
} from "../lib/tipos";
import { ahoraISO, uuid } from "../lib/util";
import { limpiarDatos, validarDatos } from "../lib/validacion";
import { consultar, transaccion } from "./conexion";

interface FilaExpediente extends Omit<Expediente, "datos"> {
  datos_clinicos: string;
  nombre_paciente?: string;
}

function mapear<T extends Expediente>(f: FilaExpediente): T {
  const { datos_clinicos, ...resto } = f;
  return { ...resto, datos: JSON.parse(datos_clinicos) as DatosClinicos } as unknown as T;
}

const SELECT_EXPEDIENTE = `
  SELECT e.*, p.nombre || ' ' || p.apellidos AS nombre_personal`;

/* ----------------------------- Plantillas ----------------------------- */

export async function plantillaActiva(tipo: TipoRegistro): Promise<Plantilla> {
  const filas = await consultar<{
    id_plantilla: string;
    nombre_plantilla: string;
    especialidad: string;
    version: number;
    estructura_campos: string;
  }>("SELECT * FROM plantilla_expediente WHERE activa = 1 AND deleted_at IS NULL ORDER BY version DESC");
  for (const f of filas) {
    const estructura = JSON.parse(f.estructura_campos) as EstructuraPlantilla;
    if (estructura.tipo_registro === tipo) {
      return {
        id_plantilla: f.id_plantilla,
        nombre_plantilla: f.nombre_plantilla,
        especialidad: f.especialidad,
        version: f.version,
        estructura,
      };
    }
  }
  throw new Error("No se encontró la plantilla de expediente. Reinicia la aplicación e inténtalo de nuevo.");
}

export async function plantillaPorId(id: string): Promise<Plantilla> {
  const filas = await consultar<{
    id_plantilla: string;
    nombre_plantilla: string;
    especialidad: string;
    version: number;
    estructura_campos: string;
  }>("SELECT * FROM plantilla_expediente WHERE id_plantilla = $1", [id]);
  const f = filas[0];
  if (!f) throw new Error("La plantilla de este expediente ya no existe.");
  return {
    id_plantilla: f.id_plantilla,
    nombre_plantilla: f.nombre_plantilla,
    especialidad: f.especialidad,
    version: f.version,
    estructura: JSON.parse(f.estructura_campos) as EstructuraPlantilla,
  };
}

/* ----------------------------- Consultas ----------------------------- */

/** Valoración y notas del paciente, en orden cronológico. */
export async function listarExpedientesPaciente(idPaciente: string): Promise<Expediente[]> {
  const filas = await consultar<FilaExpediente>(
    `${SELECT_EXPEDIENTE}
       FROM expediente e
       JOIN personal_medico p ON p.id_personal = e.id_personal
      WHERE e.id_paciente = $1 AND e.deleted_at IS NULL
      ORDER BY e.fecha_creacion ASC`,
    [idPaciente],
  );
  return filas.map((f) => mapear<Expediente>(f));
}

export async function listarRecientes(idConsultorio: string, limite = 50): Promise<ExpedienteReciente[]> {
  const filas = await consultar<FilaExpediente>(
    `SELECT e.*, p.nombre || ' ' || p.apellidos AS nombre_personal, pa.nombre || ' ' || pa.apellidos AS nombre_paciente
       FROM expediente e
       JOIN personal_medico p ON p.id_personal = e.id_personal
       JOIN paciente pa ON pa.id_paciente = e.id_paciente AND pa.deleted_at IS NULL
      WHERE e.id_consultorio = $1 AND e.deleted_at IS NULL
      ORDER BY e.fecha_creacion DESC
      LIMIT $2`,
    [idConsultorio, limite],
  );
  return filas.map((f) => mapear<ExpedienteReciente>(f));
}

export async function resumenInicio(idConsultorio: string): Promise<{ pacientes: number; expedientes: number }> {
  const p = await consultar<{ n: number }>("SELECT COUNT(*) AS n FROM paciente WHERE deleted_at IS NULL");
  const e = await consultar<{ n: number }>(
    `SELECT COUNT(*) AS n FROM expediente e
       JOIN paciente pa ON pa.id_paciente = e.id_paciente AND pa.deleted_at IS NULL
      WHERE e.id_consultorio = $1 AND e.deleted_at IS NULL`,
    [idConsultorio],
  );
  return { pacientes: p[0]?.n ?? 0, expedientes: e[0]?.n ?? 0 };
}

/* ----------------------------- Escritura ----------------------------- */

export interface NuevoExpediente {
  idPaciente: string;
  tipo: TipoRegistro;
  plantilla: Plantilla;
  datos: DatosClinicos;
  idPadre?: string | null;
}

export async function crearExpediente(n: NuevoExpediente, sesion: Sesion): Promise<string> {
  if (!sesion.idPersonal) throw new Error("Tu cuenta no está asociada a un profesional; no puede firmar expedientes.");
  const datos = limpiarDatos(n.plantilla.estructura, n.datos);
  if (Object.keys(validarDatos(n.plantilla.estructura, datos)).length > 0) {
    throw new Error("Revisa los campos marcados antes de guardar.");
  }
  const id = uuid();
  const ahora = ahoraISO();

  await transaccion(async (tx) => {
    if (n.tipo === "nota_evolucion") {
      const padre = await tx.consultar<{ id_expediente: string }>(
        `SELECT id_expediente FROM expediente
          WHERE id_expediente = $1 AND id_paciente = $2 AND tipo_registro = 'valoracion_inicial' AND deleted_at IS NULL`,
        [n.idPadre ?? "", n.idPaciente],
      );
      if (padre.length === 0) throw new Error("La nota debe ligarse a una valoración inicial vigente del mismo paciente.");
    } else if (n.idPadre) {
      throw new Error("Solo las notas de evolución se ligan a una valoración.");
    }
    await tx.ejecutar(
      `INSERT INTO expediente
         (id_expediente, id_expediente_padre, id_paciente, id_consultorio, id_personal, id_plantilla, tipo_registro, datos_clinicos, fecha_creacion, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)`,
      [id, n.idPadre ?? null, n.idPaciente, sesion.idConsultorio, sesion.idPersonal, n.plantilla.id_plantilla, n.tipo, JSON.stringify(datos), ahora],
    );
  });
  return id;
}

/**
 * Edita un expediente: en una sola transacción guarda la versión anterior en
 * historial_modificacion y luego actualiza datos_clinicos. Devuelve false si no hubo cambios.
 */
export async function editarExpediente(
  idExpediente: string,
  plantilla: Plantilla,
  datosNuevos: DatosClinicos,
  motivo: string,
  sesion: Sesion,
): Promise<boolean> {
  if (!sesion.idPersonal) throw new Error("Tu cuenta no está asociada a un profesional; no puede modificar expedientes.");
  const datos = limpiarDatos(plantilla.estructura, datosNuevos);
  if (Object.keys(validarDatos(plantilla.estructura, datos)).length > 0) {
    throw new Error("Revisa los campos marcados antes de guardar.");
  }
  const nuevoJson = JSON.stringify(datos);

  return transaccion(async (tx) => {
    const actual = await tx.consultar<{ datos_clinicos: string; bloqueado: number }>(
      "SELECT datos_clinicos, bloqueado FROM expediente WHERE id_expediente = $1 AND deleted_at IS NULL",
      [idExpediente],
    );
    if (actual.length === 0) throw new Error("El expediente ya no existe.");
    if (actual[0].bloqueado === 1) throw new Error("El expediente está bloqueado y no admite cambios.");
    // Comparación canónica: el orden de las llaves no cuenta como cambio.
    const anterior = JSON.parse(actual[0].datos_clinicos) as DatosClinicos;
    if (JSON.stringify(ordenar(anterior)) === JSON.stringify(ordenar(datos))) return false;

    const ahora = ahoraISO();
    await tx.ejecutar(
      `INSERT INTO historial_modificacion (id_historial, id_expediente, id_personal, datos_anteriores, motivo_cambio, fecha_modificacion, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $6)`,
      [uuid(), idExpediente, sesion.idPersonal, actual[0].datos_clinicos, motivo.trim() || null, ahora],
    );
    await tx.ejecutar("UPDATE expediente SET datos_clinicos = $2, updated_at = $3 WHERE id_expediente = $1", [
      idExpediente,
      nuevoJson,
      ahora,
    ]);
    return true;
  });
}

function ordenar(d: DatosClinicos): DatosClinicos {
  return Object.fromEntries(Object.entries(d).sort(([a], [b]) => a.localeCompare(b)));
}

/** Baja lógica. Si es una valoración, sus notas de evolución también se dan de baja. */
export async function bajaExpediente(idExpediente: string): Promise<void> {
  const ahora = ahoraISO();
  await transaccion(async (tx) => {
    await tx.ejecutar(
      `UPDATE expediente SET deleted_at = $2, updated_at = $2
        WHERE (id_expediente = $1 OR id_expediente_padre = $1) AND deleted_at IS NULL`,
      [idExpediente, ahora],
    );
  });
}

export async function listarHistorial(idExpediente: string): Promise<Version[]> {
  const filas = await consultar<{
    id_historial: string;
    id_expediente: string;
    nombre_personal: string;
    datos_anteriores: string;
    motivo_cambio: string | null;
    fecha_modificacion: string;
  }>(
    `SELECT h.id_historial, h.id_expediente, p.nombre || ' ' || p.apellidos AS nombre_personal,
            h.datos_anteriores, h.motivo_cambio, h.fecha_modificacion
       FROM historial_modificacion h
       JOIN personal_medico p ON p.id_personal = h.id_personal
      WHERE h.id_expediente = $1 AND h.deleted_at IS NULL
      ORDER BY h.fecha_modificacion DESC`,
    [idExpediente],
  );
  return filas.map((f) => ({
    id_historial: f.id_historial,
    id_expediente: f.id_expediente,
    nombre_personal: f.nombre_personal,
    datos: JSON.parse(f.datos_anteriores) as DatosClinicos,
    motivo_cambio: f.motivo_cambio,
    fecha_modificacion: f.fecha_modificacion,
  }));
}
