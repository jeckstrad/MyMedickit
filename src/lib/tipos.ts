export type Rol = "admin_consultorio" | "personal_medico" | "super_admin_dev";

export interface Sesion {
  idCuenta: string;
  idConsultorio: string;
  idPersonal: string | null;
  rol: Rol;
  usuario: string;
  nombre: string;
}

export interface Consultorio {
  id_consultorio: string;
  nombre: string;
  direccion: string;
  encargado: string;
  telefono: string | null;
  limite_espacio_mb: number;
}

export type Sexo = "M" | "F" | "O";

export interface Paciente {
  id_paciente: string;
  curp: string | null;
  nombre: string;
  apellidos: string;
  fecha_nacimiento: string;
  sexo: Sexo;
  telefono: string | null;
  email: string | null;
  foto_perfil: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type TipoRegistro = "valoracion_inicial" | "nota_evolucion" | "alta";

export type TipoCampo =
  | "texto"
  | "texto_largo"
  | "numero"
  | "fecha"
  | "seleccion"
  | "multiseleccion"
  | "escala";

export interface Campo {
  id: string;
  etiqueta: string;
  tipo: TipoCampo;
  requerido: boolean;
  opciones?: string[];
  min?: number;
  max?: number;
}

export interface Seccion {
  id: string;
  titulo: string;
  campos: Campo[];
}

export interface EstructuraPlantilla {
  version: number;
  tipo_registro: TipoRegistro;
  secciones: Seccion[];
}

export interface Plantilla {
  id_plantilla: string;
  nombre_plantilla: string;
  especialidad: string;
  version: number;
  estructura: EstructuraPlantilla;
}

export type ValorCampo = string | number | string[];
export type DatosClinicos = Record<string, ValorCampo>;

export interface Expediente {
  id_expediente: string;
  id_expediente_padre: string | null;
  id_paciente: string;
  id_consultorio: string;
  id_personal: string;
  id_plantilla: string;
  tipo_registro: TipoRegistro;
  datos: DatosClinicos;
  bloqueado: number;
  fecha_creacion: string;
  updated_at: string;
  nombre_personal: string;
}

export interface ExpedienteReciente extends Expediente {
  nombre_paciente: string;
}

export interface Adjunto {
  id_archivo: string;
  id_expediente: string;
  id_consultorio: string;
  nombre_archivo: string;
  tipo_mime: string;
  tamano_bytes: number;
  ruta_local: string | null;
  created_at: string;
}

export interface Version {
  id_historial: string;
  id_expediente: string;
  nombre_personal: string;
  datos: DatosClinicos;
  motivo_cambio: string | null;
  fecha_modificacion: string;
}

export interface EstadoEspacio {
  usado: number;
  limite: number;
  porcentaje: number;
}
