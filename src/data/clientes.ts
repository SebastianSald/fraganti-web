import { supabase, supabaseConfigured } from "../lib/supabaseClient";

/**
 * Cuentas de clientes y programa de puntos.
 * Las tablas y reglas están en supabase/clientes-puntos.sql. Todo lo que tiene
 * que ver con saldo se decide en el servidor: aquí solo se pide y se muestra.
 */

export interface Cliente {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  ciudad: string | null;
  cumpleanos: string | null; // "AAAA-MM-DD"
  aceptaCorreos: boolean;
  creadoEn: string;
}

export interface AjustesPuntos {
  pesosPorPunto: number; // cada cuántos pesos pagados se gana 1 punto
  valorPunto: number; // cuántos pesos de descuento vale 1 punto
  minimoCanje: number; // puntos mínimos para poder usarlos
  maxPorcentajeCanje: number; // % máximo del pedido que se puede pagar con puntos
  puntosBienvenida: number;
}

export const AJUSTES_POR_DEFECTO: AjustesPuntos = {
  pesosPorPunto: 1000,
  valorPunto: 50,
  minimoCanje: 100,
  maxPorcentajeCanje: 50,
  puntosBienvenida: 0,
};

export type TipoMovimiento = "compra" | "canje" | "devolucion_canje" | "anulacion" | "ajuste" | "bienvenida";

export const TIPO_MOVIMIENTO_LABELS: Record<TipoMovimiento, string> = {
  compra: "Compra",
  canje: "Usados en un pedido",
  devolucion_canje: "Devueltos",
  anulacion: "Pedido anulado",
  ajuste: "Ajuste de la tienda",
  bienvenida: "Bienvenida",
};

export interface MovimientoPuntos {
  id: number;
  puntos: number;
  tipo: TipoMovimiento;
  nota: string | null;
  creadoEn: string;
}

export interface CompraCliente {
  referencia: string;
  total: number;
  estado: string;
  puntosGanados: number;
  puntosUsados: number;
  creadoEn: string;
}

function filaACliente(r: any): Cliente {
  return {
    id: r.id,
    nombre: r.nombre,
    email: r.email,
    telefono: r.telefono,
    ciudad: r.ciudad,
    cumpleanos: r.cumpleanos,
    aceptaCorreos: !!r.acepta_correos,
    creadoEn: r.creado_en,
  };
}

function filaAAjustes(r: any): AjustesPuntos {
  return {
    pesosPorPunto: Number(r.pesos_por_punto) || AJUSTES_POR_DEFECTO.pesosPorPunto,
    valorPunto: Number(r.valor_punto) || AJUSTES_POR_DEFECTO.valorPunto,
    minimoCanje: Number(r.minimo_canje) || AJUSTES_POR_DEFECTO.minimoCanje,
    maxPorcentajeCanje: Number(r.max_porcentaje_canje) || AJUSTES_POR_DEFECTO.maxPorcentajeCanje,
    puntosBienvenida: Number(r.puntos_bienvenida) || 0,
  };
}

function requiereSupabase() {
  if (!supabaseConfigured || !supabase) throw new Error("La tienda no está conectada todavía. Intenta más tarde.");
  return supabase;
}

/** Traduce los errores de Supabase Auth a algo que un cliente entienda. */
export function mensajeErrorAuth(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "El correo o la contraseña no coinciden.";
  if (m.includes("already registered") || m.includes("already been registered")) return "Ya hay una cuenta con ese correo. Entra con tu contraseña.";
  if (m.includes("email not confirmed")) return "Te falta confirmar tu correo. Revisa tu bandeja de entrada (y la de spam).";
  if (m.includes("password") && m.includes("6")) return "La contraseña debe tener al menos 6 caracteres.";
  if (m.includes("rate limit") || m.includes("too many")) return "Demasiados intentos seguidos. Espera un momento y vuelve a intentar.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "El registro está cerrado por ahora. Escríbenos por WhatsApp.";
  if (m.includes("invalid email") || m.includes("unable to validate email")) return "Revisa el correo, parece que tiene un error.";
  return msg;
}

// ---------------------------------------------------------------------------
// Cuenta del cliente
// ---------------------------------------------------------------------------

export interface DatosRegistro {
  nombre: string;
  email: string;
  password: string;
  telefono?: string;
  ciudad?: string;
  cumpleanos?: string;
  aceptaCorreos: boolean;
}

