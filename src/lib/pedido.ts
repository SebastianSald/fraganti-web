// ============================================================================
// Cálculo del total de un pedido — lógica PURA, compartida por la tienda y el
// servidor (api/cotizar.ts y, más adelante, la pasarela de pago).
//
// Regla de oro para cobrar en línea: el navegador del cliente solo dice QUÉ
// quiere comprar (perfume, presentación y cantidad). El PRECIO y el TOTAL los
// calcula siempre el servidor con esta función, leyendo el catálogo de la
// base de datos. Así nadie puede pagar menos modificando la página.
// ============================================================================

import { obtenerVariante, type Perfume } from "./catalogo.js";
import { formatearCOP, parsePrecioCOP } from "./precio.js";

/** Lo único que el cliente envía por cada producto del carrito. */
export interface LineaSolicitada {
  perfumeId: number;
  /** Id de la variante: "completo:<id>" o "decant5" / "decant10". */
  formato: string;
  cantidad: number;
}

/** Cupón ya validado contra la base de datos. */
export interface CuponAplicable {
  codigo: string;
  tipo: "porcentaje" | "fijo";
  valor: number;
  activo: boolean;
}

export interface LineaCalculada {
  perfumeId: number;
  formato: string;
  nombre: string;
  label: string;
  cantidad: number;
  /** Pesos enteros. */
  precioUnitario: number;
  /** Pesos enteros (precioUnitario × cantidad). */
  totalLinea: number;
}

export interface ProblemaLinea {
  perfumeId: number;
  formato: string;
  motivo: "no_existe" | "no_disponible" | "sin_stock" | "stock_insuficiente" | "sin_precio" | "cantidad_invalida";
  mensaje: string;
}

export interface PedidoCalculado {
  lineas: LineaCalculada[];
  problemas: ProblemaLinea[];
  subtotal: number;
  descuento: number;
  total: number;
  cuponCodigo: string | null;
  /** true si TODAS las líneas pedidas se pueden vender tal cual. */
  valido: boolean;
}

/** Máximo de unidades de una misma presentación en un pedido (evita abusos). */
export const MAX_UNIDADES_POR_LINEA = 20;
/** Máximo de líneas distintas en un pedido. */
export const MAX_LINEAS_POR_PEDIDO = 50;

/** Descuento en pesos que aplica un cupón sobre un subtotal (nunca más que el subtotal). */
export function descuentoDeCupon(cupon: CuponAplicable | null | undefined, subtotal: number): number {
  if (!cupon || !cupon.activo) return 0;
  const bruto = cupon.tipo === "porcentaje" ? subtotal * (Number(cupon.valor) / 100) : Number(cupon.valor);
  return Math.min(Math.max(0, Math.round(bruto)), subtotal);
}

/**
 * Calcula un pedido a partir de lo que pidió el cliente y del catálogo REAL.
 * No confía en ningún precio que venga del navegador.
 */
export function calcularPedido(
  solicitadas: LineaSolicitada[],
  catalogo: Perfume[],
  cupon?: CuponAplicable | null,
): PedidoCalculado {
  const porId = new Map(catalogo.map((p) => [p.id, p]));
  const lineas: LineaCalculada[] = [];
  const problemas: ProblemaLinea[] = [];

  // Si el mismo producto viene repetido, se suman las cantidades (cada línea
  // debe traer una cantidad entera positiva; si no, se rechaza esa línea).
  const agrupadas = new Map<string, LineaSolicitada>();
  for (const l of solicitadas.slice(0, MAX_LINEAS_POR_PEDIDO)) {
    if (!Number.isInteger(Number(l.cantidad)) || Number(l.cantidad) < 1) {
      problemas.push({ perfumeId: l.perfumeId, formato: l.formato, motivo: "cantidad_invalida", mensaje: "Cantidad no válida." });
      continue;
    }
    const clave = `${l.perfumeId}|${l.formato}`;
    const previa = agrupadas.get(clave);
    agrupadas.set(clave, { ...l, cantidad: (previa?.cantidad ?? 0) + Number(l.cantidad) });
  }

  for (const l of agrupadas.values()) {
    const cantidad = Number(l.cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_UNIDADES_POR_LINEA) {
      problemas.push({ perfumeId: l.perfumeId, formato: l.formato, motivo: "cantidad_invalida", mensaje: "Cantidad no válida." });
      continue;
    }
    const perfume = porId.get(Number(l.perfumeId));
    if (!perfume) {
      problemas.push({ perfumeId: l.perfumeId, formato: l.formato, motivo: "no_existe", mensaje: "Este perfume ya no está en el catálogo." });
      continue;
    }
    const variante = obtenerVariante(perfume, String(l.formato));
    if (!variante) {
      problemas.push({ perfumeId: l.perfumeId, formato: l.formato, motivo: "no_disponible", mensaje: `${perfume.name}: esa presentación ya no está disponible.` });
      continue;
    }
    const precio = parsePrecioCOP(variante.info.precio);
    if (precio <= 0) {
      problemas.push({ perfumeId: l.perfumeId, formato: l.formato, motivo: "sin_precio", mensaje: `${perfume.name} (${variante.label}) no tiene precio.` });
      continue;
    }
    const stock = Number(variante.info.stock) || 0;
    if (stock <= 0) {
      problemas.push({ perfumeId: l.perfumeId, formato: l.formato, motivo: "sin_stock", mensaje: `${perfume.name} (${variante.label}) está agotado.` });
      continue;
    }
    if (cantidad > stock) {
      problemas.push({
        perfumeId: l.perfumeId, formato: l.formato, motivo: "stock_insuficiente",
        mensaje: `${perfume.name} (${variante.label}): solo quedan ${stock}.`,
      });
      continue;
    }
    lineas.push({
      perfumeId: perfume.id,
      formato: variante.id,
      nombre: perfume.name,
      label: variante.label,
      cantidad,
      precioUnitario: precio,
      totalLinea: precio * cantidad,
    });
  }

  const subtotal = lineas.reduce((s, l) => s + l.totalLinea, 0);
  const descuento = descuentoDeCupon(cupon, subtotal);
  return {
    lineas,
    problemas,
    subtotal,
    descuento,
    total: Math.max(0, subtotal - descuento),
    cuponCodigo: cupon && cupon.activo ? cupon.codigo.toUpperCase() : null,
    valido: problemas.length === 0 && lineas.length > 0,
  };
}

/** Resumen legible, útil para logs o para el mensaje de WhatsApp. */
export function resumenPedido(p: PedidoCalculado): string {
  const filas = p.lineas.map((l) => `${l.cantidad} × ${l.nombre} (${l.label}) = ${formatearCOP(l.totalLinea)}`);
  return [...filas, `Total: ${formatearCOP(p.total)}`].join("\n");
}
