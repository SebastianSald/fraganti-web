/**
 * Política de tratamiento de datos personales (Ley 1581 de 2012 y Decreto 1377 de 2013).
 * Es un BORRADOR para que lo revises: confirma el nombre legal del responsable,
 * el NIT o cédula y un correo de contacto antes de publicarlo.
 */
export const POLITICA_DATOS = {
  responsable: "Fraganti",
  identificacion: "", // NIT o cédula del responsable, ej. "NIT 900.000.000-0"
  direccion: "Cl. 11 # 14B-4, Barrio Pueblo Nuevo, Caucasia, Antioquia",
  whatsapp: "+57 324 269 5225",
  correo: "", // correo para solicitudes de datos, ej. "datos@fraganti.co"
  actualizada: "13 de diciembre de 2026",
};

export const POLITICA_SECCIONES: { titulo: string; texto: string }[] = [
  {
    titulo: "Quién trata tus datos",
    texto:
      `${POLITICA_DATOS.responsable}${POLITICA_DATOS.identificacion ? ` (${POLITICA_DATOS.identificacion})` : ""}, ` +
      `${POLITICA_DATOS.direccion}. Contacto: WhatsApp ${POLITICA_DATOS.whatsapp}` +
      `${POLITICA_DATOS.correo ? ` o ${POLITICA_DATOS.correo}` : ""}.`,
  },
  {
    titulo: "Qué datos pedimos",
    texto:
      "Nombre, correo y contraseña (obligatorios). Celular, ciudad y fecha de cumpleaños (opcionales). " +
      "También guardamos tus pedidos y tus puntos. No pedimos datos sensibles ni datos de tarjetas.",
  },
  {
    titulo: "Para qué los usamos",
    texto:
      "Para manejar tu cuenta, tus pedidos y tus puntos, y para contactarte sobre una compra. " +
      "Solo si lo autorizas aparte, para enviarte por correo ofertas, lanzamientos y descuentos de Fraganti. " +
      "No vendemos ni cedemos tus datos. Los guardamos en proveedores de tecnología (base de datos y envío de correos) " +
      "que pueden estar fuera de Colombia y que solo los usan para prestarnos ese servicio.",
  },
  {
    titulo: "Tus derechos",
    texto:
      "Puedes conocer, actualizar y corregir tus datos, pedir prueba de tu autorización, retirar el permiso de correos " +
      "y pedir que borremos tus datos. Casi todo lo haces tú mismo desde «Mi cuenta», incluido borrar la cuenta. " +
      "Para lo demás, escríbenos y te respondemos en máximo 10 días hábiles (consultas) o 15 días hábiles (reclamos). " +
      "Si no quedas conforme, puedes acudir a la Superintendencia de Industria y Comercio.",
  },
  {
    titulo: "Cuánto tiempo",
    texto:
      "Mientras tengas tu cuenta. Si la borras, eliminamos tu perfil y tus puntos; los pedidos quedan sin tu nombre " +
      "solo por obligaciones contables.",
  },
];
