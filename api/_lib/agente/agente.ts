// ============================================================================
// Reparte cada mensaje de WhatsApp: equipo → inventario, cliente → conversación.
//
//   recibir()  guarda el mensaje (rápido, antes de contestarle 200 a WhatsApp).
//   atender()  piensa y responde (después, en segundo plano).
// ============================================================================

import { atenderCliente, textoTraspaso } from "./clientes.js";
import { atenderEquipo } from "./equipo.js";
import { tiendaAbierta } from "./horario.js";
import type { Evento, Mundo } from "./tipos.js";

/** El agente solo se calla cuando alguien de la tienda contesta, y vuelve una hora después de su último mensaje. */
const PAUSA_PERSONA_MS = 60 * 60 * 1000;
/** Mientras nadie llega al chat no se repite el aviso al equipo antes de esto (salvo pedidos y comprobantes). */
const ENTRE_AVISOS_MS = 10 * 60 * 1000;
/** Un cliente que vuelve a escribir después de este silencio cuenta como conversación nueva y se avisa otra vez. */
const CONVERSACION_NUEVA_MS = 30 * 60 * 1000;
/** Si la "persona" contestó en menos de esto, fue el mensaje automático de la app. */
const AUTOMATICO_S = 3;
/** Respuestas del agente a un cliente en 24 horas antes de dejarlo solo en manos del equipo. */
const TOPE_DIARIO = 40;

const NOMBRE_TIPO: Record<string, string> = {
  image: "una imagen", video: "un video", document: "un documento", audio: "un audio", location: "una ubicación", contacts: "un contacto",
};
/** No esperan respuesta. */
const SIN_RESPUESTA = new Set(["reaction", "sticker", "system", "unsupported", "revoke", "edit"]);

/** La bienvenida o la ausencia de la app, aunque llegue tarde o antes que el mensaje del cliente. */
export function esAutomatico(texto: string): boolean {
  return /gracias por (escribir|comunicar|contactar)/i.test(texto) && (/fraganti/i.test(texto) || texto.length > 80);
}

const pausa = (m: Mundo) => new Date(m.ahora().getTime() + PAUSA_PERSONA_MS).toISOString();

/** Guarda el mensaje. Devuelve true si hay que atenderlo con atender(). */
export async function recibir(m: Mundo, e: Evento): Promise<boolean> {
  const { db, ajustes } = m;
  const esEquipo = ajustes.equipo.includes(e.contacto);

  if (e.autor === "persona") {
    const previo = (await db.historial(e.contacto, 1))[0];
    const inmediato = previo?.autor === "contacto" && Math.abs(e.hora - Date.parse(previo.creado_en) / 1000) <= AUTOMATICO_S;
    // No se guarda: si quedara como último mensaje del chat, el agente creería que ya alguien contestó.
    if (inmediato || esAutomatico(e.texto)) return false;
    const nuevo = await db.guardarMensaje(e.id, e.contacto, "persona", e.texto || `(envió ${NOMBRE_TIPO[e.tipo] ?? "un archivo"})`);
    if (nuevo && !esEquipo) await db.actualizarChat(e.contacto, { persona_hasta: pausa(m) });
    return false;
  }

  if (SIN_RESPUESTA.has(e.tipo)) return false;
  const adjunto = e.tipo !== "text" && NOMBRE_TIPO[e.tipo] ? `(envió ${NOMBRE_TIPO[e.tipo]})` : "";
  const texto = e.tipo === "audio" && e.texto ? e.texto : [adjunto, e.texto].filter(Boolean).join(" ");
  if (!texto) return false;
  if (!(await db.guardarMensaje(e.id, e.contacto, "contacto", texto.slice(0, 2000), e.nombre))) return false;
  return true;
}

/** ¿El agente contesta los chats de clientes en este momento? */
function atiendeClientes(m: Mundo, contacto: string): boolean {
  const { clientes, pruebas } = m.ajustes;
  if (pruebas.includes(contacto)) return true;
  return clientes === "siempre" || (clientes === "fuera_de_horario" && !tiendaAbierta(m.ahora()));
}

const quienEs = (e: Evento) => `${e.nombre || "Un cliente"}${/^\d+$/.test(e.contacto) ? ` (+${e.contacto})` : ""}`;

async function mandarAviso(m: Mundo, texto: string): Promise<void> {
  for (const n of m.ajustes.avisos) {
    try {
      await m.wa.aviso(n, texto);
    } catch (err) {
      console.error("[whatsapp] No se pudo avisar al equipo:", err);
    }
  }
}

