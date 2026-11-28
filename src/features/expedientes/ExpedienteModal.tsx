import { useEffect, useMemo, useRef, useState } from "react";
import { FormularioDinamico } from "../../components/FormularioDinamico";
import { Aviso, Boton, Campo, Cargando, Modal, ModalConfirmar, clsEntrada } from "../../components/ui";
import { crearExpediente, editarExpediente, plantillaActiva, plantillaPorId } from "../../db/expedientes";
import { borrarBorrador, guardarBorrador, leerBorrador } from "../../lib/preferencias";
import type { DatosClinicos, Expediente, Plantilla, Sesion, TipoRegistro, ValorCampo } from "../../lib/tipos";
import { mensajeDeError } from "../../lib/util";
import { limpiarDatos, validarDatos } from "../../lib/validacion";
import { FotosExpediente } from "./FotosExpediente";
import { HistorialExpediente } from "./HistorialExpediente";

interface Props {
  sesion: Sesion;
  idPaciente: string;
  nuevo?: { tipo: TipoRegistro; idPadre: string | null; sesionNumero?: number };
  existente?: Expediente;
  onCerrar: () => void;
  onGuardado: () => void;
  onAdjuntosCambiaron: () => void;
}

type Pestana = "contenido" | "fotos" | "historial";
const ETIQUETA_TIPO: Record<TipoRegistro, string> = { valoracion_inicial: "Valoración inicial", nota_evolucion: "Nota de evolución", alta: "Alta" };

