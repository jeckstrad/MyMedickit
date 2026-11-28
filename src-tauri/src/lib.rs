use tauri_plugin_sql::{Migration, MigrationKind};

/// Migración v1: esquema inicial + plantillas de fisioterapia.
/// Convención: IDs TEXT (UUID v4), fechas TEXT en ISO-8601 UTC, booleanos INTEGER 0/1.
const MIGRACION_V1: &str = r##"
CREATE TABLE consultorio (
    id_consultorio    TEXT PRIMARY KEY NOT NULL,
    nombre            TEXT NOT NULL,
    direccion         TEXT NOT NULL,
    encargado         TEXT NOT NULL,
    telefono          TEXT,
    limite_espacio_mb INTEGER NOT NULL DEFAULT 1024,
    created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    deleted_at        TEXT
);

CREATE TABLE personal_medico (
    id_personal        TEXT PRIMARY KEY NOT NULL,
    id_consultorio     TEXT NOT NULL REFERENCES consultorio(id_consultorio),
    nombre             TEXT NOT NULL,
    apellidos          TEXT NOT NULL,
    especialidad       TEXT NOT NULL,
    cedula_profesional TEXT,
    activo             INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
    created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    deleted_at         TEXT
);
CREATE INDEX idx_personal_consultorio ON personal_medico(id_consultorio);

CREATE TABLE cuenta_consultorio (
    id_cuenta      TEXT PRIMARY KEY NOT NULL,
    id_consultorio TEXT NOT NULL REFERENCES consultorio(id_consultorio),
    id_personal    TEXT REFERENCES personal_medico(id_personal),
    usuario_login  TEXT NOT NULL UNIQUE,
    password_hash  TEXT NOT NULL,
    rol            TEXT NOT NULL CHECK (rol IN ('admin_consultorio','personal_medico','super_admin_dev')),
    activo         INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0,1)),
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    deleted_at     TEXT
);
CREATE INDEX idx_cuenta_consultorio ON cuenta_consultorio(id_consultorio);

CREATE TABLE paciente (
    id_paciente      TEXT PRIMARY KEY NOT NULL,
    curp             TEXT,
    nombre           TEXT NOT NULL,
    apellidos        TEXT NOT NULL,
    fecha_nacimiento TEXT NOT NULL,
    sexo             TEXT NOT NULL CHECK (sexo IN ('M','F','O')),
    telefono         TEXT,
    email            TEXT,
    foto_perfil      TEXT,
    created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    deleted_at       TEXT
);
CREATE UNIQUE INDEX idx_paciente_curp ON paciente(curp) WHERE curp IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX idx_paciente_nombre ON paciente(apellidos, nombre);
CREATE INDEX idx_paciente_nacimiento ON paciente(fecha_nacimiento);

CREATE TABLE plantilla_expediente (
    id_plantilla      TEXT PRIMARY KEY NOT NULL,
    nombre_plantilla  TEXT NOT NULL,
    especialidad      TEXT NOT NULL,
    version           INTEGER NOT NULL DEFAULT 1,
    estructura_campos TEXT NOT NULL,
    activa            INTEGER NOT NULL DEFAULT 1 CHECK (activa IN (0,1)),
    updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    deleted_at        TEXT
);

CREATE TABLE expediente (
    id_expediente       TEXT PRIMARY KEY NOT NULL,
    id_expediente_padre TEXT REFERENCES expediente(id_expediente),
    id_paciente         TEXT NOT NULL REFERENCES paciente(id_paciente),
    id_consultorio      TEXT NOT NULL REFERENCES consultorio(id_consultorio),
    id_personal         TEXT NOT NULL REFERENCES personal_medico(id_personal),
    id_plantilla        TEXT NOT NULL REFERENCES plantilla_expediente(id_plantilla),
    tipo_registro       TEXT NOT NULL CHECK (tipo_registro IN ('valoracion_inicial','nota_evolucion','alta')),
    datos_clinicos      TEXT NOT NULL,
    bloqueado           INTEGER NOT NULL DEFAULT 0 CHECK (bloqueado IN (0,1)),
    fecha_creacion      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    deleted_at          TEXT
);
CREATE INDEX idx_expediente_paciente ON expediente(id_paciente);
CREATE INDEX idx_expediente_padre ON expediente(id_expediente_padre);

