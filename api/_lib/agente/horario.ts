// Horario de la tienda en hora de Colombia (UTC-5 todo el año).
// Debe coincidir con NEGOCIO.horario en ../negocio.ts.

const DESFASE_MS = 5 * 60 * 60 * 1000;
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

const enColombia = (d: Date) => new Date(d.getTime() - DESFASE_MS);

export function tiendaAbierta(ahora: Date): boolean {
  const c = enColombia(ahora);
  return c.getUTCDay() !== 0 && c.getUTCHours() >= 9 && c.getUTCHours() < 19;
}

/** "hoy a las 9:00 a. m.", "mañana miércoles a las 9:00 a. m." o "el lunes a las 9:00 a. m.". No conoce festivos. */
export function proximaApertura(ahora: Date): string {
  const c = enColombia(ahora);
  let dias = c.getUTCHours() < 9 ? 0 : 1;
  if ((c.getUTCDay() + dias) % 7 === 0) dias++;
  const dia = DIAS[(c.getUTCDay() + dias) % 7];
  return `${dias === 0 ? "hoy" : dias === 1 ? `mañana ${dia}` : `el ${dia}`} a las 9:00 a. m.`;
}

/** "lunes 21/12, 7:30 p. m." */
export function fechaHora(ahora: Date): string {
  const c = enColombia(ahora);
  const h = c.getUTCHours();
  return `${DIAS[c.getUTCDay()]} ${c.getUTCDate()}/${c.getUTCMonth() + 1}, ${h % 12 || 12}:${String(c.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
}

export type Periodo = "hoy" | "ayer" | "semana" | "mes";

/** Rango [desde, hasta) del periodo. La semana empieza el lunes. */
export function rango(periodo: Periodo, ahora: Date): [Date, Date] {
  const c = enColombia(ahora);
  const dia = (n: number) => new Date(Date.UTC(c.getUTCFullYear(), c.getUTCMonth(), c.getUTCDate() + n) + DESFASE_MS);
  if (periodo === "ayer") return [dia(-1), dia(0)];
  if (periodo === "semana") return [dia(-((c.getUTCDay() + 6) % 7)), dia(1)];
  if (periodo === "mes") return [dia(1 - c.getUTCDate()), dia(1)];
  return [dia(0), dia(1)];
}
