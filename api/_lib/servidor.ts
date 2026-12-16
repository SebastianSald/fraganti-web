// ============================================================================
// Ayudas SOLO para el servidor (funciones de Vercel en /api). Los archivos de
// /api que empiezan con "_" no se publican como rutas.
//
// Lee el catálogo directo de la API REST de Supabase con la llave pública
// (anon): solo LECTURA, igual que la tienda. Para ESCRIBIR desde
// el servidor (marcar pedidos como pagados, descontar stock) se usará la
// llave secreta SUPABASE_SERVICE_ROLE_KEY, que vive solo en Vercel y nunca
// en el navegador. Ver docs/PAGOS.md.
// ============================================================================

import { filaASupaPerfume, jsonAPerfume, type Perfume } from "../../src/lib/catalogo.js";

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

/**
 * ¿El token de sesión que manda el navegador es de un administrador?
 * Pregunta a la función es_admin() de Supabase con el token del usuario
 * (ver supabase/seguridad.sql). Token vencido, falso o de un cliente → false.
 */
export async function esAdmin(request: Request): Promise<boolean> {
  const cfg = configSupabase();
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!cfg || !token) return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/rpc/es_admin`, {
      method: "POST",
      headers: { apikey: cfg.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: "{}",
    });
    return res.ok && (await res.json()) === true;
  } catch (e) {
    console.error("[api] No se pudo revisar si es admin:", e);
    return false;
  }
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
  return data.map(jsonAPerfume);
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

export function json(datos: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}