CREATE TABLE archivo_adjunto (
    id_archivo     TEXT PRIMARY KEY NOT NULL,
    id_expediente  TEXT NOT NULL REFERENCES expediente(id_expediente),
    id_consultorio TEXT NOT NULL REFERENCES consultorio(id_consultorio),
    nombre_archivo TEXT NOT NULL,
    tipo_mime      TEXT NOT NULL,
    tamano_bytes   INTEGER NOT NULL,
    ruta_local     TEXT,
    url_nube       TEXT,
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    deleted_at     TEXT
);
CREATE INDEX idx_archivo_expediente ON archivo_adjunto(id_expediente);
CREATE INDEX idx_archivo_consultorio ON archivo_adjunto(id_consultorio);

CREATE TABLE historial_modificacion (
    id_historial       TEXT PRIMARY KEY NOT NULL,
    id_expediente      TEXT NOT NULL REFERENCES expediente(id_expediente),
    id_personal        TEXT NOT NULL REFERENCES personal_medico(id_personal),
    datos_anteriores   TEXT NOT NULL,
    motivo_cambio      TEXT,
    fecha_modificacion TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    deleted_at         TEXT
);
CREATE INDEX idx_historial_expediente ON historial_modificacion(id_expediente);

INSERT INTO plantilla_expediente (id_plantilla, nombre_plantilla, especialidad, version, estructura_campos, activa)
VALUES (
    '6f1d2c3a-0b4e-4a7d-9c11-2a5e8f3b7d01',
    'Valoración Inicial de Fisioterapia',
    'Fisioterapia',
    1,
    '{"version":1,"tipo_registro":"valoracion_inicial","secciones":[{"id":"motivo","titulo":"Motivo de consulta y antecedentes","campos":[{"id":"motivo_consulta","etiqueta":"Motivo de consulta","tipo":"texto_largo","requerido":true},{"id":"fecha_inicio","etiqueta":"Fecha de inicio del padecimiento","tipo":"fecha","requerido":false},{"id":"antecedentes_patologicos","etiqueta":"Antecedentes patológicos","tipo":"texto_largo","requerido":false},{"id":"antecedentes_quirurgicos","etiqueta":"Antecedentes quirúrgicos","tipo":"texto_largo","requerido":false},{"id":"medicamentos_actuales","etiqueta":"Medicamentos actuales","tipo":"texto_largo","requerido":false},{"id":"alergias","etiqueta":"Alergias","tipo":"texto","requerido":false}]},{"id":"dolor","titulo":"Evaluación del dolor","campos":[{"id":"localizacion_dolor","etiqueta":"Localización del dolor","tipo":"texto","requerido":true},{"id":"escala_dolor","etiqueta":"Escala de dolor (EVA 0-10)","tipo":"escala","requerido":true,"min":0,"max":10},{"id":"tipo_dolor","etiqueta":"Tipo de dolor","tipo":"seleccion","requerido":false,"opciones":["Punzante","Opresivo","Ardor","Sordo","Eléctrico","Otro"]},{"id":"factores_agravantes","etiqueta":"Factores que agravan","tipo":"texto","requerido":false},{"id":"factores_alivio","etiqueta":"Factores que alivian","tipo":"texto","requerido":false}]},{"id":"exploracion","titulo":"Exploración física","campos":[{"id":"postura","etiqueta":"Postura y alineación","tipo":"texto_largo","requerido":false},{"id":"rango_movimiento","etiqueta":"Rango de movimiento","tipo":"texto_largo","requerido":false},{"id":"fuerza_muscular","etiqueta":"Fuerza muscular","tipo":"texto_largo","requerido":false},{"id":"tono_muscular","etiqueta":"Tono muscular","tipo":"seleccion","requerido":false,"opciones":["Normal","Hipertonía","Hipotonía","Espasticidad"]},{"id":"marcha","etiqueta":"Marcha","tipo":"texto","requerido":false},{"id":"pruebas_especiales","etiqueta":"Pruebas especiales","tipo":"texto_largo","requerido":false}]},{"id":"plan","titulo":"Diagnóstico y plan de tratamiento","campos":[{"id":"diagnostico_fisioterapeutico","etiqueta":"Diagnóstico fisioterapéutico","tipo":"texto_largo","requerido":true},{"id":"objetivos_tratamiento","etiqueta":"Objetivos del tratamiento","tipo":"texto_largo","requerido":true},{"id":"plan_tratamiento","etiqueta":"Plan de tratamiento","tipo":"texto_largo","requerido":true},{"id":"sesiones_estimadas","etiqueta":"Sesiones estimadas","tipo":"numero","requerido":false,"min":1},{"id":"frecuencia_semanal","etiqueta":"Frecuencia semanal (sesiones)","tipo":"numero","requerido":false,"min":1,"max":7},{"id":"pronostico","etiqueta":"Pronóstico","tipo":"seleccion","requerido":false,"opciones":["Bueno","Reservado","Malo"]}]}]}',
    1
);

