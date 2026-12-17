// ============================================================================
// GET /llms.txt  (vercel.json la redirige internamente aquí)
//
// Resumen en texto plano para asistentes de IA (ChatGPT, Claude, Perplexity,
// Gemini): qué es FRAGANTI, dónde queda, horario, contacto y el catálogo
// actual con precios, leído en vivo. Formato de https://llmstxt.org.
// ============================================================================

import { perfumeAgotado, rutaPerfume, variantesOfrecidas, type Perfume } from "../src/lib/catalogo.js";
import { formatearCOP, parsePrecioCOP } from "../src/lib/precio.js";
import { cargarCatalogo } from "./_lib/servidor.js";
import { NEGOCIO, SITIO } from "./_lib/negocio.js";

function lineaPerfume(p: Perfume): string {
  const precios = variantesOfrecidas(p)
    .map((v) => ({ label: v.label, precio: parsePrecioCOP(v.info.precio) }))
    .filter((x) => x.precio > 0)
    .map((x) => `${x.label}: ${formatearCOP(x.precio)}`);
  const partes = [
    p.genero,
    p.notasCorta ? p.notasCorta : "",
    precios.length ? precios.join(", ") : "",
    perfumeAgotado(p) ? "agotado por ahora" : "",
  ].filter(Boolean);
  return `- [${p.name.trim()}](${SITIO}${rutaPerfume(p)}): ${partes.join(" · ")}`;
}

export default {
  async fetch(request: Request): Promise<Response> {
    const origen = new URL(request.url).origin;
    let catalogo: string[] = [];
    try {
      catalogo = (await cargarCatalogo(origen)).map(lineaPerfume);
    } catch (e) {
      console.error("[api/llms]", e);
    }

    const texto = `# FRAGANTI — Perfumería en Caucasia, Antioquia

> FRAGANTI es una perfumería con tienda física en Caucasia, Antioquia (Bajo Cauca antioqueño, Colombia). Vende perfumes árabes y de diseñador originales y sellados, y decants de 5 y 10 ml sacados del mismo frasco original. Envía a toda Colombia en 24 a 48 horas y hace domicilios en Medellín.

## Datos de la tienda

- Dirección: ${NEGOCIO.direccion}
- Horario: ${NEGOCIO.horario}
- Teléfono y WhatsApp: ${NEGOCIO.telefono} (${NEGOCIO.whatsapp})
- Google Maps: ${NEGOCIO.maps}
- Instagram: ${NEGOCIO.instagram}
- Facebook: ${NEGOCIO.facebook}
- TikTok: ${NEGOCIO.tiktok}
- Medios de pago: Nequi, llave Bre-B o coordinando por WhatsApp.
- Zonas: tienda en Caucasia; envíos a los municipios del Bajo Cauca (Caucasia, Nechí, El Bagre, Zaragoza, Cáceres, Tarazá), al resto de Antioquia y a toda Colombia; domicilios en Medellín.

## Qué la hace distinta

- Los perfumes árabes son su fuerte: Lattafa, Armaf (Club de Nuit, Odyssey), Arabiyat Prestige, Afnan, Rasasi, Al Haramain y Orientica, entre otros. También perfumes de diseñador (Versace, Dolce & Gabbana, Issey Miyake, Moschino).
- Todos originales y sellados.
- Decants de 5 y 10 ml para probar antes de comprar el frasco completo o para regalar.
- Asesoría personal en la tienda y por WhatsApp.

## Páginas

- [Tienda y catálogo](${SITIO}/): perfumes con precios, existencias y carrito.
- [Perfumería en Caucasia](${SITIO}/perfumeria-caucasia): dirección, horario, zonas y preguntas frecuentes.

## Catálogo actual
${catalogo.length ? "\nPrecios en pesos colombianos (COP). Pueden cambiar; el precio vigente está en la página de cada perfume.\n\n" + catalogo.join("\n") : "\nEl catálogo con precios está en la tienda."}
`;
    return new Response(texto, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  },
};
