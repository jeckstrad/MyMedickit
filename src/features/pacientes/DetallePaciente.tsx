import { ChevronLeft, ClipboardPlus, FilePlus2, Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Aviso, Boton, Cargando, Insignia, ModalConfirmar } from "../../components/ui";
import { bajaExpediente, listarExpedientesPaciente } from "../../db/expedientes";
import { bajaPaciente, obtenerPaciente } from "../../db/pacientes";
import type { Expediente, Paciente, Sesion } from "../../lib/tipos";
import { edadEnAnios, formatoFecha, mensajeDeError } from "../../lib/util";
import { ExpedienteModal } from "../expedientes/ExpedienteModal";
import { FormPaciente } from "./FormPaciente";

interface Props {
  idPaciente: string;
  sesion: Sesion;
  onVolver: () => void;
  onDatosCambiaron: () => void;
}

type Abierto =
  | { modo: "nuevo"; tipo: "valoracion_inicial" | "nota_evolucion"; idPadre: string | null; sesionNumero?: number }
  | { modo: "existente"; expediente: Expediente };

const SEXO: Record<string, string> = { M: "Masculino", F: "Femenino", O: "Otro" };

function resumen(e: Expediente): string {
  const texto = e.datos.motivo_consulta ?? e.datos.subjetivo ?? "";
  const s = String(texto);
  return s.length > 160 ? `${s.slice(0, 160)}…` : s;
}

