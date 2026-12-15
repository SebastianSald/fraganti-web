// ============================================================================
// Asesor olfativo por chat — SIN inteligencia artificial pagada.
//
// Todo corre en el navegador del cliente, con el catálogo que ya carga la
// tienda (Supabase, stock en vivo). Costo: cero. Cómo funciona:
//
//  1. Lee lo que escribe el cliente y saca "pistas": para quién es, ocasión,
//     notas o estilos que le gustan o NO le gustan, intensidad, presupuesto,
//     si quiere decant, o si menciona un perfume famoso ("algo como Sauvage").
//     Entiende sinónimos, frases negativas ("nada dulce") y errores de
//     ortografía ("vainiya", "sabage").
//  2. Va guardando esas pistas durante la conversación (el "perfil").
//  3. Puntúa cada perfume CON STOCK según el perfil, usando sus notas reales
//     (las mismas de la pirámide olfativa) y recomienda los 3 mejores, con el
//     motivo de cada uno.
//  4. Si le falta información, hace UNA pregunta a la vez con botones rápidos.
//
// Para enseñarle palabras nuevas: agrega sinónimos en PALABRAS_ESTILO,
// OCASIONES o PERFUMES_FAMOSOS. No hay que tocar nada más.
// ============================================================================

import {
  perfumeAgotado, perfumeEnOferta, variantesOfrecidas, precioDe,
  type Perfume, type Genero,
} from "./catalogo";
import { ACORDES, acordesDePerfume, acordeDeNota, claveNota, type AcordeId } from "../data/notas";

// ----------------------------------------------------------------------------
// Tipos
// ----------------------------------------------------------------------------

export type Ocasion = "dia" | "oficina" | "cita" | "fiesta" | "deporte" | "calor" | "frio" | "elegante";

export interface PerfilAsesor {
  genero: Genero | null;
  /** true si dijo que es para regalar. */
  regalo: boolean;
  /** Para quién es el regalo, tal como lo dijo ("tu papá"). */
  paraQuien: string;
  gusta: Partial<Record<AcordeId, number>>;
  noGusta: Partial<Record<AcordeId, number>>;
  /** Notas puntuales (clave sin tildes) que le gustan / no le gustan. */
  notasGusta: string[];
  notasNoGusta: string[];
  ocasiones: Ocasion[];
  intensidad: "suave" | "intenso" | null;
  /** Presupuesto máximo en pesos (0 = sin límite). */
  presupuesto: number;
  decant: boolean;
  /** Perfume de referencia ("algo como ..."). */
  referencia: { nombre: string; ids: number[]; acordes: AcordeId[]; notas: string[] } | null;
  /** Perfumes que ya se mostraron (para "otra opción"). */
  mostrados: number[];
  /** Preguntas que ya se hicieron, para no repetirlas. */
  preguntado: string[];
  /** true en cuanto hubo al menos una recomendación. */
  recomendo: boolean;
  /** Perfumes recomendados que el cliente abrió (refuerzan su perfil). */
  clics: number[];
}

export interface Recomendacion {
  perfume: Perfume;
  motivo: string;
  precio: number;
  /** Similitud del coseno (0–1) entre el perfume y lo que pidió el cliente. */
  afinidad: number;
}

export interface RespuestaAsesor {
  texto: string;
  recomendaciones: Recomendacion[];
  sugerencias: string[];
  perfil: PerfilAsesor;
  /** true si fue un mensaje de control (reiniciar) que no conviene mandar a la IA. */
  control?: boolean;
}

export function perfilVacio(): PerfilAsesor {
  return {
    genero: null, regalo: false, paraQuien: "", gusta: {}, noGusta: {}, notasGusta: [], notasNoGusta: [],
    ocasiones: [], intensidad: null, presupuesto: 0, decant: false, referencia: null, mostrados: [],
    preguntado: [], recomendo: false, clics: [],
  };
}

export const SALUDO_ASESOR: { texto: string; sugerencias: string[] } = {
  texto:
    "¡Qué más pues, habibi! Soy Habibi, el perfume más elegante de Caucasia y el asesor de Fraganti. Cuéntame con tus palabras qué buscas: para quién es, cuándo lo usarías, " +
    "aromas que te encantan o que no soportas, o un perfume que te guste.\nMe sé las notas de todo lo que tenemos, original y sellado como yo. Yalla, ¿y tú a qué hueles?",
  sugerencias: ["Para mí, algo dulce", "Un regalo para él", "Fresco para el día", "Algo como Sauvage"],
};

// ----------------------------------------------------------------------------
// Diccionarios
// ----------------------------------------------------------------------------

/** Palabras del día a día → acordes. Las claves van sin tildes y en minúscula. */
const PALABRAS_ESTILO: [string[], (AcordeId | [AcordeId, number])[]][] = [
  [["dulce", "dulces", "dulzon", "azucarado", "goloso", "golosa", "gourmand", "postre", "caramelo", "chocolate", "cafe", "miel", "avainillado", "avainillada", "vainilla", "empalagoso", "empalagosa", "tonka", "praline", "cacao"], ["gourmand"]],
  [["fresco", "fresca", "frescos", "frescas", "refrescante", "ligero", "ligera", "liviano", "liviana"], ["citrico", "acuatico", "verde", ["aromatico", 0.4]]],
  [["limpio", "limpia", "jabon", "jabonoso", "ropa limpia", "recien banado", "talco", "atalcado", "polvo"], ["almizclado", ["aromatico", 0.5]]],
  [["citrico", "citricos", "citrica", "limon", "naranja", "mandarina", "toronja", "pomelo", "bergamota", "lima"], ["citrico"]],
  [["floral", "florales", "flores", "flor", "rosa", "rosas", "jazmin", "azahar", "lirio", "violeta", "femenino delicado"], ["floral"]],
  [["frutal", "frutales", "afrutado", "afrutada", "frutas", "fruta", "fresa", "frutos rojos", "pina", "manzana", "mango", "cereza", "melon", "pera", "durazno", "tropical"], ["frutal"]],
  [["amaderado", "amaderada", "madera", "maderas", "sandalo", "cedro", "vetiver", "oud", "pachuli", "musgo", "terroso"], ["amaderado"]],
  [["especiado", "especiada", "especias", "canela", "pimienta", "cardamomo", "clavo", "jengibre", "nuez moscada", "picante"], ["especiado"]],
  [["oriental", "ambar", "ambarado", "calido", "calida", "calidez", "sensual", "seductor", "seductora", "envolvente", "incienso", "resinoso"], ["ambar"]],
  [["marino", "marina", "acuatico", "acuatica", "mar", "playa", "agua", "oceano", "brisa", "azul"], ["acuatico"]],
  [["verde", "verdes", "hierba", "pasto", "hojas", "te verde", "natural"], ["verde"]],
  [["aromatico", "aromatica", "lavanda", "menta", "hierbas", "salvia", "romero", "barberia", "barbero"], ["aromatico"]],
  [["almizcle", "almizclado", "musk", "piel", "cremoso", "suave piel"], ["almizclado"]],
  [["cuero", "tabaco", "humo", "ahumado", "ahumada", "whisky", "licor", "ron", "cognac", "bourbon", "rudo"], ["cuero"]],
];

/** Palabras de estilo que NO son una nota concreta (aunque el diccionario de notas las conozca). */
const ESTILOS_GENERALES = new Set(["dulce", "dulces", "fresco", "fresca", "floral", "florales", "flores", "frutal", "frutales", "amaderado", "amaderada", "madera", "maderas", "especiado", "especiada", "especias", "citrico", "citricos", "citrica", "oriental", "ambar", "marino", "marina", "acuatico", "acuatica", "verde", "verdes", "aromatico", "aromatica", "almizclado", "gourmand"]);