/** Le cuenta al equipo que alguien escribió: una vez por conversación, no por cada mensaje. */
async function avisarQueEscribieron(m: Mundo, e: Evento): Promise<void> {
  const historial = await m.db.historial(e.contacto, 30);
  const i = historial.findIndex((x) => x.id === e.id);
  if (i < 0) return;
  const desde = Date.parse(historial[i].creado_en) - CONVERSACION_NUEVA_MS;
  if (historial.slice(0, i).some((x) => x.autor !== "agente" && Date.parse(x.creado_en) > desde)) return;
  await mandarAviso(m, `${quienEs(e)} le escribió a Fraganti: "${historial[i].texto.slice(0, 200)}"`);
}

/** Avisa al equipo que hace falta una persona. El agente sigue contestando hasta que alguien entre al chat. Devuelve si avisó. */
async function avisarEquipo(m: Mundo, e: Evento, motivo: string, urgente = false): Promise<boolean> {
  const antes = (await m.db.chat(e.contacto)).avisado_en;
  if (!urgente && antes && m.ahora().getTime() - Date.parse(antes) < ENTRE_AVISOS_MS) return false;
  await m.db.actualizarChat(e.contacto, { avisado_en: m.ahora().toISOString() });
  const ultimo = (await m.db.historial(e.contacto, 10)).filter((x) => x.autor === "contacto").at(-1)?.texto ?? "";
  await mandarAviso(m, `${quienEs(e)} necesita una persona: ${motivo}. Último mensaje: "${ultimo.slice(0, 200)}"`);
  return true;
}

export async function atender(m: Mundo, e: Evento): Promise<void> {
  const { db, wa, ajustes } = m;
  const esEquipo = ajustes.equipo.includes(e.contacto);
  if (!esEquipo && ajustes.ignorados.includes(e.contacto)) return;
  // Aunque el agente esté apagado o ya haya una persona en el chat.
  if (!esEquipo) await avisarQueEscribieron(m, e).catch((err) => console.error("[whatsapp] Falló el aviso de mensaje nuevo:", err));
  if (!esEquipo && !atiendeClientes(m, e.contacto)) return;

  /** ¿Sigue siendo el último mensaje del chat? Si llegó otro, ese se encarga de contestar todo junto. */
  const vigente = async () => (await db.historial(e.contacto, 1))[0]?.id === e.id;
  const atiendePersona = async () => {
    const c = await db.chat(e.contacto);
    return c.ignorar || (!!c.persona_hasta && Date.parse(c.persona_hasta) > m.ahora().getTime());
  };
  const decir = async (texto: string) => {
    const id = await wa.texto(e.contacto, texto);
    await db.guardarMensaje(id, e.contacto, "agente", texto);
  };

  if (!esEquipo && (await atiendePersona())) return;
  // La gente escribe en varios mensajes seguidos: se espera un momento a que termine.
  await m.esperar(esEquipo ? ajustes.esperaEquipoMs : ajustes.esperaClienteMs);
  if (!(await vigente())) return;

  if (esEquipo) {
    try {
      if (e.tipo === "audio" && !e.texto) return await decir("No pude escuchar el audio. ¿Me lo escribes?");
      const r = await atenderEquipo(m, e.contacto);
      if (r) await decir(r);
    } catch (err) {
      console.error("[whatsapp] Falló un mensaje del equipo:", err);
      await decir("Tuve un problema y no estoy seguro de que haya quedado guardado. Pregúntame cuántos quedan antes de repetirlo.");
    }
    return;
  }

  try {
    await wa.escribiendo(e.id).catch(() => {});
    const adjunto = e.tipo !== "text" && !(e.tipo === "audio" && e.texto);
    const deHoy = (await db.historial(e.contacto, 100)).filter(
      (x) => x.autor === "agente" && Date.parse(x.creado_en) > m.ahora().getTime() - 24 * 60 * 60 * 1000,
    ).length;
    const r = adjunto
      ? { textos: [textoTraspaso(m.ahora())], foto: null, aviso: `envió ${NOMBRE_TIPO[e.tipo] ?? "un archivo"} (puede ser un comprobante)`, urgente: true }
      : deHoy >= TOPE_DIARIO
        ? { textos: [], foto: null, aviso: "la conversación se hizo muy larga y el agente dejó de contestar", urgente: false }
        : await atenderCliente(m, e.contacto);

    // Mientras pensaba, pudo llegar otro mensaje o contestar una persona.
    if (!(await vigente()) || (await atiendePersona())) return;
    if (r.foto) {
      const id = await wa.imagen(e.contacto, r.foto.url, r.foto.pie);
      await db.guardarMensaje(id, e.contacto, "agente", `(foto de ${r.foto.pie})`);
    }
    for (const t of r.textos) await decir(t);
    if (r.aviso) await avisarEquipo(m, e, r.aviso, r.urgente);
  } catch (err) {
    // Un cliente nunca se queda sin que alguien se entere.
    console.error("[whatsapp] Falló un mensaje de cliente:", err);
    if (await avisarEquipo(m, e, "el agente tuvo un problema técnico y no le contestó")) await decir(textoTraspaso(m.ahora())).catch(() => {});
  }
}
