// ============================================================================
// Mensajes del equipo de la tienda: ventas del local, llegadas,
// ajustes y consultas de inventario.
//
// La IA solo TRADUCE el mensaje a una orden. El código revisa que el perfume y
// el tamaño existan, arma el resumen con los datos reales y no guarda nada
// hasta que la persona responde que sí.
// ============================================================================

import { randomUUID } from "node:crypto";
import { precioDe, variantesOfrecidas, type Perfume, type Variante } from "../../../src/lib/catalogo.js";
import { formatearCOP } from "../../../src/lib/precio.js";
import { fechaHora, rango, type Periodo } from "./horario.js";
import type { Linea, Movimiento, Mundo, Propuesta, TipoMovimiento } from "./tipos.js";

/** Un "sí" de ayer no debe guardar nada: la propuesta vence a las 2 horas. */
const VENCE_MS = 2 * 60 * 60 * 1000;

interface Orden {
  accion: "registrar" | "confirmar" | "cancelar" | "consultar" | "agotados" | "resumen" | "deshacer" | "corregir_precio" | "preguntar" | "ayuda" | "ignorar";
  lineas: { tipo: TipoMovimiento; perfumeId: number; formato: string; cantidad: number; precio: number }[];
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
    medioPago: { type: "string" },
    periodo: { type: "string", enum: ["hoy", "ayer", "semana", "mes"] },
    precio: { type: "integer" },
    pregunta: { type: "string" },
    inventarioCompleto: { type: "boolean" },
  },
  required: ["accion", "lineas", "medioPago", "periodo", "precio", "pregunta", "inventarioCompleto"],
  additionalProperties: false,
};

const AYUDA = `Escríbeme como hablas normalmente, por ejemplo:
• "vendí un Asad y dos 9pm de 100, Nequi"
• "llegaron 3 Yara"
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
- Si nombra un perfume que no está en el catálogo, pregunta cuál quiso decir. Nunca lo cambies por otro.
- "precio" de cada línea: lo que cobraron por UNIDAD, en pesos completos. Casi siempre lo escriben sin los miles: "a 170", "en 170", "170 mil" y "170k" son 170000. Nunca dejes por fuera un precio que sí dijeron: "vendí un Asad y 2 Hawas a 220" es precio 220000 en los Hawas y 0 en el Asad. Si no lo dijo, pon 0 y NO preguntes por el precio: el sistema usa el de la página.
- Si dio un solo total por varios perfumes ("todo en 200"), usa "preguntar" y pide a cuánto quedó cada uno. Si es un total por varias unidades del mismo perfume ("2 Hawas en 400"), pon el valor de cada una (200000).
- "medioPago": Nequi, Bre-B, Efectivo, u otro que diga. Si no lo dijo, "".
- Si hay un registro pendiente y el mensaje lo cambia ("eran dos", "fue a 170", "también un Asad"), usa "registrar" y devuelve la lista COMPLETA ya corregida. Eso no es "corregir_precio".
- "inventarioCompleto": true solo si manda el conteo de TODO lo que hay en la tienda ("inventario de perfumes…", "esto es todo lo que hay"), aunque sea al responder una duda sobre esa lista. Registra solo lo que venga en la lista; el sistema pregunta por lo que falte. En los demás casos, false.
- Si tu último mensaje preguntó cuáles ya no tiene, los que nombre como vendidos o agotados son ajuste con cantidad 0. Si dice que todos, son todos los de esa lista. Si dice que sí los tiene, usa "ignorar".
- Campos que no apliquen: lineas [], medioPago "", periodo "hoy", precio 0, pregunta "".

Ahora: ${fechaHora(ahora)}.
Registro pendiente: ${propuesta ? JSON.stringify({ medioPago: propuesta.medio, lineas: propuesta.lineas }) : "ninguno"}

Catálogo (perfumeId | nombre | formato = tamaño, precio, stock):
${catalogo}`;
}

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

function textoPropuesta(p: Propuesta, perfumes: Perfume[]): string {
  // El stock se va llevando en orden, por si el mismo tamaño aparece en dos líneas.
  const stock = new Map<string, number>();
  const notas: string[] = [];
  const lineas = p.lineas.map((l) => {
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
  const ventas = p.lineas.filter((l) => l.tipo === "venta");
  const total = ventas.reduce((s, l) => s + l.precio * l.cantidad, 0);
  return [
    "Anoto esto:",
    ...lineas,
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
      return [
        "Listo, guardado. La página ya quedó actualizada.",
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
        lineas.push({ ...l, nombre, precio: l.tipo === "venta" ? (l.precio > 0 ? l.precio : precioDe(v.info)) : 0 });
      }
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
