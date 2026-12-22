// Modelo de lenguaje por Vercel AI Gateway, igual que el asesor de la página.

import { generateText, jsonSchema, Output } from "ai";
import type { IA } from "./tipos.js";

/** Si el primero está saturado o falla, contesta el siguiente. El plan gratis limita cada modelo por aparte. */
const MODELOS = ["google/gemini-2.5-flash", "google/gemini-3.1-flash-lite", "google/gemini-2.5-flash-lite"];

export function crearIA(preferido?: string): IA {
  const modelos = [...new Set([...(preferido ? [preferido] : []), ...MODELOS])];
  return {
    async generar<T>(sistema: string, mensajes: { role: "user" | "assistant"; content: string }[], esquema: Record<string, unknown>) {
      let ultimo: unknown;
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
      throw ultimo;
    },
  };
}
