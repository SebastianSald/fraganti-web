// ============================================================================
// Perfumes conocidos que (todavía) NO están en el catálogo.
//
// Sirve para el buscador: si un cliente busca "Black Opium" o "1 Million" y no
// lo tenemos, en vez de "no se encontraron perfumes" le mostramos los nuestros
// con notas parecidas ("No tenemos Black Opium, pero estos se le parecen").
//
// Las pirámides se copiaron de la página de cada perfume en Fragrantica
// (link en `fuente`), traducidas al español con los mismos nombres de notas
// que usa src/data/notas.ts. No inventes notas: si agregas uno, copia su
// pirámide de una fuente y pon el link.
//
// No hace falta agregar los perfumes que ya aparecen como "Inspirado en" en el
// catálogo (Creed Aventus, Dior Sauvage, Invictus...): esos ya los encuentra
// el buscador directamente.
// ============================================================================

import type { FragranceNotes } from "../lib/catalogo.js";

export interface PerfumeConocido {
  /** Nombre como lo escribe la gente, con la marca. */
  nombre: string;
  /** Otras formas de buscarlo (sin la marca, abreviaturas, en español...). */
  alias: string[];
  notas: FragranceNotes;
  fuente: string;
}

export const PERFUMES_CONOCIDOS: PerfumeConocido[] = [
  {
    nombre: "Paco Rabanne 1 Million",
    alias: ["1 Million", "One Million", "Un millon", "Rabanne One Million"],
    notas: {
      salida: ["Mandarina", "Toronja", "Menta"],
      corazon: ["Canela", "Notas especiadas", "Rosa"],
      fondo: ["Ámbar", "Cuero", "Notas amaderadas", "Pachulí"],
    },
    fuente: "https://www.fragrantica.com/perfume/Paco-Rabanne/1-Million-3747.html",
  },
  {
    nombre: "Jean Paul Gaultier Le Male",
    alias: ["Le Male", "JPG Le Male", "Gaultier Le Male"],
    notas: {
      salida: ["Lavanda", "Menta", "Cardamomo", "Bergamota", "Artemisa"],
      corazon: ["Canela", "Flor de azahar", "Alcaravea"],
      fondo: ["Vainilla", "Haba tonka", "Ámbar", "Sándalo", "Cedro"],
    },
    fuente: "https://www.fragrantica.com/perfume/Jean-Paul-Gaultier/Le-Male-430.html",
  },
  {
    nombre: "Jean Paul Gaultier Ultra Male",
    alias: ["Ultra Male", "JPG Ultra Male"],
    notas: {
      salida: ["Pera", "Lavanda", "Menta", "Bergamota", "Limón"],
      corazon: ["Canela", "Salvia esclarea", "Alcaravea"],
      fondo: ["Vainilla", "Ámbar", "Pachulí", "Cedro"],
    },
    fuente: "https://www.fragrantica.com/perfume/Jean-Paul-Gaultier/Ultra-Male-30947.html",
  },
  {
    nombre: "Carolina Herrera 212 VIP Men",
    alias: ["212 VIP", "212 VIP Men", "212 Men", "212"],
    notas: {
      salida: ["Maracuyá", "Lima", "Pimienta", "Jengibre"],
      corazon: ["Vodka", "Ginebra", "Menta", "Notas especiadas"],
      fondo: ["Ámbar", "Cuero", "Notas amaderadas"],
    },
    fuente: "https://www.fragrantica.com/perfume/Carolina-Herrera/212-VIP-Men-12865.html",
  },
  {
    nombre: "Carolina Herrera Good Girl",
    alias: ["Good Girl", "Good Girl Carolina Herrera"],
    notas: {
      salida: ["Almendra", "Café", "Bergamota", "Limón"],
      corazon: ["Nardos", "Jazmín", "Flor de azahar", "Rosa", "Iris"],
      fondo: ["Haba tonka", "Cacao", "Vainilla", "Praliné", "Sándalo", "Almizcle", "Ámbar", "Cachemira", "Pachulí", "Canela", "Cedro"],
    },
    fuente: "https://www.fragrantica.com/perfume/Carolina-Herrera/Good-Girl-39681.html",
  },
  {
    nombre: "Giorgio Armani Acqua di Giò",
    alias: ["Acqua di Gio", "Aqua di Gio", "Acqua di Gio Armani", "ADG"],
    notas: {
      salida: ["Lima", "Limón", "Bergamota", "Jazmín", "Naranja", "Mandarina", "Neroli"],
      corazon: ["Notas acuáticas", "Calone", "Romero", "Durazno", "Fresia", "Jacinto", "Violeta", "Cilantro", "Rosa", "Nuez moscada"],
      fondo: ["Almizcle", "Cedro", "Musgo de roble", "Pachulí", "Ámbar"],
    },
    fuente: "https://www.fragrantica.com/perfume/Giorgio-Armani/Acqua-di-Gio-410.html",
  },
  {
    nombre: "Valentino Uomo Born in Roma",
    alias: ["Born in Roma", "Valentino Born in Roma", "Valentino Uomo"],
    notas: {
      salida: ["Notas minerales", "Hojas de violeta", "Sal"],
      corazon: ["Salvia", "Jengibre"],
      fondo: ["Notas amaderadas", "Vetiver"],
    },
    fuente: "https://www.fragrantica.com/perfume/Valentino/Valentino-Uomo-Born-in-Roma-55963.html",
  },
  {
    nombre: "Yves Saint Laurent Y Eau de Parfum",
    alias: ["YSL Y", "Y EDP", "Y de YSL", "Saint Laurent Y"],
    notas: {
      salida: ["Manzana", "Jengibre", "Bergamota"],
      corazon: ["Salvia", "Enebro", "Geranio"],
      fondo: ["Amberwood", "Haba tonka", "Cedro", "Vetiver", "Incienso"],
    },
    fuente: "https://www.fragrantica.com/perfume/Yves-Saint-Laurent/Y-Eau-de-Parfum-50757.html",
  },
  {
    nombre: "Yves Saint Laurent Black Opium",
    alias: ["Black Opium", "YSL Black Opium"],
    notas: {
      salida: ["Pera", "Pimienta rosa", "Flor de azahar"],
      corazon: ["Café", "Jazmín", "Almendra", "Regaliz"],
      fondo: ["Vainilla", "Pachulí", "Cachemira", "Cedro"],
    },
    fuente: "https://www.fragrantica.com/perfume/Yves-Saint-Laurent/Black-Opium-25324.html",
  },
  {
    nombre: "Yves Saint Laurent Libre",
    alias: ["Libre", "YSL Libre"],
    notas: {
      salida: ["Lavanda", "Mandarina", "Grosellas negras", "Petitgrain"],
      corazon: ["Flor de azahar", "Jazmín", "Lavanda"],
      fondo: ["Vainilla", "Almizcle", "Cedro", "Ámbar gris"],
    },
    fuente: "https://www.fragrantica.com/perfume/Yves-Saint-Laurent/Libre-56077.html",
  },
  {
    nombre: "Lancôme La Vie Est Belle",
    alias: ["La Vie Est Belle", "La vida es bella", "Lancome La Vie Est Belle"],
    notas: {
      salida: ["Grosellas negras", "Pera"],
      corazon: ["Iris", "Jazmín", "Flor de azahar"],
      fondo: ["Praliné", "Vainilla", "Pachulí", "Haba tonka"],
    },
    fuente: "https://www.fragrantica.com/perfume/Lancome/La-Vie-Est-Belle-14982.html",
  },
  {
    nombre: "Ariana Grande Cloud",
    alias: ["Cloud", "Ariana Cloud"],
    notas: {
      salida: ["Lavanda", "Pera", "Bergamota"],
      corazon: ["Crema batida", "Coco", "Praliné", "Orquídea de vainilla"],
      fondo: ["Almizcle", "Notas amaderadas"],
    },
    fuente: "https://www.fragrantica.com/perfume/Ariana-Grande/Cloud-50384.html",
  },
  {
    nombre: "Maison Francis Kurkdjian Baccarat Rouge 540",
    alias: ["Baccarat Rouge", "Baccarat Rouge 540", "Baccarat", "BR540", "BR 540"],
    notas: {
      salida: ["Azafrán", "Jazmín"],
      corazon: ["Amberwood", "Ámbar gris", "Hedione"],
      fondo: ["Resina de abeto", "Cedro", "Azúcar", "Ambroxán", "Musgo de roble"],
    },
    fuente: "https://www.fragrantica.com/perfume/Maison-Francis-Kurkdjian/Baccarat-Rouge-540-33519.html",
  },
  {
    nombre: "Tom Ford Tobacco Vanille",
    alias: ["Tobacco Vanille", "Tobacco Vanilla", "Tom Ford Tobacco"],
    notas: {
      salida: ["Tabaco", "Notas especiadas"],
      corazon: ["Vainilla", "Cacao", "Haba tonka", "Flor de tabaco"],
      fondo: ["Frutas secas", "Notas amaderadas"],
    },
    fuente: "https://www.fragrantica.com/perfume/Tom-Ford/Tobacco-Vanille-1825.html",
  },
  {
    nombre: "Tom Ford Lost Cherry",
    alias: ["Lost Cherry", "Tom Ford Cherry"],
    notas: {
      salida: ["Almendra", "Cereza negra", "Licor de cereza"],
      corazon: ["Cereza", "Ciruela", "Rosa", "Jazmín"],
      fondo: ["Vainilla", "Haba tonka", "Canela", "Bálsamo de Perú", "Sándalo", "Benjuí", "Clavo de olor", "Cedro", "Pachulí", "Vetiver"],
    },
    fuente: "https://www.fragrantica.com/perfume/Tom-Ford/Lost-Cherry-51411.html",
  },
  {
    nombre: "Versace Pour Homme Dylan Blue",
    alias: ["Dylan Blue", "Versace Dylan Blue"],
    notas: {
      salida: ["Bergamota", "Notas acuáticas", "Toronja", "Hoja de higuera"],
      corazon: ["Ambroxán", "Pimienta", "Pachulí", "Hojas de violeta", "Papiro"],
      fondo: ["Incienso", "Almizcle", "Haba tonka", "Azafrán"],
    },
    fuente: "https://www.fragrantica.com/perfume/Versace/Versace-Pour-Homme-Dylan-Blue-40031.html",
  },
  {
    nombre: "Chanel Coco Mademoiselle",
    alias: ["Coco Mademoiselle", "Coco Chanel", "Mademoiselle"],
    notas: {
      salida: ["Naranja", "Mandarina", "Bergamota", "Flor de azahar"],
      corazon: ["Rosa", "Jazmín", "Mimosa", "Ylang-ylang"],
      fondo: ["Pachulí", "Almizcle", "Vainilla", "Vetiver", "Haba tonka", "Opopónaco"],
    },
    fuente: "https://www.fragrantica.com/perfume/Chanel/Coco-Mademoiselle-611.html",
  },
  {
    nombre: "Hugo Boss Bottled",
    alias: ["Boss Bottled", "Hugo Boss", "Boss"],
    notas: {
      salida: ["Manzana", "Ciruela", "Bergamota", "Limón", "Musgo de roble", "Geranio"],
      corazon: ["Canela", "Caoba", "Clavel"],
      fondo: ["Vainilla", "Sándalo", "Cedro", "Vetiver", "Olivo"],
    },
    fuente: "https://www.fragrantica.com/perfume/Hugo-Boss/Boss-Bottled-383.html",
  },
  {
    nombre: "Le Labo Santal 33",
    alias: ["Santal 33", "Santal"],
    // Fragrantica no lo divide en niveles: todas las notas van juntas.
    notas: {
      salida: [],
      corazon: ["Sándalo", "Cuero", "Papiro", "Cedro", "Cardamomo", "Violeta", "Iris", "Ámbar"],
      fondo: [],
    },
    fuente: "https://www.fragrantica.com/perfume/Le-Labo/Santal-33-12201.html",
  },
  {
    nombre: "Kayali Vanilla 28",
    alias: ["Vanilla 28", "Kayali Vanilla", "Kayali"],
    notas: {
      salida: ["Orquídea de vainilla", "Jazmín"],
      corazon: ["Azúcar", "Haba tonka"],
      fondo: ["Ámbar", "Amberwood", "Almizcle", "Pachulí"],
    },
    fuente: "https://www.fragrantica.com/perfume/Kayali-Fragrances/Vanilla-28-52616.html",
  },
  {
    nombre: "Montblanc Explorer",
    alias: ["Explorer", "Mont Blanc Explorer"],
    notas: {
      salida: ["Bergamota", "Pimienta rosa", "Salvia esclarea"],
      corazon: ["Vetiver", "Cuero"],
      fondo: ["Ambroxán", "Akigalawood", "Pachulí", "Cacao"],
    },
    fuente: "https://www.fragrantica.com/perfume/Montblanc/Explorer-52002.html",
  },
];
