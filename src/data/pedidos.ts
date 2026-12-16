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
  /** Cliente registrado que hizo el pedido (si tenía sesión abierta). */
  cliente?: { nombre: string; email: string };
  puntosUsados: number;
  descuentoPuntos: number;
  puntosGanados: number;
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
    cliente: row.clientes ? { nombre: row.clientes.nombre, email: row.clientes.email } : undefined,
    puntosUsados: Number(row.puntos_usados) || 0,
    descuentoPuntos: Number(row.descuento_puntos) || 0,
    puntosGanados: Number(row.puntos_ganados) || 0,
  };
}

/** Lo único que el navegador manda al registrar un pedido: qué, qué tamaño y cuántos. */
export interface ItemPedidoNuevo {
  perfumeId: number;
  formato: string; // "completo:<id>", "decant5", "decant10" o "decant15"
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
  /** Puntos que el cliente quiere usar. El servidor valida el saldo real. */
  puntos?: number;
}): Promise<RespuestaPedido | null> {
  if (!supabaseConfigured || !supabase) {
    console.error("[Pedidos] Supabase no está configurado — el pedido no se guardó como respaldo.");
    return null;
  }
  const { data, error } = await supabase.rpc("crear_pedido", {
    p_referencia: p.referencia,
    p_items: p.items,
    p_metodo: p.metodo,
    p_cupon: p.cuponCodigo || null,
    p_puntos: p.puntos || 0,
  });
  if (error) {
    // Silencioso para el cliente a propósito (no debe romper el checkout).
    console.error("[Pedidos] No se pudo guardar el pedido de respaldo:", error.message);
    return null;
  }
  return data as RespuestaPedido;
}

/** Lo que devuelve crear_pedido: los valores que calculó el servidor. */
export interface RespuestaPedido {
  referencia: string;
  duplicado?: boolean;
  subtotal?: number;
  descuento?: number;
  puntos_usados?: number;
  descuento_puntos?: number;
  total?: number;
}

/** Para el panel de admin: todos los pedidos, más recientes primero. */
export async function loadPedidos(): Promise<Pedido[]> {
  if (!supabaseConfigured || !supabase) return [];
  const { data, error } = await supabase.from("pedidos").select("*, clientes(nombre, email)").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []).map(filaAPedido);
}

export async function actualizarEstadoPedido(id: number, estado: EstadoPedido): Promise<void> {
  if (!supabaseConfigured || !supabase) throw new Error("Supabase no está configurado todavía.");
  const { error } = await supabase.from("pedidos").update({ estado }).eq("id", id);
  if (error) throw new Error(error.message);
}