/**
 * Crea la cuenta. El perfil (tabla clientes) lo crea el servidor a partir de
 * estos datos. Devuelve true si la sesión quedó abierta, false si Supabase
 * pide confirmar el correo primero.
 */
export async function registrarCliente(d: DatosRegistro): Promise<boolean> {
  const sb = requiereSupabase();
  const { data, error } = await sb.auth.signUp({
    email: d.email.trim(),
    password: d.password,
    options: {
      emailRedirectTo: window.location.origin,
      data: {
        nombre: d.nombre.trim(),
        telefono: d.telefono?.trim() || null,
        ciudad: d.ciudad?.trim() || null,
        cumpleanos: d.cumpleanos || null,
        acepta_politica: true,
        acepta_correos: d.aceptaCorreos,
      },
    },
  });
  if (error) throw new Error(mensajeErrorAuth(error.message));
  // Supabase no avisa si el correo ya existe (para no revelar quién tiene cuenta):
  // devuelve un usuario sin identidades.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new Error("Ya hay una cuenta con ese correo. Entra con tu contraseña.");
  }
  return !!data.session;
}

export async function iniciarSesionCliente(email: string, password: string): Promise<void> {
  const sb = requiereSupabase();
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(mensajeErrorAuth(error.message));
}

export async function enviarRecuperacion(email: string): Promise<void> {
  const sb = requiereSupabase();
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin });
  if (error) throw new Error(mensajeErrorAuth(error.message));
}

export async function cambiarContrasena(password: string): Promise<void> {
  const sb = requiereSupabase();
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw new Error(mensajeErrorAuth(error.message));
}

