// ============================================================================
// Mensajes del equipo de la tienda: ventas del local, llegadas,
// ajustes y consultas de inventario.
//
// La IA solo TRADUCE el mensaje a una orden. El código revisa que el perfume y
// el tamaño existan (o los propone como nuevos, cada uno en su sección), arma el resumen con los datos reales y no guarda nada
// hasta que la persona responde que sí.
// ============================================================================

import { randomUUID } from "node:crypto";
import { FORMATO_LABELS, GENEROS_CATALOGO, generarIdTamano, precioDe, variantesOfrecidas, type FormatoDecantKey, type Perfume, type Variante } from "../../../src/lib/catalogo.js";
import { formatearCOP, parsePrecioCOP } from "../../../src/lib/precio.js";
import { SITIO } from "../negocio.js";
import { fechaHora, rango, type Periodo } from "./horario.js";
import type { Linea, Movimiento, Mundo, Propuesta, TipoMovimiento } from "./tipos.js";

/** Un "sí" de ayer no debe guardar nada: la propuesta vence a las 2 horas. */
const VENCE_MS = 2 * 60 * 60 * 1000;

interface Orden {
  accion: "registrar" | "confirmar" | "cancelar" | "consultar" | "agotados" | "resumen" | "deshacer" | "corregir_precio" | "preguntar" | "ayuda" | "ignorar";
  lineas: { tipo: TipoMovimiento; perfumeId: number; formato: string; cantidad: number; precio: number }[];
  nuevos?: { perfumeId: number; nombre: string; presentacion: "frasco" | "decant"; ml: number; cantidad: number; precio: number; genero: string }[];
  medioPago: string;
  periodo: Periodo;
  precio: number;
  pregunta: string;
  inventarioCompleto: boolean;
}

const ESQUEMA = {
  type: "object",
  properties: {
    accion: { type: "string", enum: ["registrar", "confirmar", "cancelar", "consultar", "agotados", "resumen", "deshacer", "corregir_precio", "preguntar", "ayuda", "ignorar"] },
    lineas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          tipo: { type: "string", enum: ["venta", "entrada", "ajuste"] },
          perfumeId: { type: "integer" },
          formato: { type: "string" },
          cantidad: { type: "integer" },
          precio: { type: "integer" },
        },
        required: ["tipo", "perfumeId", "formato", "cantidad", "precio"],
        additionalProperties: false,
      },
    },
    nuevos: {
      type: "array",
      items: {
        type: "object",
        properties: {
          perfumeId: { type: "integer" },
          nombre: { type: "string" },
          presentacion: { type: "string", enum: ["frasco", "decant"] },
          ml: { type: "integer" },
          cantidad: { type: "integer" },
          precio: { type: "integer" },
          genero: { type: "string", enum: ["", "Masculino", "Femenino", "Unisex"] },
        },
        required: ["perfumeId", "nombre", "presentacion", "ml", "cantidad", "precio", "genero"],
        additionalProperties: false,
      },
    },
    medioPago: { type: "string" },
    periodo: { type: "string", enum: ["hoy", "ayer", "semana", "mes"] },
    precio: { type: "integer" },
    pregunta: { type: "string" },
    inventarioCompleto: { type: "boolean" },
  },
  required: ["accion", "lineas", "nuevos", "medioPago", "periodo", "precio", "pregunta", "inventarioCompleto"],
  additionalProperties: false,
};

const AYUDA = `Escríbeme como hablas normalmente, por ejemplo:
• "vendí un Asad y dos 9pm de 100, Nequi"
• "llegaron 3 Yara"
• "agrega Lattafa Eclaire de 100 ml, 2 unidades a 210"
• "agrega decant de Asad de 5 ml a 25 y de 10 ml a 42"
• "se acabó el decant de Nautica"
• "¿cuántos Hawas quedan?"
• "¿cuánto vendimos hoy?"
• "deshacer"`;

