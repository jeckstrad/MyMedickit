import { ImagePlus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Aviso, Boton, Cargando, Modal, ModalConfirmar } from "../../components/ui";
import { MedidorEspacio } from "../../components/MedidorEspacio";
import { adjuntarImagen, eliminarAdjunto, estadoEspacio, listarAdjuntos, urlDeImagen } from "../../db/adjuntos";
import type { Adjunto, EstadoEspacio, Sesion } from "../../lib/tipos";
import { formatoBytes, mensajeDeError } from "../../lib/util";

function Miniatura({ adjunto, onAbrir, onEliminar }: { adjunto: Adjunto; onAbrir: (url: string) => void; onEliminar: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let actual: string | null = null;
    let vigente = true;
    urlDeImagen(adjunto)
      .then((u) => { if (vigente) { actual = u; setUrl(u); } else URL.revokeObjectURL(u); })
      .catch(() => vigente && setFallo(true));
    return () => { vigente = false; if (actual) URL.revokeObjectURL(actual); };
  }, [adjunto]);

  return (
    <li className="overflow-hidden rounded-lg border border-line">
      <button type="button" disabled={!url} onClick={() => url && onAbrir(url)} className="block h-32 w-full bg-surface" aria-label={`Ver ${adjunto.nombre_archivo}`}>
        {url ? <img src={url} alt={adjunto.nombre_archivo} className="h-full w-full object-cover" /> : (
          <span className="flex h-full items-center justify-center px-2 text-center text-xs text-ink-3">{fallo ? "No se encontró el archivo en este equipo" : "Cargando…"}</span>
        )}
      </button>
      <div className="flex items-center justify-between gap-2 px-2 py-1.5">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-ink">{adjunto.nombre_archivo}</p>
          <p className="text-xs text-ink-3">{formatoBytes(adjunto.tamano_bytes)}</p>
        </div>
        <button type="button" onClick={onEliminar} aria-label={`Eliminar ${adjunto.nombre_archivo}`} className="rounded-md p-1.5 text-ink-3 hover:bg-danger-bg hover:text-danger">
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </li>
  );
}

export function FotosExpediente({ idExpediente, sesion, soloLectura, onCambio }: { idExpediente: string; sesion: Sesion; soloLectura: boolean; onCambio: () => void }) {
  const [fotos, setFotos] = useState<Adjunto[] | null>(null);
  const [espacio, setEspacio] = useState<EstadoEspacio | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [ampliada, setAmpliada] = useState<string | null>(null);
  const [porEliminar, setPorEliminar] = useState<Adjunto | null>(null);

  const cargar = useCallback(async () => {
    try {
      setFotos(await listarAdjuntos(idExpediente));
      setEspacio(await estadoEspacio(sesion.idConsultorio));
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }, [idExpediente, sesion.idConsultorio]);

  useEffect(() => { void cargar(); }, [cargar]);

  async function agregar() {
    setError("");
    setOcupado(true);
    try {
      if (await adjuntarImagen(idExpediente, sesion)) { await cargar(); onCambio(); }
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  }

  async function eliminar() {
    if (!porEliminar) return;
    setOcupado(true);
    try {
      await eliminarAdjunto(porEliminar);
      setPorEliminar(null);
      await cargar();
      onCambio();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setOcupado(false);
    }
  }

  if (!fotos || !espacio) return <Cargando />;
  const lleno = espacio.porcentaje >= 1;

  return (
    <div className="space-y-4">
      <MedidorEspacio estado={espacio} />
      {error && <Aviso tono="danger">{error}</Aviso>}
      {!soloLectura && (
        <Boton variante="secundario" onClick={agregar} cargando={ocupado} disabled={lleno}>
          <ImagePlus className="h-4 w-4" aria-hidden />Agregar foto (JPG o PNG)
        </Boton>
      )}
      {fotos.length === 0 ? (
        <p className="text-sm text-ink-3">Este expediente aún no tiene fotos.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {fotos.map((f) => <Miniatura key={f.id_archivo} adjunto={f} onAbrir={setAmpliada} onEliminar={() => setPorEliminar(f)} />)}
        </ul>
      )}
      {ampliada && (
        <Modal titulo="Foto clínica" ancho="lg" onCerrar={() => setAmpliada(null)}>
          <img src={ampliada} alt="Foto clínica ampliada" className="mx-auto max-h-[70vh] rounded-lg" />
        </Modal>
      )}
      {porEliminar && (
        <ModalConfirmar titulo="Eliminar foto" peligro textoConfirmar="Eliminar foto" cargando={ocupado} onCancelar={() => setPorEliminar(null)} onConfirmar={eliminar}
          mensaje={<>Se eliminará <strong>{porEliminar.nombre_archivo}</strong> de este equipo y se liberará su espacio. No se puede deshacer.</>} />
      )}
    </div>
  );
}