export async function cerrarSesionCliente(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

/** Perfil del cliente con sesión, o null si esa cuenta no es de cliente. */
export async function cargarMiPerfil(userId: string): Promise<Cliente | null> {
  const sb = requiereSupabase();
  const { data, error } = await sb.from("clientes").select("*").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? filaACliente(data) : null;
}

export async function actualizarMiPerfil(
  id: string,
  cambios: Partial<Pick<Cliente, "nombre" | "telefono" | "ciudad" | "cumpleanos" | "aceptaCorreos">>
): Promise<void> {
  const sb = requiereSupabase();
  const fila: Record<string, unknown> = {};
  if (cambios.nombre !== undefined) fila.nombre = cambios.nombre.trim();
  if (cambios.telefono !== undefined) fila.telefono = cambios.telefono?.trim() || null;
  if (cambios.ciudad !== undefined) fila.ciudad = cambios.ciudad?.trim() || null;
  if (cambios.cumpleanos !== undefined) fila.cumpleanos = cambios.cumpleanos || null;
  if (cambios.aceptaCorreos !== undefined) fila.acepta_correos = cambios.aceptaCorreos;
  const { error } = await sb.from("clientes").update(fila).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function cargarMiSaldo(): Promise<number> {
  const sb = requiereSupabase();
  const { data, error } = await sb.rpc("mis_puntos");
  if (error) throw new Error(error.message);
  return Number(data) || 0;
}

export async function cargarMisMovimientos(): Promise<MovimientoPuntos[]> {
  const sb = requiereSupabase();
  const { data, error } = await sb
    .from("movimientos_puntos")
    .select("id, puntos, tipo, nota, creado_en")
    .order("creado_en", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data || []).map((r: any) => ({ id: r.id, puntos: r.puntos, tipo: r.tipo, nota: r.nota, creadoEn: r.creado_en }));
}

export async function cargarMisCompras(userId: string): Promise<CompraCliente[]> {
  const sb = requiereSupabase();
  const { data, error } = await sb
    .from("pedidos")
    .select("referencia, total, estado, puntos_ganados, puntos_usados, created_at")
    .eq("cliente_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(error.message);
  return (data || []).map((r: any) => ({
    referencia: r.referencia,
    total: Number(r.total) || 0,
    estado: r.estado,
    puntosGanados: r.puntos_ganados || 0,
    puntosUsados: r.puntos_usados || 0,
    creadoEn: r.created_at,
  }));
}

export async function eliminarMiCuenta(): Promise<void> {
  const sb = requiereSupabase();
  const { error } = await sb.rpc("eliminar_mi_cuenta");
  if (error) throw new Error(error.message);
  await sb.auth.signOut();
}

export async function cargarAjustesPuntos(): Promise<AjustesPuntos> {
  if (!supabaseConfigured || !supabase) return AJUSTES_POR_DEFECTO;
  const { data, error } = await supabase.from("ajustes_puntos").select("*").eq("id", 1).maybeSingle();
  if (error || !data) return AJUSTES_POR_DEFECTO;
  return filaAAjustes(data);
}

// ---------------------------------------------------------------------------
// Cálculos (solo para mostrar; el servidor hace la cuenta definitiva)
// ---------------------------------------------------------------------------

/** Puntos que ganaría por pagar este total. */
export function puntosPorCompra(total: number, a: AjustesPuntos): number {
  return Math.max(0, Math.floor(total / a.pesosPorPunto));
}

/** Cuántos puntos puede usar como máximo en un pedido de este valor. */
export function puntosUsables(saldo: number, totalSinPuntos: number, a: AjustesPuntos): number {
  if (saldo < a.minimoCanje) return 0;
  const tope = Math.floor((totalSinPuntos * a.maxPorcentajeCanje) / 100);
  const n = Math.min(saldo, Math.floor(tope / a.valorPunto));
  return n >= a.minimoCanje ? n : 0;
}

// ---------------------------------------------------------------------------
// Panel de admin
// ---------------------------------------------------------------------------

export interface ClienteAdmin extends Cliente {
  aceptaCorreosEn: string | null;
  saldo: number;
  pedidosPagados: number;
  totalComprado: number;
  ultimaCompra: string | null;
}

export async function adminCargarClientes(): Promise<ClienteAdmin[]> {
  const sb = requiereSupabase();
  const { data, error } = await sb.rpc("admin_clientes");
  if (error) throw new Error(error.message);
  return (data || []).map((r: any) => ({
    ...filaACliente(r),
    aceptaCorreosEn: r.acepta_correos_en,
    saldo: Number(r.saldo) || 0,
    pedidosPagados: Number(r.pedidos_pagados) || 0,
    totalComprado: Number(r.total_comprado) || 0,
    ultimaCompra: r.ultima_compra,
  }));
}

export async function adminAjustarPuntos(clienteId: string, puntos: number, nota: string): Promise<number> {
  const sb = requiereSupabase();
  const { data, error } = await sb.rpc("ajustar_puntos", { p_cliente: clienteId, p_puntos: puntos, p_nota: nota });
  if (error) throw new Error(error.message);
  return Number(data) || 0;
}

export async function adminQuitarPermisoCorreos(clienteId: string): Promise<void> {
  const sb = requiereSupabase();
  const { error } = await sb.from("clientes").update({ acepta_correos: false }).eq("id", clienteId);
  if (error) throw new Error(error.message);
}

export async function adminGuardarAjustes(a: AjustesPuntos): Promise<void> {
  const sb = requiereSupabase();
  const { error } = await sb
    .from("ajustes_puntos")
    .update({
      pesos_por_punto: a.pesosPorPunto,
      valor_punto: a.valorPunto,
      minimo_canje: a.minimoCanje,
      max_porcentaje_canje: a.maxPorcentajeCanje,
      puntos_bienvenida: a.puntosBienvenida,
    })
    .eq("id", 1);
  if (error) throw new Error(error.message);
}

/** CSV para importar en Brevo (o cualquier herramienta de correos). Solo quienes aceptaron. */
export function csvParaCorreos(clientes: ClienteAdmin[]): string {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    // Evita que Excel interprete el contenido como fórmula.
    const seguro = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${seguro.replace(/"/g, '""')}"`;
  };
  const filas = [["EMAIL", "NOMBRE", "SMS", "CIUDAD", "CUMPLEANOS", "PUNTOS", "COMPRAS", "ULTIMA_COMPRA", "ACEPTO_EN"]];
  for (const c of clientes.filter((x) => x.aceptaCorreos)) {
    filas.push([
      c.email,
      c.nombre,
      c.telefono || "",
      c.ciudad || "",
      c.cumpleanos || "",
      String(c.saldo),
      String(c.pedidosPagados),
      c.ultimaCompra ? c.ultimaCompra.slice(0, 10) : "",
      c.aceptaCorreosEn ? c.aceptaCorreosEn.slice(0, 10) : "",
    ]);
  }
  return filas.map((f) => f.map(esc).join(",")).join("\n");
}