/** Ocasiones → palabras que las delatan y acordes que les quedan bien. */
const OCASIONES: Record<Ocasion, { palabras: string[]; acordes: AcordeId[]; nombre: string; intensidad?: "suave" | "intenso" }> = {
  dia: { nombre: "el día a día", palabras: ["dia a dia", "diario", "diaria", "todos los dias", "casual", "de dia", "uso diario", "universidad", "estudiar", "clases", "manana", "tarde"], acordes: ["citrico", "verde", "acuatico", "aromatico", "almizclado"] },
  oficina: { nombre: "la oficina", palabras: ["oficina", "trabajo", "trabajar", "reunion", "reuniones", "profesional", "entrevista"], acordes: ["almizclado", "aromatico", "citrico", "amaderado"], intensidad: "suave" },
  cita: { nombre: "una cita", palabras: ["cita", "citas", "romantico", "romantica", "novia", "novio", "conquistar", "seducir", "enamorar", "pareja", "aniversario", "san valentin"], acordes: ["ambar", "gourmand", "floral", "almizclado"] },
  fiesta: { nombre: "salir de fiesta", palabras: ["fiesta", "fiestas", "rumba", "rumbear", "discoteca", "bar", "salir de noche", "de noche", "noche", "nocturno", "parche", "parchar"], acordes: ["ambar", "gourmand", "especiado", "cuero"], intensidad: "intenso" },
  deporte: { nombre: "el gimnasio o el deporte", palabras: ["gimnasio", "gym", "deporte", "entrenar", "correr", "deportivo"], acordes: ["acuatico", "citrico", "verde"], intensidad: "suave" },
  calor: { nombre: "clima caliente", palabras: ["calor", "caliente", "verano", "playa", "costa", "tierra caliente", "cartagena", "santa marta", "barranquilla", "cali", "piscina", "vacaciones"], acordes: ["citrico", "acuatico", "verde", "frutal"] },
  frio: { nombre: "clima frío", palabras: ["frio", "invierno", "bogota", "lluvia", "diciembre", "navidad", "navideno", "temporada"], acordes: ["ambar", "especiado", "gourmand", "amaderado"] },
  elegante: { nombre: "ocasiones elegantes", palabras: ["elegante", "formal", "boda", "matrimonio", "evento", "gala", "sofisticado", "sofisticada", "clasico", "clasica", "ejecutivo"], acordes: ["amaderado", "ambar", "floral", "aromatico"] },
};

const PARA_ELLA = ["novia", "esposa", "mama", "madre", "mami", "hermana", "amiga", "hija", "tia", "abuela", "suegra", "jefa", "prima", "ella", "mujer", "femenino", "femenina", "dama", "chica", "senora", "nena"];
const PARA_EL = ["novio", "esposo", "papa", "padre", "papi", "hermano", "amigo", "hijo", "tio", "abuelo", "suegro", "jefe", "primo", "hombre", "masculino", "masculina", "caballero", "chico", "senor", "marido"];
const UNISEX = ["unisex", "ambos", "cualquiera", "neutro", "neutral", "compartir"];

/**
 * Perfumes famosos que la gente usa como referencia, con sus notas principales
 * (información pública). Si un perfume de Fraganti está "inspirado en" uno de
 * estos, se recomienda directo; si no, se buscan los de notas parecidas.
 */
const PERFUMES_FAMOSOS: { nombres: string[]; acordes: AcordeId[]; notas: string[] }[] = [
  { nombres: ["sauvage", "dior sauvage"], acordes: ["aromatico", "especiado", "ambar"], notas: ["bergamota", "pimienta", "ambroxan", "lavanda"] },
  { nombres: ["aventus", "creed aventus"], acordes: ["frutal", "cuero", "amaderado"], notas: ["pina", "grosellas negras", "abedul", "musgo de roble", "pachuli"] },
  { nombres: ["bleu de chanel", "bleu", "blue de chanel"], acordes: ["citrico", "aromatico", "amaderado"], notas: ["toronja", "incienso", "jengibre", "sandalo", "cedro"] },
  { nombres: ["one million", "1 million", "1 millon", "un millon"], acordes: ["especiado", "cuero", "gourmand"], notas: ["canela", "cuero", "ambar", "mandarina"] },
  { nombres: ["invictus"], acordes: ["acuatico", "citrico", "amaderado"], notas: ["toronja", "notas marinas", "laurel", "ambar gris"] },
  { nombres: ["acqua di gio", "aqua di gio", "acqua di gio profumo"], acordes: ["acuatico", "citrico", "aromatico"], notas: ["notas marinas", "bergamota", "romero", "incienso"] },
  { nombres: ["light blue", "ligth blue"], acordes: ["citrico", "acuatico", "almizclado"], notas: ["limon", "manzana", "cedro", "almizcle"] },
  { nombres: ["eros", "versace eros"], acordes: ["aromatico", "gourmand", "amaderado"], notas: ["menta", "manzana", "haba tonka", "vainilla"] },
  { nombres: ["le male", "jean paul gaultier", "jpg", "ultra male"], acordes: ["aromatico", "gourmand", "ambar"], notas: ["lavanda", "menta", "vainilla", "canela"] },
  { nombres: ["stronger with you", "armani stronger"], acordes: ["especiado", "gourmand", "aromatico"], notas: ["cardamomo", "castana", "vainilla", "salvia"] },
  { nombres: ["layton", "parfums de marly layton"], acordes: ["aromatico", "especiado", "gourmand"], notas: ["manzana", "lavanda", "vainilla", "cardamomo"] },
  { nombres: ["baccarat", "baccarat rouge", "baccarat rouge 540", "br540"], acordes: ["ambar", "amaderado", "almizclado"], notas: ["azafran", "jazmin", "ambar gris", "cedro"] },
  { nombres: ["erba pura", "xerjoff erba pura"], acordes: ["frutal", "gourmand", "almizclado"], notas: ["naranja", "frutos tropicales", "vainilla", "almizcle"] },
  { nombres: ["good girl", "carolina herrera good girl"], acordes: ["floral", "gourmand", "ambar"], notas: ["nardos", "jazmin", "haba tonka", "cacao"] },
  { nombres: ["la vie est belle", "lancome"], acordes: ["gourmand", "floral", "frutal"], notas: ["iris", "praline", "vainilla", "pera"] },
  { nombres: ["black opium"], acordes: ["gourmand", "floral"], notas: ["cafe", "vainilla", "flor de azahar"] },
  { nombres: ["libre", "ysl libre"], acordes: ["floral", "aromatico", "gourmand"], notas: ["lavanda", "flor de azahar", "vainilla"] },
  { nombres: ["y ysl", "ysl y", "y de ysl"], acordes: ["aromatico", "citrico", "amaderado"], notas: ["manzana", "salvia", "jengibre", "cedro"] },
  { nombres: ["imagination", "louis vuitton imagination"], acordes: ["citrico", "especiado", "ambar"], notas: ["bergamota", "jengibre", "te negro", "ambroxan"] },
  { nombres: ["silver mountain water"], acordes: ["citrico", "verde", "almizclado"], notas: ["bergamota", "te verde", "grosellas negras", "almizcle"] },
  { nombres: ["angels share", "angel share", "kilian"], acordes: ["gourmand", "especiado"], notas: ["cognac", "canela", "haba tonka", "praline"] },
  { nombres: ["spicebomb", "spice bomb"], acordes: ["especiado", "cuero", "ambar"], notas: ["pimienta", "canela", "tabaco", "cuero"] },
  { nombres: ["212 vip", "212"], acordes: ["gourmand", "especiado", "almizclado"], notas: ["ron", "vodka", "jengibre", "almizcle"] },
  { nombres: ["scandal", "jpg scandal"], acordes: ["gourmand", "floral"], notas: ["miel", "gardenia", "naranja"] },
  { nombres: ["cool water", "davidoff cool water"], acordes: ["acuatico", "aromatico"], notas: ["menta", "lavanda", "notas marinas"] },
  { nombres: ["phantom", "paco phantom"], acordes: ["aromatico", "citrico", "gourmand"], notas: ["lavanda", "limon", "vainilla"] },
];

