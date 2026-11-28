import { AlertTriangle } from "lucide-react";
import { useState } from "react";
import { Aviso, Boton, Campo, Modal, clsEntrada } from "../../components/ui";
import {
  actualizarPaciente, buscarDuplicados, crearPaciente, curpEnUso,
  type Coincidencia, type DatosPaciente,
} from "../../db/pacientes";
import type { Paciente } from "../../lib/tipos";
import { formatoFecha, mensajeDeError } from "../../lib/util";
import { curpValida, emailValido, fechaNoFutura, fechaValida } from "../../lib/validacion";

interface Props {
  paciente?: Paciente;
  onCerrar: () => void;
  onGuardado: (id: string) => void;
  onVerExistente: (id: string) => void;
}

export function FormPaciente({ paciente, onCerrar, onGuardado, onVerExistente }: Props) {
  const [v, setV] = useState<DatosPaciente>({
    curp: paciente?.curp ?? "",
    nombre: paciente?.nombre ?? "",
    apellidos: paciente?.apellidos ?? "",
    fecha_nacimiento: paciente?.fecha_nacimiento ?? "",
    sexo: paciente?.sexo ?? "F",
    telefono: paciente?.telefono ?? "",
    email: paciente?.email ?? "",
  });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [coincidencias, setCoincidencias] = useState<Coincidencia[] | null>(null);
  const poner = <K extends keyof DatosPaciente>(k: K, valor: DatosPaciente[K]) => setV((p) => ({ ...p, [k]: valor }));

  async function validar(): Promise<boolean> {
    const e: Record<string, string> = {};
    if (!v.nombre.trim()) e.nombre = "Escribe el nombre.";
    if (!v.apellidos.trim()) e.apellidos = "Escribe los apellidos.";
    if (!v.fecha_nacimiento) e.fecha_nacimiento = "Indica la fecha de nacimiento.";
    else if (!fechaValida(v.fecha_nacimiento)) e.fecha_nacimiento = "Fecha no válida.";
    else if (!fechaNoFutura(v.fecha_nacimiento)) e.fecha_nacimiento = "La fecha no puede ser futura.";
    const curp = v.curp.trim().toUpperCase();
    if (curp) {
      if (curp.length !== 18 || !curpValida(curp)) e.curp = "La CURP debe tener 18 caracteres con el formato oficial.";
      else if (await curpEnUso(curp, paciente?.id_paciente)) e.curp = "Ya existe un paciente con esta CURP.";
    }
    if (v.email.trim() && !emailValido(v.email.trim())) e.email = "Correo no válido.";
    setErrores(e);
    return Object.keys(e).length === 0;
  }

  async function guardar(omitirDuplicados: boolean) {
    setError("");
    setGuardando(true);
    try {
      if (!(await validar())) return;
      if (!omitirDuplicados) {
        const c = await buscarDuplicados(v, paciente?.id_paciente);
        if (c.length > 0) {
          setCoincidencias(c);
          return;
        }
      }
      const id = paciente ? paciente.id_paciente : await crearPaciente(v);
      if (paciente) await actualizarPaciente(paciente.id_paciente, v);
      onGuardado(id);
    } catch (ex) {
      setError(mensajeDeError(ex));
    } finally {
      setGuardando(false);
    }
  }

  if (coincidencias) {
    return (
      <Modal
        titulo="Posible paciente duplicado"
        ancho="md"
        onCerrar={() => setCoincidencias(null)}
        pie={
          <>
            <Boton variante="secundario" onClick={() => setCoincidencias(null)}>Volver a editar</Boton>
            <Boton onClick={() => guardar(true)} cargando={guardando}>Es otra persona, guardar</Boton>
          </>
        }
      >
        <div className="space-y-3">
          <Aviso tono="warn">
            Encontramos {coincidencias.length === 1 ? "un paciente parecido" : `${coincidencias.length} pacientes parecidos`} con la misma fecha de nacimiento. Revisa antes de guardar.
          </Aviso>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {coincidencias.map(({ paciente: p, similitud }) => (
              <li key={p.id_paciente} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{p.nombre} {p.apellidos}</p>
                  <p className="text-xs text-ink-3">Nació el {formatoFecha(p.fecha_nacimiento)}{p.curp ? ` · ${p.curp}` : ""} · {Math.round(similitud * 100)}% de similitud</p>
                </div>
                <Boton variante="secundario" className="shrink-0" onClick={() => onVerExistente(p.id_paciente)}>Ver paciente</Boton>
              </li>
            ))}
          </ul>
          {error && <Aviso tono="danger">{error}</Aviso>}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      titulo={paciente ? "Editar paciente" : "Nuevo paciente"}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCerrar}>Cancelar</Boton>
          <Boton onClick={() => guardar(false)} cargando={guardando}>Guardar paciente</Boton>
        </>
      }
    >
      <form noValidate onSubmit={(e) => { e.preventDefault(); void guardar(false); }} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre(s)" requerido error={errores.nombre}><input className={clsEntrada} autoFocus value={v.nombre} onChange={(e) => poner("nombre", e.target.value)} /></Campo>
          <Campo etiqueta="Apellidos" requerido error={errores.apellidos}><input className={clsEntrada} value={v.apellidos} onChange={(e) => poner("apellidos", e.target.value)} /></Campo>
          <Campo etiqueta="Fecha de nacimiento" requerido error={errores.fecha_nacimiento}><input type="date" className={clsEntrada} value={v.fecha_nacimiento} onChange={(e) => poner("fecha_nacimiento", e.target.value)} /></Campo>
          <Campo etiqueta="Sexo" requerido>
            <select className={clsEntrada} value={v.sexo} onChange={(e) => poner("sexo", e.target.value as DatosPaciente["sexo"])}>
              <option value="F">Femenino</option><option value="M">Masculino</option><option value="O">Otro</option>
            </select>
          </Campo>
          <Campo etiqueta="CURP" error={errores.curp} ayuda="Opcional. 18 caracteres."><input className={`${clsEntrada} uppercase`} maxLength={18} value={v.curp} onChange={(e) => poner("curp", e.target.value.toUpperCase())} /></Campo>
          <Campo etiqueta="Teléfono"><input className={clsEntrada} inputMode="tel" value={v.telefono} onChange={(e) => poner("telefono", e.target.value)} /></Campo>
          <div className="sm:col-span-2"><Campo etiqueta="Correo electrónico" error={errores.email}><input type="email" className={clsEntrada} value={v.email} onChange={(e) => poner("email", e.target.value)} /></Campo></div>
        </div>
        {error && <Aviso tono="danger">{error}</Aviso>}
        <button type="submit" className="hidden" aria-hidden tabIndex={-1} />
        <p className="flex items-center gap-1.5 text-xs text-ink-3"><AlertTriangle className="h-3.5 w-3.5" aria-hidden />Antes de guardar se revisa si ya existe un paciente parecido.</p>
      </form>
    </Modal>
  );
}
