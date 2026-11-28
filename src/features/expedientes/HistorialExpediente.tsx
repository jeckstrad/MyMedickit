import { useEffect, useState } from "react";
import { VistaDatos } from "../../components/FormularioDinamico";
import { Aviso, Cargando } from "../../components/ui";
import { listarHistorial } from "../../db/expedientes";
import type { EstructuraPlantilla, Version } from "../../lib/tipos";
import { formatoFecha, mensajeDeError } from "../../lib/util";

export function HistorialExpediente({ idExpediente, estructura }: { idExpediente: string; estructura: EstructuraPlantilla }) {
  const [versiones, setVersiones] = useState<Version[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listarHistorial(idExpediente).then(setVersiones).catch((e) => setError(mensajeDeError(e)));
  }, [idExpediente]);

  if (error) return <Aviso tono="danger">{error}</Aviso>;
  if (!versiones) return <Cargando />;
  if (versiones.length === 0) return <p className="text-sm text-ink-3">Este expediente no se ha modificado desde que se creó.</p>;

  return (
    <ol className="space-y-3">
      {versiones.map((v) => (
        <li key={v.id_historial}>
          <details className="rounded-lg border border-line">
            <summary className="cursor-pointer px-4 py-3 text-sm hover:bg-hover">
              <span className="font-medium text-ink">{formatoFecha(v.fecha_modificacion, true)}</span>
              <span className="text-ink-3"> · modificado por {v.nombre_personal}</span>
              {v.motivo_cambio && <span className="block text-ink-2">Motivo: {v.motivo_cambio}</span>}
            </summary>
            <div className="border-t border-line px-4 py-3">
              <p className="mb-3 text-xs text-ink-3">Así estaba el expediente antes de este cambio.</p>
              <VistaDatos estructura={estructura} datos={v.datos} />
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