/** Cómo se escribe el nombre cuando el asesor lo menciona. */
const NOMBRE_VISIBLE: Record<string, string> = {
  "bleu de chanel": "Bleu de Chanel", "one million": "1 Million", "acqua di gio": "Acqua di Giò", "le male": "Le Male",
  "baccarat": "Baccarat Rouge 540", "la vie est belle": "La Vie Est Belle", "y ysl": "Y de YSL", "angels share": "Angels' Share",
  "212 vip": "212 VIP", "cool water": "Cool Water", "stronger with you": "Stronger With You", "silver mountain water": "Silver Mountain Water",
};

/** Cómo se nombra cada acorde en una frase ("algo dulce", "algo con cuero y humo"). */
const ADJETIVO: Record<AcordeId, string> = {
  citrico: "cítrico", frutal: "frutal", floral: "floral", especiado: "especiado", aromatico: "aromático", verde: "verde",
  acuatico: "acuático", amaderado: "amaderado", ambar: "cálido", gourmand: "dulce", almizclado: "limpio", cuero: "con cuero y humo",
};

// ----------------------------------------------------------------------------
// Ayudas de texto
// ----------------------------------------------------------------------------

function norm(texto: string): string {
  return claveNota(texto).replace(/[¿?¡!.,;:()"“”]/g, " ").replace(/\s+/g, " ").trim();
}

function distancia(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** ¿El texto contiene la frase? Tolera un error de ortografía en palabras de 5+ letras. */
function contiene(texto: string, frase: string): boolean {
  if (` ${texto} `.includes(` ${frase} `)) return true;
  const palabrasFrase = frase.split(" ");
  const palabras = texto.split(" ");
  if (palabrasFrase.length === 1) {
    if (frase.length < 5) return false;
    const tol = frase.length >= 8 ? 2 : 1;
    return palabras.some((p) => p.length >= 4 && distancia(p, frase) <= tol);
  }
  for (let i = 0; i + palabrasFrase.length <= palabras.length; i++) {
    const tramo = palabras.slice(i, i + palabrasFrase.length).join(" ");
    if (frase.length >= 6 && distancia(tramo, frase) <= 1) return true;
  }
  return false;
}

/** Parte el mensaje en frases y marca las negativas ("no me gusta lo dulce", "nada floral", "sin vainilla"). */
function frases(texto: string): { t: string; negativa: boolean }[] {
  const crudo = claveNota(texto);
  return crudo
    .split(/[.,;!?\n]+|\s+pero\s+|\s+aunque\s+|\s+sino\s+/)
    .map((f) => norm(f))
    .filter(Boolean)
    .flatMap((f) => {
      // "me gusta lo fresco y no lo dulce" → dos partes
      const partes = f.split(/\s+(?:y|e)\s+(?=no\s|nada\s|sin\s|ni\s)/);
      return partes.map((p) => ({
        t: p,
        negativa: /(^|\s)(no|nada|sin|ni|odio|detesto|evito|evitar|aborrezco|menos|cero|tampoco|alergia|alergico|alergica|mareo|marea|empalaga|me empalaga)(\s|$)/.test(p) &&
          !/no me importa|no se|no tengo idea|no estoy seguro|no estoy segura/.test(p),
      }));
    });
}

// ----------------------------------------------------------------------------
// Catálogo
// ----------------------------------------------------------------------------

function todasLasNotas(p: Perfume): string[] {
  return [...(p.notas?.salida || []), ...(p.notas?.corazon || []), ...(p.notas?.fondo || [])].map(claveNota);
}

/** Precio más bajo con stock (o de decant, si el cliente prefiere decant). */
function precioReferencia(p: Perfume, decant: boolean): number {
  const vars = variantesOfrecidas(p).filter((v) => v.info.stock > 0);
  const pool = decant && vars.some((v) => v.esDecant) ? vars.filter((v) => v.esDecant) : vars;
  const precios = pool.map((v) => precioDe(v.info)).filter((x) => x > 0);
  return precios.length ? Math.min(...precios) : 0;
}

function tieneDecant(p: Perfume): boolean {
  return variantesOfrecidas(p).some((v) => v.esDecant && v.info.stock > 0);
}

function formatoCOP(n: number): string {
  return "$" + Math.round(n).toLocaleString("es-CO").replace(/,/g, ".");
}

/** Notas del catálogo (para reconocer notas puntuales que escribe el cliente). */
function notasDelCatalogo(perfumes: Perfume[]): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const p of perfumes) {
    for (const n of [...(p.notas?.salida || []), ...(p.notas?.corazon || []), ...(p.notas?.fondo || [])]) {
      const k = claveNota(n);
      if (k.length >= 4 && !mapa.has(k)) mapa.set(k, n);
    }
  }
  return mapa;
}

/** Busca perfumes del catálogo por nombre o por "inspirado en", tolerando errores. */
function buscarEnCatalogo(texto: string, perfumes: Perfume[]): { porNombre: Perfume[]; porInspiracion: Perfume[] } {
  const t = norm(texto);
  const palabrasRuido = new Set(["lattafa", "armaf", "arabiyat", "prestige", "club", "nuit", "odyssey", "french", "avenue", "al", "haramain", "afnan", "dumont", "paris", "tester", "edp", "edition", "parfum", "intense", "de", "la", "el", "the", "for", "him", "her", "set", "premium", "orientica", "supremacy"]);
  const coincide = (nombre: string) => {
    const n = norm(nombre);
    if (!n) return false;
    if (contiene(t, n)) return true;
    const claves = n.split(" ").filter((w) => w.length >= 4 && !palabrasRuido.has(w));
    return claves.length > 0 && claves.every((w) => contiene(t, w));
  };
  const porNombre = perfumes.filter((p) => coincide(p.name));
  const porInspiracion = perfumes.filter((p) => p.inspiradoEn && coincide(p.inspiradoEn));
  return { porNombre, porInspiracion };
}

// ----------------------------------------------------------------------------
// Entender el mensaje
// ----------------------------------------------------------------------------

type Intencion = "saludo" | "gracias" | "reiniciar" | "otra" | "mas_barato" | "logistica" | "ayuda" | "ninguna";

function detectarIntencion(t: string): Intencion {
  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|holi|que tal)( .*)?$/.test(t) && t.split(" ").length <= 4) return "saludo";
  if (/^(gracias|muchas gracias|mil gracias|listo|perfecto|genial|ok|vale|super|chevere|bacano)( .*)?$/.test(t) && t.split(" ").length <= 4) return "gracias";
  if (/(empezar de nuevo|volver a empezar|reiniciar|borrar todo|otra vez desde cero|nueva busqueda)/.test(t)) return "reiniciar";
  if (/(mas barat|mas economic|menos caro|algo economico|algo barato|no me alcanza|muy caro|muy costoso)/.test(t)) return "mas_barato";
  if (/(otra opcion|otras opciones|otros|otro|mas opciones|que mas|algo diferente|algo distinto|no me convence|ninguno|siguiente)/.test(t)) return "otra";
  if (/(envio|envios|domicilio|despacho|pago|pagar|tarjeta|nequi|daviplata|transferencia|contraentrega|pedido|comprar|tienda fisica|direccion|whatsapp|garantia|original|originales|devolucion)/.test(t)) return "logistica";
  if (/(que puedes hacer|como funciona|ayuda|no se que (busco|quiero)|no tengo idea|recomiendame algo|sorprendeme|cualquiera)/.test(t)) return "ayuda";
  return "ninguna";
}

