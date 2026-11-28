import { Plus, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Aviso, Boton, Cargando, EstadoVacio, Insignia, clsEntrada } from "../../components/ui";
import { listarPacientes } from "../../db/pacientes";
import type { Paciente, Sesion } from "../../lib/tipos";
import { edadEnAnios, formatoFecha, mensajeDeError } from "../../lib/util";
import { DetallePaciente } from "./DetallePaciente";
import { FormPaciente } from "./FormPaciente";

interface Props {
  sesion: Sesion;
  idSeleccionado: string | null;
  onSeleccionar: (id: string | null) => void;
  onDatosCambiaron: () => void;
}

const SEXO: Record<string, string> = { M: "Masculino", F: "Femenino", O: "Otro" };

export function Pacientes({ sesion, idSeleccionado, onSeleccionar, onDatosCambiaron }: Props) {
  const [busqueda, setBusqueda] = useState("");
  const [pacientes, setPacientes] = useState<Paciente[] | null>(null);
  const [error, setError] = useState("");
  const [nuevo, setNuevo] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (idSeleccionado) return;
    let vigente = true;
    const t = setTimeout(() => {
      listarPacientes(busqueda)
        .then((p) => vigente && setPacientes(p))
        .catch((e) => vigente && setError(mensajeDeError(e)));
    }, 150);
    return () => { vigente = false; clearTimeout(t); };
  }, [busqueda, version, idSeleccionado]);

  if (idSeleccionado) {
    return <DetallePaciente idPaciente={idSeleccionado} sesion={sesion} onVolver={() => { onSeleccionar(null); setVersion((v) => v + 1); }} onDatosCambiaron={onDatosCambiaron} />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-ink">Pacientes</h1>
        <Boton onClick={() => setNuevo(true)}><Plus className="h-4 w-4" aria-hidden />Nuevo paciente</Boton>
      </header>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-3" aria-hidden />
        <input className={`${clsEntrada} pl-9`} type="search" placeholder="Buscar por nombre o CURP" aria-label="Buscar pacientes" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
      </div>

      {error && <Aviso tono="danger">{error}</Aviso>}
      {!pacientes && !error && <Cargando />}
      {pacientes && (
        <div className="overflow-hidden rounded-xl border border-line">
          {pacientes.length === 0 ? (
            <EstadoVacio
              titulo={busqueda ? "Sin resultados" : "Aún no hay pacientes"}
              texto={busqueda ? "Prueba con otro nombre, apellido o CURP." : "Registra al primer paciente para comenzar su expediente."}
              accion={!busqueda && <Boton onClick={() => setNuevo(true)}>Registrar paciente</Boton>}
            />
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-surface text-xs text-ink-3">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Paciente</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">CURP</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Nacimiento</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Teléfono</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pacientes.map((p) => (
                  <tr key={p.id_paciente} onClick={() => onSeleccionar(p.id_paciente)} className="cursor-pointer hover:bg-hover">
                    <td className="px-4 py-3">
                      <button type="button" className="text-left font-medium text-ink hover:text-brand-dark focus-visible:outline-2 focus-visible:outline-brand" onClick={(e) => { e.stopPropagation(); onSeleccionar(p.id_paciente); }}>
                        {p.apellidos}, {p.nombre}
                      </button>
                      <div className="mt-0.5"><Insignia tono="neutro">{SEXO[p.sexo]}</Insignia></div>
                    </td>
                    <td className="px-4 py-3 text-ink-2">{p.curp ?? "—"}</td>
                    <td className="px-4 py-3 text-ink-2">{formatoFecha(p.fecha_nacimiento)} <span className="text-ink-3">({edadEnAnios(p.fecha_nacimiento)} años)</span></td>
                    <td className="px-4 py-3 text-ink-2">{p.telefono ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {nuevo && (
        <FormPaciente
          onCerrar={() => setNuevo(false)}
          onGuardado={(id) => { setNuevo(false); onDatosCambiaron(); onSeleccionar(id); }}
          onVerExistente={(id) => { setNuevo(false); onSeleccionar(id); }}
        />
      )}
    </div>
  );
}
