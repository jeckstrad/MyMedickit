import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Aviso, Cargando, EstadoVacio, Insignia, clsEntrada } from "../../components/ui";
import { listarRecientes } from "../../db/expedientes";
import type { ExpedienteReciente, Sesion } from "../../lib/tipos";
import { formatoFecha, mensajeDeError, normalizar } from "../../lib/util";

export function ListaExpedientes({ sesion, version, onAbrirPaciente }: { sesion: Sesion; version: number; onAbrirPaciente: (id: string) => void }) {
  const [filas, setFilas] = useState<ExpedienteReciente[] | null>(null);
  const [error, setError] = useState("");
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    listarRecientes(sesion.idConsultorio, 200).then(setFilas).catch((e) => setError(mensajeDeError(e)));
  }, [sesion.idConsultorio, version]);

  const visibles = useMemo(() => {
    if (!filas) return [];
    const q = normalizar(busqueda);
    return q ? filas.filter((f) => normalizar(f.nombre_paciente).includes(q)) : filas;
  }, [filas, busqueda]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-8">
      <h1 className="text-2xl font-semibold text-ink">Expedientes</h1>
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-3" aria-hidden />
        <input type="search" aria-label="Buscar por paciente" placeholder="Buscar por nombre del paciente" className={`${clsEntrada} pl-9`} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>
      {error && <Aviso tono="danger">{error}</Aviso>}
      {!filas && !error && <Cargando />}
      {filas && (
        <div className="overflow-hidden rounded-xl border border-line">
          {visibles.length === 0 ? (
            <EstadoVacio titulo={busqueda ? "Sin resultados" : "Aún no hay expedientes"} texto={busqueda ? "Prueba con otro nombre." : "Los expedientes se crean desde la ficha de cada paciente."} />
          ) : (
            <ul className="divide-y divide-line">
              {visibles.map((f) => (
                <li key={f.id_expediente}>
                  <button type="button" onClick={() => onAbrirPaciente(f.id_paciente)} className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-hover">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink">{f.nombre_paciente}</span>
                      <span className="block text-xs text-ink-3">{formatoFecha(f.fecha_creacion, true)} · {f.nombre_personal}</span>
                    </span>
                    <Insignia tono={f.tipo_registro === "valoracion_inicial" ? "brand" : "neutro"}>
                      {f.tipo_registro === "valoracion_inicial" ? "Valoración inicial" : "Nota de evolución"}
                    </Insignia>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