function leerPresupuesto(t: string): number {
  // "150 mil", "150k", "$150.000", "150.000", "menos de 200", "hasta 1 millon"
  const millon = t.match(/(\d+(?:[.,]\d+)?)\s*(millon|millones|palo|palos)/);
  if (millon) return Math.round(parseFloat(millon[1].replace(",", ".")) * 1_000_000);
  const mil = t.match(/(\d{2,3})\s*(mil|k|lucas|barras)\b/);
  if (mil) return parseInt(mil[1], 10) * 1000;
  const completo = t.match(/\$?\s*(\d{2,3})[.\s](\d{3})\b/);
  if (completo) return parseInt(completo[1] + completo[2], 10);
  const crudo = t.match(/\b(\d{5,7})\b/);
  if (crudo) return parseInt(crudo[1], 10);
  const corto = t.match(/(presupuesto|hasta|menos de|maximo|maximo de|tengo|alrededor de|unos|como)\s*\$?\s*(\d{2,3})\b/);
  if (corto) return parseInt(corto[2], 10) * 1000;
  return 0;
}

/** Actualiza el perfil con lo que dijo el cliente. Devuelve qué se entendió (para responder con naturalidad). */
function entender(mensaje: string, perfilPrevio: PerfilAsesor, perfumes: Perfume[]) {
  const p: PerfilAsesor = JSON.parse(JSON.stringify(perfilPrevio));
  const t = norm(mensaje);
  const entendido: string[] = [];
  const notasCat = notasDelCatalogo(perfumes);

  // Para quién
  // "para mi novia" o "para el papá" es regalo; "para la noche" o "de hombre" no.
  const GENERICOS = ["ella", "mujer", "femenino", "femenina", "dama", "chica", "hombre", "masculino", "masculina", "caballero", "chico"];
  const paraAlguien = Array.from(` ${t} `.matchAll(/para (?:mi|una|un|la|el|mis) (\w+)/g))
    .some((m) => [...PARA_ELLA, ...PARA_EL].includes(m[1]) && !GENERICOS.includes(m[1]));
  const esRegalo = /(regalo|regalar|obsequio|sorpresa|detalle para)/.test(t) || paraAlguien || /para (el|él|ella)$/.test(t) || /(^|\s)para él(\s|$|[.,!?])/i.test(mensaje);
  const palabras = t.split(" ");
  const quien = (lista: string[]) => lista.find((w) => palabras.includes(w));
  const ella = quien(PARA_ELLA);
  // "él" solo cuenta con tilde o al final ("un regalo para él" / "para el"), no en "para el día".
  const el = quien(PARA_EL) || (/(^|\s)él(\s|$|[.,!?])/i.test(mensaje) || /para el$/.test(t) ? "el" : undefined);
  const paraMi = !paraAlguien && /(para mi|es para mi|yo soy|soy mujer|soy hombre|soy chica|soy chico)(\s|$)/.test(t);
  if (/soy (mujer|chica|nina|dama)/.test(t)) p.genero = "Femenino";
  else if (/soy (hombre|chico|nino|caballero|man)/.test(t)) p.genero = "Masculino";
  else if (UNISEX.some((w) => palabras.includes(w))) p.genero = "Unisex";
  else if (ella && !el) p.genero = "Femenino";
  else if (el && !ella) p.genero = "Masculino";
  if ((ella || el) && esRegalo && !paraMi) {
    p.regalo = true;
    const w = ella || el!;
    if (w === "el") p.paraQuien = "él";
    else if (w === "ella") p.paraQuien = "ella";
    else if (w !== "mujer" && w !== "hombre") p.paraQuien = `tu ${w}`;
  } else if (esRegalo && !paraMi && /(regalo|regalar|obsequio)/.test(t)) {
    p.regalo = true;
  }
  if (paraMi) p.regalo = false;
  if (p.genero !== perfilPrevio.genero && p.genero) entendido.push("genero");

  // Ocasiones (las palabras "novia/novio" ya cuentan como cita solo si no es un regalo)
  for (const [id, oc] of Object.entries(OCASIONES) as [Ocasion, typeof OCASIONES[Ocasion]][]) {
    const palabrasOc = p.regalo ? oc.palabras.filter((w) => w !== "novia" && w !== "novio" && w !== "pareja") : oc.palabras;
    if (palabrasOc.some((w) => contiene(t, w)) && !p.ocasiones.includes(id)) {
      p.ocasiones.push(id);
      entendido.push("ocasion");
    }
  }

  // Intensidad
  if (/(suave|discreto|discreta|sutil|ligerito|no muy fuerte|no tan fuerte|que no sea fuerte|poco intenso|delicado|delicada|no empalagoso)/.test(t)) {
    p.intensidad = "suave"; entendido.push("intensidad");
  } else if (/(fuerte|intenso|intensa|que dure|duradero|duradera|dure mucho|proyecte|proyeccion|estela|se sienta|llamativo|llamativa|potente|bestia|que deje rastro)/.test(t)) {
    p.intensidad = "intenso"; entendido.push("intensidad");
  }

  // Presupuesto
  const presu = leerPresupuesto(t);
  if (presu >= 10000) { p.presupuesto = presu; entendido.push("presupuesto"); }
  if (/(barato|economico|economica|no muy caro|accesible|bajo presupuesto)/.test(t) && !presu) {
    const precios = perfumes.filter((x) => !perfumeAgotado(x)).map((x) => precioReferencia(x, p.decant)).filter(Boolean).sort((a, b) => a - b);
    if (precios.length) { p.presupuesto = precios[Math.floor(precios.length / 3)]; entendido.push("presupuesto"); }
  }

  // Decant
  if (/(decant|decants|muestra|muestras|probar primero|probarlo|tamano pequeno|pequeno|mini|5 ?ml|10 ?ml)/.test(t)) {
    p.decant = true; entendido.push("decant");
  }

  // Gustos y disgustos, frase por frase
  for (const f of frases(mensaje)) {
    const destino = f.negativa ? p.noGusta : p.gusta;
    const contrario = f.negativa ? p.gusta : p.noGusta;
    for (const [lista, acordes] of PALABRAS_ESTILO) {
      const encontradas = lista.filter((w) => contiene(f.t, w));
      if (!encontradas.length) continue;
      // "sin canela" es rechazo a la NOTA, no a todo lo especiado: eso lo
      // maneja el bloque de notas puntuales de abajo.
      if (f.negativa && encontradas.every((w) => acordeDeNota(w) && !ESTILOS_GENERALES.has(w))) continue;
      for (const item of acordes) {
        const [a, peso] = Array.isArray(item) ? item : [item, 1];
        destino[a] = (destino[a] || 0) + peso;
        if (peso >= 1) delete contrario[a];
      }
      entendido.push(f.negativa ? "noGusta" : "gusta");
    }
    // Notas puntuales que están en el catálogo ("vainilla", "piña", "cuero")
    for (const [clave] of notasCat) {
      if (contiene(f.t, clave)) {
        const listaNotas = f.negativa ? p.notasNoGusta : p.notasGusta;
        if (!listaNotas.includes(clave)) listaNotas.push(clave);
        const acorde = acordeDeNota(clave);
        if (acorde) destino[acorde.id] = (destino[acorde.id] || 0) + 0.5;
        entendido.push(f.negativa ? "noGusta" : "gusta");
      }
    }
  }
  // "ni muy dulce ni muy fuerte" y similares: lo dulce queda en "no gusta" también
  if (/(nada|no|ni) (muy |tan )?(empalagoso|empalagosa)/.test(t)) {
    p.noGusta.gourmand = (p.noGusta.gourmand || 0) + 1;
    delete p.gusta.gourmand;
  }

  // Perfume de referencia
  const enCatalogo = buscarEnCatalogo(mensaje, perfumes);
  let ref: PerfilAsesor["referencia"] = null;
  const famoso = PERFUMES_FAMOSOS.find((f) => f.nombres.some((n) => contiene(t, n)));
  if (famoso && !enCatalogo.porInspiracion.length) {
    enCatalogo.porInspiracion = perfumes.filter((x) => x.inspiradoEn && famoso.nombres.some((n) => contiene(norm(x.inspiradoEn!), n)));
  }
  if (enCatalogo.porInspiracion.length) {
    const nombre = enCatalogo.porInspiracion[0].inspiradoEn!.trim();
    ref = { nombre, ids: enCatalogo.porInspiracion.map((x) => x.id), acordes: famoso?.acordes || [], notas: famoso?.notas || [] };
  } else if (enCatalogo.porNombre.length) {
    const base = enCatalogo.porNombre[0];
    ref = {
      nombre: base.name.trim(), ids: enCatalogo.porNombre.map((x) => x.id),
      acordes: acordesDePerfume(base.notas).slice(0, 3).map((a) => a.acorde.id), notas: todasLasNotas(base),
    };
  } else if (famoso) {
    const nombre = NOMBRE_VISIBLE[famoso.nombres[0]] || famoso.nombres[0].replace(/\b\w/g, (c) => c.toUpperCase());
    ref = { nombre, ids: [], acordes: famoso.acordes, notas: famoso.notas };
  }
  if (ref) {
    // Si dice que NO le gusta ese perfume, lo usamos como algo a evitar.
    const negado = frases(mensaje).some((f) => f.negativa && contiene(f.t, norm(ref!.nombre).split(" ").slice(-1)[0]));
    if (negado) {
      for (const a of ref.acordes) p.noGusta[a] = (p.noGusta[a] || 0) + 0.5;
    } else {
      p.referencia = ref;
      entendido.push("referencia");
    }
  }

  return { perfil: p, entendido, intencion: detectarIntencion(t) };
}