export function ExpedienteModal({ sesion, idPaciente, nuevo, existente, onCerrar, onGuardado, onAdjuntosCambiaron }: Props) {
  const [plantilla, setPlantilla] = useState<Plantilla | null>(null);
  const [valores, setValores] = useState<DatosClinicos>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [motivo, setMotivo] = useState("");
  const [pestana, setPestana] = useState<Pestana>("contenido");
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [recuperado, setRecuperado] = useState(false);
  const [confirmarSalir, setConfirmarSalir] = useState(false);
  const inicial = useRef("{}");

  const claveBorrador = existente ? `edicion:${existente.id_expediente}` : `nuevo:${idPaciente}:${nuevo?.tipo}`;
  const soloLectura = existente?.bloqueado === 1;

  useEffect(() => {
    let vigente = true;
    (async () => {
      try {
        const p = existente ? await plantillaPorId(existente.id_plantilla) : await plantillaActiva(nuevo!.tipo);
        const base: DatosClinicos = existente ? { ...existente.datos } : {};
        if (!existente && nuevo?.sesionNumero && p.estructura.secciones.some((s) => s.campos.some((c) => c.id === "sesion_numero"))) {
          base.sesion_numero = nuevo.sesionNumero;
        }
        inicial.current = JSON.stringify(limpiarDatos(p.estructura, base));
        const guardado = leerBorrador(claveBorrador);
        if (!vigente) return;
        setPlantilla(p);
        if (guardado && !soloLectura) {
          try { setValores(JSON.parse(guardado) as DatosClinicos); setRecuperado(true); } catch { setValores(base); }
        } else {
          setValores(base);
        }
      } catch (e) {
        if (vigente) setError(mensajeDeError(e));
      }
    })();
    return () => { vigente = false; };
    // Se carga una sola vez al abrir: el padre vuelve a montar el modal para cada expediente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const modificado = useMemo(
    () => plantilla !== null && JSON.stringify(limpiarDatos(plantilla.estructura, valores)) !== inicial.current,
    [plantilla, valores],
  );

  // Guardado de seguridad: el borrador sobrevive a un cierre inesperado de la app.
  useEffect(() => {
    if (!plantilla || soloLectura) return;
    const t = setTimeout(() => {
      if (modificado) guardarBorrador(claveBorrador, JSON.stringify(valores));
    }, 500);
    return () => clearTimeout(t);
  }, [valores, modificado, plantilla, claveBorrador, soloLectura]);

  function cambiar(id: string, valor: ValorCampo | undefined) {
    setValores((prev) => {
      const siguiente = { ...prev };
      if (valor === undefined) delete siguiente[id];
      else siguiente[id] = valor;
      return siguiente;
    });
    setErrores((prev) => { if (!prev[id]) return prev; const { [id]: _quitado, ...resto } = prev; return resto; });
  }

  function intentarCerrar() {
    if (modificado && !soloLectura) setConfirmarSalir(true);
    else onCerrar();
  }

  function descartar() {
    borrarBorrador(claveBorrador);
    onCerrar();
  }

  async function guardar() {
    if (!plantilla) return;
    setError("");
    const limpio = limpiarDatos(plantilla.estructura, valores);
    const e = validarDatos(plantilla.estructura, limpio);
    setErrores(e);
    if (Object.keys(e).length > 0) {
      setPestana("contenido");
      setError("Revisa los campos marcados antes de guardar.");
      return;
    }
    setGuardando(true);
    try {
      if (existente) {
        await editarExpediente(existente.id_expediente, plantilla, limpio, motivo, sesion);
      } else if (nuevo) {
        await crearExpediente({ idPaciente, tipo: nuevo.tipo, plantilla, datos: limpio, idPadre: nuevo.idPadre }, sesion);
      }
      borrarBorrador(claveBorrador);
      onGuardado();
    } catch (ex) {
      setError(mensajeDeError(ex));
      setGuardando(false);
    }
  }

  const titulo = existente ? ETIQUETA_TIPO[existente.tipo_registro] : ETIQUETA_TIPO[nuevo!.tipo];
  const pestanas: { id: Pestana; texto: string }[] = existente
    ? [{ id: "contenido", texto: "Contenido" }, { id: "fotos", texto: "Fotos" }, { id: "historial", texto: "Historial" }]
    : [];

  return (
    <>
      <Modal
        titulo={titulo}
        ancho="lg"
        onCerrar={intentarCerrar}
        pie={
          <>
            <Boton variante="secundario" onClick={intentarCerrar}>{soloLectura ? "Cerrar" : "Cancelar"}</Boton>
            {!soloLectura && pestana === "contenido" && <Boton onClick={guardar} cargando={guardando} disabled={!plantilla}>Guardar expediente</Boton>}
          </>
        }
      >
        {pestanas.length > 0 && (
          <div role="tablist" aria-label="Secciones del expediente" className="mb-4 flex gap-1 border-b border-line">
            {pestanas.map((p) => (
              <button key={p.id} role="tab" type="button" aria-selected={pestana === p.id} onClick={() => setPestana(p.id)}
                className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${pestana === p.id ? "border-brand text-brand-deep" : "border-transparent text-ink-3 hover:text-ink"}`}>
                {p.texto}
              </button>
            ))}
          </div>
        )}

        {!plantilla && !error && <Cargando />}
        {error && <div className="mb-4"><Aviso tono="danger">{error}</Aviso></div>}

        {plantilla && pestana === "contenido" && (
          <div className="space-y-4">
            <p className="text-sm text-ink-3">{plantilla.nombre_plantilla}</p>
            {recuperado && (
              <Aviso tono="warn">
                Se recuperó un borrador sin guardar de la vez anterior.{" "}
                <button type="button" className="font-medium underline" onClick={() => {
                  borrarBorrador(claveBorrador); setRecuperado(false); setValores(JSON.parse(inicial.current) as DatosClinicos);
                }}>Descartar borrador</button>
              </Aviso>
            )}
            <FormularioDinamico estructura={plantilla.estructura} valores={valores} errores={errores} soloLectura={soloLectura} alCambiar={cambiar} />
            {existente && !soloLectura && (
              <Campo etiqueta="Motivo del cambio" ayuda="Opcional. Queda en el historial junto con la versión anterior.">
                <input className={clsEntrada} value={motivo} maxLength={255} onChange={(e) => setMotivo(e.target.value)} />
              </Campo>
            )}
            {!existente && <p className="text-xs text-ink-3">Podrás agregar fotos clínicas después de guardar.</p>}
          </div>
        )}

        {plantilla && existente && pestana === "fotos" && (
          <FotosExpediente idExpediente={existente.id_expediente} sesion={sesion} soloLectura={soloLectura} onCambio={onAdjuntosCambiaron} />
        )}
        {plantilla && existente && pestana === "historial" && (
          <HistorialExpediente idExpediente={existente.id_expediente} estructura={plantilla.estructura} />
        )}
      </Modal>

      {confirmarSalir && (
        <ModalConfirmar titulo="¿Descartar los cambios?" peligro textoConfirmar="Descartar cambios" onCancelar={() => setConfirmarSalir(false)} onConfirmar={descartar}
          mensaje="Tienes información sin guardar. Si sales ahora, se perderá." />
      )}
    </>
  );
}
