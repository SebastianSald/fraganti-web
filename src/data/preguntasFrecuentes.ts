/**
 * Preguntas frecuentes de la tienda.
 *
 * Se muestran en la página (sección "Preguntas frecuentes") y son las mismas
 * que van en los datos estructurados de index.html y en
 * public/perfumeria-caucasia.html. Si cambias un dato aquí (horario,
 * dirección, medios de pago), cámbialo también en esos dos archivos para que
 * Google, Maps y las IA lean siempre lo mismo.
 */
export interface PreguntaFrecuente {
  pregunta: string;
  respuesta: string;
}

export const PREGUNTAS_FRECUENTES: PreguntaFrecuente[] = [
  {
    pregunta: "¿Dónde queda Fraganti en Caucasia?",
    respuesta:
      "En la Calle 11 # 14B-4, barrio Pueblo Nuevo, Caucasia, Antioquia. Puedes venir a oler los perfumes con calma antes de comprar.",
  },
  {
    pregunta: "¿Qué horario tiene la tienda?",
    respuesta: "Lunes a sábado de 9:00 a.m. a 7:00 p.m. Los domingos está cerrada.",
  },
  {
    pregunta: "¿Los perfumes son originales?",
    respuesta:
      "Sí. Vendemos perfumes árabes y de diseñador originales y sellados. Los decants se sacan del mismo frasco original.",
  },
  {
    pregunta: "¿Qué perfumes árabes venden?",
    respuesta:
      "Los árabes son nuestro fuerte: Lattafa (Yara, Art of Universe, Her y His Confession), Armaf (Club de Nuit, Odyssey), Arabiyat Prestige, Afnan, Rasasi, Al Haramain y Orientica, entre otros. También perfumes de diseñador como Versace, Dolce & Gabbana, Issey Miyake y Moschino. El catálogo cambia según disponibilidad.",
  },
  {
    pregunta: "¿Qué es un decant?",
    respuesta:
      "Es una porción de 5, 10 o 15 ml sacada del frasco original sellado. Sirve para probar un perfume unos días, o como regalo, antes de comprar el frasco completo.",
  },
  {
    pregunta: "¿Hacen envíos fuera de Caucasia?",
    respuesta:
      "Sí. Enviamos a toda Colombia en 24 a 48 horas, incluidos los municipios del Bajo Cauca, y hacemos domicilios en Medellín.",
  },
  {
    pregunta: "¿Cómo puedo pagar?",
    respuesta: "Por Nequi, por llave Bre-B o coordinando el pago por WhatsApp.",
  },
  {
    pregunta: "¿Me ayudan a elegir un perfume?",
    respuesta:
      "Sí. En la tienda o por WhatsApp al +57 324 269 5225 te asesoramos según lo que te gusta, la ocasión o la persona a la que le vas a regalar.",
  },
];