// ----------------------------------------------------------------------------
// Modelo estadístico
//
// Cada perfume se convierte en dos vectores:
//  - Notas (TF-IDF): cada nota pesa según su nivel en la pirámide (fondo pesa
//    más porque dura más en la piel) y según qué tan DISTINTIVA es en el
//    catálogo (IDF): "vainilla" aparece en muchos perfumes y pesa menos que
//    "piña ahumada", que distingue a uno solo.
//  - Acordes: la proporción de cada acorde (dulce, fresco, amaderado...).
// Lo que cuenta el cliente se convierte en vectores del mismo tipo y se mide
// la similitud del coseno. A eso se suman ajustes medibles (género,
// presupuesto, intensidad, decant), se diversifica el top con MMR para no
// mostrar tres casi iguales, y lo que el cliente abre durante la conversación
// refuerza su perfil (retroalimentación de Rocchio).
// ----------------------------------------------------------------------------

type Vector = Map<string, number>;

const PESO_NIVEL = { salida: 1, corazon: 1.1, fondo: 1.25 } as const;
/** Peso del bloque de notas frente al de acordes cuando la consulta trae ambos. */
const PESO_NOTAS = 0.55;
/** Cuánto resta parecerse a lo que NO le gusta (0–1). */
const PESO_NEGATIVO = 0.9;
/** MMR: 1 = solo relevancia, 0 = solo diversidad. */
const LAMBDA_MMR = 0.75;
/** Rocchio: peso de los perfumes que el cliente abrió. */
const PESO_CLIC = 0.5;

interface VectoresPerfume { notas: Vector; acordes: Vector; intensidad: number }
interface Modelo { idf: Map<string, number>; porId: Map<number, VectoresPerfume> }

const cacheModelo = new WeakMap<Perfume[], Modelo>();

function normalizar(v: Vector): Vector {
  let n = 0;
  for (const x of v.values()) n += x * x;
  n = Math.sqrt(n);
  if (!n) return v;
  const out: Vector = new Map();
  for (const [k, x] of v) out.set(k, x / n);
  return out;
}

function coseno(a: Vector, b: Vector): number {
  if (!a.size || !b.size) return 0;
  const [chico, grande] = a.size < b.size ? [a, b] : [b, a];
  let s = 0;
  for (const [k, x] of chico) s += x * (grande.get(k) || 0);
  return s; // ambos vienen normalizados
}

function sumar(destino: Vector, origen: Vector, peso: number) {
  for (const [k, x] of origen) destino.set(k, (destino.get(k) || 0) + x * peso);
}

/** Busca la nota del catálogo más parecida a una clave escrita por el cliente ("vainiya" → "vainilla"). */
function claveDeCatalogo(clave: string, idf: Map<string, number>): string[] {
  if (idf.has(clave)) return [clave];
  const contenidas = Array.from(idf.keys()).filter((k) => k.includes(clave) || (clave.length >= 5 && clave.includes(k)));
  return contenidas.slice(0, 4);
}

function construirModelo(perfumes: Perfume[]): Modelo {
  const cache = cacheModelo.get(perfumes);
  if (cache) return cache;
  const df = new Map<string, number>();
  for (const p of perfumes) {
    for (const k of new Set(todasLasNotas(p))) df.set(k, (df.get(k) || 0) + 1);
  }
  const N = perfumes.length;
  const idf = new Map<string, number>();
  for (const [k, d] of df) idf.set(k, Math.log((N + 1) / (d + 1)) + 1);

  const porId = new Map<number, VectoresPerfume>();
  for (const p of perfumes) {
    const notas: Vector = new Map();
    (Object.keys(PESO_NIVEL) as (keyof typeof PESO_NIVEL)[]).forEach((nivel) => {
      for (const n of p.notas?.[nivel] || []) {
        const k = claveNota(n);
        notas.set(k, Math.max(notas.get(k) || 0, PESO_NIVEL[nivel] * (idf.get(k) || 1)));
      }
    });
    const acordes: Vector = new Map();
    const lista = acordesDePerfume(p.notas);
    for (const a of lista) acordes.set(a.acorde.id, a.proporcion);
    const prop = (id: AcordeId) => acordes.get(id) || 0;
    const pesado = prop("ambar") + prop("gourmand") + prop("cuero") + prop("especiado") + prop("amaderado") * 0.5;
    const conc = (p.concentracion || "").toLowerCase();
    const intensidad = Math.min(1, pesado +
      (conc.includes("extrait") || /\bparfum\b/i.test(p.name) ? 0.2 : 0) +
      (/intense|elixir|overdose|night|noir|black/i.test(p.name) ? 0.15 : 0));
    porId.set(p.id, { notas: normalizar(notas), acordes: normalizar(acordes), intensidad });
  }
  const modelo = { idf, porId };
  cacheModelo.set(perfumes, modelo);
  return modelo;
}

interface Consulta { notas: Vector; acordes: Vector }

