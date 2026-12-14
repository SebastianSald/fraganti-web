// ============================================================================
// Ayudas SOLO para el servidor (funciones de Vercel en /api). Los archivos de
// /api que empiezan con "_" no se publican como rutas.
//
// Lee el catálogo y los cupones directo de la API REST de Supabase con la
// llave pública (anon): solo LECTURA, igual que la tienda. Para ESCRIBIR desde
// el servidor (marcar pedidos como pagados, descontar stock) se usará la
// llave secreta SUPABASE_SERVICE_ROLE_KEY, que vive solo en Vercel y nunca
// en el navegador. Ver docs/PAGOS.md.
// ============================================================================

import { filaASupaPerfume, normalizarCompleto, FORMATOS_VACIOS, type Perfume } from "../../src/lib/catalogo.js";
import type { CuponAplicable } from "../../src/lib/pedido.js";

declare const process: { env: Record<string, string | undefined> };

export function env(nombre: string): string | undefined {
  const v = process.env[nombre];
  return v && v.trim() ? v.trim() : undefined;
}

function configSupabase(): { url: string; key: string } | null {
  const url = env("SUPABASE_URL") ?? env("VITE_SUPABASE_URL");
  const key = env("SUPABASE_ANON_KEY") ?? env("VITE_SUPABASE_ANON_KEY");
  return url && key ? { url: url.replace(/\/+$/, ""), key } : null;
}

async function leerSupabase<T>(ruta: string): Promise<T> {
  const cfg = configSupabase();
  if (!cfg) throw new Error("Supabase no está configurado en el servidor.");
  const res = await fetch(`${cfg.url}/rest/v1/${ruta}`, {
    headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Supabase respondió ${res.status}`);
  return (await res.json()) as T;
}

/** Catálogo completo: Supabase primero; si falla, el JSON de respaldo del sitio. */
export async function cargarCatalogo(origen: string): Promise<Perfume[]> {
  try {
    const filas = await leerSupabase<any[]>("perfumes?select=*&order=id.asc");
    if (filas.length > 0) return filas.map(filaASupaPerfume);
  } catch (e) {
    console.error("[api] No se pudo leer el catálogo de Supabase, uso el respaldo:", e);
  }
  const res = await fetch(new URL("/data/perfumes.json", origen));
  if (!res.ok) throw new Error(`No se pudo leer el catálogo de respaldo (${res.status})`);
  const data = (await res.json()) as any[];
  return data.map((item) => ({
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

/** Un perfume por id (o null si no existe). */
export async function cargarPerfume(origen: string, id: number): Promise<Perfume | null> {
  try {
    const filas = await leerSupabase<any[]>(`perfumes?select=*&id=eq.${id}&limit=1`);
    if (filas.length > 0) return filaASupaPerfume(filas[0]);
  } catch (e) {
    console.error("[api] No se pudo leer el perfume de Supabase, uso el respaldo:", e);
  }
  const catalogo = await cargarCatalogo(origen);
  return catalogo.find((p) => p.id === id) ?? null;
}

/** Cupón por código (el admin los guarda en MAYÚSCULAS), o null. */
export async function buscarCupon(codigo: string): Promise<CuponAplicable | null> {
  const limpio = codigo.trim();
  if (!limpio || limpio.length > 40 || !/^[\w-]+$/.test(limpio)) return null;
  const filas = await leerSupabase<any[]>(`cupones?select=codigo,tipo,valor,activo&codigo=eq.${encodeURIComponent(limpio.toUpperCase())}&limit=1`);
  const f = filas[0];
  return f ? { codigo: f.codigo, tipo: f.tipo, valor: Number(f.valor), activo: !!f.activo } : null;
}

export function json(datos: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}
