import { hashPassword, verificarPassword } from "../lib/hash";
import type { Rol, Sesion } from "../lib/tipos";
import { ahoraISO, uuid } from "../lib/util";
import { consultar, transaccion } from "./conexion";

export interface DatosRegistro {
  consultorio: { nombre: string; direccion: string; encargado: string; telefono: string };
  personal: { nombre: string; apellidos: string; especialidad: string; cedula: string };
  cuenta: { usuario: string; password: string };
}

export async function hayConsultorio(): Promise<boolean> {
  const filas = await consultar<{ n: number }>("SELECT COUNT(*) AS n FROM consultorio WHERE deleted_at IS NULL");
  return (filas[0]?.n ?? 0) > 0;
}

/** Primer arranque: crea consultorio, profesional y cuenta de administrador en una sola transacción. */
export async function registrarPrimerArranque(d: DatosRegistro): Promise<Sesion> {
  const idConsultorio = uuid();
  const idPersonal = uuid();
  const idCuenta = uuid();
  const usuario = d.cuenta.usuario.trim().toLowerCase();
  const passwordHash = await hashPassword(d.cuenta.password);
  const ahora = ahoraISO();

  await transaccion(async (tx) => {
    const existentes = await tx.consultar<{ n: number }>("SELECT COUNT(*) AS n FROM consultorio WHERE deleted_at IS NULL");
    if ((existentes[0]?.n ?? 0) > 0) throw new Error("Ya existe un consultorio registrado en este equipo.");
    await tx.ejecutar(
      `INSERT INTO consultorio (id_consultorio, nombre, direccion, encargado, telefono, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $6)`,
      [idConsultorio, d.consultorio.nombre.trim(), d.consultorio.direccion.trim(), d.consultorio.encargado.trim(), d.consultorio.telefono.trim() || null, ahora],
    );
    await tx.ejecutar(
      `INSERT INTO personal_medico (id_personal, id_consultorio, nombre, apellidos, especialidad, cedula_profesional, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7)`,
      [idPersonal, idConsultorio, d.personal.nombre.trim(), d.personal.apellidos.trim(), d.personal.especialidad.trim(), d.personal.cedula.trim() || null, ahora],
    );
    await tx.ejecutar(
      `INSERT INTO cuenta_consultorio (id_cuenta, id_consultorio, id_personal, usuario_login, password_hash, rol, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, 'admin_consultorio', $6, $6)`,
      [idCuenta, idConsultorio, idPersonal, usuario, passwordHash, ahora],
    );
  });

  return {
    idCuenta,
    idConsultorio,
    idPersonal,
    rol: "admin_consultorio",
    usuario,
    nombre: `${d.personal.nombre.trim()} ${d.personal.apellidos.trim()}`,
  };
}

interface FilaCuenta {
  id_cuenta: string;
  id_consultorio: string;
  id_personal: string | null;
  usuario_login: string;
  password_hash: string;
  rol: Rol;
  nombre: string | null;
  apellidos: string | null;
}

export async function iniciarSesion(usuario: string, password: string): Promise<Sesion> {
  const filas = await consultar<FilaCuenta>(
    `SELECT c.id_cuenta, c.id_consultorio, c.id_personal, c.usuario_login, c.password_hash, c.rol, p.nombre, p.apellidos
       FROM cuenta_consultorio c
       LEFT JOIN personal_medico p ON p.id_personal = c.id_personal
      WHERE c.usuario_login = $1 AND c.activo = 1 AND c.deleted_at IS NULL`,
    [usuario.trim().toLowerCase()],
  );
  const cuenta = filas[0];
  // Se verifica siempre algo para no revelar si el usuario existe por el tiempo de respuesta.
  const hash = cuenta?.password_hash ?? "pbkdf2-sha256$210000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
  const correcta = await verificarPassword(password, hash);
  if (!cuenta || !correcta) throw new Error("Usuario o contraseña incorrectos.");
  return {
    idCuenta: cuenta.id_cuenta,
    idConsultorio: cuenta.id_consultorio,
    idPersonal: cuenta.id_personal,
    rol: cuenta.rol,
    usuario: cuenta.usuario_login,
    nombre: cuenta.nombre ? `${cuenta.nombre} ${cuenta.apellidos ?? ""}`.trim() : cuenta.usuario_login,
  };
}

export async function obtenerConsultorio(id: string): Promise<import("../lib/tipos").Consultorio> {
  const filas = await consultar<import("../lib/tipos").Consultorio>("SELECT * FROM consultorio WHERE id_consultorio = $1", [id]);
  if (!filas[0]) throw new Error("No se encontró el consultorio.");
  return filas[0];
}
