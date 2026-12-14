// ============================================================================
// POST /api/cotizar — calcula el total de un pedido EN EL SERVIDOR.
//
// Recibe solo qué quiere comprar el cliente:
//   { "items": [{ "perfumeId": 1, "formato": "decant5", "cantidad": 2 }], "cupon": "BIENVENIDA" }
// y devuelve precios, stock y total leídos del catálogo real. Es la base del
// pago en línea: la pasarela cobrará exactamente este total, nunca uno que
// venga del navegador. Hoy no cambia nada de la tienda; se puede probar ya.
// ============================================================================

import { calcularPedido, MAX_LINEAS_POR_PEDIDO, type LineaSolicitada } from "../src/lib/pedido.js";
import { buscarCupon, cargarCatalogo, json } from "./_lib/servidor.js";

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") return json({ error: "Usa POST." }, 405, { Allow: "POST" });

    let cuerpo: any;
    try {
      cuerpo = await request.json();
    } catch {
      return json({ error: "El cuerpo debe ser JSON." }, 400);
    }

    const items = Array.isArray(cuerpo?.items) ? cuerpo.items : null;
    if (!items || items.length === 0 || items.length > MAX_LINEAS_POR_PEDIDO) {
      return json({ error: "Envía entre 1 y 50 productos en \"items\"." }, 400);
    }
    const solicitadas: LineaSolicitada[] = items.map((i: any) => ({
      perfumeId: Number(i?.perfumeId),
      formato: String(i?.formato ?? ""),
      cantidad: Number(i?.cantidad),
    }));

    try {
      const origen = new URL(request.url).origin;
      const [catalogo, cupon] = await Promise.all([
        cargarCatalogo(origen),
        typeof cuerpo?.cupon === "string" ? buscarCupon(cuerpo.cupon).catch(() => null) : Promise.resolve(null),
      ]);
      const pedido = calcularPedido(solicitadas, catalogo, cupon);
      const cuponInvalido = typeof cuerpo?.cupon === "string" && cuerpo.cupon.trim() !== "" && !pedido.cuponCodigo;
      return json({ ...pedido, moneda: "COP", cuponInvalido });
    } catch (e) {
      console.error("[api/cotizar]", e);
      return json({ error: "No se pudo calcular el pedido. Intenta de nuevo." }, 500);
    }
  },
};
