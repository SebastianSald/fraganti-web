// ============================================================================
// Conexión con WhatsApp a través de Kapso (https://docs.kapso.ai), que usa el
// mismo formato de la API oficial de Meta. Para cambiar de proveedor basta con
// cambiar WHATSAPP_API_URL y, si hace falta, la firma del webhook.
// ============================================================================

import { createHmac, timingSafeEqual } from "node:crypto";
import type { Evento, WhatsApp } from "./tipos.js";

/** Firma de Kapso: HMAC-SHA256 en hexadecimal del cuerpo tal como llegó. */
export function firmaValida(cuerpo: string, firma: string | null, secreto: string): boolean {
  const esperada = createHmac("sha256", secreto).update(cuerpo, "utf8").digest();
  const recibida = Buffer.from((firma ?? "").trim().replace(/^sha256=/, ""), "hex");
  return recibida.length === esperada.length && timingSafeEqual(recibida, esperada);
}

const digitos = (t: unknown) => String(t ?? "").replace(/\D/g, "");

function aEvento(msg: any, autor: Evento["autor"], contacto: string, nombre: string): Evento | null {
  if (!msg?.id || !contacto) return null;
  const tipo = String(msg.type ?? "text");
  const texto = msg.text?.body ?? msg.button?.text ?? msg.interactive?.button_reply?.title ?? msg.interactive?.list_reply?.title
    ?? msg[tipo]?.caption ?? msg.kapso?.transcript?.text ?? "";
  // Los botones se leen como un texto normal.
  return { id: msg.id, contacto, nombre, autor, tipo: tipo === "button" || tipo === "interactive" ? "text" : tipo, texto: String(texto).trim(), hora: Number(msg.timestamp) || 0 };
}

/**
 * Convierte el aviso de WhatsApp en eventos. Acepta los dos formatos de Kapso:
 * el propio ({message, conversation}, solo o en lote) y el original de Meta.
 * Ignora otros números, estados de entrega, historial y lo que envió el propio agente.
 */
export function leerEventos(cuerpo: any, numeroId: string): Evento[] {
  const eventos: (Evento | null)[] = [];

  for (const d of Array.isArray(cuerpo?.data) ? cuerpo.data : cuerpo?.message ? [cuerpo] : []) {
    const msg = d?.message;
    const conv = d?.conversation ?? {};
    if (String(d?.phone_number_id ?? conv.phone_number_id ?? "") !== numeroId) continue;
    const { direction, origin } = msg?.kapso ?? {};
    const telefono = digitos(conv.phone_number);
    const nombre = String(conv.contact_name ?? conv.kapso?.contact_name ?? "");
    if (direction === "inbound" && origin !== "history_sync") {
      eventos.push(aEvento(msg, "contacto", digitos(msg.from) || telefono || msg.from_user_id || "", nombre));
    } else if (direction === "outbound" && origin === "business_app") {
      eventos.push(aEvento(msg, "persona", digitos(msg.to) || telefono || msg.to_user_id || conv.business_scoped_user_id || "", ""));
    }
  }

  for (const cambio of (cuerpo?.entry ?? []).flatMap((x: any) => x?.changes ?? [])) {
    const v = cambio?.value;
    if (String(v?.metadata?.phone_number_id ?? "") !== numeroId) continue;
    if (cambio.field === "messages") {
      for (const msg of v.messages ?? []) {
        eventos.push(aEvento(msg, "contacto", digitos(msg.from) || msg.from_user_id || "", String(v.contacts?.[0]?.profile?.name ?? "")));
      }
    } else if (cambio.field === "smb_message_echoes") {
      for (const msg of v.message_echoes ?? []) eventos.push(aEvento(msg, "persona", digitos(msg.to) || msg.to_user_id || "", ""));
    }
  }
  return eventos.filter((e): e is Evento => e !== null);
}

export function crearWhatsApp(cfg: { url: string; llave: string; numeroId: string; plantillaAviso?: string }): WhatsApp {
  async function enviar(cuerpo: Record<string, unknown>): Promise<string> {
    const res = await fetch(`${cfg.url}/${cfg.numeroId}/messages`, {
      method: "POST",
      headers: { "X-API-Key": cfg.llave, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...cuerpo }),
      signal: AbortSignal.timeout(15000),
    });
    const datos: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`WhatsApp respondió ${res.status}: ${JSON.stringify(datos?.error ?? datos).slice(0, 300)}`);
    return String(datos?.messages?.[0]?.id ?? "");
  }
  // Quien oculta su número se identifica con un id tipo "CO.1234", que va en "recipient".
  const para = (contacto: string) => (/^\d+$/.test(contacto) ? { to: contacto } : { recipient: contacto });
  const texto = (contacto: string, body: string) => enviar({ ...para(contacto), type: "text", text: { body: body.slice(0, 4000) } });

  return {
    texto,
    imagen: (contacto, link, caption) => enviar({ ...para(contacto), type: "image", image: { link, caption } }),
    async aviso(contacto, cuerpo) {
      if (!cfg.plantillaAviso) return void (await texto(contacto, cuerpo));
      // La plantilla llega siempre; un texto normal solo si esa persona escribió en las últimas 24 horas.
      await enviar({
        ...para(contacto), type: "template",
        template: {
          name: cfg.plantillaAviso, language: { code: "es" },
          components: [{ type: "body", parameters: [{ type: "text", text: cuerpo.replace(/\s+/g, " ").slice(0, 900) }] }],
        },
      });
    },
    async escribiendo(idMensaje) {
      await enviar({ status: "read", message_id: idMensaje, typing_indicator: { type: "text" } });
    },
  };
}