function consultaPositiva(p: PerfilAsesor, m: Modelo): Consulta {
  const notas: Vector = new Map();
  const acordes: Vector = new Map();
  for (const n of p.notasGusta) for (const k of claveDeCatalogo(n, m.idf)) notas.set(k, (notas.get(k) || 0) + (m.idf.get(k) || 1));
  for (const [id, peso] of Object.entries(p.gusta) as [AcordeId, number][]) acordes.set(id, (acordes.get(id) || 0) + Math.min(peso, 3));
  for (const oc of p.ocasiones) for (const id of OCASIONES[oc].acordes) acordes.set(id, (acordes.get(id) || 0) + 0.5);
  if (p.referencia) {
    const enCatalogo = p.referencia.ids.map((id) => m.porId.get(id)).filter(Boolean) as VectoresPerfume[];
    if (enCatalogo.length) {
      for (const v of enCatalogo) { sumar(notas, v.notas, 2 / enCatalogo.length); sumar(acordes, v.acordes, 2 / enCatalogo.length); }
    } else {
      for (const n of p.referencia.notas) for (const k of claveDeCatalogo(n, m.idf)) notas.set(k, (notas.get(k) || 0) + (m.idf.get(k) || 1));
      for (const id of p.referencia.acordes) acordes.set(id, (acordes.get(id) || 0) + 1.5);
    }
  }
  // Rocchio: lo que abrió para ver suma a su perfil.
  for (const id of p.clics) {
    const v = m.porId.get(id);
    if (v) { sumar(notas, v.notas, PESO_CLIC); sumar(acordes, v.acordes, PESO_CLIC); }
  }
  return { notas: normalizar(notas), acordes: normalizar(acordes) };
}

function consultaNegativa(p: PerfilAsesor, m: Modelo): Consulta {
  const notas: Vector = new Map();
  const acordes: Vector = new Map();
  for (const n of p.notasNoGusta) for (const k of claveDeCatalogo(n, m.idf)) notas.set(k, (notas.get(k) || 0) + (m.idf.get(k) || 1));
  for (const [id, peso] of Object.entries(p.noGusta) as [AcordeId, number][]) acordes.set(id, (acordes.get(id) || 0) + Math.min(peso, 3));
  return { notas: normalizar(notas), acordes: normalizar(acordes) };
}

function similitud(q: Consulta, v: VectoresPerfume): number {
  const hayNotas = q.notas.size > 0, hayAcordes = q.acordes.size > 0;
  if (!hayNotas && !hayAcordes) return 0;
  if (hayNotas && !hayAcordes) return coseno(q.notas, v.notas);
  if (!hayNotas && hayAcordes) return coseno(q.acordes, v.acordes);
  return PESO_NOTAS * coseno(q.notas, v.notas) + (1 - PESO_NOTAS) * coseno(q.acordes, v.acordes);
}

/** Similitud entre dos perfumes del catálogo (0–1). La usa el MMR y sirve para "perfumes parecidos". */
export function similitudEntrePerfumes(a: Perfume, b: Perfume, perfumes: Perfume[]): number {
  const m = construirModelo(perfumes);
  const va = m.porId.get(a.id), vb = m.porId.get(b.id);
  if (!va || !vb) return 0;
  return PESO_NOTAS * coseno(va.notas, vb.notas) + (1 - PESO_NOTAS) * coseno(va.acordes, vb.acordes);
}

export interface Puntaje { puntos: number; afinidad: number; razones: string[] }

/** Puntaje de un perfume para el perfil (más alto = mejor). `afinidad` es la similitud del coseno 0–1 con lo que pidió. */
export function puntuarPerfume(perfume: Perfume, p: PerfilAsesor, perfumes: Perfume[]): Puntaje {
  const m = construirModelo(perfumes);
  const v = m.porId.get(perfume.id);
  if (!v) return { puntos: -999, afinidad: 0, razones: [] };
  const qPos = consultaPositiva(p, m);
  const qNeg = consultaNegativa(p, m);
  const afinidad = similitud(qPos, v);
  const rechazo = similitud(qNeg, v);
  const prop = (id: AcordeId) => v.acordes.size ? (acordesDePerfume(perfume.notas).find((a) => a.acorde.id === id)?.proporcion || 0) : 0;
  const notas = todasLasNotas(perfume);
  const tieneNota = (n: string) => notas.some((x) => x === n || x.includes(n) || (n.length >= 5 && n.includes(x)));

  let puntos = 100 * (afinidad - PESO_NEGATIVO * rechazo);
  const razones: string[] = [];

  // Motivos legibles (no cambian el puntaje: lo explican)
  const notasQueTiene = p.notasGusta.filter(tieneNota);
  if (notasQueTiene.length) {
    const visibles = [...(perfume.notas?.salida || []), ...(perfume.notas?.corazon || []), ...(perfume.notas?.fondo || [])]
      .filter((n) => notasQueTiene.some((k) => claveNota(n).includes(k) || k.includes(claveNota(n))));
    razones.push(`lleva ${Array.from(new Set(visibles.map((n) => n.toLowerCase()))).slice(0, 2).join(" y ")}`);
  }
  const fuertes = (Object.keys(p.gusta) as AcordeId[]).filter((id) => prop(id) >= 0.15).sort((a, b) => prop(b) - prop(a));
  if (fuertes.length) razones.push(`${fuertes.slice(0, 2).map((id) => ACORDES[id].nombre.toLowerCase()).join(" y ")}, como te gusta`);
  for (const oc of p.ocasiones) {
    const encaje = OCASIONES[oc].acordes.reduce((s, id) => s + prop(id), 0);
    if (encaje >= 0.4) { razones.push(`ideal para ${OCASIONES[oc].nombre}`); break; }
  }
  // Una nota que odia pesa además como castigo directo.
  puntos -= p.notasNoGusta.filter(tieneNota).length * 12;

  // Referencia exacta del catálogo (ej. inspirado en Sauvage)
  if (p.referencia) {
    if (p.referencia.ids.includes(perfume.id)) {
      puntos += 25;
      razones.unshift(perfume.inspiradoEn && norm(perfume.inspiradoEn) === norm(p.referencia.nombre)
        ? `inspirado en ${perfume.inspiradoEn.trim()}` : "es el que mencionaste");
    } else if (afinidad >= 0.45) {
      razones.push(`parecido a ${p.referencia.nombre}`);
    }
  }

  // Intensidad deseada (por lo que dijo o por la ocasión)
  const deseada = p.intensidad || (p.ocasiones.map((o) => OCASIONES[o].intensidad).find(Boolean) ?? null);
  if (deseada === "intenso") { puntos += 12 * v.intensidad; if (v.intensidad > 0.6) razones.push("intenso y de buena duración"); }
  if (deseada === "suave") { puntos -= 12 * v.intensidad; if (v.intensidad < 0.35) razones.push("suave y fácil de llevar"); }

  // Género: el contrario casi nunca, unisex siempre sirve.
  if (p.genero) {
    if (perfume.genero === p.genero) puntos += 6;
    else if (perfume.genero === "Unisex" || p.genero === "Unisex") { puntos += 3; if (perfume.genero === "Unisex" && p.genero !== "Unisex") razones.push("unisex"); }
    else puntos -= 30;
  }

  // Decant
  if (p.decant) {
    // Pidió decant explícitamente: es una condición de formato, pesa fuerte.
    if (tieneDecant(perfume)) { puntos += 25; razones.push("lo tenemos en decant"); }
    else puntos -= 10;
  }

  // Presupuesto: por encima, castigo proporcional a cuánto se pasa.
  const precio = precioReferencia(perfume, p.decant);
  if (p.presupuesto && precio) {
    if (precio <= p.presupuesto) { puntos += 4; razones.push("dentro de tu presupuesto"); }
    else puntos -= 15 + 60 * ((precio - p.presupuesto) / p.presupuesto);
  }

  if (perfume.isNew) puntos += 0.5;
  if (perfumeEnOferta(perfume)) { puntos += 1; razones.push("está en oferta"); }
  if (!notas.length) puntos -= 20; // sin notas cargadas no se puede evaluar
  return { puntos, afinidad, razones };
}

function textoMotivo(razones: string[], perfume: Perfume): string {
  const unicas = Array.from(new Set(razones)).slice(0, 3);
  if (!unicas.length) {
    const top = acordesDePerfume(perfume.notas).slice(0, 2).map((a) => a.acorde.nombre.toLowerCase());
    return top.length ? `Notas ${top.join(" y ")}.` : perfume.notasCorta || "";
  }
  const t = unicas.join(", ");
  return t.charAt(0).toUpperCase() + t.slice(1) + ".";
}

