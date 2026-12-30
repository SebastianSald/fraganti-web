// ============================================================================
// Página privada para probar el agente de WhatsApp antes de publicarlo.
// Usa el código, la IA y el catálogo reales, pero NO guarda nada ni envía
// WhatsApp: toda la conversación vive en el navegador de quien prueba.
// Solo existe en las vistas previas de Vercel, que piden iniciar sesión.
// ============================================================================

import { randomUUID } from "node:crypto";
import { variantesOfrecidas, type Perfume } from "../src/lib/catalogo.js";
import { atender, recibir } from "./_lib/agente/agente.js";
import { sinFrasco } from "./_lib/agente/clientes.js";
import { crearIA } from "./_lib/agente/ia.js";
import type { Chat, Evento, MensajeGuardado, Movimiento, Mundo, Propuesta } from "./_lib/agente/tipos.js";
import { cargarCatalogo, env, json } from "./_lib/servidor.js";

type MovimientoPrueba = Movimiento & { lote: string; perfumeId: number; formato: string; cambio: number };
interface Estado { mensajes: MensajeGuardado[]; persona_hasta: string | null; avisado_en: string | null; propuesta: Propuesta | null; movimientos: MovimientoPrueba[] }

const EQUIPO = "573000000001", CLIENTE = "573000000002", AVISOS = "573000000003";

function mundoDePrueba(e: Estado, perfumes: Perfume[], salida: { tipo: "texto" | "foto" | "aviso"; texto: string }[]): Mundo {
  const info = (id: number, formato: string) => {
    const p = perfumes.find((x) => x.id === id);
    return p && variantesOfrecidas(p).find((v) => v.id === formato);
  };
  for (const x of e.movimientos) {
    const v = info(x.perfumeId, x.formato);
    if (v) v.info.stock += x.cambio;
  }
  return {
    ajustes: { equipo: [EQUIPO], avisos: [AVISOS], ignorados: [], pruebas: [], clientes: "siempre", datosPago: "", esperaClienteMs: 0, esperaEquipoMs: 0 },
    ahora: () => new Date(),
    esperar: async () => {},
    ia: crearIA(env("AGENTE_MODELO")),
    wa: {
      texto: async (_a, texto) => { salida.push({ tipo: "texto", texto }); return randomUUID(); },
      imagen: async (_a, url) => { salida.push({ tipo: "foto", texto: url }); return randomUUID(); },
      aviso: async (_a, texto) => { salida.push({ tipo: "aviso", texto }); },
      escribiendo: async () => {},
    },
    db: {
      guardarMensaje: async (id, _c, autor, texto) => { e.mensajes.push({ id, autor, texto, creado_en: new Date().toISOString() }); return true; },
      chat: async (contacto): Promise<Chat> => ({ contacto, nombre: "", persona_hasta: e.persona_hasta, avisado_en: e.avisado_en, ignorar: false, propuesta: e.propuesta }),
      actualizarChat: async (_c, cambios) => { Object.assign(e, cambios); },
      historial: async (_c, n) => e.mensajes.slice(-n),
      catalogo: async () => perfumes,
      async registrar(p) {
        for (const l of p.lineas) {
          const v = info(l.perfumeId, l.formato)!;
          const antes = v.info.stock;
          const despues = l.tipo === "ajuste" ? l.cantidad : l.tipo === "entrada" ? antes + l.cantidad : v.esDecant ? antes : Math.max(0, antes - l.cantidad);
          v.info.stock = despues;
          e.movimientos.push({ lote: p.lote, tipo: l.tipo, nombre: l.nombre, cantidad: l.cantidad, precio_unitario: l.precio, medio_pago: p.medio, creado_en: new Date().toISOString(), perfumeId: l.perfumeId, formato: l.formato, cambio: despues - antes });
        }
        return "ok";
      },
      async deshacer() {
        const lote = e.movimientos.at(-1)?.lote;
        const hechos = e.movimientos.filter((x) => x.lote === lote);
        e.movimientos = e.movimientos.filter((x) => x.lote !== lote);
        return hechos;
      },
      async corregirPrecio(_por, precio) {
        const lote = e.movimientos.filter((x) => x.tipo === "venta").at(-1)?.lote;
        const v = e.movimientos.filter((x) => x.lote === lote && x.tipo === "venta");
        if (v.length !== 1) return null;
        v[0].precio_unitario = precio;
        return v[0];
      },
      ventas: async (desde, hasta) => e.movimientos.filter((x) => x.tipo === "venta" && new Date(x.creado_en) >= desde && new Date(x.creado_en) < hasta),
    },
  };
}

async function responder(request: Request): Promise<Response> {
  const cuerpo = await request.text();
  if (cuerpo.length > 200_000) return json({ error: "La conversación es muy larga. Empieza de nuevo." }, 413);
  return turno(new URL(request.url).origin, JSON.parse(cuerpo));
}

async function turno(origen: string, { rol, texto, estado }: { rol: string; texto: string; estado: Estado | null }): Promise<Response> {
  if (typeof texto !== "string" || !texto.trim()) return json({ error: "Escribe un mensaje." }, 400);
  const e: Estado = estado ?? { mensajes: [], persona_hasta: null, avisado_en: null, propuesta: null, movimientos: [] };
  const salida: { tipo: "texto" | "foto" | "aviso"; texto: string }[] = [];
  const m = mundoDePrueba(e, await cargarCatalogo(origen), salida);
  const ev: Evento = { id: randomUUID(), contacto: rol === "equipo" ? EQUIPO : CLIENTE, nombre: "Cliente de prueba", autor: "contacto", tipo: "text", texto: texto.trim().slice(0, 1000), hora: Date.now() / 1000 };
  if (await recibir(m, ev)) await atender(m, ev);
  return json({ salida, estado: e });
}

export default {
  async fetch(request: Request): Promise<Response> {
    if (env("VERCEL_ENV") !== "preview" && env("PROBAR_AGENTE") !== "si") return json({ error: "No encontrado." }, 404);
    const url = new URL(request.url);
    if (url.searchParams.has("lista")) return json(sinFrasco(await cargarCatalogo(url.origin)).split("\n"));
    const guion = url.searchParams.getAll("m").slice(0, 8);
    if (request.method === "GET" && guion.length) {
      // Corre una conversación completa: ?rol=equipo&m=vendí un asad&m=sí
      const charla: unknown[] = [];
      let estado: Estado | null = null;
      for (const texto of guion) {
        const r: any = await (await turno(url.origin, { rol: url.searchParams.get("rol") ?? "cliente", texto, estado })).json();
        estado = r.estado;
        charla.push({ texto, respuesta: r.salida });
      }
      return json(charla);
    }
    if (request.method !== "POST") return json({ error: "Usa POST." }, 405, { Allow: "POST" });
    try {
      return await responder(request);
    } catch (err) {
      console.error("[probar-agente]", err);
      return json({ error: "No se pudo probar este mensaje." }, 500);
    }
  },
};
