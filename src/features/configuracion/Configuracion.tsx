import type { ReactNode } from "react";
import { Download, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { MedidorEspacio } from "../../components/MedidorEspacio";
import { Aviso, Boton, Campo, Cargando, ModalConfirmar, clsEntrada } from "../../components/ui";
import { actualizarLimiteMb, estadoEspacio, MB } from "../../db/adjuntos";
import { obtenerConsultorio } from "../../db/auth";
import { exportarRespaldo, leerRespaldo, restaurarRespaldo, type PaqueteRespaldo } from "../../db/respaldo";
import { guardarUmbralDuplicados, obtenerUmbralDuplicados } from "../../lib/preferencias";
import type { Consultorio, EstadoEspacio, Sesion } from "../../lib/tipos";
import { mensajeDeError } from "../../lib/util";

interface Props {
  sesion: Sesion;
  onCerrarSesion: (aviso?: string) => void;
  onDatosCambiaron: () => void;
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-line p-6">
      <h2 className="text-base font-semibold text-ink">{titulo}</h2>
      {children}
    </section>
  );
}

export function Configuracion({ sesion, onCerrarSesion, onDatosCambiaron }: Props) {
  const [consultorio, setConsultorio] = useState<Consultorio | null>(null);
  const [espacio, setEspacio] = useState<EstadoEspacio | null>(null);
  const [limiteMb, setLimiteMb] = useState("");
  const [umbral, setUmbral] = useState(Math.round(obtenerUmbralDuplicados() * 100));
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "danger"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [paquete, setPaquete] = useState<PaqueteRespaldo | null>(null);
  const esAdmin = sesion.rol === "admin_consultorio";

  const cargar = useCallback(async () => {
    try {
      const c = await obtenerConsultorio(sesion.idConsultorio);
      setConsultorio(c);
      setLimiteMb(String(c.limite_espacio_mb));
      setEspacio(await estadoEspacio(sesion.idConsultorio));
    } catch (e) {
      setMensaje({ tono: "danger", texto: mensajeDeError(e) });
    }
  }, [sesion.idConsultorio]);

  useEffect(() => { void cargar(); }, [cargar]);

  async function ejecutar(trabajo: () => Promise<string | void>) {
    setMensaje(null);
    setOcupado(true);
    try {
      const texto = await trabajo();
      if (texto) setMensaje({ tono: "ok", texto });
    } catch (e) {
      setMensaje({ tono: "danger", texto: mensajeDeError(e) });
    } finally {
      setOcupado(false);
    }
  }

  const guardarLimite = () => ejecutar(async () => {
    await actualizarLimiteMb(sesion.idConsultorio, Number(limiteMb));
    await cargar();
    onDatosCambiaron();
    return "Límite de espacio actualizado.";
  });

  const exportar = () => ejecutar(async () => {
    const ruta = await exportarRespaldo();
    return ruta ? `Respaldo guardado en ${ruta}` : undefined;
  });

  const elegirRespaldo = () => ejecutar(async () => {
    const p = await leerRespaldo();
    if (p) setPaquete(p);
  });

  async function confirmarImportacion() {
    if (!paquete) return;
    setOcupado(true);
    try {
      await restaurarRespaldo(paquete);
      setPaquete(null);
      onCerrarSesion("Respaldo restaurado. Inicia sesión con una cuenta incluida en el respaldo.");
    } catch (e) {
      setPaquete(null);
      setMensaje({ tono: "danger", texto: `${mensajeDeError(e)} No se cambió ningún dato.` });
      setOcupado(false);
    }
  }

  if (!consultorio || !espacio) return <Cargando />;
  const usadoMb = Math.ceil(espacio.usado / MB);

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-2xl font-semibold text-ink">Configuración</h1>
      {mensaje && <Aviso tono={mensaje.tono}>{mensaje.texto}</Aviso>}

      <Seccion titulo="Consultorio">
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-ink-3">Nombre</dt><dd className="text-ink">{consultorio.nombre}</dd></div>
          <div><dt className="text-ink-3">Responsable</dt><dd className="text-ink">{consultorio.encargado}</dd></div>
          <div><dt className="text-ink-3">Dirección</dt><dd className="text-ink">{consultorio.direccion}</dd></div>
          <div><dt className="text-ink-3">Teléfono</dt><dd className="text-ink">{consultorio.telefono ?? "—"}</dd></div>
        </dl>
      </Seccion>

      <Seccion titulo="Almacenamiento de fotos">
        <MedidorEspacio estado={espacio} />
        {esAdmin && (
          <div className="flex items-end gap-3">
            <div className="w-40">
              <Campo etiqueta="Límite (MB)" ayuda={`Entre ${Math.max(usadoMb, 1)} y 1024.`}>
                <input type="number" className={clsEntrada} min={Math.max(usadoMb, 1)} max={1024} value={limiteMb} onChange={(e) => setLimiteMb(e.target.value)} />
              </Campo>
            </div>
            <Boton variante="secundario" onClick={guardarLimite} disabled={ocupado || Number(limiteMb) === consultorio.limite_espacio_mb}>Guardar límite</Boton>
          </div>
        )}
      </Seccion>

      <Seccion titulo="Detección de pacientes duplicados">
        <Campo etiqueta={`Similitud mínima del nombre: ${umbral}%`} ayuda="Se compara el nombre completo cuando la fecha de nacimiento coincide. Un valor más bajo avisa con más frecuencia.">
          <input type="range" min={70} max={100} step={5} value={umbral} className="w-full accent-brand"
            onChange={(e) => { const v = Number(e.target.value); setUmbral(v); guardarUmbralDuplicados(v / 100); }} />
        </Campo>
      </Seccion>

      <Seccion titulo="Respaldo">
        <p className="text-sm text-ink-2">Exporta todos los datos a un archivo .json o restaura un respaldo anterior.</p>
        <Aviso tono="neutro">
          El archivo incluye los datos y la información de las fotos, pero no las imágenes. Para un respaldo completo copia también la carpeta <code>fotos</code> dentro de <code>~/Library/Application Support/com.mymedickit.app/</code>.
        </Aviso>
        <div className="flex flex-wrap gap-3">
          <Boton onClick={exportar} disabled={ocupado}><Download className="h-4 w-4" aria-hidden />Exportar respaldo</Boton>
          <Boton variante="secundario" onClick={elegirRespaldo} disabled={ocupado}><Upload className="h-4 w-4" aria-hidden />Importar respaldo</Boton>
        </div>
      </Seccion>

      {paquete && (
        <ModalConfirmar
          titulo="Restaurar respaldo" peligro textoConfirmar="Reemplazar mis datos" cargando={ocupado}
          onCancelar={() => setPaquete(null)} onConfirmar={confirmarImportacion}
          mensaje={
            <div className="space-y-2">
              <p>El respaldo tiene {paquete.tablas.paciente.length} pacientes y {paquete.tablas.expediente.length} registros de expediente, exportados el {paquete.exportado_en.slice(0, 10)}.</p>
              <p><strong>Se reemplazarán todos los datos actuales de este equipo</strong> y tu sesión se cerrará. Si no estás seguro, exporta primero un respaldo de lo que hay ahora.</p>
            </div>
          }
        />
      )}
    </div>
  );
}
