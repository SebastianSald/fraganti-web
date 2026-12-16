// ============================================================================
// Lógica PURA del catálogo: tipos, variantes, ofertas, slugs y mapeo de filas.
// No importa Supabase ni nada propio del navegador, así que la pueden usar
// tanto la tienda (src/) como las funciones del servidor (api/) — por ejemplo,
// para recalcular el total de un pedido en el servidor antes de cobrarlo.
// ============================================================================

import { normalizarPrecioTexto, parsePrecioCOP } from "./precio.js";
import { familiasDesdeNotas, normalizarPiramide } from "../data/notas.js";

export interface FragranceNotes {
  salida: string[];
  corazon: string[];
  fondo: string[];
}

/** Los decants tienen tamaño fijo. El frasco completo puede tener varios tamaños (ver TamanoCompleto). */
export type FormatoDecantKey = "decant5" | "decant10" | "decant15";

export interface FormatoInfo {
  /** Si el negocio ofrece este perfume en este formato (aunque esté agotado). */
  disponible: boolean;
  /** Precio actual (el que se cobra), en texto, ej. "$195.000". */
  precio: string;
  /**
   * Precio antes del descuento (opcional). Si está lleno y es mayor al
   * precio actual, el formato se muestra "en oferta": el precio anterior
   * tachado y el actual resaltado. Déjalo vacío si no hay descuento.
   */
  precioAntes?: string;
  /** Unidades en stock. 0 = agotado (pero sigue mostrándose si disponible=true). */
  stock: number;
  /**
   * Último día de la oferta (AAAA-MM-DD, hora de Colombia), opcional. Pasado ese
   * día, la tienda cobra solo el precio anterior y deja de mostrar el descuento.
   * La base de datos hace lo mismo al crear el pedido (ver supabase/temporada.sql).
   */
  ofertaHasta?: string;
}

/**
 * Un tamaño de frasco completo (ej. 100ml, 200ml). Un perfume puede tener
 * varios — cada uno con su propio precio y stock — o solo uno.
 */
export interface TamanoCompleto extends FormatoInfo {
  /** Identificador estable (no cambia aunque se edite el precio o el ml). */
  id: string;
  /** Mililitros del frasco, ej. 100. 0 = "tamaño único" (no se muestra el ml). */
  ml: number;
}

/** Para quién está pensado el perfume — se usa como filtro en la tienda. */
export type Genero = "Masculino" | "Femenino" | "Unisex";

export const GENEROS_CATALOGO: Genero[] = ["Masculino", "Femenino", "Unisex"];

/** Concentración del perfume (opcional) — también se usa como filtro en la tienda. */
export const CONCENTRACIONES_CATALOGO: string[] = [
  "Eau de Parfum",
  "Eau de Toilette",
  "Extrait de Parfum",
  "Eau de Cologne",
  "Parfum Oil",
];

export interface Perfume {
  id: number;
  name: string;
  inspiradoEn?: string;
  /**
   * Familia principal guardada en la base. Ya no se elige a mano: al guardar
   * desde el admin se llena sola con la familia principal calculada de las notas.
   */
  family: string;
  /**
   * Familias olfativas calculadas de las notas (la primera es la principal).
   * No se guarda en la base: se calcula al cargar. Es lo que usan los filtros y el test.
   */
  familias: string[];
  genero: Genero;
  /** Concentración (ej. "Eau de Parfum"). Vacío/"" = no especificada — no aparece en el filtro. */
  concentracion?: string;
  image: string;
  /**
   * Foto opcional de la botella/decant ABIERTO. Si existe, se muestra en vez
   * de `image` cuando el cliente selecciona un decant (5, 10 o 15 ml).
   */
  imagenAbierta?: string;
  isNew?: boolean;
  notasCorta: string;
  notas: FragranceNotes;
  formatos: {
    completo: { tamanos: TamanoCompleto[] };
    decant5: FormatoInfo;
    decant10: FormatoInfo;
    decant15: FormatoInfo;
  };
}

export const DECANT_KEYS: FormatoDecantKey[] = ["decant5", "decant10", "decant15"];

export const FORMATO_LABELS: Record<FormatoDecantKey, string> = {
  decant5: "Decant 5ml",
  decant10: "Decant 10ml",
  decant15: "Decant 15ml",
};

export const FORMATOS_VACIOS = {
  completo: { tamanos: [] as TamanoCompleto[] },
  decant5: { disponible: false, precio: "", precioAntes: "", stock: 0 },
  decant10: { disponible: false, precio: "", precioAntes: "", stock: 0 },
  decant15: { disponible: false, precio: "", precioAntes: "", stock: 0 },
};

