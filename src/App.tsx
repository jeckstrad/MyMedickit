import { Activity, FileText, LayoutDashboard, LogOut, Settings, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Aviso, Cargando } from "./components/ui";
import { hayConsultorio } from "./db/auth";
import { Login } from "./features/auth/Login";
import { Setup } from "./features/auth/Setup";
import { Configuracion } from "./features/configuracion/Configuracion";
import { ListaExpedientes } from "./features/expedientes/ListaExpedientes";
import { Inicio } from "./features/inicio/Inicio";
import { Pacientes } from "./features/pacientes/Pacientes";
import type { Sesion } from "./lib/tipos";
import { mensajeDeError } from "./lib/util";

type Pantalla = "cargando" | "registro" | "login" | "app" | "error";
type Vista = "inicio" | "pacientes" | "expedientes" | "configuracion";

const MENU: { id: Vista; texto: string; icono: typeof Users }[] = [
  { id: "inicio", texto: "Inicio", icono: LayoutDashboard },
  { id: "pacientes", texto: "Pacientes", icono: Users },
  { id: "expedientes", texto: "Expedientes", icono: FileText },
  { id: "configuracion", texto: "Configuración", icono: Settings },
];

export default function App() {
  const [pantalla, setPantalla] = useState<Pantalla>("cargando");
  const [error, setError] = useState("");
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [vista, setVista] = useState<Vista>("inicio");
  const [idPaciente, setIdPaciente] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [aviso, setAviso] = useState<string | undefined>();

  useEffect(() => {
    hayConsultorio()
      .then((hay) => setPantalla(hay ? "login" : "registro"))
      .catch((e) => { setError(mensajeDeError(e)); setPantalla("error"); });
  }, []);

  const entrar = (s: Sesion) => { setSesion(s); setVista("inicio"); setIdPaciente(null); setAviso(undefined); setPantalla("app"); };
  const salir = (mensaje?: string) => { setSesion(null); setAviso(mensaje); setPantalla("login"); };
  const refrescar = () => setVersion((v) => v + 1);
  const abrirPaciente = (id: string) => { setVista("pacientes"); setIdPaciente(id); };

  if (pantalla === "cargando") return <Cargando texto="Abriendo MyMedickit…" />;
  if (pantalla === "error") return <div className="p-8"><Aviso tono="danger">No se pudo abrir la base de datos. {error}</Aviso></div>;
  if (pantalla === "registro") return <Setup onListo={entrar} />;
  if (pantalla === "login" || !sesion) return <Login onListo={entrar} aviso={aviso} />;

  return (
    <div className="flex h-full">
      <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-surface">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white"><Activity className="h-4 w-4" aria-hidden /></span>
          <span className="text-base font-semibold text-ink">MyMedickit</span>
        </div>
        <nav aria-label="Principal" className="flex-1 space-y-1 px-3">
          {MENU.map(({ id, texto, icono: Icono }) => {
            const activo = vista === id;
            return (
              <button key={id} type="button" aria-current={activo ? "page" : undefined}
                onClick={() => { setVista(id); setIdPaciente(null); }}
                className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium ${
                  activo ? "border-brand-border bg-brand-tint text-brand-deep" : "border-transparent text-ink-2 hover:bg-hover"}`}>
                <Icono className={`h-4 w-4 ${activo ? "text-brand" : "text-ink-3"}`} aria-hidden />
                {texto}
              </button>
            );
          })}
        </nav>
        <div className="border-t border-line p-4">
          <p className="truncate text-sm font-medium text-ink">{sesion.nombre}</p>
          <p className="mb-2 truncate text-xs text-ink-3">{sesion.rol === "admin_consultorio" ? "Administrador" : "Personal médico"}</p>
          <button type="button" onClick={() => salir()} className="flex items-center gap-2 text-sm text-ink-2 hover:text-ink">
            <LogOut className="h-4 w-4" aria-hidden />Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto bg-white">
        {vista === "inicio" && <Inicio sesion={sesion} version={version} onAbrirPaciente={abrirPaciente} />}
        {vista === "pacientes" && <Pacientes sesion={sesion} idSeleccionado={idPaciente} onSeleccionar={setIdPaciente} onDatosCambiaron={refrescar} />}
        {vista === "expedientes" && <ListaExpedientes sesion={sesion} version={version} onAbrirPaciente={abrirPaciente} />}
        {vista === "configuracion" && <Configuracion sesion={sesion} onCerrarSesion={salir} onDatosCambiaron={refrescar} />}
      </main>
    </div>
  );
}
