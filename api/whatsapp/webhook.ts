// ============================================================================
// POST /api/whatsapp/webhook — recibe los mensajes del WhatsApp de Fraganti.
//
// Mientras falte alguna variable de entorno responde 503 y no hace nada. El
// agente de clientes además viene APAGADO: se enciende con AGENTE_CLIENTES.
// Configuración completa en docs/AGENTE-WHATSAPP.md.
// ============================================================================

import { waitUntil } from "@vercel/functions";
import { atender, recibir } from "../_lib/agente/agente.js";
import { crearDb } from "../_lib/agente/db.js";
import { crearIA } from "../_lib/agente/ia.js";
import type { Ajustes, Mundo } from "../_lib/agente/tipos.js";
import { crearWhatsApp, firmaValida, leerEventos } from "../_lib/agente/whatsapp.js";
import { env, json } from "../_lib/servidor.js";

/** "300 123 4567, +57 310..." → ["573001234567", "57310..."] */
function celulares(texto: string | undefined): string[] {
  return (texto ?? "").split(/[,;\n]/).map((t) => t.replace(/\D/g, "")).filter(Boolean)
    .map((n) => (n.length === 10 && n.startsWith("3") ? `57${n}` : n));
}

function leerAjustes(): Ajustes {
  const modo = env("AGENTE_CLIENTES");
  return {
    equipo: celulares(env("WHATSAPP_EQUIPO")),
    avisos: celulares(env("WHATSAPP_AVISOS")),
    ignorados: celulares(env("WHATSAPP_IGNORADOS")),
    pruebas: celulares(env("WHATSAPP_PRUEBAS")),
    clientes: modo === "siempre" || modo === "fuera_de_horario" ? modo : "apagado",
    datosPago: (env("WHATSAPP_DATOS_PAGO") ?? "").replace(/\\n/g, "\n"),
    esperaClienteMs: 7000,
    esperaEquipoMs: 2500,
  };
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return json({ error: "Usa POST." }, 405, { Allow: "POST" });
    const secreto = env("WHATSAPP_WEBHOOK_SECRETO");
    const llave = env("KAPSO_API_KEY");
    const numeroId = env("WHATSAPP_NUMERO_ID");
    const urlDb = env("SUPABASE_URL") ?? env("VITE_SUPABASE_URL");
    const llaveDb = env("SUPABASE_SERVICE_ROLE_KEY");
    if (!secreto || !llave || !numeroId || !urlDb || !llaveDb) return json({ error: "Agente de WhatsApp sin configurar." }, 503);

    const cuerpo = await request.text();
    if (!firmaValida(cuerpo, request.headers.get("x-webhook-signature"), secreto)) return json({ error: "Firma inválida." }, 401);
    let eventos;
    try {
      eventos = leerEventos(JSON.parse(cuerpo), numeroId);
    } catch {
      return json({ error: "Cuerpo inválido." }, 400);
    }

    // Sin números ni textos: solo para saber qué llega si algo no se reconoce.
    console.log(`[whatsapp] ${request.headers.get("x-webhook-event") ?? "aviso"}: ${eventos.length} mensaje(s) por atender`);

    const mundo: Mundo = {
      db: crearDb(urlDb.replace(/\/+$/, ""), llaveDb),
      ia: crearIA(env("AGENTE_MODELO")),
      wa: crearWhatsApp({
        url: env("WHATSAPP_API_URL") ?? "https://api.kapso.ai/meta/whatsapp/v24.0",
        llave, numeroId, plantillaAviso: env("WHATSAPP_PLANTILLA_AVISO"),
      }),
      ajustes: leerAjustes(),
      ahora: () => new Date(),
      esperar: (ms) => new Promise((r) => setTimeout(r, ms)),
    };

    // Primero se guardan (si Supabase falla, Kapso reintenta); se contesta en segundo plano.
    for (const e of eventos) {
      if (await recibir(mundo, e)) {
        waitUntil(atender(mundo, e).catch((err) => console.error("[whatsapp] Error sin manejar:", err)));
      }
    }
    return json({ ok: true });
  },
};
