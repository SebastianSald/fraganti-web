// ============================================================================
// Buscador del catálogo, tolerante a errores de escritura.
//
// Orden de lo que intenta, de más seguro a menos:
//  1. "exacta":        el texto aparece tal cual en el nombre o en "Inspirado en"
//                      (sin importar tildes ni mayúsculas). Igual que antes.
//  2. "no-disponible": es un perfume conocido que no tenemos (Black Opium,
//                      1 Million...). Se muestran los nuestros con notas parecidas.
//  3. "aproximada":    está mal escrito ("kamrah", "yara elixr", "clud de nuit").
//                      Se muestran los más parecidos y "¿Quisiste decir…?".
//  4. "nota":          busca una nota ("vainilla", "cafe", "canela y cuero").
//  5. "sin-resultados".
// ============================================================================

import type { Perfume } from "./catalogo.js";
import { claveNota, normalizarNota, notaConocida } from "../data/notas.js";
import { PERFUMES_CONOCIDOS, type PerfumeConocido } from "../data/perfumesConocidos.js";
import { prepararSimilitud } from "./similares.js";

export type ResultadoBusqueda =
  | { tipo: "vacia"; perfumes: Perfume[] }
  | { tipo: "exacta"; perfumes: Perfume[] }
  | { tipo: "aproximada"; perfumes: Perfume[]; quisoDecir: string }
  | { tipo: "nota"; perfumes: Perfume[]; notas: string[] }
  | { tipo: "no-disponible"; perfumes: Perfume[]; conocido: PerfumeConocido; notasEnComun: string[] }
  | { tipo: "sin-resultados"; perfumes: Perfume[] };

// Palabras que no ayudan a distinguir un perfume de otro.
const VACIAS = new Set(["de", "del", "la", "el", "los", "las", "y", "by", "the", "perfume", "perfumes", "edp", "edt", "eau", "parfum", "toilette", "colonia", "tester"]);

/** "Club de Nuit® Intense!" → "club de nuit intense" */
export function normalizarBusqueda(texto: string): string {
  return claveNota(texto).replace(/[^a-z0-9ñ]+/g, " ").replace(/\s+/g, " ").trim();
}

function tokens(texto: string): string[] {
  return normalizarBusqueda(texto).split(" ").filter((t) => t && !VACIAS.has(t));
}

/** Distancia de edición (con transposiciones: "yraa" ↔ "yara" cuesta 1). */
export function distancia(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d: number[][] = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[m][n];
}