/**
 * Si el cliente dijo para quién es (hombre o mujer), el género contrario
 * nunca se muestra, aunque sea el perfume que mencionó. Unisex siempre sirve.
 */
export function generoPermitido(perfume: Perfume, genero: Genero | null): boolean {
  if (genero === "Masculino") return perfume.genero !== "Femenino";
  if (genero === "Femenino") return perfume.genero !== "Masculino";
  return true;
}

/**
 * Ranking completo con diversidad (MMR): después del mejor, cada siguiente
 * perfume se elige equilibrando su puntaje con qué tan distinto es de los ya
 * elegidos. Así no salen tres versiones del mismo aroma.
 */
export function rankingAsesor(perfumes: Perfume[], p: PerfilAsesor, excluir: number[] = [], cuantos = 3) {
  const candidatos = perfumes
    .filter((x) => !perfumeAgotado(x) && !excluir.includes(x.id) && generoPermitido(x, p.genero))
    .map((perfume) => ({ perfume, ...puntuarPerfume(perfume, p, perfumes) }))
    .sort((a, b) => b.puntos - a.puntos);
  if (!candidatos.length) return [];
  const max = candidatos[0].puntos;
  const min = candidatos[candidatos.length - 1].puntos;
  const rango = max - min || 1;
  const elegidos: typeof candidatos = [];
  const pool = candidatos.slice(0, 15);
  while (elegidos.length < cuantos && pool.length) {
    let mejor = 0, mejorValor = -Infinity;
    pool.forEach((c, i) => {
      const relevancia = (c.puntos - min) / rango;
      const parecido = elegidos.length ? Math.max(...elegidos.map((e) => similitudEntrePerfumes(c.perfume, e.perfume, perfumes))) : 0;
      const valor = LAMBDA_MMR * relevancia - (1 - LAMBDA_MMR) * parecido;
      if (valor > mejorValor) { mejorValor = valor; mejor = i; }
    });
    elegidos.push(pool.splice(mejor, 1)[0]);
  }
  // No mostramos opciones muy lejos del mejor puntaje (sin contar el bono del perfume que mencionó).
  const refIds = p.referencia?.ids || [];
  const base = candidatos.find((c) => !refIds.includes(c.perfume.id))?.puntos ?? max;
  return elegidos.filter((e, i) => i === 0 || refIds.includes(e.perfume.id) || e.puntos >= base - 35);
}
// ----------------------------------------------------------------------------
// Conversación
// ----------------------------------------------------------------------------

interface Pregunta {
  id: string;
  texto: string;
  sugerencias: string[];
  falta: (p: PerfilAsesor) => boolean;
}

const PREGUNTAS: Pregunta[] = [
  {
    id: "estilo",
    texto: "¿Qué aromas te gustan, habibi? Dulces, frescos, amaderados, florales o especiados. Si tienes un perfume que te encante, dímelo y yo le sigo la pista.",
    sugerencias: ["Dulce y cálido", "Fresco y limpio", "Amaderado", "Floral"],
    falta: (p) => !Object.keys(p.gusta).length && !p.notasGusta.length && !p.referencia,
  },
  {
    id: "genero",
    texto: "¿Lo buscas más masculino, femenino o unisex?",
    sugerencias: ["Masculino", "Femenino", "Unisex"],
    falta: (p) => !p.genero,
  },
  {
    id: "ocasion",
    texto: "¿Para cuándo lo quieres? No es lo mismo la oficina que una cita.",
    sugerencias: ["Día a día", "Oficina", "Una cita", "Salir de noche"],
    falta: (p) => !p.ocasiones.length,
  },
  {
    id: "presupuesto",
    texto: "¿Cuánto quieres invertir, parce? Si prefieres probar primero, hay decants.",
    sugerencias: ["Hasta $150 mil", "Hasta $250 mil", "No importa", "Quiero un decant"],
    falta: (p) => !p.presupuesto && !p.decant,
  },
];

function siguientePregunta(p: PerfilAsesor): Pregunta | null {
  return PREGUNTAS.find((q) => q.falta(p) && !p.preguntado.includes(q.id)) || null;
}

function sugerenciasDeAjuste(p: PerfilAsesor): string[] {
  const s: string[] = ["Otra opción"];
  if (!p.gusta.gourmand && !p.noGusta.gourmand) s.push("Más dulce");
  if (!p.gusta.citrico && !p.gusta.acuatico && !p.noGusta.citrico) s.push("Más fresco");
  if (p.intensidad !== "intenso") s.push("Que dure más");
  s.push("Más económico");
  return s.slice(0, 4);
}

function cantidadDeSenales(p: PerfilAsesor): number {
  return (Object.keys(p.gusta).length || p.notasGusta.length ? 1 : 0) + (p.referencia ? 1 : 0) + (p.ocasiones.length ? 1 : 0) +
    (p.genero ? 0.5 : 0) + (p.intensidad ? 0.5 : 0) + (p.presupuesto ? 0.5 : 0) + (Object.keys(p.noGusta).length ? 0.5 : 0);
}

function recomendar(perfumes: Perfume[], p: PerfilAsesor, excluir: number[]): Recomendacion[] {
  return rankingAsesor(perfumes, p, excluir).map((r) => ({
    perfume: r.perfume, motivo: textoMotivo(r.razones, r.perfume), precio: precioReferencia(r.perfume, p.decant), afinidad: r.afinidad,
  }));
}

/**
 * Arma las tarjetas para perfumes que eligió la IA (con el motivo calculado
 * aquí, a partir de las notas reales) y los marca como mostrados.
 */
export function recomendacionesPara(ids: number[], perfil: PerfilAsesor, perfumes: Perfume[]): { recomendaciones: Recomendacion[]; perfil: PerfilAsesor } {
  const recomendaciones = ids
    .map((id) => perfumes.find((p) => p.id === id))
    .filter((p): p is Perfume => !!p && !perfumeAgotado(p) && generoPermitido(p, perfil.genero))
    .map((perfume) => {
      const r = puntuarPerfume(perfume, perfil, perfumes);
      return { perfume, motivo: textoMotivo(r.razones, perfume), precio: precioReferencia(perfume, perfil.decant), afinidad: r.afinidad };
    });
  const mostrados = Array.from(new Set([...perfil.mostrados, ...recomendaciones.map((r) => r.perfume.id)]));
  return { recomendaciones, perfil: { ...perfil, mostrados, recomendo: perfil.recomendo || recomendaciones.length > 0 } };
}

/** El cliente abrió un perfume recomendado: se suma a su perfil (Rocchio). */
export function registrarClic(p: PerfilAsesor, id: number): PerfilAsesor {
  return p.clics.includes(id) ? p : { ...p, clics: [...p.clics, id].slice(-5) };
}

function resumenPerfil(p: PerfilAsesor, refAusente: boolean): string {
  const gustos = (Object.keys(p.gusta) as AcordeId[]).sort((a, b) => p.gusta[b]! - p.gusta[a]!).slice(0, 2).map((id) => ADJETIVO[id]);
  let frase = p.referencia
    ? (refAusente ? "lo más parecido" : `algo en la línea de ${p.referencia.nombre}`)
    : gustos.length ? `algo ${gustos.join(" y ")}` : "opciones";
  if (p.regalo && p.paraQuien) frase += ` para ${p.paraQuien}`;
  else if (p.genero === "Femenino") frase += gustos.length || p.referencia ? ", femenino o unisex" : " femeninas o unisex";
  else if (p.genero === "Masculino") frase += gustos.length || p.referencia ? ", masculino o unisex" : " masculinas o unisex";
  if (p.ocasiones.length) frase += `, para ${OCASIONES[p.ocasiones[0]].nombre}`;
  if (p.presupuesto) frase += `, hasta ${formatoCOP(p.presupuesto)}`;
  return frase;
}

