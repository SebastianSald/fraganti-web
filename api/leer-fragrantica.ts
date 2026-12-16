// ============================================================================
// POST /api/leer-fragrantica — lee capturas/fotos de Fragrantica (o de la caja)
// y devuelve los datos listos para el formulario del admin.
//
// Solo para administradores: el navegador manda su token de sesión y el
// servidor le pregunta a Supabase si es admin (es_admin()). Así nadie de
// afuera puede gastar saldo de IA con esta ruta.
//
// Usa Vercel AI Gateway con un modelo que ve imágenes (sin llaves en el
// código: en Vercel se autentica solo). Cuesta menos de USD 0,01 por lectura.
//
// Lo que devuelve es NUESTRA versión, no una copia:
// - Las notas pasan por nuestro diccionario (src/data/notas.ts): quedan en
//   español con nuestros nombres, sin repetidos, y la familia y los acordes
//   los calcula la tienda como siempre.
// - La frase corta la escribe la IA en español, con nuestras palabras.
// - No se toma ninguna foto de Fragrantica para la tienda.
// ============================================================================

import { generateText, Output, jsonSchema } from "ai";
import { env, esAdmin, json } from "./_lib/servidor.js";
import { normalizarNota, notaConocida, normalizarPiramide, NOMBRES_NOTAS } from "../src/data/notas.js";
import { CONCENTRACIONES_CATALOGO, GENEROS_CATALOGO, type FragranceNotes, type Genero } from "../src/lib/catalogo.js";

// Gemini 2.5 Flash lee bien texto chico en capturas. Se puede cambiar en Vercel con LECTOR_MODELO.
const MODELO = env("LECTOR_MODELO") ?? "google/gemini-2.5-flash";

const LIMITES = {
  fotos: 4,
  bytesPorFoto: 2_500_000, // ya llegan achicadas desde el navegador (~300 KB)
  esperaMs: 45_000,
};

interface NotaLeida { original: string; es: string }
interface Lectura {
  nombre: string;
  marca: string;
  genero: string;
  concentracion: string;
  salida: NotaLeida[];
  corazon: NotaLeida[];
  fondo: NotaLeida[];
  frase: string;
  hayPiramide: boolean;
}

const nota = {
  type: "object",
  properties: { original: { type: "string" }, es: { type: "string" } },
  required: ["original", "es"],
  additionalProperties: false,
} as const;

const ESQUEMA = jsonSchema<Lectura>({
  type: "object",
  properties: {
    nombre: { type: "string" },
    marca: { type: "string" },
    genero: { type: "string" },
    concentracion: { type: "string" },
    salida: { type: "array", items: nota },
    corazon: { type: "array", items: nota },
    fondo: { type: "array", items: nota },
    frase: { type: "string" },
    hayPiramide: { type: "boolean" },
  },
  required: ["nombre", "marca", "genero", "concentracion", "salida", "corazon", "fondo", "frase", "hayPiramide"],
  additionalProperties: false,
});

function instrucciones(): string {
  return `Eres el asistente de carga de una perfumería en Colombia. Te mandan una o varias capturas de pantalla o fotos de la ficha de un perfume (normalmente de Fragrantica, a veces de la caja o la web de la marca). Lee SOLO lo que se ve en las imágenes y devuelve:

- nombre: el nombre comercial del perfume SIN la marca y SIN la concentración (ej. "Club de Nuit Intense Man", "Yara", "9 PM"). Vacío si no se ve.
- marca: la casa (ej. "Armaf", "Lattafa", "Afnan"). Vacío si no se ve.
- genero: "Masculino" si dice "for men"/"para hombres", "Femenino" si dice "for women"/"para mujeres", "Unisex" si dice "for women and men"/"para hombres y mujeres". Vacío si no se ve.
- concentracion: una de ${CONCENTRACIONES_CATALOGO.map((c) => `"${c}"`).join(", ")} si se ve (EDP = Eau de Parfum, EDT = Eau de Toilette, Extrait/Parfum = Extrait de Parfum, Cologne = Eau de Cologne, aceite = Parfum Oil). Vacío si no se ve.
- salida, corazon, fondo: las notas de la pirámide olfativa (Top notes / Notas de salida, Middle/Heart notes / Notas de corazón, Base notes / Notas de fondo). Para cada nota: "original" = como aparece escrita en la imagen; "es" = su nombre en español. Si la nota está en esta lista, usa EXACTAMENTE ese nombre en "es": ${NOMBRES_NOTAS.join(", ")}. Si no está, tradúcela al español de forma natural y corta (ej. "Smoked Pineapple" → "Piña ahumada"). No inventes notas que no se vean. No repitas notas.
- hayPiramide: true si la imagen separa las notas en salida/corazón/fondo. Si solo muestra una lista de notas sin niveles, pon todas en "corazon" y hayPiramide = false.
- frase: una frase corta en español para la tarjeta de la tienda, de 2 a 4 palabras en minúscula separadas por coma, que describa cómo huele con nuestras palabras (ej. "dulce, avainillada, cálida" o "fresca, cítrica, acuática"). Básate en las notas y en los acordes principales si se ven. No copies textos de la página.

Ignora votos, reseñas, precios, perfumes similares, anuncios y comentarios de usuarios.`;
}

