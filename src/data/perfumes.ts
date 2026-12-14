// ============================================================================
// El catálogo ahora vive en Supabase (tabla "perfumes"), con stock en vivo.
// Este archivo mantiene el mismo tipo `Perfume` que ya usan Landing.tsx y
// QuickViewModal.tsx, así que esos componentes no necesitaron cambiar.
// El admin visual ahora está en /admin (AdminPanel.tsx), protegido con login.
// ============================================================================

import { supabase, supabaseConfigured } from "../lib/supabaseClient";

import {
  FORMATOS_VACIOS, filaASupaPerfume, generarIdTamano, normalizarCompleto, perfumeAFila, perfumeAgotado,
  type Perfume, type TamanoCompleto,
} from "../lib/catalogo";

// Todo lo "puro" (tipos, variantes, ofertas, slugs) vive en src/lib/catalogo.ts
// y se re-exporta aquí para que los componentes sigan importando desde este archivo.
export * from "../lib/catalogo";

/** Respaldo: carga desde el JSON estático si Supabase no está disponible. */
async function cargarDesdeRespaldo(): Promise<Perfume[]> {
  const res = await fetch("/data/perfumes.json", { cache: "no-store" });
  if (!res.ok) throw new Error(`Tampoco se pudo cargar el respaldo (${res.status})`);
  const data = await res.json();
  return data.map((item: any) => ({
    ...item,
    genero: item.genero || "Unisex",
    concentracion: item.concentracion || "",
    imagenAbierta: item.imagenAbierta || "",
    formatos: {
      completo: normalizarCompleto(item.formatos?.completo),
      decant5: item.formatos?.decant5 || FORMATOS_VACIOS.decant5,
      decant10: item.formatos?.decant10 || FORMATOS_VACIOS.decant10,
    },
  }));
}

/**
 * Carga el catálogo completo. Intenta Supabase primero (stock en vivo);
 * si Supabase no está configurado o falla, cae automáticamente al
 * catálogo de respaldo en /public/data/perfumes.json, para que la tienda
 * NUNCA se quede en blanco por un problema de base de datos.
 */
export async function loadPerfumes(): Promise<Perfume[]> {
  if (supabaseConfigured && supabase) {
    try {
      const { data, error } = await supabase.from("perfumes").select("*").order("id", { ascending: true });
      if (error) throw error;
      if (data && data.length > 0) return data.map(filaASupaPerfume);
    } catch (e) {
      console.error("[Supabase] Error cargando catálogo, usando respaldo:", e);
    }
  }
  return cargarDesdeRespaldo();
}

/** Actualiza un perfume existente (requiere sesión de admin por RLS). */
export async function actualizarPerfume(id: number, cambios: Partial<Perfume>): Promise<void> {
  if (!supabaseConfigured || !supabase) throw new Error("Supabase no está configurado todavía (ver README).");
  const { error } = await supabase.from("perfumes").update(perfumeAFila(cambios)).eq("id", id);
  if (error) throw new Error(`No se pudo guardar: ${error.message}`);
}

/** Crea un perfume nuevo (requiere sesión de admin por RLS). Devuelve el perfume creado con su id. */
export async function crearPerfume(p: Omit<Perfume, "id">): Promise<Perfume> {
  if (!supabaseConfigured || !supabase) throw new Error("Supabase no está configurado todavía (ver README).");
  const { data, error } = await supabase.from("perfumes").insert(perfumeAFila(p)).select().single();
  if (error) throw new Error(`No se pudo crear el perfume: ${error.message}`);
  return filaASupaPerfume(data);
}

/** Elimina un perfume (requiere sesión de admin por RLS). */
export async function eliminarPerfume(id: number): Promise<void> {
  if (!supabaseConfigured || !supabase) throw new Error("Supabase no está configurado todavía (ver README).");
  const { error } = await supabase.from("perfumes").delete().eq("id", id);
  if (error) throw new Error(`No se pudo eliminar: ${error.message}`);
}

export function nuevoPerfumeVacio(): Omit<Perfume, "id"> {
  return {
    name: "",
    inspiradoEn: "",
    family: "Floral",
    genero: "Unisex",
    concentracion: "",
    image: "",
    imagenAbierta: "",
    isNew: false,
    notasCorta: "",
    notas: { salida: [], corazon: [], fondo: [] },
    formatos: JSON.parse(JSON.stringify(FORMATOS_VACIOS)),
  };
}

