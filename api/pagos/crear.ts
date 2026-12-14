// ============================================================================
// POST /api/pagos/crear — PREPARADO, todavía NO cobra.
//
// Cuando tengas el NIT y abras la cuenta en la pasarela (Wompi, Mercado Pago,
// ePayco...), este es el único lugar donde se conecta. El flujo seguro es:
//   1. Recalcular el pedido en el servidor (calcularPedido) — ya funciona.
//   2. Guardar el pedido en Supabase con estado "pendiente" y su referencia
//      única, usando SUPABASE_SERVICE_ROLE_KEY (solo servidor).
//   3. Pedirle a la pasarela un link/sesión de pago por ESE total, firmado con
//      la llave secreta de la pasarela (variable de entorno, nunca en el código).
//   4. Devolver al navegador solo la URL de pago.
// La confirmación del pago NO llega por aquí sino por api/pagos/webhook.ts.
// Detalle paso a paso en docs/PAGOS.md.
// ============================================================================

import { calcularPedido, type LineaSolicitada } from "../../src/lib/pedido.js";
import { buscarCupon, cargarCatalogo, env, json } from "../_lib/servidor.js";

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

    let cuerpo: any;
    try {
      cuerpo = await request.json();
    } catch {
      return json({ error: "El cuerpo debe ser JSON." }, 400);
    }
    const solicitadas: LineaSolicitada[] = (Array.isArray(cuerpo?.items) ? cuerpo.items : []).map((i: any) => ({
      perfumeId: Number(i?.perfumeId),
      formato: String(i?.formato ?? ""),
      cantidad: Number(i?.cantidad),
    }));

    const origen = new URL(request.url).origin;
    const [catalogo, cupon] = await Promise.all([
      cargarCatalogo(origen),
      typeof cuerpo?.cupon === "string" ? buscarCupon(cuerpo.cupon).catch(() => null) : Promise.resolve(null),
    ]);
    const pedido = calcularPedido(solicitadas, catalogo, cupon);
    if (!pedido.valido) return json({ error: "Revisa tu carrito.", problemas: pedido.problemas }, 409);

    // TODO(pasarela): pasos 2 a 4 de arriba, según la documentación de la pasarela elegida.
    return json({ error: `La pasarela "${pasarela}" aún no está conectada en el código.`, activo: false }, 501);
  },
};