function instrucciones(perfumes: Perfume[], propuesta: Propuesta | null, ahora: Date): string {
  const catalogo = perfumes.map((p) => {
    const formatos = variantesOfrecidas(p).map((v) => `${v.id} = ${v.label}, ${v.info.precio}, stock ${v.info.stock}`);
    return `${p.id} | ${p.name.trim()} | ${formatos.join("; ") || "sin tamaños"}`;
  }).join("\n");
  return `Traduces mensajes de WhatsApp del equipo de Fraganti, una perfumería de Caucasia (Colombia), a una orden de inventario. Escriben rápido, con errores y abreviaturas. No conversas: solo llenas los campos.

Acciones:
- "registrar": ventas ("vendí", "se vendió", "se fue"), llegadas ("llegaron", "entraron"; tipo "entrada") o ajustes ("se acabó" = ajuste con cantidad 0; "quedan 2" dicho como dato = ajuste con cantidad 2). Una línea por perfume y tamaño.
- "confirmar" o "cancelar": acepta o rechaza el registro pendiente.
- "consultar": pregunta por el stock o el precio de uno o varios perfumes. Pon una línea por perfume, con formato "".
- "agotados": pregunta qué está agotado.
- "resumen": pregunta cuánto o qué se vendió. Usa "periodo".
- "deshacer": quiere anular lo último que YA quedó guardado.
- "corregir_precio": corrige el precio de la última venta YA guardada. Pon el valor en "precio".
- "preguntar": falta un dato para registrar o consultar. Escribe en "pregunta" una sola pregunta corta y amable, nombrando las opciones.
- "ayuda": saluda o pregunta qué puedes hacer.
- "ignorar": conversación personal o algo que no es de la tienda.

Reglas:
- Usa solo los perfumeId y formatos del catálogo, copiados tal cual.
- Si el nombre puede ser de varios perfumes (por ejemplo "Yara" con Yara y Yara Elixir), usa el que se llama exactamente así; si ninguno coincide exacto, pregunta cuál.
- Si el perfume tiene varios tamaños de FRASCO y no dijo cuál, pregunta. Si tiene un solo frasco y no mencionó decant, es el frasco.
- Si vendió, ajustó o pregunta por un perfume que no está en el catálogo, pregunta cuál quiso decir. Nunca lo cambies por otro.
- "nuevos": cuando LLEGA o pide AGREGAR algo que el catálogo no tiene. Usa accion "registrar" y pon ahí una línea por presentación, no en "lineas". Hay tres casos:
  1. Perfume que no está en el catálogo: perfumeId 0 y el nombre completo bien escrito, sin tamaño ni la palabra decant.
  2. Decant de un perfume del catálogo que no tiene ese decant en su lista: su perfumeId, presentacion "decant". Nunca lo sumes al frasco.
  3. Frasco de un tamaño que ese perfume no tiene en su lista: su perfumeId, presentacion "frasco".
  Si la presentación ya está en el catálogo, aunque tenga stock 0, no es nueva: es una "entrada" normal en "lineas".
- En "nuevos": presentacion es "decant" solo si lo dice o si son 5 o 10 ml; si no, "frasco". Copia ml, cantidad y precio de venta solo si los dijo; lo que no dijo va en 0 y NO lo preguntes, el sistema pregunta. "genero" solo si lo dijo; si no, "".
- "precio" de cada línea: lo que cobraron por UNIDAD, en pesos completos. Casi siempre lo escriben sin los miles: "a 170", "en 170", "170 mil" y "170k" son 170000. Nunca dejes por fuera un precio que sí dijeron: "vendí un Asad y 2 Hawas a 220" es precio 220000 en los Hawas y 0 en el Asad. Si no lo dijo, pon 0 y NO preguntes por el precio: el sistema usa el de la página.
- Si dio un solo total por varios perfumes ("todo en 200"), usa "preguntar" y pide a cuánto quedó cada uno. Si es un total por varias unidades del mismo perfume ("2 Hawas en 400"), pon el valor de cada una (200000).
- "medioPago": Nequi, Bre-B, Efectivo, u otro que diga. Si no lo dijo, "".
- Si hay un registro pendiente y el mensaje lo cambia ("eran dos", "fue a 170", "también un Asad"), usa "registrar" y devuelve la lista COMPLETA ya corregida. Eso no es "corregir_precio".
- "inventarioCompleto": true solo si manda el conteo de TODO lo que hay en la tienda ("inventario de perfumes…", "esto es todo lo que hay"), aunque sea al responder una duda sobre esa lista. Registra solo lo que venga en la lista; el sistema pregunta por lo que falte. En los demás casos, false.
- Si tu último mensaje preguntó cuáles ya no tiene, los que nombre como vendidos o agotados son ajuste con cantidad 0. Si dice que todos, son todos los de esa lista. Si dice que sí los tiene, usa "ignorar".
- Campos que no apliquen: lineas [], nuevos [], medioPago "", periodo "hoy", precio 0, pregunta "".

Ahora: ${fechaHora(ahora)}.
Registro pendiente: ${propuesta ? JSON.stringify({ medioPago: propuesta.medio, lineas: propuesta.lineas.filter((l) => !l.nuevo), nuevos: propuesta.lineas.filter((l) => l.nuevo).map((l) => ({ perfumeId: l.perfumeId ?? 0, nombre: l.nuevo!.nombre, presentacion: esDecant(l.formato) ? "decant" : "frasco", ml: l.nuevo!.ml, cantidad: l.cantidad, precio: parsePrecioCOP(l.nuevo!.precio), genero: l.nuevo!.genero })) }) : "ninguno"}

Catálogo (perfumeId | nombre | formato = tamaño, precio, stock):
${catalogo}`;
}

