// ============================================================================
// POST /api/pagos/webhook — PREPARADO, todavía NO procesa pagos.
//
// La pasarela llama a esta URL cuando un pago se aprueba o se rechaza. Es la
// ÚNICA fuente de verdad para marcar un pedido como pagado (nunca la página de
// "gracias" del navegador, que el cliente podría abrir sin pagar).
//
// Al activarla, en este orden:
//   1. Verificar la FIRMA del evento con el secreto de la pasarela
//      (PASARELA_SECRETO_EVENTOS). Si no coincide → 401 y no se toca nada.
//   2. Buscar el pedido por su referencia y comprobar que el MONTO y la
//      moneda del evento son exactamente los del pedido.
//   3. Si ya estaba pagado, responder 200 sin repetir nada (la pasarela puede
//      reenviar el mismo evento varias veces).
//   4. Marcar el pedido como "confirmado" y descontar el stock en UNA sola
//      operación en la base de datos (función confirmar_pago_pedido del
//      archivo supabase/migrations/…_preparar_pagos.sql).
// Detalle en docs/PAGOS.md.
// ============================================================================

import { env, json } from "../_lib/servidor.js";

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return json({ error: "Usa POST." }, 405, { Allow: "POST" });
    if (!env("PASARELA_PAGO") || !env("PASARELA_SECRETO_EVENTOS")) {
      return json({ error: "Pagos en línea no activos." }, 503);
    }
    // TODO(pasarela): pasos 1 a 4 de arriba.
    return json({ error: "Webhook aún no implementado." }, 501);
  },
};
