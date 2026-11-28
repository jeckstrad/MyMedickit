import type { ReactNode } from "react";
import type { Campo, DatosClinicos, EstructuraPlantilla, ValorCampo } from "../lib/tipos";
import { clsEntrada } from "./ui";

interface Props {
  estructura: EstructuraPlantilla;
  valores: DatosClinicos;
  errores: Record<string, string>;
  soloLectura?: boolean;
  alCambiar: (id: string, valor: ValorCampo | undefined) => void;
}

function Etiqueta({ campo, error, children }: { campo: Campo; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <span className="block text-sm font-medium text-ink-2">
        {campo.etiqueta}
        {campo.requerido && (
          <span className="text-danger" aria-hidden>
            {" *"}
          </span>
        )}
      </span>
      {children}
      {error && (
        <span role="alert" className="block text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

function Control({ campo, valor, error, soloLectura, alCambiar }: {
  campo: Campo;
  valor: ValorCampo | undefined;
  error?: string;
  soloLectura: boolean;
  alCambiar: Props["alCambiar"];
}) {
  const id = `campo-${campo.id}`;
  const invalido = error ? true : undefined;

  switch (campo.tipo) {
    case "texto_largo":
      return (
        <textarea id={id} rows={3} className={clsEntrada} aria-invalid={invalido} disabled={soloLectura}
          value={typeof valor === "string" ? valor : ""} onChange={(e) => alCambiar(campo.id, e.target.value)} />
      );
    case "numero":
      return (
        <input id={id} type="number" inputMode="numeric" className={clsEntrada} aria-invalid={invalido} disabled={soloLectura}
          min={campo.min} max={campo.max} value={valor === undefined ? "" : String(valor)}
          onChange={(e) => alCambiar(campo.id, e.target.value === "" ? undefined : Number(e.target.value))} />
      );
    case "fecha":
      return (
        <input id={id} type="date" className={clsEntrada} aria-invalid={invalido} disabled={soloLectura}
          value={typeof valor === "string" ? valor : ""} onChange={(e) => alCambiar(campo.id, e.target.value)} />
      );
    case "seleccion":
      return (
        <select id={id} className={clsEntrada} aria-invalid={invalido} disabled={soloLectura}
          value={typeof valor === "string" ? valor : ""} onChange={(e) => alCambiar(campo.id, e.target.value)}>
          <option value="">Selecciona una opción</option>
          {(campo.opciones ?? []).map((o) => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
      );
    case "multiseleccion": {
      const elegidas = Array.isArray(valor) ? valor : [];
      return (
        <div className="flex flex-wrap gap-2" role="group" aria-label={campo.etiqueta}>
          {(campo.opciones ?? []).map((o) => {
            const activa = elegidas.includes(o);
            return (
              <label key={o} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
                activa ? "border-brand-border bg-brand-tint text-brand-deep" : "border-line-strong bg-white text-ink-2 hover:bg-hover"}`}>
                <input type="checkbox" className="accent-brand" checked={activa} disabled={soloLectura}
                  onChange={() => alCambiar(campo.id, activa ? elegidas.filter((x) => x !== o) : [...elegidas, o])} />
                {o}
              </label>
            );
          })}
        </div>
      );
    }
    case "escala": {
      const min = campo.min ?? 0;
      const max = campo.max ?? 10;
      const valores = Array.from({ length: max - min + 1 }, (_, i) => min + i);
      return (
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={campo.etiqueta}>
          {valores.map((n) => {
            const activo = valor === n;
            return (
              <button key={n} type="button" role="radio" aria-checked={activo} disabled={soloLectura}
                onClick={() => alCambiar(campo.id, n)}
                className={`h-9 w-9 rounded-lg border text-sm font-medium transition-colors ${
                  activo ? "border-brand-dark bg-brand-dark text-white" : "border-line-strong bg-white text-ink-2 hover:bg-hover"} disabled:opacity-60`}>
                {n}
              </button>
            );
          })}
        </div>
      );
    }
    default:
      return (
        <input id={id} type="text" className={clsEntrada} aria-invalid={invalido} disabled={soloLectura}
          value={typeof valor === "string" ? valor : ""} onChange={(e) => alCambiar(campo.id, e.target.value)} />
      );
  }
}

export function FormularioDinamico({ estructura, valores, errores, soloLectura = false, alCambiar }: Props) {
  return (
    <div className="space-y-6">
      {estructura.secciones.map((s) => (
        <fieldset key={s.id} className="space-y-4 rounded-lg border border-line p-4">
          <legend className="px-2 text-sm font-semibold text-brand-deep">{s.titulo}</legend>
          {s.campos.map((c) => {
            const control = (
              <Control campo={c} valor={valores[c.id]} error={errores[c.id]} soloLectura={soloLectura} alCambiar={alCambiar} />
            );
            return c.tipo === "escala" || c.tipo === "multiseleccion" ? (
              <Etiqueta key={c.id} campo={c} error={errores[c.id]}>{control}</Etiqueta>
            ) : (
              <label key={c.id} htmlFor={`campo-${c.id}`} className="block">
                <Etiqueta campo={c} error={errores[c.id]}>{control}</Etiqueta>
              </label>
            );
          })}
        </fieldset>
      ))}
    </div>
  );
}

/** Vista de solo lectura: muestra únicamente los campos con respuesta. */
export function VistaDatos({ estructura, datos }: { estructura: EstructuraPlantilla; datos: DatosClinicos }) {
  const secciones = estructura.secciones
    .map((s) => ({ ...s, campos: s.campos.filter((c) => datos[c.id] !== undefined) }))
    .filter((s) => s.campos.length > 0);
  if (secciones.length === 0) return <p className="text-sm text-ink-3">Sin información capturada.</p>;
  return (
    <div className="space-y-4">
      {secciones.map((s) => (
        <section key={s.id}>
          <h4 className="mb-1 text-sm font-semibold text-brand-deep">{s.titulo}</h4>
          <dl className="space-y-1.5">
            {s.campos.map((c) => {
              const v = datos[c.id];
              return (
                <div key={c.id} className="text-sm">
                  <dt className="text-ink-3">{c.etiqueta}</dt>
                  <dd className="whitespace-pre-wrap text-ink">{Array.isArray(v) ? v.join(", ") : String(v)}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