const esDecant = (formato: string) => formato === "decant5" || formato === "decant10";

const limpio = (t: string) =>
  t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

const SI = /^(si|sii+|s|sip|dale|listo|ok|okay|okey|correcto|confirmo|confirmado|guarda|guardalo|guardala|de una|asi es|si senor|si senora|si guardalo|si por favor|si gracias)$/;
const NO = /^(no|nop|cancelar|cancela|cancelalo|no gracias|no lo guardes|dejalo|olvidalo)$/;

/** Un "sí" o "no" a secas no necesita IA. */
export function respuestaDirecta(texto: string): "confirmar" | "cancelar" | null {
  const t = limpio(texto);
  return SI.test(t) || texto.trim() === "👍" ? "confirmar" : NO.test(t) ? "cancelar" : null;
}

const VERBO: Record<TipoMovimiento, string> = { venta: "Venta", entrada: "Llegada", ajuste: "Ajuste" };

const buscar = (perfumes: Perfume[], l: Pick<Linea, "perfumeId" | "formato">): Variante | null => {
  const p = perfumes.find((x) => x.id === l.perfumeId);
  return p ? variantesOfrecidas(p).find((v) => v.id === l.formato) ?? null : null;
};

/** true si todas las palabras de un nombre están en el otro ("Asad" y "Lattafa Asad"). */
function parecidos(a: string, b: string): boolean {
  const [x, y] = [limpio(a).split(" "), limpio(b).split(" ")].sort((p, q) => p.length - q.length);
  return x.every((w) => y.includes(w));
}

/**
 * Convierte lo que la IA marcó como nuevo en líneas de llegada. El código decide
 * la sección: un decant siempre va a decant5/decant10 y un frasco a los tamaños
 * completos. Si falta un dato devuelve la pregunta.
 */
function lineasNuevas(nuevos: NonNullable<Orden["nuevos"]>, perfumes: Perfume[]): Linea[] | string {
  const lineas: Linea[] = [];
  for (const n of nuevos) {
    const escrito = n.nombre.replace(/\s+/g, " ").trim().slice(0, 120);
    const p = n.perfumeId > 0 ? perfumes.find((x) => x.id === n.perfumeId) : perfumes.find((x) => limpio(x.name) === limpio(escrito));
    if (n.perfumeId > 0 && !p) return "No estoy seguro de haber entendido. ¿Me repites el perfume, el tamaño y cuántos?";
    const nombre = p ? p.name.trim() : escrito;
    if (!limpio(nombre)) return "¿Cómo se llama el perfume que quieres agregar?";
    const decant = n.presentacion === "decant";
    if (decant && n.ml !== 5 && n.ml !== 10) {
      return n.ml > 0 ? `En la página los decants son de 5 o 10 ml. ¿De cuál es el de ${nombre}?` : `¿El decant de ${nombre} es de 5 o de 10 ml?`;
    }
    if (!decant && !(n.ml > 0 && n.ml <= 1000)) return `¿De cuántos ml es el frasco de ${nombre}?`;
    if (!decant && n.ml <= 10) return `¿${nombre} de ${n.ml} ml es un decant o un frasco completo? Los frascos tan pequeños no los puedo agregar por aquí.`;
    // Un decant sin cantidad es 1: ahí el stock solo dice si hay o no hay.
    const cantidad = n.cantidad > 0 ? n.cantidad : decant ? 1 : 0;
    if (!cantidad) return `¿Cuántos frascos de ${nombre} de ${n.ml} ml llegaron?`;
    if (cantidad > 500) return "No estoy seguro de haber entendido. ¿Me repites el perfume, el tamaño y cuántos?";

    const clave = (n.ml === 5 ? "decant5" : "decant10") as FormatoDecantKey;
    const label = decant ? FORMATO_LABELS[clave] : `${n.ml}ml`;
    const ya = p && variantesOfrecidas(p).find((v) => (decant ? v.id === clave : !v.esDecant && v.label === label));
    if (p && ya) {
      lineas.push({ tipo: "entrada", perfumeId: p.id, formato: ya.id, nombre: `${nombre} ${ya.label}`, cantidad, precio: 0 });
      continue;
    }
    const dicho = n.precio > 0 && n.precio < 1000 ? n.precio * 1000 : n.precio;
    if (!(dicho > 0)) return `¿A cuánto se vende ${nombre} ${label}?`;
    lineas.push({
      tipo: "entrada", perfumeId: p?.id ?? null, formato: decant ? clave : `completo:${generarIdTamano()}`, nombre: `${nombre} ${label}`, cantidad, precio: 0,
      nuevo: { nombre, ml: n.ml, precio: formatearCOP(dicho), genero: GENEROS_CATALOGO.find((g) => g.toLowerCase() === n.genero.toLowerCase()) ?? "" },
    });
  }
  return lineas;
}

