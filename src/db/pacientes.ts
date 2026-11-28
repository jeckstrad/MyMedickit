import { similitudNombres } from "../lib/duplicados";
import { obtenerUmbralDuplicados } from "../lib/preferencias";
import type { Paciente, Sexo } from "../lib/tipos";
import { ahoraISO, normalizar, uuid } from "../lib/util";
import { consultar, ejecutar } from "./conexion";

export interface DatosPaciente {
  curp: string;
  nombre: string;
  apellidos: string;
  fecha_nacimiento: string;
  sexo: Sexo;
  telefono: string;
  email: string;
}

export interface Coincidencia {
  paciente: Paciente;
  similitud: number;
}

const vacioANull = (s: string): string | null => (s.trim() === "" ? null : s.trim());

/** Lista pacientes activos; la búsqueda ignora acentos y mayúsculas y acepta nombre, apellidos o CURP. */
export async function listarPacientes(busqueda = ""): Promise<Paciente[]> {
  const filas = await consultar<Paciente>("SELECT * FROM paciente WHERE deleted_at IS NULL ORDER BY apellidos, nombre");
  const tokens = normalizar(busqueda).split(" ").filter(Boolean);
  if (tokens.length === 0) return filas;
  return filas.filter((p) => {
    const texto = normalizar(`${p.nombre} ${p.apellidos} ${p.curp ?? ""}`);
    return tokens.every((t) => texto.includes(t));
  });
}

export async function obtenerPaciente(id: string): Promise<Paciente | null> {
  const filas = await consultar<Paciente>("SELECT * FROM paciente WHERE id_paciente = $1 AND deleted_at IS NULL", [id]);
  return filas[0] ?? null;
}

export async function curpEnUso(curp: string, excluirId?: string): Promise<boolean> {
  const filas = await consultar<{ n: number }>(
    "SELECT COUNT(*) AS n FROM paciente WHERE curp = $1 AND deleted_at IS NULL AND id_paciente <> $2",
    [curp.trim().toUpperCase(), excluirId ?? ""],
  );
  return (filas[0]?.n ?? 0) > 0;
}

/** Pacientes con la misma fecha de nacimiento y nombre completo parecido (umbral configurable). */
export async function buscarDuplicados(
  d: Pick<DatosPaciente, "nombre" | "apellidos" | "fecha_nacimiento">,
  excluirId?: string,
): Promise<Coincidencia[]> {
  const umbral = obtenerUmbralDuplicados();
  const candidatos = await consultar<Paciente>(
    "SELECT * FROM paciente WHERE deleted_at IS NULL AND fecha_nacimiento = $1 AND id_paciente <> $2",
    [d.fecha_nacimiento, excluirId ?? ""],
  );
  const nuevo = `${d.nombre} ${d.apellidos}`;
  return candidatos
    .map((paciente) => ({ paciente, similitud: similitudNombres(nuevo, `${paciente.nombre} ${paciente.apellidos}`) }))
    .filter((c) => c.similitud >= umbral)
    .sort((a, b) => b.similitud - a.similitud);
}

export async function crearPaciente(d: DatosPaciente): Promise<string> {
  const id = uuid();
  const ahora = ahoraISO();
  await ejecutar(
    `INSERT INTO paciente (id_paciente, curp, nombre, apellidos, fecha_nacimiento, sexo, telefono, email, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)`,
    [id, vacioANull(d.curp)?.toUpperCase() ?? null, d.nombre.trim(), d.apellidos.trim(), d.fecha_nacimiento, d.sexo, vacioANull(d.telefono), vacioANull(d.email), ahora],
  );
  return id;
}

export async function actualizarPaciente(id: string, d: DatosPaciente): Promise<void> {
  await ejecutar(
    `UPDATE paciente
        SET curp = $2, nombre = $3, apellidos = $4, fecha_nacimiento = $5, sexo = $6, telefono = $7, email = $8, updated_at = $9
      WHERE id_paciente = $1 AND deleted_at IS NULL`,
    [id, vacioANull(d.curp)?.toUpperCase() ?? null, d.nombre.trim(), d.apellidos.trim(), d.fecha_nacimiento, d.sexo, vacioANull(d.telefono), vacioANull(d.email), ahoraISO()],
  );
}

/** Baja lógica: el registro se conserva con deleted_at. */
export async function bajaPaciente(id: string): Promise<void> {
  const ahora = ahoraISO();
  await ejecutar("UPDATE paciente SET deleted_at = $2, updated_at = $2 WHERE id_paciente = $1 AND deleted_at IS NULL", [id, ahora]);
}