INSERT INTO plantilla_expediente (id_plantilla, nombre_plantilla, especialidad, version, estructura_campos, activa)
VALUES (
    'b2e7a9d4-5c18-4f3a-8e62-7d1c0a9b4e02',
    'Nota de Evolución',
    'Fisioterapia',
    1,
    '{"version":1,"tipo_registro":"nota_evolucion","secciones":[{"id":"sesion","titulo":"Datos de la sesión","campos":[{"id":"sesion_numero","etiqueta":"Número de sesión","tipo":"numero","requerido":true,"min":1},{"id":"escala_dolor","etiqueta":"Escala de dolor (EVA 0-10)","tipo":"escala","requerido":true,"min":0,"max":10},{"id":"tolerancia","etiqueta":"Tolerancia al tratamiento","tipo":"seleccion","requerido":false,"opciones":["Buena","Regular","Mala"]}]},{"id":"soap","titulo":"Nota SOAP","campos":[{"id":"subjetivo","etiqueta":"Subjetivo (lo que refiere el paciente)","tipo":"texto_largo","requerido":true},{"id":"objetivo","etiqueta":"Objetivo (hallazgos de la sesión)","tipo":"texto_largo","requerido":true},{"id":"evaluacion","etiqueta":"Evaluación (evolución del paciente)","tipo":"texto_largo","requerido":true},{"id":"plan","etiqueta":"Plan (siguientes pasos)","tipo":"texto_largo","requerido":true}]},{"id":"tratamiento","titulo":"Tratamiento aplicado","campos":[{"id":"tecnicas_aplicadas","etiqueta":"Técnicas aplicadas","tipo":"multiseleccion","requerido":false,"opciones":["Terapia manual","Ejercicio terapéutico","Electroterapia","Ultrasonido","Termoterapia","Crioterapia","Kinesiotape","Punción seca","Movilización articular","Educación al paciente"]},{"id":"observaciones","etiqueta":"Observaciones","tipo":"texto_largo","requerido":false}]}]}',
    1
);
"##;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migraciones = vec![Migration {
        version: 1,
        description: "esquema_inicial_mymedickit",
        sql: MIGRACION_V1,
        kind: MigrationKind::Up,
    }];

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:mymedickit.db", migraciones)
                .build(),
        )
        .run(tauri::generate_context!())
        .expect("error al iniciar MyMedickit");
}