function textoPropuesta(p: Propuesta, perfumes: Perfume[]): string {
  // El stock se va llevando en orden, por si el mismo tamaño aparece en dos líneas.
  const stock = new Map<string, number>();
  const notas: string[] = [];
  const lineas = p.lineas.filter((l) => !l.nuevo).map((l) => {
    const v = buscar(perfumes, l)!;
    const clave = `${l.perfumeId}/${l.formato}`;
    const antes = stock.get(clave) ?? v.info.stock;
    const soloRegistro = l.tipo === "venta" && v.esDecant;
    const despues = l.tipo === "ajuste" ? l.cantidad : l.tipo === "entrada" ? antes + l.cantidad : soloRegistro ? antes : Math.max(0, antes - l.cantidad);
    stock.set(clave, despues);
    if (l.tipo === "venta" && !soloRegistro && l.cantidad > antes) {
      notas.push(antes > 0 ? `Ojo: de ${l.nombre} la página solo tenía ${antes}.` : `Ojo: ${l.nombre} ya aparecía agotado en la página.`);
    }
    const queda = soloRegistro ? "" : despues === 0 ? " (queda agotado)" : ` (quedarían ${despues})`;
    if (l.tipo === "venta") {
      const lista = precioDe(v.info);
      const rebaja = lista > 0 && lista !== l.precio ? `${l.cantidad > 1 ? `, a ${formatearCOP(l.precio)} cada uno` : ""}; en la página está a ${formatearCOP(lista)}` : "";
      return `• ${l.cantidad} ${l.nombre}, ${formatearCOP(l.precio * l.cantidad)}${rebaja}${queda}`;
    }
    return l.tipo === "entrada" ? `• Llegan ${l.cantidad} ${l.nombre}${queda}` : `• ${l.nombre}: dejar en ${l.cantidad}`;
  });
  // Lo nuevo va agrupado por la sección de la página donde va a salir.
  const nuevas = p.lineas.filter((l) => l.nuevo);
  const seccion = (titulo: string, ls: Linea[]) =>
    ls.length ? [titulo, ...ls.map((l) => `• ${l.nombre}, ${l.nuevo!.precio}, ${l.cantidad} ${l.cantidad === 1 ? "unidad" : "unidades"}`)] : [];
  for (const nombre of new Set(nuevas.filter((l) => l.perfumeId === null).map((l) => l.nuevo!.nombre))) {
    const parecido = perfumes.find((x) => parecidos(x.name, nombre));
    if (parecido) notas.push(`Ojo: ya existe ${parecido.name.trim()}. Si es el mismo que ${nombre}, dímelo y lo corrijo.`);
  }
  const ventas = p.lineas.filter((l) => l.tipo === "venta");
  const total = ventas.reduce((s, l) => s + l.precio * l.cantidad, 0);
  return [
    ...(lineas.length ? ["Anoto esto:", ...lineas] : []),
    ...seccion("Nuevo en Catálogo (frascos completos):", nuevas.filter((l) => !esDecant(l.formato))),
    ...seccion("Nuevo en Decants:", nuevas.filter((l) => esDecant(l.formato))),
    ventas.length ? `Total ${formatearCOP(total)}${p.medio ? `, ${p.medio}` : ""}` : "",
    ...notas,
    "¿Lo guardo?",
  ].filter(Boolean).join("\n");
}

