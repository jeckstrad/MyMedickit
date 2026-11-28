import Database from "@tauri-apps/plugin-sql";

/**
 * Conexión única a SQLite. Todas las operaciones pasan por una cola para que se ejecuten
 * una a la vez: así BEGIN/COMMIT usan siempre la misma conexión del pool de tauri-plugin-sql
 * y las transacciones son realmente atómicas.
 */
let conexion: Promise<Database> | null = null;
const abrir = (): Promise<Database> => (conexion ??= Database.load("sqlite:mymedickit.db"));

let cola: Promise<unknown> = Promise.resolve();
function enCola<T>(trabajo: () => Promise<T>): Promise<T> {
  const resultado = cola.then(trabajo);
  cola = resultado.then(
    () => undefined,
    () => undefined,
  );
  return resultado;
}

export interface Ejecutor {
  consultar<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  ejecutar(sql: string, params?: unknown[]): Promise<void>;
}

export const consultar = <T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> =>
  enCola(async () => (await abrir()).select<T[]>(sql, params));

export const ejecutar = (sql: string, params: unknown[] = []): Promise<void> =>
  enCola(async () => {
    await (await abrir()).execute(sql, params);
  });

/** Ejecuta `trabajo` dentro de una transacción: o se aplica completa o no se aplica nada. */
export function transaccion<T>(trabajo: (tx: Ejecutor) => Promise<T>): Promise<T> {
  return enCola(async () => {
    const db = await abrir();
    const tx: Ejecutor = {
      consultar: <R,>(sql: string, params: unknown[] = []) => db.select<R[]>(sql, params),
      ejecutar: async (sql, params = []) => {
        await db.execute(sql, params);
      },
    };
    await db.execute("BEGIN IMMEDIATE");
    try {
      const resultado = await trabajo(tx);
      await db.execute("COMMIT");
      return resultado;
    } catch (error) {
      try {
        await db.execute("ROLLBACK");
      } catch {
        /* la transacción ya se cerró */
      }
      throw error;
    }
  });
}
