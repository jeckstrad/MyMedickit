import { AVISO_ESPACIO } from "../db/adjuntos";
import type { EstadoEspacio } from "../lib/tipos";
import { formatoBytes } from "../lib/util";

export function MedidorEspacio({ estado }: { estado: EstadoEspacio }) {
  const pct = Math.min(100, Math.round(estado.porcentaje * 100));
  const lleno = estado.porcentaje >= 1;
  const alerta = estado.porcentaje >= AVISO_ESPACIO;
  const color = lleno ? "bg-danger" : alerta ? "bg-warn" : "bg-brand";
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="text-ink-2">
          {formatoBytes(estado.usado)} de {formatoBytes(estado.limite)}
        </span>
        <span className={lleno ? "text-danger" : alerta ? "text-warn" : "text-ink-3"}>{pct}%</span>
      </div>
      <div
        className="h-2 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Espacio usado"
      >
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
      {lleno && <p className="mt-1 text-xs text-danger">Límite alcanzado: no se pueden adjuntar más fotos.</p>}
      {alerta && !lleno && <p className="mt-1 text-xs text-warn">Estás cerca del límite de almacenamiento.</p>}
    </div>
  );
}