export function DetallePaciente({ idPaciente, sesion, onVolver, onDatosCambiaron }: Props) {
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [expedientes, setExpedientes] = useState<Expediente[] | null>(null);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const [editando, setEditando] = useState(false);
  const [porEliminar, setPorEliminar] = useState<Expediente | null>(null);
  const [darDeBaja, setDarDeBaja] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const volver = useRef(onVolver);
  volver.current = onVolver;

  const cargar = useCallback(async () => {
    try {
      const p = await obtenerPaciente(idPaciente);
      if (!p) { volver.current(); return; }
      setPaciente(p);
      setExpedientes(await listarExpedientesPaciente(idPaciente));
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }, [idPaciente]);

  useEffect(() => { void cargar(); }, [cargar]);

  if (error) return <div className="p-8"><Aviso tono="danger">{error}</Aviso></div>;
  if (!paciente || !expedientes) return <Cargando />;

  const valoracion = expedientes.find((e) => e.tipo_registro === "valoracion_inicial") ?? null;
  const notas = expedientes.filter((e) => e.tipo_registro === "nota_evolucion").length;

  async function confirmarEliminarExpediente() {
    if (!porEliminar) return;
    setOcupado(true);
    try {
      await bajaExpediente(porEliminar.id_expediente);
      setPorEliminar(null);
      await cargar();
      onDatosCambiaron();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  }

  async function confirmarBajaPaciente() {
    if (!paciente) return;
    setOcupado(true);
    try {
      await bajaPaciente(paciente.id_paciente);
      onDatosCambiaron();
      onVolver();
    } catch (e) {
      setError(mensajeDeError(e));
      setOcupado(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-8">
      <button type="button" onClick={onVolver} className="inline-flex items-center gap-1 text-sm text-ink-3 hover:text-ink">
        <ChevronLeft className="h-4 w-4" aria-hidden />Pacientes
      </button>

      <section className="rounded-xl border border-line p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-ink">{paciente.nombre} {paciente.apellidos}</h1>
            <p className="mt-1 text-sm text-ink-2">
              {edadEnAnios(paciente.fecha_nacimiento)} años · nació el {formatoFecha(paciente.fecha_nacimiento)} · {SEXO[paciente.sexo]}
            </p>
          </div>
          <div className="flex gap-2">
            <Boton variante="secundario" onClick={() => setEditando(true)}><Pencil className="h-4 w-4" aria-hidden />Editar</Boton>
            <Boton variante="secundario" onClick={() => setDarDeBaja(true)}><Trash2 className="h-4 w-4" aria-hidden />Dar de baja</Boton>
          </div>
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-ink-3">CURP</dt><dd className="text-ink">{paciente.curp ?? "—"}</dd></div>
          <div><dt className="text-ink-3">Teléfono</dt><dd className="text-ink">{paciente.telefono ?? "—"}</dd></div>
          <div><dt className="text-ink-3">Correo</dt><dd className="break-all text-ink">{paciente.email ?? "—"}</dd></div>
        </dl>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Seguimiento</h2>
          {valoracion ? (
            <Boton onClick={() => setAbierto({ modo: "nuevo", tipo: "nota_evolucion", idPadre: valoracion.id_expediente, sesionNumero: notas + 1 })}>
              <ClipboardPlus className="h-4 w-4" aria-hidden />Nueva nota de evolución
            </Boton>
          ) : (
            <Boton onClick={() => setAbierto({ modo: "nuevo", tipo: "valoracion_inicial", idPadre: null })}>
              <FilePlus2 className="h-4 w-4" aria-hidden />Nueva valoración inicial
            </Boton>
          )}
        </div>

        {expedientes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line-strong px-6 py-10 text-center">
            <p className="font-medium text-ink">Este paciente aún no tiene expediente</p>
            <p className="mt-1 text-sm text-ink-3">Empieza con la valoración inicial; después podrás agregar notas de evolución.</p>
          </div>
        ) : (
          <ol className="space-y-4 border-l-2 border-line pl-6">
            {expedientes.map((e) => {
              const eva = e.datos.escala_dolor;
              const esValoracion = e.tipo_registro === "valoracion_inicial";
              return (
                <li key={e.id_expediente} className="relative">
                  <span aria-hidden className={`absolute -left-[31px] top-5 h-3 w-3 rounded-full border-2 border-white ${esValoracion ? "bg-brand" : "bg-line-strong"}`} />
                  <article className="rounded-xl border border-line p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Insignia tono={esValoracion ? "brand" : "neutro"}>
                          {esValoracion ? "Valoración inicial" : `Nota de evolución${e.datos.sesion_numero ? ` · sesión ${e.datos.sesion_numero}` : ""}`}
                        </Insignia>
                        {typeof eva === "number" && <Insignia tono={eva >= 7 ? "danger" : eva >= 4 ? "warn" : "ok"}>Dolor {eva}/10</Insignia>}
                      </div>
                      <span className="text-xs text-ink-3">{formatoFecha(e.fecha_creacion, true)} · {e.nombre_personal}</span>
                    </div>
                    {resumen(e) && <p className="mt-2 text-sm text-ink-2">{resumen(e)}</p>}
                    <div className="mt-3 flex gap-2">
                      <Boton variante="secundario" onClick={() => setAbierto({ modo: "existente", expediente: e })}>Abrir</Boton>
                      <Boton variante="fantasma" onClick={() => setPorEliminar(e)}>Eliminar</Boton>
                    </div>
                  </article>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {abierto && (
        <ExpedienteModal
          key={abierto.modo === "existente" ? abierto.expediente.id_expediente : `nuevo-${abierto.tipo}`}
          sesion={sesion}
          idPaciente={paciente.id_paciente}
          nuevo={abierto.modo === "nuevo" ? { tipo: abierto.tipo, idPadre: abierto.idPadre, sesionNumero: abierto.sesionNumero } : undefined}
          existente={abierto.modo === "existente" ? abierto.expediente : undefined}
          onCerrar={() => setAbierto(null)}
          onGuardado={() => { setAbierto(null); void cargar(); onDatosCambiaron(); }}
          onAdjuntosCambiaron={onDatosCambiaron}
        />
      )}

      {editando && (
        <FormPaciente paciente={paciente} onCerrar={() => setEditando(false)} onGuardado={() => { setEditando(false); void cargar(); onDatosCambiaron(); }}
          onVerExistente={() => setEditando(false)} />
      )}

      {porEliminar && (
        <ModalConfirmar titulo="Eliminar expediente" peligro textoConfirmar="Eliminar" cargando={ocupado} onCancelar={() => setPorEliminar(null)} onConfirmar={confirmarEliminarExpediente}
          mensaje={porEliminar.tipo_registro === "valoracion_inicial" && notas > 0
            ? `Se eliminará la valoración inicial y sus ${notas} ${notas === 1 ? "nota de evolución" : "notas de evolución"}. El registro se conserva como baja lógica en la base de datos.`
            : "El expediente dejará de mostrarse. El registro se conserva como baja lógica en la base de datos."} />
      )}

      {darDeBaja && (
        <ModalConfirmar titulo="Dar de baja al paciente" peligro textoConfirmar="Dar de baja" cargando={ocupado} onCancelar={() => setDarDeBaja(false)} onConfirmar={confirmarBajaPaciente}
          mensaje={<>{paciente.nombre} {paciente.apellidos} dejará de aparecer en la lista de pacientes. Sus datos se conservan como baja lógica.</>} />
      )}
    </div>
  );
}