/** Valida el cuerpo: { fotos: ["data:image/jpeg;base64,..."] }. */
function leerFotos(body: any): { mediaType: string; data: string }[] | { error: string } {
  const fotos = Array.isArray(body?.fotos) ? body.fotos : [];
  if (fotos.length === 0) return { error: "Manda al menos una foto." };
  if (fotos.length > LIMITES.fotos) return { error: `Máximo ${LIMITES.fotos} fotos por lectura.` };
  const out: { mediaType: string; data: string }[] = [];
  for (const f of fotos) {
    const m = typeof f === "string" ? /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(f) : null;
    if (!m) return { error: "Formato de foto no válido (usa JPG, PNG o WebP)." };
    if (m[2].length * 0.75 > LIMITES.bytesPorFoto) return { error: "Una de las fotos es muy pesada." };
    out.push({ mediaType: m[1], data: m[2] });
  }
  return out;
}

/** Pasa cada nota por nuestro diccionario: primero como venía escrita, si no, la traducción. */
function aNuestrasNotas(lista: NotaLeida[] | undefined): string[] {
  return (lista || [])
    .map((n) => {
      const original = String(n?.original || "").trim();
      const es = String(n?.es || "").trim();
      if (original && notaConocida(original)) return normalizarNota(original);
      return normalizarNota(es || original);
    })
    .filter(Boolean);
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return json({ error: "Usa POST." }, 405, { Allow: "POST" });

    const url = new URL(request.url);
    const origen = request.headers.get("origin");
    if (origen && new URL(origen).host !== url.host) return json({ error: "Origen no permitido." }, 403);

    if (!(await esAdmin(request))) return json({ error: "Tu sesión no es de administrador o se venció. Vuelve a entrar." }, 401);

    let fotos: ReturnType<typeof leerFotos>;
    try {
      fotos = leerFotos(await request.json());
    } catch {
      return json({ error: "Cuerpo inválido." }, 400);
    }
    if ("error" in fotos) return json({ error: fotos.error }, 400);

    try {
      const { output } = await generateText({
        model: MODELO,
        system: instrucciones(),
        messages: [{
          role: "user",
          content: [
            { type: "text", text: "Lee estas imágenes del perfume." },
            ...fotos.map((f) => ({ type: "file" as const, data: f.data, mediaType: f.mediaType })),
          ],
        }],
        output: Output.object({ schema: ESQUEMA }),
        maxOutputTokens: 3000,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(LIMITES.esperaMs),
        providerOptions: { gateway: { tags: ["admin-leer-fragrantica"] } },
      });

      const notas: FragranceNotes = normalizarPiramide({
        salida: aNuestrasNotas(output.salida),
        corazon: aNuestrasNotas(output.corazon),
        fondo: aNuestrasNotas(output.fondo),
      });
      const total = notas.salida.length + notas.corazon.length + notas.fondo.length;
      const genero = (GENEROS_CATALOGO as string[]).includes(output.genero) ? (output.genero as Genero) : null;
      const concentracion = CONCENTRACIONES_CATALOGO.includes(output.concentracion) ? output.concentracion : "";
      const frase = String(output.frase || "").trim().toLowerCase().replace(/\.$/, "").slice(0, 60);

      if (!output.nombre?.trim() && total === 0) {
        return json({ error: "No encontré datos de un perfume en esas imágenes. Prueba con una captura donde se vea el nombre y la pirámide." }, 422);
      }

      return json({
        nombre: String(output.nombre || "").trim(),
        marca: String(output.marca || "").trim(),
        genero,
        concentracion,
        notas,
        hayPiramide: !!output.hayPiramide,
        frase,
      });
    } catch (e: any) {
      const status = Number(e?.statusCode ?? e?.status ?? e?.cause?.statusCode ?? 0);
      console.error("[leer-fragrantica] La IA no respondió:", status || "", e?.message || e);
      const mensaje = status === 402 || status === 401 || status === 403
        ? "La IA no está disponible ahora (revisa el saldo de AI Gateway en Vercel). Puedes pegar las notas como texto."
        : "No pude leer las fotos ahora. Intenta de nuevo en un momento o pega las notas como texto.";
      return json({ error: mensaje }, 503);
    }
  },
};