function textoResumen(periodo: Periodo, ventas: Movimiento[]): string {
  const cuando = { hoy: "hoy", ayer: "ayer", semana: "esta semana", mes: "este mes" }[periodo];
  if (!ventas.length) return `No hay ventas registradas ${cuando}.`;
  const suma = (vs: Movimiento[]) => vs.reduce((s, v) => s + v.precio_unitario * v.cantidad, 0);
  const porNombre = new Map<string, number>();
  const porMedio = new Map<string, Movimiento[]>();
  for (const v of ventas) {
    porNombre.set(v.nombre, (porNombre.get(v.nombre) ?? 0) + v.cantidad);
    const medio = v.medio_pago || "Sin medio de pago";
    porMedio.set(medio, [...(porMedio.get(medio) ?? []), v]);
  }
  const top = [...porNombre].sort((a, b) => b[1] - a[1]);
  return [
    `Ventas registradas ${cuando}: ${formatearCOP(suma(ventas))}`,
    ...top.slice(0, 15).map(([n, c]) => `• ${c} ${n}`),
    top.length > 15 ? `y ${top.length - 15} perfumes más` : "",
    [...porMedio].map(([m, vs]) => `${m}: ${formatearCOP(suma(vs))}`).join(" · "),
  ].filter(Boolean).join("\n");
}

