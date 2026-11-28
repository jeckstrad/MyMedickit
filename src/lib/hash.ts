// Contraseñas con PBKDF2-SHA-256 (Web Crypto), sal única por usuario.
// Formato almacenado: pbkdf2-sha256$<iteraciones>$<sal base64>$<hash base64>
const ITERACIONES = 210_000;

const aBase64 = (b: Uint8Array): string => btoa(String.fromCharCode(...b));
const deBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derivar(password: string, sal: BufferSource, iteraciones: number): Promise<Uint8Array> {
  const clave = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iteraciones }, clave, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derivar(password, sal, ITERACIONES);
  return `pbkdf2-sha256$${ITERACIONES}$${aBase64(sal)}$${aBase64(hash)}`;
}

export async function verificarPassword(password: string, almacenado: string): Promise<boolean> {
  const [algoritmo, iter, sal, hashEsperado] = almacenado.split("$");
  if (algoritmo !== "pbkdf2-sha256" || !iter || !sal || !hashEsperado) return false;
  const calculado = await derivar(password, deBase64(sal), Number(iter));
  const esperado = deBase64(hashEsperado);
  if (calculado.length !== esperado.length) return false;
  let diferencia = 0;
  for (let i = 0; i < calculado.length; i++) diferencia |= calculado[i] ^ esperado[i];
  return diferencia === 0;
}