/** Menor distancia entre `q` y cualquier pedazo de `texto` ("kamra" dentro de "lattafakhamrah" → 1). */
function distanciaDentroDe(q: string, texto: string): number {
  const m = q.length, n = texto.length;
  let prev = Array(n + 1).fill(0); // empezar en cualquier parte del texto no cuesta
  for (let i = 1; i <= m; i++) {
    const cur = [i, ...Array(n).fill(0)];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (q[i - 1] === texto[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return Math.min(...prev);
}

/** Cuántos errores se perdonan según el largo de lo escrito. */
function erroresPermitidos(largo: number): number {
  if (largo <= 3) return 0;
  if (largo <= 5) return 1;
  if (largo <= 9) return 2;
  return 3;
}

/** 0–1: qué tanto se parece una palabra buscada a una palabra del nombre. */
function parecidoPalabra(q: string, h: string): number {
  if (q === h) return 1;
  if (q.length >= 2 && h.startsWith(q)) return 0.9; // todavía está escribiendo
  const permitidos = erroresPermitidos(q.length);
  if (!permitidos) return 0;
  const d = distancia(q, h);
  if (d <= permitidos) return 1 - 0.12 * d;
  // Mal escrita y a medio escribir: "khamr" ↔ "khamrah", "lataf" ↔ "lattafa"
  if (q.length >= 4 && h.length > q.length && distancia(q, h.slice(0, q.length)) <= Math.max(1, permitidos - 1)) return 0.7;
  return 0;
}

/** 0–1: qué tanto se parece lo buscado a un texto (nombre, "inspirado en" o alias). */
function parecidoTexto(consulta: string, texto: string): number {
  const qTok = tokens(consulta);
  const hTok = tokens(texto);
  if (!qTok.length || !hTok.length) return 0;

  // Palabra por palabra: cada palabra buscada contra la más parecida del nombre.
  const porPalabra = qTok.reduce((suma, q) => suma + Math.max(...hTok.map((h) => parecidoPalabra(q, h))), 0) / qTok.length;

  // Todo junto, sin espacios: sirve si escribió "clubdenuit" o "khamra qahwa".
  const qJunto = qTok.join("");
  const hJunto = hTok.join("");
  let junto = 0;
  if (qJunto.length >= 3 && hJunto.includes(qJunto)) junto = 0.95;
  else if (qJunto.length >= 5) {
    const d = distanciaDentroDe(qJunto, hJunto);
    if (d <= erroresPermitidos(qJunto.length)) junto = 0.9 - 0.1 * d;
  }
  return Math.max(porPalabra, junto);
}

const UMBRAL_APROXIMADA = 0.62;
const UMBRAL_CONOCIDO = 0.8;

/** Busca notas en lo escrito: "vainilla", "cafe y canela", "vainila" (mal escrita). */
function notasEnConsulta(consulta: string, notasDelCatalogo: Map<string, string>, aproximadas: boolean): string[] {
  const partes = consulta.split(/,|\s+y\s+|\s+con\s+|\s+e\s+/i).map((s) => s.trim()).filter(Boolean);
  const encontradas: string[] = [];
  for (const parte of partes) {
    const clave = claveNota(parte);
    if (clave.length < 3) return [];
    const directa = notasDelCatalogo.get(claveNota(normalizarNota(parte)));
    if (directa && (notaConocida(parte) || notasDelCatalogo.has(clave))) { encontradas.push(directa); continue; }
    if (!aproximadas) return [];
    // Mal escrita: la nota del catálogo más parecida.
    let mejor: { nombre: string; d: number } | null = null;
    notasDelCatalogo.forEach((nombre, k) => {
      const d = distancia(clave, k);
      if (d <= erroresPermitidos(clave.length) && (!mejor || d < mejor.d)) mejor = { nombre, d };
    });
    if (!mejor) return []; // si una parte no es nota, no es una búsqueda por notas
    encontradas.push((mejor as { nombre: string }).nombre);
  }
  return Array.from(new Set(encontradas));
}

function notasDePerfume(p: Perfume): string[] {
  return [...p.notas.salida, ...p.notas.corazon, ...p.notas.fondo];
}

export function buscarPerfumes(consulta: string, catalogo: Perfume[]): ResultadoBusqueda {
  const texto = normalizarBusqueda(consulta);
  if (!texto) return { tipo: "vacia", perfumes: catalogo };

  // 1. Exacta (como siempre): el texto aparece en el nombre o en "Inspirado en".
  const exactos = catalogo.filter((p) => normalizarBusqueda(p.name).includes(texto) || normalizarBusqueda(p.inspiradoEn || "").includes(texto));
  if (exactos.length) {
    // Primero los que EMPIEZAN o tienen la palabra en el nombre, después los "inspirado en".
    const rango = (p: Perfume) => {
      const n = normalizarBusqueda(p.name);
      return n.startsWith(texto) ? 0 : n.includes(texto) ? 1 : 2;
    };
    return { tipo: "exacta", perfumes: [...exactos].sort((a, b) => rango(a) - rango(b)) };
  }

  // Notas que hay en el catálogo (clave sin tildes → nombre).
  const notasDelCatalogo = new Map<string, string>();
  catalogo.forEach((p) => notasDePerfume(p).forEach((n) => notasDelCatalogo.set(claveNota(n), n)));
  const conLasNotas = (notas: string[]): Perfume[] => {
    const claves = notas.map(claveNota);
    return catalogo
      .map((p) => {
        const propias = new Set(notasDePerfume(p).map(claveNota));
        return { p, n: claves.filter((k) => propias.has(k)).length };
      })
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)
      .map((x) => x.p);
  };

  // Escribió una nota tal cual ("rosa", "vainilla", "cafe y canela"): va antes
  // que lo aproximado, para que "rosa" no se tome como "Fakhar Rose" mal escrito.
  const notasExactas = notasEnConsulta(consulta, notasDelCatalogo, false);
  if (notasExactas.length) {
    const perfumes = conLasNotas(notasExactas);
    if (perfumes.length) return { tipo: "nota", notas: notasExactas, perfumes };
  }

  // Puntaje aproximado de cada perfume del catálogo.
  const puntuados = catalogo
    .map((p) => {
      const porNombre = parecidoTexto(consulta, p.name);
      const porInspiracion = p.inspiradoEn ? parecidoTexto(consulta, p.inspiradoEn) : 0;
      return { p, puntaje: Math.max(porNombre, porInspiracion), porInspiracion: porInspiracion > porNombre };
    })
    .filter((x) => x.puntaje >= UMBRAL_APROXIMADA)
    .sort((a, b) => b.puntaje - a.puntaje);
  const mejorCatalogo = puntuados[0]?.puntaje ?? 0;

  // 2. Un perfume conocido que no tenemos.
  if (texto.length >= 3) {
    let mejorConocido: { c: PerfumeConocido; puntaje: number } | null = null;
    for (const c of PERFUMES_CONOCIDOS) {
      const puntaje = Math.max(parecidoTexto(consulta, c.nombre), ...c.alias.map((a) => parecidoTexto(consulta, a)));
      if (!mejorConocido || puntaje > mejorConocido.puntaje) mejorConocido = { c, puntaje };
    }
    if (mejorConocido && mejorConocido.puntaje >= UMBRAL_CONOCIDO && mejorConocido.puntaje > mejorCatalogo) {
      const similares = prepararSimilitud(catalogo).parecidosANotas(mejorConocido.c.notas).slice(0, 9);
      if (similares.length) {
        const comunes = new Map<string, number>();
        similares.slice(0, 4).forEach((s) => s.notasEnComun.forEach((n) => comunes.set(n, (comunes.get(n) || 0) + 1)));
        const notasEnComun = Array.from(comunes.entries()).sort((a, b) => b[1] - a[1]).map(([n]) => n).slice(0, 4);
        return { tipo: "no-disponible", conocido: mejorConocido.c, perfumes: similares.map((s) => s.perfume), notasEnComun };
      }
    }
  }

  // 3. Mal escrito: lo más parecido del catálogo.
  if (puntuados.length) {
    const mejor = puntuados[0];
    const quisoDecir = mejor.porInspiracion ? (mejor.p.inspiradoEn || "").trim() : mejor.p.name.trim();
    // Si hay uno claramente mejor, no se llena la lista con coincidencias flojas.
    const corte = Math.max(UMBRAL_APROXIMADA, mejor.puntaje - 0.25);
    return { tipo: "aproximada", perfumes: puntuados.filter((x) => x.puntaje >= corte).map((x) => x.p), quisoDecir };
  }

  // 4. Notas mal escritas: "vainila", "canelaa".
  const notas = notasEnConsulta(consulta, notasDelCatalogo, true);
  if (notas.length) {
    const perfumes = conLasNotas(notas);
    if (perfumes.length) return { tipo: "nota", notas, perfumes };
  }

  return { tipo: "sin-resultados", perfumes: [] };
}
