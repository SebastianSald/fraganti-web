// ============================================================================
// Precios en pesos colombianos (COP) — ÚNICO lugar donde se convierten.
//
// En la base de datos los precios están guardados como texto ("$195.000")
// porque así se escriben en el admin. Toda la app trabaja internamente con
// NÚMEROS enteros de pesos (195000) y solo vuelve a texto al mostrarlos.
// Nunca conviertas un precio "a mano" en otro archivo: usa estas funciones.
// ============================================================================

/**
 * Convierte un precio escrito como texto a pesos enteros.
 * "$195.000" → 195000 · "195000" → 195000 · "$ 1.250.000" → 1250000 · "" → 0
 *
 * Los COP no usan centavos en la práctica, así que cualquier separador
 * (punto, coma, espacio) se ignora y solo cuentan los dígitos.
 */
export function parsePrecioCOP(texto: string | number | null | undefined): number {
  if (typeof texto === "number") return Number.isFinite(texto) && texto > 0 ? Math.round(texto) : 0;
  const soloDigitos = String(texto ?? "").replace(/[^\d]/g, "");
  return soloDigitos ? parseInt(soloDigitos, 10) : 0;
}

/** 195000 → "$195.000" (formato colombiano, sin decimales). */
export function formatearCOP(valor: number): string {
  const entero = Math.round(Number(valor) || 0);
  // Se arma a mano en vez de usar toLocaleString para que el resultado sea
  // idéntico en todos los navegadores y en el servidor (Node puede no traer
  // los datos de idioma "es-CO" y devolvería "195,000").
  return "$" + String(entero).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Deja un precio escrito a mano en su forma canónica: "195000" → "$195.000".
 * Vacío o sin dígitos → "" (sin precio). Se usa en el admin al guardar, para
 * que en la base de datos todos los precios queden escritos igual.
 */
export function normalizarPrecioTexto(texto: string | null | undefined): string {
  const valor = parsePrecioCOP(texto);
  return valor > 0 ? formatearCOP(valor) : "";
}
