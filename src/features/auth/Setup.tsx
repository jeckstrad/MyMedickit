import { Activity } from "lucide-react";
import { useState } from "react";
import { Aviso, Boton, Campo, clsEntrada } from "../../components/ui";
import { registrarPrimerArranque } from "../../db/auth";
import type { Sesion } from "../../lib/tipos";
import { mensajeDeError } from "../../lib/util";

export function Setup({ onListo }: { onListo: (s: Sesion) => void }) {
  const [v, setV] = useState({
    consultorio: "", direccion: "", encargado: "", telefono: "",
    nombre: "", apellidos: "", especialidad: "Fisioterapia", cedula: "",
    usuario: "", password: "", confirmar: "",
  });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);
  const poner = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }));

  async function enviar(e: { preventDefault: () => void }) {
    e.preventDefault();
    const err: Record<string, string> = {};
    const req = (k: keyof typeof v, msg = "Este campo es obligatorio.") => { if (!v[k].trim()) err[k] = msg; };
    req("consultorio"); req("direccion"); req("encargado"); req("nombre"); req("apellidos"); req("especialidad"); req("usuario");
    if (v.usuario.trim() && !/^[a-zA-Z0-9._-]{3,}$/.test(v.usuario.trim())) err.usuario = "Usa al menos 3 letras, números, punto o guion.";
    if (v.password.length < 8) err.password = "Usa al menos 8 caracteres.";
    if (v.confirmar !== v.password) err.confirmar = "Las contraseñas no coinciden.";
    setErrores(err);
    if (Object.keys(err).length > 0) return;

    setGuardando(true);
    setError("");
    try {
      const sesion = await registrarPrimerArranque({
        consultorio: { nombre: v.consultorio, direccion: v.direccion, encargado: v.encargado, telefono: v.telefono },
        personal: { nombre: v.nombre, apellidos: v.apellidos, especialidad: v.especialidad, cedula: v.cedula },
        cuenta: { usuario: v.usuario, password: v.password },
      });
      onListo(sesion);
    } catch (ex) {
      setError(mensajeDeError(ex));
      setGuardando(false);
    }
  }

  return (
    <main className="flex min-h-full items-start justify-center overflow-y-auto bg-surface px-4 py-10">
      <form onSubmit={enviar} noValidate className="w-full max-w-2xl space-y-6 rounded-xl border border-line bg-white p-8 shadow-sm">
        <header className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-white"><Activity className="h-5 w-5" aria-hidden /></span>
          <div>
            <h1 className="text-xl font-semibold text-ink">Bienvenido a MyMedickit</h1>
            <p className="text-sm text-ink-3">Registra tu consultorio y tu usuario para empezar.</p>
          </div>
        </header>

        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-brand-deep">Consultorio</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre del consultorio" requerido error={errores.consultorio}><input className={clsEntrada} value={v.consultorio} onChange={poner("consultorio")} autoFocus /></Campo>
            <Campo etiqueta="Responsable" requerido error={errores.encargado}><input className={clsEntrada} value={v.encargado} onChange={poner("encargado")} /></Campo>
            <Campo etiqueta="Dirección" requerido error={errores.direccion}><input className={clsEntrada} value={v.direccion} onChange={poner("direccion")} /></Campo>
            <Campo etiqueta="Teléfono"><input className={clsEntrada} inputMode="tel" value={v.telefono} onChange={poner("telefono")} /></Campo>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-brand-deep">Profesional</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Nombre(s)" requerido error={errores.nombre}><input className={clsEntrada} value={v.nombre} onChange={poner("nombre")} /></Campo>
            <Campo etiqueta="Apellidos" requerido error={errores.apellidos}><input className={clsEntrada} value={v.apellidos} onChange={poner("apellidos")} /></Campo>
            <Campo etiqueta="Especialidad" requerido error={errores.especialidad}><input className={clsEntrada} value={v.especialidad} onChange={poner("especialidad")} /></Campo>
            <Campo etiqueta="Cédula profesional" ayuda="Opcional."><input className={clsEntrada} value={v.cedula} onChange={poner("cedula")} /></Campo>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-brand-deep">Acceso</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo etiqueta="Usuario" requerido error={errores.usuario}><input className={clsEntrada} autoComplete="username" value={v.usuario} onChange={poner("usuario")} /></Campo>
            <span className="hidden sm:block" />
            <Campo etiqueta="Contraseña" requerido error={errores.password} ayuda="Mínimo 8 caracteres."><input type="password" autoComplete="new-password" className={clsEntrada} value={v.password} onChange={poner("password")} /></Campo>
            <Campo etiqueta="Confirmar contraseña" requerido error={errores.confirmar}><input type="password" autoComplete="new-password" className={clsEntrada} value={v.confirmar} onChange={poner("confirmar")} /></Campo>
          </div>
          <p className="text-xs text-ink-3">Guarda tu contraseña en un lugar seguro: en esta versión no hay recuperación de cuenta.</p>
        </section>

        {error && <Aviso tono="danger">{error}</Aviso>}
        <div className="flex justify-end"><Boton type="submit" cargando={guardando}>Crear consultorio y entrar</Boton></div>
      </form>
    </main>
  );
}
