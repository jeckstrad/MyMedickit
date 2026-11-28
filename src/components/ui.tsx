import { AlertTriangle, CheckCircle2, Info, Loader2, X } from "lucide-react";
import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";

export const clsEntrada =
  "w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-3 " +
  "focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-60";

type Variante = "primario" | "secundario" | "peligro" | "fantasma";

const ESTILOS_BOTON: Record<Variante, string> = {
  primario: "bg-brand-dark text-white hover:bg-brand-deep",
  secundario: "border border-line-strong bg-white text-ink hover:bg-hover",
  peligro: "bg-danger text-white hover:bg-red-800",
  fantasma: "text-ink-2 hover:bg-hover",
};

interface PropsBoton extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  cargando?: boolean;
}

export function Boton({ variante = "primario", cargando = false, className = "", children, disabled, ...resto }: PropsBoton) {
  return (
    <button
      type="button"
      disabled={disabled || cargando}
      className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:opacity-60 ${ESTILOS_BOTON[variante]} ${className}`}
      {...resto}
    >
      {cargando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

interface PropsCampo {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  requerido?: boolean;
  children: ReactNode;
}

export function Campo({ etiqueta, error, ayuda, requerido, children }: PropsCampo) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-ink-2">
        {etiqueta}
        {requerido && (
          <span className="text-danger" aria-hidden>
            {" *"}
          </span>
        )}
      </span>
      {children}
      {ayuda && !error && <span className="mt-1 block text-xs text-ink-3">{ayuda}</span>}
      {error && (
        <span role="alert" className="mt-1 block text-xs text-danger">
          {error}
        </span>
      )}
    </label>
  );
}

type Tono = "ok" | "warn" | "danger" | "brand" | "neutro";

const TONOS_INSIGNIA: Record<Tono, string> = {
  ok: "bg-ok-bg text-ok border-green-200",
  warn: "bg-warn-bg text-warn border-amber-200",
  danger: "bg-danger-bg text-danger border-red-200",
  brand: "bg-brand-tint text-brand-deep border-brand-border",
  neutro: "bg-surface text-ink-2 border-line",
};

export function Insignia({ tono = "neutro", children }: { tono?: Tono; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONOS_INSIGNIA[tono]}`}>
      {children}
    </span>
  );
}

export function Aviso({ tono = "neutro", children }: { tono?: "ok" | "warn" | "danger" | "neutro"; children: ReactNode }) {
  const estilos = {
    ok: "border-green-200 bg-ok-bg text-ok",
    warn: "border-amber-200 bg-warn-bg text-warn",
    danger: "border-red-200 bg-danger-bg text-danger",
    neutro: "border-sky-200 bg-sky-50 text-sky-800",
  }[tono];
  const Icono = tono === "ok" ? CheckCircle2 : tono === "neutro" ? Info : AlertTriangle;
  return (
    <div role={tono === "danger" ? "alert" : "status"} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${estilos}`}>
      <Icono className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="flex items-center gap-2 p-6 text-sm text-ink-3" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      {texto}
    </div>
  );
}

export function EstadoVacio({ titulo, texto, accion }: { titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <p className="text-base font-medium text-ink">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-ink-3">{texto}</p>}
      {accion && <div className="mt-2">{accion}</div>}
    </div>
  );
}

interface PropsModal {
  titulo: string;
  onCerrar: () => void;
  children: ReactNode;
  pie?: ReactNode;
  ancho?: "sm" | "md" | "lg";
}

export function Modal({ titulo, onCerrar, children, pie, ancho = "md" }: PropsModal) {
  const contenedor = useRef<HTMLDivElement>(null);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    contenedor.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") cerrar.current();
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      previo?.focus?.();
    };
  }, []);

  const maxAncho = { sm: "max-w-md", md: "max-w-2xl", lg: "max-w-4xl" }[ancho];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
      <div
        ref={contenedor}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
        className={`flex max-h-full w-full ${maxAncho} flex-col rounded-xl border border-line bg-white shadow-xl outline-none`}
      >
        <header className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-base font-semibold text-ink">{titulo}</h2>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-md p-1 text-ink-3 hover:bg-hover">
            <X className="h-5 w-5" aria-hidden />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {pie && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-5 py-3">{pie}</footer>}
      </div>
    </div>
  );
}

interface PropsConfirmar {
  titulo: string;
  mensaje: ReactNode;
  textoConfirmar: string;
  peligro?: boolean;
  cargando?: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}

export function ModalConfirmar({ titulo, mensaje, textoConfirmar, peligro, cargando, onConfirmar, onCancelar }: PropsConfirmar) {
  return (
    <Modal
      titulo={titulo}
      ancho="sm"
      onCerrar={onCancelar}
      pie={
        <>
          <Boton variante="secundario" onClick={onCancelar} disabled={cargando}>
            Cancelar
          </Boton>
          <Boton variante={peligro ? "peligro" : "primario"} onClick={onConfirmar} cargando={cargando}>
            {textoConfirmar}
          </Boton>
        </>
      }
    >
      <div className="text-sm text-ink-2">{mensaje}</div>
    </Modal>
  );
}
