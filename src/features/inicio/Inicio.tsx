import { useEffect, useState } from "react";
import { MedidorEspacio } from "../../components/MedidorEspacio";
import { Aviso, Cargando, Insignia } from "../../components/ui";
import { estadoEspacio } from "../../db/adjuntos";
import { listarRecientes, resumenInicio } from "../../db/expedientes";
import type { EstadoEspacio, ExpedienteReciente, Sesion } from "../../lib/tipos";
import { formatoFecha, mensajeDeError } from "../../lib/util";

interface Datos {
  pacientes: number;
  expedientes: number;
  espacio: EstadoEspacio;
  recientes: ExpedienteReciente[];
}

export function Inicio({ sesion, version, onAbrirPaciente }: { sesion: Sesion; version: number; onAbrirPaciente: (id: string) => void }) {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [r, espacio, recientes] = await Promise.all([
          resumenInicio(sesion.idConsultorio),
          estadoEspacio(sesion.idConsultorio),
          listarRecientes(sesion.idConsultorio, 6),
        ]);
        setDatos({ ...r, espacio, recientes });
      } catch (e) {
        setError(mensajeDeError(e));
      }
    })();
  }, [sesion.idConsultorio, version]);

  if (error) return <div className="p-8"><Aviso tono="danger">{error}</Aviso></div>;
  if (!datos) return <Cargando />;

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-8">
      <header>
        <h1 className="text-2xl font-semibold text-ink">Hola, {sesion.nombre}</h1>
        <p className="mt-1 text-sm text-ink-3">Este es el resumen de tu consultorio.</p>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-line p-5">
          <p className="text-sm text-ink-3">Pacientes activos</p>
          <p className="mt-1 text-3xl font-semibold text-ink">{datos.pacientes}</p>
        </div>
        <div className="rounded-xl border border-line p-5">
          <p className="text-sm text-ink-3">Expedientes</p>
          <p className="mt-1 text-3xl font-semibold text-ink">{datos.expedientes}</p>
        </div>
        <div className="rounded-xl border border-line p-5">
          <p className="mb-2 text-sm text-ink-3">Espacio de fotos</p>
          <MedidorEspacio estado={datos.espacio} />
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-ink">Expedientes recientes</h2>
        {datos.recientes.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong px-6 py-8 text-center text-sm text-ink-3">
            Cuando registres pacientes y expedientes, los últimos aparecerán aquí.
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
            {datos.recientes.map((e) => (
              <li key={e.id_expediente}>
                <button type="button" onClick={() => onAbrirPaciente(e.id_paciente)} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-hover">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{e.nombre_paciente}</span>
                    <span className="block text-xs text-ink-3">{formatoFecha(e.fecha_creacion, true)}</span>
                  </span>
                  <Insignia tono={e.tipo_registro === "valoracion_inicial" ? "brand" : "neutro"}>
                    {e.tipo_registro === "valoracion_inicial" ? "Valoración inicial" : "Nota de evolución"}
                  </Insignia>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
