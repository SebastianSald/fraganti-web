// ============================================================================
// GET /catalogo-whatsapp.csv  (vercel.json la redirige internamente aquí)
//
// Lista de productos para el catálogo de WhatsApp (Meta Commerce Manager),
// leída en vivo de Supabase: la misma fuente que la tienda. En Commerce
// Manager se agrega como "fuente de datos programada" con esta URL, y Meta la
// vuelve a leer sola (cada hora o cada día). Así el catálogo de WhatsApp
// muestra los mismos perfumes, precios y agotados que la página.
//
// Formato: CSV de Meta (https://www.facebook.com/business/help/120325381656392).
// Una fila por cada forma de compra (cada frasco y cada decant), agrupadas por
// perfume con item_group_id para que WhatsApp las muestre como variantes.
// Los perfumes sin foto salen con el logo hasta que se les sube una.
// ============================================================================

import {
  formatoEnOferta, perfumeAgotado, precioDe, resolverImagen, rutaPerfume, variantesOfrecidas,
  type Perfume, type Variante,
} from "../src/lib/catalogo.js";
import { parsePrecioCOP } from "../src/lib/precio.js";
import { cargarCatalogo } from "./_lib/servidor.js";
import { SITIO } from "./_lib/negocio.js";

const FOTO_PROVISIONAL = "/logo-fraganti-transparent.png";

const COLUMNAS = [
  "id", "title", "description", "availability", "condition", "price", "sale_price",
  "link", "image_link", "brand", "item_group_id", "size", "gender", "inventory",
] as const;

/** Casas que se reconocen al inicio del nombre ("Lattafa Yara" → Lattafa). */
const MARCAS = [
  "Al Haramain", "Arabiyat Prestige", "Dolce Gabbana", "Dolce & Gabbana", "Dumont Paris", "French Avenue",
  "Issey Miyake", "Moschino", "Nautica", "Versace", "Lattafa", "Armaf", "Afnan", "Rasasi", "Maison Alhambra",
];
/** Líneas conocidas cuyo nombre no empieza con la casa. */
const LINEAS: [RegExp, string][] = [
  [/^(club de nuit|odyssey)\b/i, "Armaf"],
  [/^(supremacy|orientica|9pm)\b/i, "Afnan"],
  [/^amber oud\b/i, "Al Haramain"],
  [/^hawas\b/i, "Rasasi"],
];

export function marcaDe(nombre: string): string {
  const n = nombre.trim();
  const m = MARCAS.find((x) => n.toLowerCase().startsWith(x.toLowerCase()));
  if (m) return m === "Dolce Gabbana" ? "Dolce & Gabbana" : m;
  return LINEAS.find(([re]) => re.test(n))?.[1] ?? "FRAGANTI";
}

function generoMeta(g: string): string {
  return g === "Femenino" ? "female" : g === "Masculino" ? "male" : "unisex";
}

function celda(valor: string | number): string {
  const t = String(valor ?? "").replace(/\s+/g, " ").trim();
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

function descripcion(p: Perfume): string {
  const notas = [...p.notas.salida, ...p.notas.corazon, ...p.notas.fondo].slice(0, 8).join(", ");
  return [
    p.notasCorta || "",
    notas ? `Notas: ${notas}.` : "",
    p.concentracion || "",
    "Perfume original. FRAGANTI, Caucasia.",
  ].filter(Boolean).join(" ");
}

/** Filas del CSV para un perfume (una por variante con precio y foto). */
export function filasPerfume(p: Perfume): Record<(typeof COLUMNAS)[number], string | number>[] {
  // Meta exige una foto: mientras el perfume no tenga, se usa el logo, y en
  // cuanto se le pone una en el admin, la próxima lectura de Meta ya la trae.
  const foto = resolverImagen(p.image) || FOTO_PROVISIONAL;
  const imagen = /^https?:/i.test(foto) ? foto : SITIO + foto;
  const variantes = variantesOfrecidas(p);
  const nombre = p.name.trim();
  return variantes
    .filter((v) => precioDe(v.info) > 0)
    .map((v: Variante) => {
      const ahora = precioDe(v.info);
      const oferta = formatoEnOferta(v.info);
      const antes = oferta ? parsePrecioCOP(v.info.precioAntes) : ahora;
      const varianteImagen = v.esDecant && p.imagenAbierta ? resolverImagen(p.imagenAbierta) : "";
      return {
        id: `${p.id}-${v.id.replace("completo:", "")}`,
        title: `${nombre} ${v.label}`.slice(0, 150),
        description: descripcion(p).slice(0, 5000),
        availability: v.info.stock > 0 ? "in stock" : "out of stock",
        condition: "new",
        price: `${antes} COP`,
        sale_price: oferta ? `${ahora} COP` : "",
        link: SITIO + rutaPerfume(p),
        image_link: varianteImagen ? (/^https?:/i.test(varianteImagen) ? varianteImagen : SITIO + varianteImagen) : imagen,
        brand: marcaDe(nombre),
        item_group_id: String(p.id),
        size: v.label,
        gender: generoMeta(p.genero),
        inventory: Math.max(0, v.info.stock || 0),
      };
    });
}

export function armarCsv(catalogo: Perfume[]): string {
  const filas = catalogo
    // Los agotados se dejan (como "out of stock") para que no se borren del catálogo.
    .sort((a, b) => Number(perfumeAgotado(a)) - Number(perfumeAgotado(b)) || a.name.localeCompare(b.name, "es"))
    .flatMap(filasPerfume);
  return [COLUMNAS.join(","), ...filas.map((f) => COLUMNAS.map((c) => celda(f[c])).join(","))].join("\n") + "\n";
}

export default {
  async fetch(request: Request): Promise<Response> {
    const origen = new URL(request.url).origin;
    try {
      const catalogo = await cargarCatalogo(origen);
      return new Response(armarCsv(catalogo), {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'inline; filename="catalogo-whatsapp.csv"',
          "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
        },
      });
    } catch (e) {
      console.error("[api/catalogo-whatsapp]", e);
      // Un error (y no un CSV vacío) para que Meta no borre los productos.
      return new Response("No se pudo leer el catálogo", { status: 503 });
    }
  },
};
