// ============================================================================
// Diccionario de notas olfativas.
//
// Sirve para tres cosas:
//  1. Que una misma nota se llame siempre igual ("Jazmin", "jazmín" y
//     "Jasmine" quedan todas como "Jazmín"), así el filtro de notas de la
//     tienda no muestra repetidos.
//  2. Que cada nota pertenezca a un ACORDE (Cítrico, Floral, Amaderado...).
//     Con eso se calculan solas las familias olfativas de cada perfume y las
//     barras de "Acordes principales" — ya no hay que elegirlas a mano.
//  3. Pegar en el admin el texto de notas (de Fragrantica, de la caja del
//     perfume, etc.) y que la pirámide se llene sola.
//
// Para sumar una nota nueva: agrega una línea en NOTAS_BASE con
// [nombre en español, acorde, ...otras formas de escribirla]. Las notas que
// no estén aquí igual se guardan y se muestran; solo no suman a ningún acorde.
// ============================================================================

import type { FragranceNotes } from "../lib/catalogo.js";

export type AcordeId =
  | "citrico" | "frutal" | "floral" | "especiado" | "aromatico" | "verde"
  | "acuatico" | "amaderado" | "ambar" | "gourmand" | "almizclado" | "cuero";

export interface AcordeInfo {
  id: AcordeId;
  /** Nombre del acorde como se muestra en las barras ("Cítrico"). */
  nombre: string;
  /** Nombre de la familia olfativa como se usa en filtros y test ("Cítrica"). */
  familia: string;
  /** Color de la barra y de las notas de este acorde. */
  color: string;
}

export const ACORDES: Record<AcordeId, AcordeInfo> = {
  citrico:    { id: "citrico",    nombre: "Cítrico",       familia: "Cítrica",        color: "#E3B505" },
  frutal:     { id: "frutal",     nombre: "Frutal",        familia: "Frutal",         color: "#E0604F" },
  floral:     { id: "floral",     nombre: "Floral",        familia: "Floral",         color: "#D98BA6" },
  especiado:  { id: "especiado",  nombre: "Especiado",     familia: "Especiada",      color: "#B5542C" },
  aromatico:  { id: "aromatico",  nombre: "Aromático",     familia: "Aromática",      color: "#7C8F5A" },
  verde:      { id: "verde",      nombre: "Verde",         familia: "Fresca",         color: "#5E9E5A" },
  acuatico:   { id: "acuatico",   nombre: "Acuático",      familia: "Fresca",         color: "#4F9EC4" },
  amaderado:  { id: "amaderado",  nombre: "Amaderado",     familia: "Amaderada",      color: "#7A5534" },
  ambar:      { id: "ambar",      nombre: "Ámbar",         familia: "Oriental",       color: "#C9852B" },
  gourmand:   { id: "gourmand",   nombre: "Dulce",         familia: "Gourmand",       color: "#A8664E" },
  almizclado: { id: "almizclado", nombre: "Almizclado",    familia: "Almizclada",     color: "#A99BB8" },
  cuero:      { id: "cuero",      nombre: "Cuero y humo",  familia: "Cuero y tabaco", color: "#4A3B33" },
};

/** Familias olfativas que puede tener un perfume (en el orden en que se muestran en el filtro). */
export const FAMILIAS_OLFATIVAS: string[] = Array.from(new Set(Object.values(ACORDES).map((a) => a.familia)));