/**
 * Responde un mensaje del cliente. Es una función pura: recibe el perfil
 * anterior y devuelve el nuevo, así la conversación vive en el componente.
 */
export function responderAsesor(mensaje: string, perfilPrevio: PerfilAsesor, perfumes: Perfume[]): RespuestaAsesor {
  const disponibles = perfumes.filter((x) => !perfumeAgotado(x));
  if (!disponibles.length) {
    return { texto: "Dame un segundo que me estoy echando perfume… digo, cargando el catálogo. Vuelve a escribirme ya mismo.", recomendaciones: [], sugerencias: [], perfil: perfilPrevio };
  }

  const { perfil, entendido, intencion } = entender(mensaje, perfilPrevio, perfumes);
  const nuevo = entendido.length > 0;

  if (intencion === "reiniciar") {
    return { texto: "¡Yalla, empecemos de nuevo! Cuéntame qué buscas: para quién es, cuándo lo usarías o qué aromas te gustan.", recomendaciones: [], sugerencias: SALUDO_ASESOR.sugerencias, perfil: perfilVacio(), control: true };
  }
  if (intencion === "logistica" && !nuevo) {
    return {
      texto: "Para pedidos, envíos y formas de pago te atiende el equipo de Fraganti por WhatsApp, con el botón verde de la página. Yo mientras tanto sigo aquí, listo para ayudarte a escoger tu perfume.",
      recomendaciones: [], sugerencias: perfil.recomendo ? sugerenciasDeAjuste(perfil) : SALUDO_ASESOR.sugerencias, perfil,
    };
  }
  if (intencion === "gracias" && !nuevo) {
    return {
      texto: "¡Con gusto, habibi! Aquí sigo si quieres ver más opciones o afinar la búsqueda. Toca cualquier perfume para ver sus notas y agregarlo al carrito.",
      recomendaciones: [], sugerencias: sugerenciasDeAjuste(perfil), perfil,
    };
  }
  if (intencion === "saludo" && !nuevo) {
    return { texto: "¡Wallah, qué bueno verte por aquí! ¿Qué andas buscando? Cuéntame para quién es, cuándo lo usarías o qué aromas te gustan.", recomendaciones: [], sugerencias: SALUDO_ASESOR.sugerencias, perfil };
  }

  // Ajustes sobre una recomendación anterior
  let excluir: number[] = [];
  if (intencion === "otra" && perfil.recomendo) excluir = perfil.mostrados;
  if (intencion === "mas_barato" && perfil.recomendo) {
    const precios = perfil.mostrados
      .map((id) => perfumes.find((x) => x.id === id))
      .filter(Boolean)
      .map((x) => precioReferencia(x!, perfil.decant))
      .filter(Boolean);
    if (precios.length) perfil.presupuesto = Math.min(...precios) - 1;
  }
  if (/mas dulce/.test(norm(mensaje))) { perfil.gusta.gourmand = (perfil.gusta.gourmand || 0) + 2; delete perfil.noGusta.gourmand; }
  if (/mas fresco/.test(norm(mensaje))) { perfil.gusta.citrico = (perfil.gusta.citrico || 0) + 1; perfil.gusta.acuatico = (perfil.gusta.acuatico || 0) + 1; }
  if (/no importa|da igual|lo que sea|cualquiera/.test(norm(mensaje))) {
    const ultima = perfil.preguntado[perfil.preguntado.length - 1];
    if (ultima === "genero") perfil.genero = "Unisex";
  }

  const senales = cantidadDeSenales(perfil);
  const pregunta = siguientePregunta(perfil);

  // Sin información suficiente: preguntar primero (máximo dos preguntas antes de recomendar).
  const puedeRecomendar = senales >= 1 || intencion === "ayuda" || perfil.preguntado.length >= 2 || intencion === "otra" || intencion === "mas_barato";
  if (!puedeRecomendar && pregunta) {
    perfil.preguntado.push(pregunta.id);
    const intro = nuevo ? (perfil.regalo && perfil.paraQuien ? `Un regalo para ${perfil.paraQuien}, qué detalle. ` : "Listo, parce. ") : "";
    return { texto: intro + pregunta.texto, recomendaciones: [], sugerencias: pregunta.sugerencias, perfil };
  }

  let recs = recomendar(perfumes, perfil, excluir);
  let aviso = "";
  if (!recs.length && excluir.length) {
    recs = recomendar(perfumes, perfil, []);
    aviso = "Esas son las opciones que mejor encajan con lo que buscas. ";
  }
  if (perfil.presupuesto && recs.length && recs.every((r) => r.precio > perfil.presupuesto)) {
    aviso += `No encontré perfumes con stock por debajo de ${formatoCOP(perfil.presupuesto)}, así que te muestro los más cercanos. `;
  }
  // Referencia que no tenemos
  if (perfil.referencia && !perfil.referencia.ids.length && entendido.includes("referencia")) {
    aviso += `No tenemos ${perfil.referencia.nombre}, pero estos tienen notas parecidas. `;
  } else if (perfil.referencia && perfil.referencia.ids.length && entendido.includes("referencia")) {
    const disponibleRef = perfil.referencia.ids.some((id) => disponibles.some((d) => d.id === id));
    if (!disponibleRef) aviso += `El que mencionas está agotado en este momento, pero estos se le parecen. `;
  }
  // Mencionó un perfume del otro género y luego dijo para quién es.
  const refOtroGenero = perfil.referencia && perfumes.find((x) => perfil.referencia!.ids.includes(x.id) && !generoPermitido(x, perfil.genero));
  if (refOtroGenero && (entendido.includes("genero") || entendido.includes("referencia"))) {
    aviso += `${perfil.referencia!.nombre} es ${refOtroGenero.genero === "Femenino" ? "femenino" : "masculino"}, así que te muestro opciones ${perfil.genero === "Masculino" ? "masculinas" : "femeninas"} o unisex con notas parecidas. `;
  }

  perfil.mostrados = Array.from(new Set([...perfil.mostrados, ...recs.map((r) => r.perfume.id)]));
  perfil.recomendo = true;

  const resumen = resumenPerfil(perfil, aviso.startsWith("No tenemos") || aviso.includes("agotado"));
  const encabezado = intencion === "otra"
    ? "¡Claro! Aquí van otras opciones, que yo tengo de dónde sacar:"
    : intencion === "mas_barato"
      ? "Busqué algo más económico para ti, el mejor rendimiento por el mejor precio:"
      : aviso ? "Estos son los que más se le parecen:" : `Pensando en ${resumen}, estos son mis favoritos para ti (casi tan elegantes como yo):`;

  // Una pregunta de seguimiento para afinar (si queda algo importante por saber).
  let seguimiento = "";
  let sugerencias = sugerenciasDeAjuste(perfil);
  if (pregunta && senales < 3) {
    perfil.preguntado.push(pregunta.id);
    seguimiento = `Y para afinar: ${pregunta.texto.charAt(0).toLowerCase()}${pregunta.texto.slice(1)}`;
    sugerencias = pregunta.sugerencias;
  } else if (perfil.decant && recs.some((r) => tieneDecant(r.perfume))) {
    seguimiento = "Los que tienen decant los pruebas en 5 o 10 ml antes de llevarte el frasco. Sin afán, habibi.";
  } else {
    seguimiento = "Toca el que te llame la atención para ver sus notas, o dime y lo ajusto.";
  }

  return { texto: `${aviso}${encabezado}`.trim() + (seguimiento ? "\n" + seguimiento : ""), recomendaciones: recs, sugerencias, perfil };
}
