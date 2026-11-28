import { Activity } from "lucide-react";
import { useState } from "react";
import { Aviso, Boton, Campo, clsEntrada } from "../../components/ui";
import { iniciarSesion } from "../../db/auth";
import type { Sesion } from "../../lib/tipos";
import { mensajeDeError } from "../../lib/util";

export function Login({ onListo, aviso }: { onListo: (s: Sesion) => void; aviso?: string }) {
  const [usuario, setUsuario] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [entrando, setEntrando] = useState(false);

  async function enviar(e: { preventDefault: () => void }) {
    e.preventDefault();
    if (!usuario.trim() || !password) {
      setError("Escribe tu usuario y tu contraseña.");
      return;
    }
    setEntrando(true);
    setError("");
    try {
      onListo(await iniciarSesion(usuario, password));
    } catch (ex) {
      setError(mensajeDeError(ex));
      setPassword("");
      setEntrando(false);
    }
  }

  return (
    <main className="flex min-h-full items-center justify-center bg-surface px-4">
      <form onSubmit={enviar} noValidate className="w-full max-w-sm space-y-5 rounded-xl border border-line bg-white p-8 shadow-sm">
        <header className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-white"><Activity className="h-5 w-5" aria-hidden /></span>
          <div>
            <h1 className="text-lg font-semibold text-ink">MyMedickit</h1>
            <p className="text-sm text-ink-3">Inicia sesión para continuar.</p>
          </div>
        </header>
        {aviso && <Aviso tono="ok">{aviso}</Aviso>}
        <Campo etiqueta="Usuario"><input className={clsEntrada} autoComplete="username" autoFocus value={usuario} onChange={(e) => setUsuario(e.target.value)} /></Campo>
        <Campo etiqueta="Contraseña"><input type="password" className={clsEntrada} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Campo>
        {error && <Aviso tono="danger">{error}</Aviso>}
        <Boton type="submit" cargando={entrando} className="w-full">Entrar</Boton>
      </form>
    </main>
  );
}
