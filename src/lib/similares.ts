// ============================================================================
// Perfumes parecidos, calculados SOLO con las notas (pirámide olfativa).
//
// Dos perfumes se parecen si:
//  1. Comparten notas. Las notas que casi todos tienen (bergamota, almizcle,
//     ámbar...) cuentan poco; las que tienen pocos (café, cereza, incienso)
//     cuentan mucho. Las de fondo pesan un poco más porque son las que duran.
//  2. Tienen los mismos acordes (dulce, amaderado, cítrico...) en proporciones
//     parecidas, aunque las notas exactas sean otras.
//
// Se usa en el detalle de cada perfume ("Perfumes parecidos") y en el buscador
// cuando alguien busca un perfume que no tenemos.
// ============================================================================

import type { FragranceNotes, Perfume } from "./catalogo.js";
import { acordesDePerfume, claveNota, normalizarNota } from "../data/notas.js";

const PESO_NIVEL: Record<keyof FragranceNotes, number> = { salida: 1, corazon: 1.1, fondo: 1.25 };

/** Nota (clave sin tildes) → peso según el nivel más alto en que aparece. */
function pesosDeNotas(notas: FragranceNotes): Map<string, { nombre: string; peso: number }> {
  const mapa = new Map<string, { nombre: string; peso: number }>();
  (Object.keys(PESO_NIVEL) as (keyof FragranceNotes)[]).forEach((nivel) => {
    for (const n of notas?.[nivel] || []) {
      const nombre = normalizarNota(n);
      const clave = claveNota(nombre);
      if (!clave) continue;
      const previo = mapa.get(clave);
      if (!previo || previo.peso < PESO_NIVEL[nivel]) mapa.set(clave, { nombre, peso: PESO_NIVEL[nivel] });
    }
  });
  return mapa;
}

function vectorAcordes(notas: FragranceNotes): Map<string, number> {
  return new Map(acordesDePerfume(notas).map((a) => [a.acorde.id, a.proporcion]));
}

function coseno(a: Map<string, number>, b: Map<string, number>): number {
  let prod = 0, na = 0, nb = 0;
  a.forEach((v, k) => { na += v * v; prod += v * (b.get(k) || 0); });
  b.forEach((v) => { nb += v * v; });
  return na && nb ? prod / Math.sqrt(na * nb) : 0;
}

export interface Similar {
  perfume: Perfume;
  /** 0–1: qué tanto se parece. */
  puntaje: number;
  /** Notas que comparten, de la más característica a la más común. */
  notasEnComun: string[];
}

/**
 * Prepara el catálogo una sola vez (pesos de notas, rareza de cada nota y
 * acordes) para poder comparar rápido muchas veces.
 */
export function prepararSimilitud(catalogo: Perfume[]) {
  const conNotas = catalogo.filter((p) => tieneNotas(p.notas));
  const pesos = new Map<number, ReturnType<typeof pesosDeNotas>>();
  const acordes = new Map<number, Map<string, number>>();
  const frecuencia = new Map<string, number>();
  for (const p of conNotas) {
    const w = pesosDeNotas(p.notas);
    pesos.set(p.id, w);
    acordes.set(p.id, vectorAcordes(p.notas));
    w.forEach((_, clave) => frecuencia.set(clave, (frecuencia.get(clave) || 0) + 1));
  }
  const total = Math.max(conNotas.length, 1);
  // Rareza (IDF): una nota que está en todos casi no dice nada.
  const rareza = (clave: string) => Math.log(1 + total / (1 + (frecuencia.get(clave) || 0)));

  /** Perfumes del catálogo ordenados por parecido a estas notas. */
  function parecidosANotas(notas: FragranceNotes, opciones: { excluirId?: number; genero?: Perfume["genero"] } = {}): Similar[] {
    if (!tieneNotas(notas)) return [];
    const wA = pesosDeNotas(notas);
    const acA = vectorAcordes(notas);
    const resultado: Similar[] = [];
    for (const p of conNotas) {
      if (p.id === opciones.excluirId) continue;
      const wB = pesos.get(p.id)!;
      // Jaccard ponderado por rareza: comunes / todas.
      let comun = 0, union = 0;
      const compartidas: { nombre: string; r: number }[] = [];
      const claves = new Set([...wA.keys(), ...wB.keys()]);
      claves.forEach((k) => {
        const a = wA.get(k)?.peso || 0;
        const b = wB.get(k)?.peso || 0;
        const r = rareza(k);
        comun += Math.min(a, b) * r;
        union += Math.max(a, b) * r;
        if (a && b) compartidas.push({ nombre: wB.get(k)!.nombre, r });
      });
      const notasScore = union ? comun / union : 0;
      const acordesScore = coseno(acA, acordes.get(p.id)!);
      let puntaje = 0.6 * notasScore + 0.4 * acordesScore;
      // Un perfume femenino frente a uno masculino se parece un poco menos
      // (Unisex combina con todo).
      if (opciones.genero && opciones.genero !== "Unisex" && p.genero !== "Unisex" && p.genero !== opciones.genero) puntaje *= 0.85;
      if (puntaje < 0.12) continue;
      compartidas.sort((x, y) => y.r - x.r);
      resultado.push({ perfume: p, puntaje, notasEnComun: compartidas.map((c) => c.nombre) });
    }
    return resultado.sort((a, b) => b.puntaje - a.puntaje);
  }

  return { parecidosANotas };
}

export function tieneNotas(notas: FragranceNotes | null | undefined): boolean {
  return !!notas && (notas.salida.length + notas.corazon.length + notas.fondo.length) > 0;
}

/**
 * Los perfumes más parecidos a `perfume`, sin él mismo ni otros con su mismo
 * nombre (ej. la versión "TESTER"). Los agotados quedan al final.
 */
export function perfumesParecidos(
  perfume: Perfume,
  catalogo: Perfume[],
  cantidad = 4,
  estaAgotado: (p: Perfume) => boolean = () => false,
): Similar[] {
  const base = nombreBase(perfume.name);
  const lista = prepararSimilitud(catalogo)
    .parecidosANotas(perfume.notas, { excluirId: perfume.id, genero: perfume.genero })
    .filter((s) => nombreBase(s.perfume.name) !== base);
  const disponibles = lista.filter((s) => !estaAgotado(s.perfume));
  const agotados = lista.filter((s) => estaAgotado(s.perfume));
  return [...disponibles, ...agotados].slice(0, cantidad);
}

/** "Versace Eros EDP TESTER" → "versace eros edp" (para no sugerir el mismo perfume en otra versión). */
function nombreBase(nombre: string): string {
  return claveNota(nombre).replace(/\btester\b/g, "").replace(/\s+/g, " ").trim();
}