/** Genera un id corto y estable para un tamaño nuevo. */
export function generarIdTamano(): string {
  return Math.random().toString(36).slice(2, 9);
}

/** Una opción de compra "aplanada" — ya sea un tamaño de frasco completo o un decant. */
export interface Variante {
  /** "completo:<id>" para frascos, o "decant5"/"decant10" para decants. */
  id: string;
  label: string;
  info: FormatoInfo;
  esDecant: boolean;
}

/** Texto a mostrar para un tamaño de frasco completo, ej. "100ml" o "Frasco completo". */
export function labelTamano(t: TamanoCompleto): string {
  return t.ml > 0 ? `${t.ml}ml` : "Frasco completo";
}

/** Fecha de hoy en Colombia, como "AAAA-MM-DD". */
export function hoyEnColombia(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/**
 * Si la oferta de un formato ya venció (pasó `ofertaHasta`), devuelve el formato
 * con el precio anterior como precio vigente y sin descuento. Si no, lo deja igual.
 */
export function aplicarVencimientoOferta<T extends FormatoInfo>(info: T, hoy: string = hoyEnColombia()): T {
  if (!info?.ofertaHasta || hoy <= info.ofertaHasta) return info;
  const antes = parsePrecioCOP(info.precioAntes || "");
  if (antes <= 0) return { ...info, ofertaHasta: "" };
  return { ...info, precio: info.precioAntes!, precioAntes: "", ofertaHasta: "" };
}

/** true si este formato/tamaño tiene un precio anterior mayor al actual (está en oferta). */
export function formatoEnOferta(info: FormatoInfo): boolean {
  if (!info.precioAntes) return false;
  const antes = parsePrecioCOP(info.precioAntes);
  const ahora = parsePrecioCOP(info.precio);
  return antes > 0 && ahora > 0 && antes > ahora;
}

/** Porcentaje de descuento redondeado, ej. 25 para "-25%". Null si no aplica. */
export function porcentajeDescuento(info: FormatoInfo): number | null {
  if (!formatoEnOferta(info)) return null;
  const antes = parsePrecioCOP(info.precioAntes!);
  const ahora = parsePrecioCOP(info.precio);
  return Math.round(((antes - ahora) / antes) * 100);
}


/**
 * Todas las variantes (tamaños de frasco completo + decants) que el negocio
 * ofrece para este perfume (disponible=true), en orden fijo: primero los
 * tamaños de frasco completo (en el orden en que están guardados), luego
 * decants de 5, 10 y 15 ml.
 */
export function variantesOfrecidas(p: Perfume): Variante[] {
  const variantes: Variante[] = [];
  const tamanos = p.formatos?.completo?.tamanos || [];
  for (const t of tamanos) {
    if (t.disponible) variantes.push({ id: `completo:${t.id}`, label: labelTamano(t), info: t, esDecant: false });
  }
  for (const k of DECANT_KEYS) {
    const info = p.formatos?.[k];
    if (info?.disponible) variantes.push({ id: k, label: FORMATO_LABELS[k], info, esDecant: true });
  }
  return variantes;
}

/** Busca una variante ofrecida por su id (ej. "completo:abc123" o "decant5"). */
export function obtenerVariante(p: Perfume, varianteId: string): Variante | null {
  return variantesOfrecidas(p).find((v) => v.id === varianteId) ?? null;
}

/** true si el perfume tiene AL MENOS una variante ofrecida en oferta. */
export function perfumeEnOferta(p: Perfume): boolean {
  return variantesOfrecidas(p).some((v) => formatoEnOferta(v.info));
}

/** true si el perfume no tiene NINGUNA variante ofrecida con stock > 0. */
export function perfumeAgotado(p: Perfume): boolean {
  const variantes = variantesOfrecidas(p);
  if (variantes.length === 0) return true;
  return variantes.every((v) => v.info.stock <= 0);
}

/** La primera variante ofrecida con stock disponible (para preseleccionar en la UI). */
export function primeraVarianteDisponible(p: Perfume): Variante | null {
  const variantes = variantesOfrecidas(p);
  const conStock = variantes.find((v) => v.info.stock > 0);
  return conStock ?? variantes[0] ?? null;
}

// ----------------------------------------------------------------------------
// Mapeo entre las columnas de Supabase (snake_case) y el tipo Perfume del
// front (camelCase). Todo el resto de la app sigue usando `Perfume` igual
// que antes — solo este archivo sabe que la fuente de datos es Supabase.
// ----------------------------------------------------------------------------

/**
 * Convierte cualquier forma antigua o nueva de `formatos.completo` al
 * esquema actual `{ tamanos: TamanoCompleto[] }`. Esto permite que perfumes
 * guardados ANTES de agregar el soporte multi-tamaño (una sola forma con
 * disponible/precio/stock) sigan funcionando sin tener que migrar la base
 * de datos a mano — se normalizan solos la próxima vez que se leen, y quedan
 * en el formato nuevo apenas se guarden desde el admin.
 */
export function normalizarCompleto(raw: any): { tamanos: TamanoCompleto[] } {
  if (!raw) return { tamanos: [] };
  if (Array.isArray(raw.tamanos)) {
    // El id de respaldo es DETERMINISTA (no aleatorio): así un tamaño sin id
    // recibe el mismo id en cada carga, en el navegador y en el servidor, y un
    // carrito guardado o un pedido siguen apuntando al tamaño correcto.
    return { tamanos: raw.tamanos.map((t: any, i: number) => aplicarVencimientoOferta({ ...t, id: t.id || `t${i}` })) };
  }
  // Forma antigua: { disponible, precio, precioAntes, stock } sin tamaños.
  if ("disponible" in raw || "precio" in raw) {
    return {
      tamanos: [
        {
          id: "unico",
          ml: 0,
          disponible: !!raw.disponible,
          precio: raw.precio || "",
          precioAntes: raw.precioAntes || "",
          stock: Number(raw.stock) || 0,
        },
      ],
    };
  }
  return { tamanos: [] };
}

/**
 * Resuelve la ruta a mostrar de una imagen: URL completa (Cloudinary, Supabase
 * Storage, etc.) tal cual, o archivo local en /images/. Los nombres de archivo
 * locales se codifican para URL, porque varios tienen espacios ("yara elixir.jpg")
 * y algunos navegadores, WhatsApp e Instagram no cargan bien URLs con espacios.
 */
export function resolverImagen(ruta?: string | null): string {
  if (!ruta) return "";
  if (/^https?:\/\//i.test(ruta)) return ruta;
  return `/images/${ruta.split("/").map(encodeURIComponent).join("/")}`;
}

/** Precio actual de una variante en pesos enteros (0 = sin precio). */
export function precioDe(info: FormatoInfo | null | undefined): number {
  return info ? parsePrecioCOP(info.precio) : 0;
}

// ----------------------------------------------------------------------------
// Links propios por perfume: /perfume/lattafa-yara-elixir-1
// El número final es el id, así el link sigue funcionando aunque después se
// cambie el nombre del perfume en el admin.
// ----------------------------------------------------------------------------

/** "Lattafa Yara Elixir" → "lattafa-yara-elixir" */
export function slugify(texto: string): string {
  return (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " y ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function slugPerfume(p: Pick<Perfume, "id" | "name">): string {
  const base = slugify(p.name);
  return base ? `${base}-${p.id}` : String(p.id);
}

/** Ruta relativa de la página del perfume, ej. "/perfume/lattafa-yara-elixir-1". */
export function rutaPerfume(p: Pick<Perfume, "id" | "name">): string {
  return `/perfume/${slugPerfume(p)}`;
}

/** Extrae el id desde un slug o una ruta ("/perfume/lattafa-yara-elixir-1" → 1). */
export function idDesdeSlug(slugORuta: string): number | null {
  const limpio = decodeURIComponent(slugORuta || "").replace(/\/+$/, "");
  const m = limpio.match(/(?:^|-|\/)(\d+)$/);
  return m ? parseInt(m[1], 10) : null;
}

/** Si la URL es la de un perfume, devuelve su id; si no, null. */
export function idPerfumeDesdeRuta(pathname: string): number | null {
  const m = pathname.match(/^\/perfume\/([^/]+)\/?$/);
  return m ? idDesdeSlug(m[1]) : null;
}

/** Igual que idPerfumeDesdeRuta, pero también acepta el formato de respaldo "/?perfume=12". */
export function idPerfumeDesdeUbicacion(loc: { pathname: string; search: string }): number | null {
  const desdeRuta = idPerfumeDesdeRuta(loc.pathname);
  if (desdeRuta !== null) return desdeRuta;
  const param = new URLSearchParams(loc.search).get("perfume");
  return param && /^\d+$/.test(param) ? parseInt(param, 10) : null;
}

/** Deja todos los precios de los formatos en su forma canónica ("$195.000"). */
export function normalizarPreciosFormatos(formatos: Perfume["formatos"]): Perfume["formatos"] {
  const norm = <T extends FormatoInfo>(info: T): T => ({
    ...info,
    precio: normalizarPrecioTexto(info.precio),
    precioAntes: normalizarPrecioTexto(info.precioAntes),
    stock: Math.max(0, Math.floor(Number(info.stock) || 0)),
  });
  return {
    completo: { tamanos: (formatos.completo?.tamanos || []).map(norm) },
    decant5: norm(formatos.decant5),
    decant10: norm(formatos.decant10),
    decant15: norm(formatos.decant15 || FORMATOS_VACIOS.decant15),
  };
}

/** Familias del perfume según sus notas; si las notas no dicen nada, usa la familia guardada. */
export function calcularFamilias(notas: FragranceNotes, familyGuardada?: string): string[] {
  const desdeNotas = familiasDesdeNotas(notas);
  if (desdeNotas.length > 0) return desdeNotas;
  return familyGuardada ? [familyGuardada] : [];
}

/** Normaliza la pirámide y recalcula las familias. Se aplica a todo perfume que entra o sale de la base. */
export function conNotasNormalizadas<T extends Pick<Perfume, "notas" | "family">>(p: T): T & { familias: string[] } {
  const notas = normalizarPiramide(p.notas || { salida: [], corazon: [], fondo: [] });
  const familias = calcularFamilias(notas, p.family);
  return { ...p, notas, familias, family: familias[0] || p.family || "" };
}

export function filaASupaPerfume(row: any): Perfume {
  return conNotasNormalizadas({
    id: row.id,
    name: row.name,
    inspiradoEn: row.inspirado_en || "",
    family: row.family,
    genero: row.genero || "Unisex",
    concentracion: row.concentracion || "",
    image: row.image,
    imagenAbierta: row.imagen_abierta || "",
    isNew: !!row.is_new,
    notasCorta: row.notas_corta || "",
    notas: row.notas || { salida: [], corazon: [], fondo: [] },
    formatos: {
      completo: normalizarCompleto(row.formatos?.completo),
      decant5: aplicarVencimientoOferta(row.formatos?.decant5 || FORMATOS_VACIOS.decant5),
      decant10: aplicarVencimientoOferta(row.formatos?.decant10 || FORMATOS_VACIOS.decant10),
      decant15: aplicarVencimientoOferta(row.formatos?.decant15 || FORMATOS_VACIOS.decant15),
    },
    familias: [],
  });
}

export function perfumeAFila(p: Partial<Perfume>) {
  const fila: Record<string, any> = {};
  if (p.name !== undefined) fila.name = p.name;
  if (p.inspiradoEn !== undefined) fila.inspirado_en = p.inspiradoEn;
  if (p.family !== undefined) fila.family = p.family;
  if (p.genero !== undefined) fila.genero = p.genero;
  if (p.concentracion !== undefined) fila.concentracion = p.concentracion;
  if (p.image !== undefined) fila.image = p.image;
  if (p.imagenAbierta !== undefined) fila.imagen_abierta = p.imagenAbierta;
  if (p.isNew !== undefined) fila.is_new = p.isNew;
  if (p.notasCorta !== undefined) fila.notas_corta = p.notasCorta;
  if (p.notas !== undefined) fila.notas = p.notas;
  // Los precios se guardan siempre en la misma forma ("$195.000"), sin importar
  // cómo se hayan escrito en el admin ("195000", "195.000", "$ 195 000"...).
  if (p.formatos !== undefined) fila.formatos = normalizarPreciosFormatos(p.formatos);
  return fila;
}


/** Convierte un perfume del catálogo de respaldo (public/data/perfumes.json). */
export function jsonAPerfume(item: any): Perfume {
  return conNotasNormalizadas({
    ...item,
    genero: item.genero || "Unisex",
    concentracion: item.concentracion || "",
    imagenAbierta: item.imagenAbierta || "",
    formatos: {
      completo: normalizarCompleto(item.formatos?.completo),
      decant5: aplicarVencimientoOferta(item.formatos?.decant5 || FORMATOS_VACIOS.decant5),
      decant10: aplicarVencimientoOferta(item.formatos?.decant10 || FORMATOS_VACIOS.decant10),
      decant15: aplicarVencimientoOferta(item.formatos?.decant15 || FORMATOS_VACIOS.decant15),
    },
    familias: [],
  });
}
