// Datos del agente en Supabase, con la llave secreta del servidor. Las tablas y
// funciones están en supabase/migrations/20261222000000_agente_whatsapp.sql.

import { filaASupaPerfume } from "../../../src/lib/catalogo.js";
import type { BaseDatos, Chat, MensajeGuardado, Movimiento } from "./tipos.js";

const q = encodeURIComponent;

export function crearDb(url: string, llave: string): BaseDatos {
  async function pedir<T>(ruta: string, method = "GET", cuerpo?: unknown): Promise<T> {
    const res = await fetch(`${url}/rest/v1/${ruta}`, {
      method,
      headers: { apikey: llave, ...(llave.startsWith("sb_") ? {} : { Authorization: `Bearer ${llave}` }), "Content-Type": "application/json", Prefer: "return=representation" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Supabase respondió ${res.status} en ${ruta.split("?")[0]}: ${(await res.text()).slice(0, 300)}`);
    return (await res.json()) as T;
  }
  const VIGENTES = "movimientos_inventario?anulado_en=is.null&tipo=eq.venta";

  return {
    guardarMensaje: (id, contacto, autor, texto, nombre = "") =>
      pedir<boolean>("rpc/wa_guardar_mensaje", "POST", { p_id: id, p_contacto: contacto, p_autor: autor, p_texto: texto, p_nombre: nombre }),
    async chat(contacto) {
      const filas = await pedir<Chat[]>(`wa_chats?contacto=eq.${q(contacto)}`);
      return filas[0] ?? { contacto, nombre: "", persona_hasta: null, avisado_en: null, ignorar: false, propuesta: null };
    },
    async actualizarChat(contacto, cambios) {
      await pedir(`wa_chats?contacto=eq.${q(contacto)}`, "PATCH", cambios);
    },
    async historial(contacto, cuantos) {
      return (await pedir<MensajeGuardado[]>(`wa_mensajes?contacto=eq.${q(contacto)}&select=id,autor,texto,creado_en&order=orden.desc&limit=${cuantos}`)).reverse();
    },
    // Siempre fresco: aquí el stock tiene que ser el de este momento.
    catalogo: async () => (await pedir<any[]>("perfumes?select=*&order=id.asc")).map(filaASupaPerfume),
    registrar: (p, por) =>
      pedir("rpc/inv_registrar", "POST", { p_lote: p.lote, p_por: por, p_medio: p.medio, p_lineas: p.lineas }),
    deshacer: (por) => pedir("rpc/inv_deshacer", "POST", { p_por: por }),
    async corregirPrecio(por, precio) {
      const [ultima] = await pedir<{ lote: string }[]>(`${VIGENTES}&registrado_por=eq.${q(por)}&select=lote&order=id.desc&limit=1`);
      if (!ultima) return null;
      const lote = await pedir<{ id: number }[]>(`${VIGENTES}&lote=eq.${ultima.lote}&select=id`);
      if (lote.length !== 1) return null;
      return (await pedir<Movimiento[]>(`movimientos_inventario?id=eq.${lote[0].id}`, "PATCH", { precio_unitario: precio }))[0] ?? null;
    },
    ventas: (desde, hasta) =>
      pedir(`${VIGENTES}&creado_en=gte.${q(desde.toISOString())}&creado_en=lt.${q(hasta.toISOString())}&select=tipo,nombre,cantidad,precio_unitario,medio_pago,creado_en&order=id.asc`),
  };
}