/** Atiende un mensaje del equipo. Devuelve el texto a enviar, o "" para no contestar. */
export async function atenderEquipo(m: Mundo, contacto: string): Promise<string> {
  const { db, ia } = m;
  const [chat, historial, perfumes] = await Promise.all([db.chat(contacto), db.historial(contacto, 12), db.catalogo()]);

  // Lo que ha escrito desde la última respuesta del agente cuenta como un solo mensaje.
  let corte = historial.length;
  while (corte > 0 && historial[corte - 1].autor === "contacto") corte--;
  const texto = historial.slice(corte).map((x) => x.texto).join("\n").trim();
  if (!texto) return "";

  const vigente = chat.propuesta && m.ahora().getTime() - Date.parse(chat.propuesta.creada) < VENCE_MS ? chat.propuesta : null;
  const directa = vigente ? respuestaDirecta(texto) : null;
  let orden: Orden;
  try {
    orden = directa
    ? { accion: directa, lineas: [], medioPago: "", periodo: "hoy", precio: 0, pregunta: "", inventarioCompleto: false }
    : await ia.generar<Orden>(
        instrucciones(perfumes, vigente, m.ahora()),
        [...historial.slice(0, corte).map((x) => ({ role: x.autor === "contacto" ? "user" as const : "assistant" as const, content: x.texto })), { role: "user" as const, content: texto }],
        ESQUEMA,
      );
  } catch (err) {
    // Todavía no se ha tocado nada, así que se puede repetir sin riesgo.
    console.error("[whatsapp] La IA no contestó al equipo:", err);
    return "No pude procesarlo ahora y no guardé nada. ¿Me lo repites en un minuto?";
  }

  switch (orden.accion) {
    case "confirmar": {
      if (!vigente) return "No tengo nada pendiente por guardar. Cuéntame otra vez qué se vendió.";
      await db.registrar(vigente, contacto);
      await db.actualizarChat(contacto, { propuesta: null });
      const sinFicha = [...new Set(vigente.lineas.filter((l) => l.nuevo && l.perfumeId === null).map((l) => l.nuevo!.nombre))];
      return [
        "Listo, guardado. La página ya quedó actualizada.",
        ...(sinFicha.length ? [`Falta ponerle foto y notas, y revisar el género, a ${sinFicha.join(", ")}: ${SITIO}/admin`] : []),
        ...(vigente.faltan?.length
          ? ["", "Estos no venían en tu lista y siguen apareciendo disponibles:", ...vigente.faltan.map((n) => `• ${n}`), "¿Cuáles ya no tienes?"]
          : []),
      ].join("\n");
    }
    case "cancelar":
      await db.actualizarChat(contacto, { propuesta: null });
      return vigente ? "Listo, no guardé nada." : "";
    case "registrar": {
      // A veces la IA deja una duda escrita y aun así manda registrar: primero la duda.
      if (orden.pregunta.trim()) return orden.pregunta.trim();
      const lineas: Linea[] = [];
      for (const l of orden.lineas) {
        const v = buscar(perfumes, l);
        const cantidadOk = Number.isInteger(l.cantidad) && l.cantidad <= 500 && (l.tipo === "ajuste" ? l.cantidad >= 0 : l.cantidad > 0);
        if (!v || !cantidadOk) return "No estoy seguro de haber entendido. ¿Me repites el perfume, el tamaño y cuántos?";
        const nombre = `${perfumes.find((p) => p.id === l.perfumeId)!.name.trim()} ${v.label}`;
        lineas.push({ tipo: l.tipo, perfumeId: l.perfumeId, formato: l.formato, cantidad: l.cantidad, nombre, precio: l.tipo === "venta" ? (l.precio > 0 ? l.precio : precioDe(v.info)) : 0 });
      }
      const nuevas = lineasNuevas(orden.nuevos ?? [], perfumes);
      if (typeof nuevas === "string") return nuevas;
      lineas.push(...nuevas);
      if (!lineas.length) return "No estoy seguro de haber entendido. ¿Me repites el perfume, el tamaño y cuántos?";
      const propuesta: Propuesta = { lote: randomUUID(), medio: orden.medioPago.trim().slice(0, 40), lineas, creada: m.ahora().toISOString() };
      if (orden.inventarioCompleto) {
        propuesta.faltan = perfumes.flatMap((p) => variantesOfrecidas(p)
          .filter((v) => !v.esDecant && v.info.stock > 0 && !lineas.some((l) => l.perfumeId === p.id && l.formato === v.id))
          .map((v) => `${p.name.trim()} ${v.label}`));
      }
      await db.actualizarChat(contacto, { propuesta });
      return textoPropuesta(propuesta, perfumes);
    }
    case "consultar": {
      const ids = [...new Set(orden.lineas.map((l) => l.perfumeId))];
      const hallados = ids.flatMap((id) => perfumes.find((p) => p.id === id) ?? []);
      if (!hallados.length) return "Ese no lo encuentro en la página. ¿Cómo se llama exactamente?";
      return hallados.map((p) => {
        const vs = variantesOfrecidas(p).map((v) => {
          const hay = v.info.stock <= 0 ? "agotado" : v.esDecant ? "disponible" : `quedan ${v.info.stock}`;
          return `• ${v.label}: ${hay}${v.info.precio ? `, ${v.info.precio}` : ""}`;
        });
        return [`${p.name.trim()}`, ...vs].join("\n");
      }).join("\n\n");
    }
    case "agotados": {
      const lista = perfumes.flatMap((p) => variantesOfrecidas(p).filter((v) => v.info.stock <= 0).map((v) => `• ${p.name.trim()} ${v.label}`));
      return lista.length ? `Agotados en la página:\n${lista.join("\n")}` : "No hay nada agotado en la página.";
    }
    case "resumen":
      return textoResumen(orden.periodo, await db.ventas(...rango(orden.periodo, m.ahora())));
    case "deshacer": {
      const hechos = await db.deshacer(contacto);
      if (!hechos.length) return "No encontré nada tuyo de las últimas 24 horas para deshacer.";
      return `Deshice esto y el inventario volvió a como estaba:\n${hechos.map((h) => `• ${VERBO[h.tipo]}: ${h.cantidad} ${h.nombre}`).join("\n")}`;
    }
    case "corregir_precio": {
      if (!(orden.precio > 0)) return "¿A cuánto quedó?";
      const v = await db.corregirPrecio(contacto, orden.precio);
      return v
        ? `Listo, ${v.nombre} quedó a ${formatearCOP(orden.precio)} cada uno.`
        : 'La última venta tenía varios perfumes o no la encuentro. Escribe "deshacer" y me la dictas otra vez con el precio.';
    }
    case "preguntar":
      return orden.pregunta.trim() || "¿Me repites el perfume, el tamaño y cuántos?";
    case "ayuda":
      return AYUDA;
    default:
      return "";
  }
}
