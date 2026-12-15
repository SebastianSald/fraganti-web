// ============================================================================
// GET /sitemap.xml  (vercel.json la redirige internamente aquí)
//
// Lista la tienda, la página "Perfumería en Caucasia" y la página de cada
// perfume publicado, leídos del catálogo en vivo. Así Google y los buscadores
// de IA encuentran cada perfume sin depender de JavaScript.
// ============================================================================

import { rutaPerfume } from "../src/lib/catalogo.js";
import { cargarCatalogo } from "./_lib/servidor.js";
import { SITIO } from "./_lib/negocio.js";

function escaparXml(texto: string): string {
  return texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export default {
  async fetch(request: Request): Promise<Response> {
    const origen = new URL(request.url).origin;
    const urls: { loc: string; prioridad: string }[] = [
      { loc: `${SITIO}/`, prioridad: "1.0" },
      { loc: `${SITIO}/perfumeria-caucasia`, prioridad: "0.9" },
    ];
    try {
      const catalogo = await cargarCatalogo(origen);
      for (const p of catalogo) urls.push({ loc: SITIO + rutaPerfume(p), prioridad: "0.7" });
    } catch (e) {
      // Sin catálogo igual se publican las dos páginas fijas.
      console.error("[api/sitemap]", e);
    }
    const cuerpo = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((u) => `  <url><loc>${escaparXml(u.loc)}</loc><priority>${u.prioridad}</priority></url>`),
      "</urlset>",
      "",
    ].join("\n");
    return new Response(cuerpo, {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  },
};
