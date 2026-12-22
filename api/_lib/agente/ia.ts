// Modelo de lenguaje por Vercel AI Gateway, igual que el asesor de la página.

import { generateText, jsonSchema, Output } from "ai";
import type { IA } from "./tipos.js";

// Gemini 2.5 Flash Lite no va aquí: en las pruebas confundió precios de perfumes parecidos.
const MODELOS = ["google/gemini-2.5-flash", "google/gemini-3.1-flash-lite"];

/** El límite del plan gratis es por minuto. En WhatsApp, medio minuto de espera pasa por natural. */
const ESPERA_SATURADO_MS = 32000;

export function crearIA(preferido?: string): IA {
  const modelos = [...new Set([...(preferido ? [preferido] : []), ...MODELOS])];
  return {
    async generar<T>(sistema: string, mensajes: { role: "user" | "assistant"; content: string }[], esquema: Record<string, unknown>) {
      let ultimo: unknown;
      for (const vuelta of [1, 2]) {
        if (vuelta === 2) await new Promise((r) => setTimeout(r, ESPERA_SATURADO_MS));
        for (const modelo of modelos) {
          try {
            const { output } = await generateText({
              model: modelo,
              instructions: sistema,
              messages: mensajes,
              output: Output.object({ schema: jsonSchema<T>(esquema as any) }),
              maxOutputTokens: 4000,
              maxRetries: 0,
              abortSignal: AbortSignal.timeout(25000),
              providerOptions: { gateway: { tags: ["agente-whatsapp"] } },
            });
            return output as T;
          } catch (err) {
            ultimo = err;
            console.warn(`[whatsapp] ${modelo} no respondió:`, err instanceof Error ? err.message.slice(0, 200) : err);
          }
        }
      }
      throw ultimo;
    },
  };
}
