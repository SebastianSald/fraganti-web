// ============================================================================
// GET /perfume/<nombre>-<id>  (vercel.json la redirige internamente aquí)
//
// Devuelve la MISMA página de la tienda (index.html), pero con el título, la
// descripción, la foto y los datos del perfume ya escritos en el HTML. Así:
//  - al pegar el link en WhatsApp, Instagram o Facebook se ve la foto y el
//    nombre del perfume (esas apps no ejecutan JavaScript);
//  - Google entiende que es un producto (datos estructurados schema.org).
// Si algo falla, devuelve la página normal: el link nunca se rompe.
// ============================================================================

import {
  idDesdeSlug, perfumeAgotado, resolverImagen, rutaPerfume, variantesOfrecidas, type Perfume,
} from "../src/lib/catalogo.js";
import { parsePrecioCOP } from "../src/lib/precio.js";
import { cargarPerfume } from "./_lib/servidor.js";

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function descripcion(p: Perfume): string {
  return [
    p.inspiradoEn ? `Inspirado en ${p.inspiradoEn}.` : "",
    `${p.family}${p.concentracion ? ` · ${p.concentracion}` : ""} · ${p.genero}.`,
    p.notasCorta ? `Notas: ${p.notasCorta}.` : "",
    "Perfumes originales y decants en FRAGANTI, perfumería en Caucasia, Antioquia. Envíos a toda Colombia.",
  ].filter(Boolean).join(" ");
}

function absoluta(origen: string, ruta: string): string {
  return /^https?:\/\//i.test(ruta) ? ruta : origen + ruta;
}

function datosEstructurados(p: Perfume, url: string, imagen: string): string {
  const precios = variantesOfrecidas(p)
    .map((v) => ({ v, precio: parsePrecioCOP(v.info.precio) }))
    .filter((x) => x.precio > 0);
  const datos: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: descripcion(p),
    image: [imagen],
    url,
    category: "Perfumes",
  };
  if (precios.length > 0) {
    const valores = precios.map((x) => x.precio);
    datos.offers = {
      "@type": "AggregateOffer",
      priceCurrency: "COP",
      lowPrice: Math.min(...valores),
      highPrice: Math.max(...valores),
      offerCount: precios.length,
      availability: perfumeAgotado(p) ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      // La tienda de index.html (mismo @id): así Google une el perfume con la ficha de Caucasia.
      seller: { "@type": "Store", "@id": `${new URL(url).origin}/#tienda`, name: "FRAGANTI" },
    };
  }
  // "<" escapado para que ningún texto del catálogo pueda cerrar el <script>.
  return JSON.stringify(datos).replace(/</g, "\\u003c");
}

/** Reemplaza el contenido de una etiqueta <meta>/<title> existente, o la agrega al <head>. */
function fijar(html: string, patron: RegExp, etiqueta: string): string {
  return patron.test(html) ? html.replace(patron, etiqueta) : html.replace("</head>", `    ${etiqueta}\n  </head>`);
}

export function inyectarPerfume(html: string, p: Perfume, origen: string): string {
  const url = origen + rutaPerfume(p);
  const imagen = absoluta(origen, resolverImagen(p.image));
  const titulo = escaparHtml(`${p.name} — FRAGANTI`);
  const desc = escaparHtml(descripcion(p));
  const img = escaparHtml(imagen);
  const alt = escaparHtml(p.name);

  let out = html;
  out = fijar(out, /<title>[\s\S]*?<\/title>/, `<title>${titulo}</title>`);
  out = fijar(out, /<meta name="description"[^>]*>/, `<meta name="description" content="${desc}" />`);
  out = fijar(out, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${titulo}" />`);
  out = fijar(out, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${desc}" />`);
  out = fijar(out, /<meta property="og:type"[^>]*>/, `<meta property="og:type" content="product" />`);
  out = fijar(out, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${escaparHtml(url)}" />`);
  out = fijar(out, /<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${img}" />`);
  // La foto del perfume no es 1200×630 JPG como la portada: se quitan esas medidas y el tipo.
  out = out.replace(/\s*<meta property="og:image:(width|height|type)"[^>]*>/g, "");
  out = fijar(out, /<meta property="og:image:alt"[^>]*>/, `<meta property="og:image:alt" content="${alt}" />`);
  out = fijar(out, /<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${titulo}" />`);
  out = fijar(out, /<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${desc}" />`);
  out = fijar(out, /<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${img}" />`);
  out = fijar(out, /<meta name="twitter:image:alt"[^>]*>/, `<meta name="twitter:image:alt" content="${alt}" />`);
  out = fijar(out, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${escaparHtml(url)}" />`);
  out = out.replace(
    "</head>",
    `    <script type="application/ld+json">${datosEstructurados(p, url, imagen)}</script>\n  </head>`,
  );
  return out;
}

/**
 * Lee el index.html ya compilado. Primero del disco (vercel.json lo incluye en
 * la función con "includeFiles"), y si no está, pidiéndolo al propio sitio.
 */
async function leerIndexHtml(origen: string): Promise<string | null> {
  try {
    // Nombres en variables para no necesitar los tipos de Node solo por esto.
    const modFs = "node:fs/promises";
    const modPath = "node:path";
    const fs: any = await import(modFs);
    const path: any = await import(modPath);
    const proc = (globalThis as any).process;
    return await fs.readFile(path.join(proc.cwd(), "dist", "index.html"), "utf8");
  } catch {
    // sigue con el plan B
  }
  try {
    const res = await fetch(new URL("/index.html", origen));
    const texto = await res.text();
    return res.ok && texto.includes('id="root"') ? texto : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const origen = url.origin;
    // El slug llega como ?slug=... (por la regla de vercel.json) o en la ruta.
    const slug = url.searchParams.get("slug") ?? url.pathname.split("/").pop() ?? "";

    const html = await leerIndexHtml(origen);
    // Sin la página base no hay nada que adornar: se manda a la tienda, que
    // igual abre el perfume porque lee el id desde ?perfume=.
    if (!html) {
      const id = idDesdeSlug(slug);
      return Response.redirect(`${origen}/${id !== null ? `?perfume=${id}` : ""}`, 302);
    }
    const cabeceras = { "Content-Type": "text/html; charset=utf-8" };

    const id = idDesdeSlug(slug);
    if (id === null) return new Response(html, { status: 404, headers: cabeceras });

    try {
      const perfume = await cargarPerfume(origen, id);
      if (!perfume) return new Response(html, { status: 404, headers: cabeceras });
      return new Response(inyectarPerfume(html, perfume, origen), {
        status: 200,
        headers: {
          ...cabeceras,
          // 5 min en el CDN de Vercel; luego se sirve la copia vieja mientras se renueva.
          "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=86400",
        },
      });
    } catch (e) {
      console.error("[api/perfume-page]", e);
      return new Response(html, { status: 200, headers: cabeceras });
    }
  },
};
