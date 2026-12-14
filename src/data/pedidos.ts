import { supabase, supabaseConfigured } from "../lib/supabaseClient";

export type EstadoPedido = "pendiente" | "pago_reportado" | "confirmado" | "enviado" | "cancelado";

export const ESTADO_LABELS: Record<EstadoPedido, string> = {
  pendiente: "Pendiente",
  pago_reportado: "Pago reportado",
  confirmado: "Pago confirmado",
  enviado: "Enviado",
  cancelado: "Cancelado",
};

export interface ItemPedido {
  nombre: string;
  label: string;
  cantidad: number;
  precioUnitario: number;
}

export interface Pedido {
  id: number;
  referencia: string;
  items: ItemPedido[];
  subtotal: number;
  descuento: number;
  total: number;
  metodo: "whatsapp" | "transferencia";
  metodoPagoNombre?: string; // "Nequi", "Llave Bre-B", etc. — solo si metodo="transferencia"
  cuponCodigo?: string;
  estado: EstadoPedido;
  creadoEn: string;
}

function filaAPedido(row: any): Pedido {
  return {
    id: row.id,
    referencia: row.referencia,
    items: row.items || [],
    subtotal: Number(row.subtotal) || 0,
    descuento: Number(row.descuento) || 0,
    total: Number(row.total) || 0,
    metodo: row.metodo,
    metodoPagoNombre: row.metodo_pago_nombre || undefined,
    cuponCodigo: row.cupon_codigo || undefined,
    estado: row.estado || "pendiente",
    creadoEn: row.created_at,
  };
}

/** Lo único que el navegador manda al registrar un pedido: qué, qué tamaño y cuántos. */
export interface ItemPedidoNuevo {
  perfumeId: number;
  formato: string; // "completo:<id>", "decant5" o "decant10"
  cantidad: number;
}

/**
 * Guarda el pedido en Supabase cuando el cliente hace clic en el botón de checkout.
 * Usa la función crear_pedido del servidor, que recalcula precios, cupón y total
 * con los datos reales del catálogo: lo que diga el navegador sobre precios se
 * ignora, así que el total que ves en /admin es confiable.
 * Se llama "en segundo plano": si falla NO debe romper el flujo de WhatsApp.
 */
export async function crearPedido(p: {
  referencia: string;
  items: ItemPedidoNuevo[];
  metodo: "whatsapp" | "transferencia";
  cuponCodigo?: string;
}): Promise<void> {
  if (!supabaseConfigured || !supabase) {
    console.error("[Pedidos] Supabase no está configurado — el pedido no se guardó como respaldo.");
    return;
  }
  const { error } = await supabase.rpc("crear_pedido", {
    p_referencia: p.referencia,
    p_items: p.items,
    p_metodo: p.metodo,
    p_cupon: p.cuponCodigo || null,
  });
  if (error) {
    // Silencioso para el cliente a propósito (no debe romper el checkout).
    console.error("[Pedidos] No se pudo guardar el pedido de respaldo:", error.message);
  }
}

/** Para el panel de admin: todos los pedidos, más recientes primero. */
export async function loadPedidos(): Promise<Pedido[]> {
  if (!supabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.from("pedidos").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map(filaAPedido);
}

export async function actualizarEstadoPedido(id: number, estado: EstadoPedido): Promise<void> {
  if (!supabaseConfigured || !supabase) throw new Error("Supabase no está configurado todavía.");
  const { error } = await supabase.from("pedidos").update({ estado }).eq("id", id);
  if (error) throw new Error(error.message);
}
