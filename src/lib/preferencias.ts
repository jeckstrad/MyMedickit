// Preferencias locales sencillas (solo en este equipo).
const CLAVE_UMBRAL = "mymedickit:umbral_duplicados";
export const UMBRAL_POR_DEFECTO = 0.85;

export function obtenerUmbralDuplicados(): number {
  try {
    const v = Number(localStorage.getItem(CLAVE_UMBRAL));
    return v >= 0.5 && v <= 1 ? v : UMBRAL_POR_DEFECTO;
  } catch {
    return UMBRAL_POR_DEFECTO;
  }
}

export function guardarUmbralDuplicados(valor: number): void {
  try {
    localStorage.setItem(CLAVE_UMBRAL, String(valor));
  } catch {
    /* sin almacenamiento: se usa el valor por defecto */
  }
}

// Borradores de expedientes (guardado de seguridad ante cierres inesperados).
export function leerBorrador(clave: string): string | null {
  try {
    return localStorage.getItem(`mymedickit:borrador:${clave}`);
  } catch {
    return null;
  }
}
export function guardarBorrador(clave: string, json: string): void {
  try {
    localStorage.setItem(`mymedickit:borrador:${clave}`, json);
  } catch {
    /* ignorar */
  }
}
export function borrarBorrador(clave: string): void {
  try {
    localStorage.removeItem(`mymedickit:borrador:${clave}`);
  } catch {
    /* ignorar */
  }
}