// [nombre en español, acorde, ...otras formas de escribirla (inglés, sin tilde, errores comunes)]
const NOTAS_BASE: [string, AcordeId, ...string[]][] = [
  // Cítricos
  ["Bergamota", "citrico", "Bergamot", "Begamota", "Bergamota de Calabria", "Calabrian bergamot"],
  ["Limón", "citrico", "Lemon", "Limon", "Limón siciliano", "Sicilian lemon"],
  ["Lima", "citrico", "Lime"],
  ["Mandarina", "citrico", "Mandarin", "Mandarin orange", "Tangerine", "Mandarina verde", "Green mandarin"],
  ["Naranja", "citrico", "Orange", "Naranja dulce", "Sweet orange", "Naranja siciliana", "Sicilian orange", "Blood orange", "Naranja sanguina"],
  ["Naranja amarga", "citrico", "Bitter orange"],
  ["Toronja", "citrico", "Grapefruit", "Pomelo"],
  ["Yuzu", "citrico"],
  ["Neroli", "citrico", "Nerolí"],
  ["Petitgrain", "citrico"],
  ["Cedrón", "citrico", "Verbena", "Lemon verbena", "Hierba luisa"],
  ["Limoncillo", "citrico", "Lemongrass", "Hierba limón"],
  ["Notas cítricas", "citrico", "Citruses", "Citrus", "Cítricos"],

  // Frutales
  ["Manzana", "frutal", "Apple", "Manzana roja", "Red apple"],
  ["Manzana verde", "frutal", "Green apple"],
  ["Manzana acaramelada", "gourmand", "Candy apple", "Caramelized apple"],
  ["Pera", "frutal", "Pear"],
  ["Piña", "frutal", "Pineapple", "Pina", "Ananá"],
  ["Mango", "frutal"],
  ["Melón", "frutal", "Melon"],
  ["Sandía", "frutal", "Watermelon", "Sandia", "Patilla"],
  ["Durazno", "frutal", "Peach", "Melocotón", "Melocoton"],
  ["Albaricoque", "frutal", "Apricot", "Damasco"],
  ["Ciruela", "frutal", "Plum"],
  ["Cereza", "frutal", "Cherry", "Guinda", "Cereza negra", "Black cherry", "Sour cherry"],
  ["Fresa", "frutal", "Strawberry", "Frutilla"],
  ["Frambuesa", "frutal", "Raspberry"],
  ["Mora", "frutal", "Blackberry", "Zarzamora"],
  ["Grosellas negras", "frutal", "Black currant", "Blackcurrant", "Cassis", "Grosella negra"],
  ["Lichi", "frutal", "Litchi", "Lychee"],
  ["Coco", "gourmand", "Coconut"],
  ["Maracuyá", "frutal", "Passionfruit", "Passion fruit", "Fruta de la pasión"],
  ["Higo", "frutal", "Fig"],
  ["Granada", "frutal", "Pomegranate"],
  ["Uva", "frutal", "Grape"],
  ["Notas frutales", "frutal", "Fruity notes", "Frutas", "Frutos rojos", "Red berries", "Berries"],

  // Florales
  ["Rosa", "floral", "Rose", "Rosa de Damasco", "Damask rose", "Rosa búlgara", "Bulgarian rose", "Rosa turca", "Turkish rose"],
  ["Jazmín", "floral", "Jasmine", "Jazmin", "Jazmín sambac", "Jasmine sambac"],
  ["Flor de azahar", "floral", "Orange blossom", "Flor de azahar de naranjo", "Flor de azahar del naranjo", "Azahar"],
  ["Nardos", "floral", "Tuberose", "Nardo"],
  ["Gardenia", "floral"],
  ["Ylang-ylang", "floral", "Ylang ylang", "Ylang-Ylang"],
  ["Peonía", "floral", "Peony", "Peonia"],
  ["Magnolia", "floral"],
  ["Lirio de los valles", "floral", "Lily of the valley", "Muguete", "Muguet"],
  ["Lirio", "floral", "Lily"],
  ["Iris", "floral", "Orris", "Orris root", "Raíz de lirio"],
  ["Violeta", "floral", "Violet"],
  ["Hojas de violeta", "verde", "Violet leaf", "Violet leaves", "Hoja de violeta"],
  ["Hoja de higuera", "verde", "Fig leaf", "Hojas de higuera", "Hoja de higo"],
  ["Flor de loto", "floral", "Lotus", "Flor de loto azul", "Blue lotus"],
  ["Heliotropo", "floral", "Heliotrope"],
  ["Fresia", "floral", "Freesia"],
  ["Orquídea", "floral", "Orchid", "Orquidea"],
  ["Geranio", "floral", "Geranium", "Geranio bourbon", "Bourbon geranium"],
  ["Lavanda", "aromatico", "Lavender", "Lavandín", "Lavandin"],
  ["Jacinto", "floral", "Hyacinth", "Hiacynth"],
  ["Mimosa", "floral"],
  ["Clavel", "floral", "Carnation"],
  ["Hedione", "floral", "Hediona"],
  ["Notas florales", "floral", "Floral notes", "Flores blancas", "White flowers"],

  // Especiados
  ["Pimienta", "especiado", "Pepper", "Pimienta negra", "Black pepper"],
  ["Pimienta rosa", "especiado", "Pink pepper"],
  ["Canela", "especiado", "Cinnamon", "Canela de Ceylan", "Canela de Ceilán"],
  ["Cardamomo", "especiado", "Cardamom"],
  ["Azafrán", "especiado", "Saffron", "Azafran"],
  ["Jengibre", "especiado", "Ginger"],
  ["Nuez moscada", "especiado", "Nutmeg"],
  ["Clavo de olor", "especiado", "Clove", "Cloves", "Clavo"],
  ["Comino", "especiado", "Cumin"],
  ["Alcaravea", "especiado", "Caraway"],
  ["Regaliz", "especiado", "Licorice", "Liquorice", "Orozuz"],
  ["Anís estrellado", "especiado", "Star anise", "Anis estrellado", "Anís", "Anise"],
  ["Cilantro", "especiado", "Coriander"],
  ["Elemí", "ambar", "Elemi", "Elemi resin"],
  ["Notas especiadas", "especiado", "Spices", "Especias", "Spicy notes"],

  // Aromáticos (hierbas)
  ["Salvia", "aromatico", "Sage"],
  ["Salvia esclarea", "aromatico", "Clary sage", "Esclarea", "Salvia sclarea"],
  ["Romero", "aromatico", "Rosemary"],
  ["Menta", "aromatico", "Mint", "Hierbabuena", "Peppermint", "Spearmint"],
  ["Albahaca", "aromatico", "Basil"],
  ["Tomillo", "aromatico", "Thyme"],
  ["Artemisa", "aromatico", "Artemisia", "Ajenjo", "Wormwood", "Absinthe"],
  ["Enebro", "aromatico", "Juniper", "Juniper berries", "Bayas de enebro"],
  ["Estragón", "aromatico", "Tarragon", "Estragon"],
  ["Hierbas aromáticas", "aromatico", "Aromatic notes", "Herbs", "Hierbas"],

  // Verdes
  ["Notas verdes", "verde", "Green notes", "Hojas verdes", "Green leaves"],
  ["Hierba", "verde", "Grass", "Hierba cortada", "Cut grass", "Pasto"],
  ["Té verde", "verde", "Green tea", "Te verde"],
  ["Té negro", "aromatico", "Black tea", "Te negro", "Té", "Tea"],
  ["Gálbano", "verde", "Galbanum", "Galbano"],
  ["Bambú", "verde", "Bamboo", "Bambu"],
  ["Hiedra", "verde", "Ivy"],

  // Acuáticos / marinos
  ["Notas minerales", "acuatico", "Mineral notes", "Minerales"],
  ["Notas acuáticas", "acuatico", "Water notes", "Aquatic notes", "Notas acuosas", "Notas marinas", "Marine notes", "Sea notes", "Notas de agua"],
  ["Agua de mar", "acuatico", "Sea water", "Seawater", "Sea salt", "Sal marina"],
  ["Sal", "acuatico", "Salt"],
  ["Algas", "acuatico", "Seaweed", "Alga", "Algae"],
  ["Ozono", "acuatico", "Ozonic notes", "Notas ozónicas", "Ozone"],
  ["Calone", "acuatico", "Calona"],
  ["Trozos de madera a la deriva", "acuatico", "Driftwood", "Madera a la deriva"],

  // Amaderados
  ["Papiro", "amaderado", "Papyrus"],
  ["Caoba", "amaderado", "Mahogany"],
  ["Olivo", "amaderado", "Olive tree", "Madera de olivo"],
  ["Cedro", "amaderado", "Cedar", "Cedarwood", "Cedro de Virginia", "Virginia cedar", "Cedro del Atlas", "Atlas cedar"],
  ["Sándalo", "amaderado", "Sandalwood", "Sandalo"],
  ["Vetiver", "amaderado", "Vetiver de Haití", "Haitian vetiver", "Vetiver de Tahití", "Vetiver de Java"],
  ["Pachulí", "amaderado", "Patchouli", "Pachuli", "Patchuli"],
  ["Madera de gaiac", "amaderado", "Guaiac wood", "Guaiac", "Gaiac", "Guayaco"],
  ["Ciprés", "amaderado", "Cypress", "Cipres"],
  ["Pino", "amaderado", "Pine"],
  ["Abedul", "cuero", "Birch", "Birch tar", "Brea de abedul"],
  ["Cachemira", "amaderado", "Cashmeran", "Cashmere wood", "Madera de cachemira"],
  ["Notas amaderadas", "amaderado", "Woody notes", "Maderas", "Woods"],
  ["Madera seca", "amaderado", "Dry wood", "Dry woods", "Maderas secas"],
  ["Mystikal", "amaderado"],
  ["Musgo de roble", "amaderado", "Oakmoss", "Oak moss"],
  ["Musgo", "amaderado", "Moss", "Tree moss", "Musgo de árbol"],
  ["Amberwood", "amaderado", "Madera de ámbar", "Ambery wood"],
  ["Ambroxán", "amaderado", "Ambroxan", "Ambroxane", "Ambrox"],
  ["Iso E Super", "amaderado"],
  ["Akigalawood", "amaderado"],

  // Ámbar / resinas / oriental
  ["Ámbar", "ambar", "Amber", "Ambar"],
  ["Ámbar gris", "ambar", "Ambergris", "Ambar gris"],
  ["Oud", "ambar", "Agarwood", "Oud", "Agar", "Madera de oud", "Agarwood (Oud)"],
  ["Incienso", "ambar", "Incense", "Olíbano", "Olibanum", "Frankincense"],
  ["Mirra", "ambar", "Myrrh"],
  ["Benjuí", "ambar", "Benzoin", "Benjui"],
  ["Labdanum", "ambar", "Ládano", "Ladano", "Cistus", "Jara"],
  ["Opopónaco", "ambar", "Opoponax", "Opopanax"],
  ["Resina de abeto", "ambar", "Fir resin", "Bálsamo de abeto", "Balsam fir"],
  ["Bálsamo de Tolú", "ambar", "Tolu balsam", "Balsamo de tolu", "Bálsamo de Perú", "Peru balsam"],
  ["Resinas", "ambar", "Resins", "Resina"],

  // Dulces / gourmand
  ["Vainilla", "gourmand", "Vanilla", "Vainilla de Madagascar", "Madagascar vanilla", "Bourbon vanilla", "Vainilla bourbon"],
  ["Haba tonka", "gourmand", "Tonka bean", "Tonka", "Haba tonca"],
  ["Caramelo", "gourmand", "Caramel", "Toffee"],
  ["Azúcar", "gourmand", "Sugar", "Azucar", "Azúcar morena", "Brown sugar"],
  ["Miel", "gourmand", "Honey"],
  ["Chocolate", "gourmand", "Cacao", "Cocoa", "Cacao pod", "Vaina de cacao"],
  ["Crema batida", "gourmand", "Whipped cream", "Crema chantilly", "Chantilly"],
  ["Orquídea de vainilla", "gourmand", "Vanilla orchid", "Orquidea de vainilla"],
  ["Licor de cereza", "gourmand", "Cherry liqueur"],
  ["Frutas secas", "gourmand", "Dried fruits"],
  ["Café", "gourmand", "Coffee", "Cafe"],
  ["Praliné", "gourmand", "Praline", "Pralina"],
  ["Almendra", "gourmand", "Almond", "Almendras"],
  ["Malvavisco", "gourmand", "Marshmallow", "Marshmellow", "Masmelo"],
  ["Nota de frutos secos", "gourmand", "Nutty notes", "Frutos secos", "Avellana", "Hazelnut", "Pistacho", "Pistachio"],
  ["Acorde goloso", "gourmand", "Gourmand notes", "Notas golosas", "Notas gourmand"],
  ["S'mores de fresa", "gourmand", "Strawberry s'mores"],
  ["Ron", "gourmand", "Rum"],
  ["Coñac", "gourmand", "Cognac", "Brandy"],
  ["Leche", "gourmand", "Milk", "Notas lácteas", "Milky notes"],

  // Almizclados / limpios
  ["Almizcle", "almizclado", "Musk", "White musk", "Almizcle blanco", "Almizcles"],
  ["Aldehídos", "almizclado", "Aldehydes", "Aldehidos"],
  ["Jabón", "almizclado", "Soap", "Jabon"],
  ["Lino", "almizclado", "Linen", "Clean linen", "Ropa limpia"],
  ["Talco", "almizclado", "Powdery notes", "Notas atalcadas", "Polvo"],

  // Cuero / tabaco / humo
  ["Cuero", "cuero", "Leather", "Suede", "Ante", "Gamuza"],
  ["Tabaco", "cuero", "Tobacco", "Hoja de tabaco", "Tobacco leaf"],
  ["Flor de tabaco", "cuero", "Tobacco blossom", "Tobacco flower"],
  ["Notas ahumadas", "cuero", "Smoke", "Smoky notes", "Humo"],
  ["Piña ahumada", "cuero", "Smoked pineapple"],
  ["Castóreo", "cuero", "Castoreum", "Castoreo"],
];

