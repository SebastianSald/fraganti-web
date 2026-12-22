// Modelo de lenguaje por Vercel AI Gateway, igual que el asesor de la página.

import { generateText, jsonSchema, Output } from "ai";
import type { IA } from "./tipos.js";

export function crearIA(modelo: string): IA {
  return {
    async generar<T>(sistema: string, mensajes: { role: "user" | "assistant"; content: string }[], esquema: Record<string, unknown>) {
      const { output } = await generateText({
        model: modelo,
        instructions: sistema,
        messages: mensajes,
        output: Output.object({ schema: jsonSchema<T>(esquema as any) }),
        maxOutputTokens: 4000,
        maxRetries: 2,
        abortSignal: AbortSignal.timeout(45000),
        providerOptions: { gateway: { tags: ["agente-whatsapp"] } },
      });
      return output as T;
    },
  };
}
