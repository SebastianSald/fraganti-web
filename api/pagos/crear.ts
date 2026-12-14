// ============================================================================
// POST /api/pagos/crear — PREPARADO, todavía NO cobra.
//
// Cuando tengas el NIT y abras la cuenta en la pasarela (Wompi, Mercado Pago,
// ePayco...), este es el único lugar donde se conecta. El flujo seguro es:
//   1. Registrar el pedido con la función crear_pedido de Supabase (ya existe,
//      ver supabase/temporada.sql): ella recalcula precios, ofertas de
//      temporada, cupón y puntos con el catálogo real. El navegador solo manda
//      { referencia, items: [{ perfumeId, formato, cantidad }], cupon, puntos }.
//   2. Pedirle a la pasarela un link/sesión de pago por el TOTAL que devolvió
//      crear_pedido (nunca uno que venga del navegador), firmado con la llave
//      secreta de la pasarela (variable de entorno, nunca en el código).
//   3. Devolver al navegador solo la URL de pago.
// La confirmación del pago NO llega por aquí sino por api/pagos/webhook.ts.
// Detalle paso a paso en docs/PAGOS.md.
// ============================================================================

import { env, json } from "../_lib/servidor.js";

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return json({ error: "Usa POST." }, 405, { Allow: "POST" });

    // Mientras no exista la pasarela, la ruta responde claro y no hace nada.
    const pasarela = env("PASARELA_PAGO"); // ej. "wompi"
    if (!pasarela) {
      return json(
        { error: "El pago en línea todavía no está activo. Usa WhatsApp o transferencia.", activo: false },
        503,
      );
    }

    // TODO(pasarela): pasos 1 a 3 de arriba, según la documentación de la pasarela elegida.
    return json({ error: `La pasarela "${pasarela}" aún no está conectada en el código.`, activo: false }, 501);
  },
};