/** Quita tildes, mayúsculas y espacios extra: "  Jazmín  Sambac" → "jazmin sambac". */
export function claveNota(texto: string): string {
  return (texto || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’`´]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

interface NotaInfo {
  nombre: string;
  acorde: AcordeId;
}

const INDICE: Map<string, NotaInfo> = (() => {
  const mapa = new Map<string, NotaInfo>();
  for (const [nombre, acorde, ...alias] of NOTAS_BASE) {
    for (const forma of [nombre, ...alias]) {
      const clave = claveNota(forma);
      if (!mapa.has(clave)) mapa.set(clave, { nombre, acorde });
    }
  }
  return mapa;
})();

/** Todos los nombres oficiales de notas (para el autocompletado del admin). */
export const NOMBRES_NOTAS: string[] = NOTAS_BASE.map(([nombre]) => nombre).sort((a, b) => a.localeCompare(b, "es"));

function buscarNota(texto: string): NotaInfo | null {
  const clave = claveNota(texto);
  if (!clave) return null;
  const exacta = INDICE.get(clave);
  if (exacta) return exacta;
  // Plurales simples: "Cerezas" → "Cereza", "Limones" → "Limón".
  if (clave.endsWith("es") && INDICE.has(clave.slice(0, -2))) return INDICE.get(clave.slice(0, -2))!;
  if (clave.endsWith("s") && INDICE.has(clave.slice(0, -1))) return INDICE.get(clave.slice(0, -1))!;
  return null;
}

/**
 * Nombre oficial de una nota. Si está en el diccionario devuelve su nombre
 * en español ("jasmine" → "Jazmín"); si no, la deja como vino pero con la
 * primera letra en mayúscula ("tilo" → "Tilo").
 */
export function normalizarNota(texto: string): string {
  const limpio = (texto || "").replace(/\s+/g, " ").trim();
  if (!limpio) return "";
  const info = buscarNota(limpio);
  if (info) return info.nombre;
  return limpio.charAt(0).toLocaleUpperCase("es") + limpio.slice(1);
}

/** Acorde al que pertenece una nota, o null si no está en el diccionario. */
export function acordeDeNota(texto: string): AcordeInfo | null {
  const info = buscarNota(texto);
  return info ? ACORDES[info.acorde] : null;
}

/** true si la nota está en el diccionario (sirve para avisar en el admin de notas desconocidas). */
export function notaConocida(texto: string): boolean {
  return buscarNota(texto) !== null;
}

function sinRepetidos(notas: string[]): string[] {
  const vistas = new Set<string>();
  const out: string[] = [];
  for (const n of notas) {
    const nombre = normalizarNota(n);
    const clave = claveNota(nombre);
    if (!nombre || vistas.has(clave)) continue;
    vistas.add(clave);
    out.push(nombre);
  }
  return out;
}

/** Normaliza toda la pirámide: nombres oficiales y sin repetidos dentro de cada nivel. */
export function normalizarPiramide(notas: FragranceNotes): FragranceNotes {
  return {
    salida: sinRepetidos(notas?.salida || []),
    corazon: sinRepetidos(notas?.corazon || []),
    fondo: sinRepetidos(notas?.fondo || []),
  };
}

// ----------------------------------------------------------------------------
// Acordes y familias calculados desde las notas
// ----------------------------------------------------------------------------

export interface AcordePuntaje {
  acorde: AcordeInfo;
  /** 0–100: qué tan presente está el acorde en el perfume (el más fuerte siempre es 100). */
  intensidad: number;
  /** 0–1: parte del total. */
  proporcion: number;
}

// Las notas de fondo duran más en la piel, así que pesan un poco más.
const PESO_NIVEL = { salida: 1, corazon: 1.1, fondo: 1.25 };

/** Acordes del perfume ordenados del más fuerte al más débil, calculados de sus notas. */
export function acordesDePerfume(notas: FragranceNotes): AcordePuntaje[] {
  const puntos = new Map<AcordeId, number>();
  (Object.keys(PESO_NIVEL) as (keyof FragranceNotes)[]).forEach((nivel) => {
    for (const n of notas?.[nivel] || []) {
      const info = buscarNota(n);
      if (!info) continue;
      puntos.set(info.acorde, (puntos.get(info.acorde) || 0) + PESO_NIVEL[nivel]);
    }
  });
  const total = Array.from(puntos.values()).reduce((a, b) => a + b, 0);
  if (total === 0) return [];
  const max = Math.max(...puntos.values());
  return Array.from(puntos.entries())
    .map(([id, p]) => ({ acorde: ACORDES[id], intensidad: Math.round((p / max) * 100), proporcion: p / total }))
    .sort((a, b) => b.proporcion - a.proporcion);
}

/**
 * Familias olfativas del perfume, de la más fuerte a la más débil. Un perfume
 * puede tener varias (ej. "Oriental" y "Gourmand"): entra en una familia si
 * esa familia suma al menos un 20% de sus notas. La primera es la principal.
 */
export function familiasDesdeNotas(notas: FragranceNotes): string[] {
  const porFamilia = new Map<string, number>();
  for (const a of acordesDePerfume(notas)) {
    porFamilia.set(a.acorde.familia, (porFamilia.get(a.acorde.familia) || 0) + a.proporcion);
  }
  const ordenadas = Array.from(porFamilia.entries()).sort((a, b) => b[1] - a[1]);
  return ordenadas.filter(([, p], i) => i === 0 || p >= 0.2).map(([f]) => f);
}

// ----------------------------------------------------------------------------
// Pegar texto de notas → pirámide
// ----------------------------------------------------------------------------

const MARCADORES: { nivel: keyof FragranceNotes; re: RegExp }[] = [
  { nivel: "salida", re: /\b(top notes?|head notes?|notas? de salida|notas? altas|notas? de cabeza|salida)\b/gi },
  { nivel: "corazon", re: /\b(middle notes?|heart notes?|notas? de corazon|notas? medias|corazon)\b/gi },
  { nivel: "fondo", re: /\b(base notes?|notas? de fondo|notas? de base|fondo)\b/gi },
];

// Frases que aparecen alrededor de las notas cuando se copia de una página y no son notas.
const RUIDO = /^(las?|los|the|are|is|son|es|y|and|notes?|notas?|fragrance notes|perfume pyramid|piramide olfativa|vote for ingredients|votar.*|.*\bvotes?\b.*)$/i;

function partirEnNotas(trozo: string): string[] {
  return trozo
    .replace(/^[\s:;,.\-–—]*(are|is|son|es|include|incluyen)?\b/i, " ")
    .split(/[,;\n•·|/]+|\s+(?:and|y|e)\s+/i)
    .map((s) => s.replace(/^[\s\-–—*:.()"]+|[\s\-–—*:.()"]+$/g, "").replace(/^(las?|los|the)\s+/i, ""))
    .filter((s) => s.length > 1 && s.length <= 40 && !RUIDO.test(claveNota(s)) && !/\d{2,}/.test(s));
}

/**
 * Convierte texto pegado en una pirámide. Entiende, en inglés o español:
 *  - "Top notes are Bergamot, Lemon and Pepper; middle notes are ...; base notes are ..."
 *  - "Las notas de salida son bergamota y limón; las notas de corazón son ..."
 *  - Listas con títulos: "Notas de salida\nBergamota\nLimón\nNotas de corazón\n..."
 * Si el texto no trae niveles, todas las notas quedan en "corazón".
 */
export function parsearTextoNotas(texto: string): FragranceNotes {
  // Trabajamos sobre el texto sin tildes para encontrar los títulos, pero
  // recortamos las notas del texto original para conservar sus tildes.
  const original = (texto || "").normalize("NFD");
  const mapaIndices: number[] = [];
  let limpio = "";
  for (let i = 0; i < original.length; i++) {
    if (/[̀-ͯ]/.test(original[i])) continue;
    mapaIndices.push(i);
    limpio += original[i];
  }

  const cortes: { nivel: keyof FragranceNotes; desde: number; hasta: number }[] = [];
  for (const { nivel, re } of MARCADORES) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(limpio))) cortes.push({ nivel, desde: m.index, hasta: m.index + m[0].length });
  }
  cortes.sort((a, b) => a.desde - b.desde);
  // Si un título contiene a otro ("notas de salida" y "salida"), nos quedamos con el más largo.
  const titulos = cortes.filter((c, i) => !cortes.some((o, j) => j !== i && o.desde <= c.desde && o.hasta >= c.hasta && (o.hasta - o.desde) > (c.hasta - c.desde)));

  const recortar = (desde: number, hasta: number) =>
    original.slice(mapaIndices[desde] ?? original.length, mapaIndices[hasta] ?? original.length).normalize("NFC");

  const resultado: FragranceNotes = { salida: [], corazon: [], fondo: [] };
  if (titulos.length === 0) {
    resultado.corazon = partirEnNotas(texto.normalize("NFC"));
  } else {
    titulos.forEach((t, i) => {
      const fin = i + 1 < titulos.length ? titulos[i + 1].desde : limpio.length;
      resultado[t.nivel].push(...partirEnNotas(recortar(t.hasta, fin)));
    });
  }
  return normalizarPiramide(resultado);
}