/** Un tamaño de frasco completo nuevo y vacío, listo para editar en el admin. */
export function nuevoTamanoVacio(): TamanoCompleto {
  return { id: generarIdTamano(), ml: 100, disponible: true, precio: "", precioAntes: "", stock: 0 };
}

export interface OlfactoryFamily {
  name: string;
  notes: string;
}

export const FAMILIES: OlfactoryFamily[] = [
  { name: "Floral", notes: "Rosa, Jazmín, Peonía" },
  { name: "Amaderado", notes: "Cedro, Sándalo, Vetiver" },
  { name: "Cítrico", notes: "Bergamota, Pomelo, Limón" },
  { name: "Oriental", notes: "Oud, Ámbar, Incienso" },
];

export const FAMILIAS_CATALOGO = [
  "Floral", "Oriental", "Amaderada", "Fresca", "Cítrica", "Floral Oriental", "Chipre", "Gourmand",
];

/**
 * Cada opción del test suma puntos a una o más familias olfativas REALES
 * de tu catálogo (las mismas que usas en `family` al cargar un perfume).
 * Al final se suman los puntos de las 4 respuestas y se recomienda un
 * perfume de verdad de tu catálogo — nunca un nombre inventado.
 */
export interface QuizOption {
  label: string;
  pesos: Partial<Record<string, number>>;
}

export interface QuizQuestion {
  question: string;
  options: QuizOption[];
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    question: "¿Cómo describes tu estilo?",
    options: [
      { label: "Elegante", pesos: { Amaderada: 2, Oriental: 1 } },
      { label: "Casual", pesos: { Fresca: 2, Cítrica: 1 } },
      { label: "Atrevido", pesos: { Oriental: 2, Amaderada: 1 } },
      { label: "Romántico", pesos: { Floral: 2, "Floral Oriental": 1 } },
    ],
  },
  {
    question: "¿Qué momento describe tu uso ideal?",
    options: [
      { label: "Cita romántica", pesos: { Floral: 2, "Floral Oriental": 1 } },
      { label: "Reunión de trabajo", pesos: { Amaderada: 2, Chipre: 1 } },
      { label: "Fiesta", pesos: { Oriental: 2, Gourmand: 1 } },
      { label: "Día casual", pesos: { Fresca: 2, Cítrica: 1 } },
    ],
  },
  {
    question: "¿Qué sensación buscas transmitir?",
    options: [
      { label: "Fresco y limpio", pesos: { Fresca: 2, Cítrica: 2 } },
      { label: "Cálido y sensual", pesos: { Oriental: 2, Gourmand: 1 } },
      { label: "Misterioso", pesos: { Amaderada: 2, Chipre: 1 } },
      { label: "Energizante", pesos: { Cítrica: 2, Fresca: 1 } },
    ],
  },
  {
    question: "¿Qué nota olfativa prefieres?",
    options: [
      { label: "Floral", pesos: { Floral: 3 } },
      { label: "Oriental", pesos: { Oriental: 3 } },
      { label: "Cítrico", pesos: { Cítrica: 3 } },
      { label: "Amaderado", pesos: { Amaderada: 3 } },
    ],
  },
];

/**
 * Suma los puntos de las respuestas elegidas y devuelve el perfume real del
 * catálogo que mejor encaja. Si hay empate, prefiere uno que SÍ tenga stock
 * disponible en algún formato (para no recomendar algo agotado), y entre
 * esos, el más nuevo.
 */
export function calcularMatchDelQuiz(respuestas: QuizOption[], productos: Perfume[]): Perfume | null {
  if (productos.length === 0) return null;

  const puntosPorFamilia: Record<string, number> = {};
  for (const r of respuestas) {
    for (const [familia, puntos] of Object.entries(r.pesos)) {
      puntosPorFamilia[familia] = (puntosPorFamilia[familia] || 0) + (puntos || 0);
    }
  }

  let mejorPuntaje = -1;
  let candidatos: Perfume[] = [];
  for (const p of productos) {
    const puntaje = puntosPorFamilia[p.family] || 0;
    if (puntaje > mejorPuntaje) {
      mejorPuntaje = puntaje;
      candidatos = [p];
    } else if (puntaje === mejorPuntaje) {
      candidatos.push(p);
    }
  }

  // Si nadie tuvo puntos (catálogo con familias distintas a las del test),
  // simplemente no hay preferencia clara — cualquier candidato sirve como base.
  const conStock = candidatos.filter((p) => !perfumeAgotado(p));
  const pool = conStock.length > 0 ? conStock : candidatos;

  const nuevos = pool.filter((p) => p.isNew);
  const elegido = nuevos[0] || pool[0];
  return elegido || null;
}
