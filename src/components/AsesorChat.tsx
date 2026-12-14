// ============================================================================
// Asesor olfativo por chat (reemplaza el test de 4 preguntas).
// Todo el "cerebro" vive en src/lib/asesor.ts y corre en el navegador: no
// llama a ningún servicio de IA, así que no tiene costo.
// ============================================================================

import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw } from "lucide-react";
import { resolverImagen, perfumeEnOferta, type Perfume } from "../lib/catalogo";
import { formatearCOP } from "../lib/precio";
import {
  perfilVacio, responderAsesor, registrarClic, rankingAsesor, recomendacionesPara, SALUDO_ASESOR,
  type PerfilAsesor, type Recomendacion,
} from "../lib/asesor";
import { ACORDES, type AcordeId } from "../data/notas";

interface Mensaje {
  id: number;
  de: "cliente" | "asesor";
  texto: string;
  recomendaciones?: Recomendacion[];
}

const MAX_CARACTERES = 300;
let contador = 0;
/** Pasa a false si la IA no está disponible (sin crédito, error): desde ahí todo es local. */
let iaDisponible = true;

interface RespuestaIA { ia: boolean; texto?: string; ids?: number[]; sugerencias?: string[] }

/** Pide la respuesta a la capa de IA (api/asesor.ts). Devuelve null si no está disponible. */
async function preguntarIA(historial: Mensaje[], sugeridos: number[]): Promise<RespuestaIA | null> {
  if (!iaDisponible) return null;
  const mensajes = historial.slice(-12).map((m) => ({
    role: m.de === "cliente" ? "user" : "assistant",
    content: m.texto + (m.recomendaciones?.length ? ` (Recomendé: ${m.recomendaciones.map((r) => `#${r.perfume.id} ${r.perfume.name.trim()}`).join(", ")})` : ""),
  }));
  try {
    const res = await fetch("/api/asesor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensajes, sugeridos }),
      signal: AbortSignal.timeout(10000),
    });
    if (res.status === 503 || res.status === 404) iaDisponible = false;
    if (!res.ok) return null;
    const datos = (await res.json()) as RespuestaIA;
    return datos.ia && datos.texto ? datos : null;
  } catch {
    return null;
  }
}

/** Lo que el asesor entendió hasta ahora, en etiquetas cortas (se muestra al lado del chat). */
function etiquetasPerfil(p: PerfilAsesor): string[] {
  const out: string[] = [];
  if (p.regalo) out.push(p.paraQuien ? `Regalo para ${p.paraQuien.replace(/^tu /, "")}` : "Regalo");
  if (p.genero) out.push(p.genero);
  if (p.referencia) out.push(`Como ${p.referencia.nombre}`);
  (Object.keys(p.gusta) as AcordeId[])
    .sort((a, b) => p.gusta[b]! - p.gusta[a]!)
    .slice(0, 3)
    .forEach((id) => out.push(ACORDES[id].nombre));
  (Object.keys(p.noGusta) as AcordeId[]).slice(0, 2).forEach((id) => out.push(`Sin ${ACORDES[id].nombre.toLowerCase()}`));
  p.notasNoGusta.slice(0, 2).forEach((n) => out.push(`Sin ${n}`));
  if (p.intensidad) out.push(p.intensidad === "suave" ? "Suave" : "Intenso");
  if (p.presupuesto) out.push(`Hasta ${formatearCOP(p.presupuesto)}`);
  if (p.decant) out.push("Decant");
  return out;
}

export function AsesorChat({ productos, onAbrir }: { productos: Perfume[]; onAbrir: (id: number) => void }) {
  const [mensajes, setMensajes] = useState<Mensaje[]>([{ id: contador++, de: "asesor", texto: SALUDO_ASESOR.texto }]);
  const [sugerencias, setSugerencias] = useState<string[]>(SALUDO_ASESOR.sugerencias);
  const [perfil, setPerfil] = useState<PerfilAsesor>(perfilVacio);
  const [texto, setTexto] = useState("");
  const [escribiendo, setEscribiendo] = useState(false);
  const listaRef = useRef<HTMLDivElement>(null);
  const perfilRef = useRef(perfil);
  perfilRef.current = perfil;

  // Baja el scroll SOLO dentro del chat (no mueve la página).
  useEffect(() => {
    const el = listaRef.current;
    if (el && mensajes.length > 1) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [mensajes, escribiendo]);

  const enviar = async (contenido: string) => {
    const limpio = contenido.trim().slice(0, MAX_CARACTERES);
    if (!limpio || escribiendo) return;
    const delCliente: Mensaje = { id: contador++, de: "cliente", texto: limpio };
    const historial = [...mensajes, delCliente];
    setMensajes(historial);
    setTexto("");
    setSugerencias([]);
    setEscribiendo(true);
    const inicio = Date.now();
    const previo = perfilRef.current;

    // 1) El asesor local siempre responde (gratis, al instante) y entiende el perfil.
    const local = responderAsesor(limpio, previo, productos);
    let respuesta: Mensaje = { id: contador++, de: "asesor", texto: local.texto, recomendaciones: local.recomendaciones };
    let nuevoPerfil = local.perfil;
    let nuevasSugerencias = local.sugerencias;

    // 2) Si la IA está disponible, redacta la respuesta usando el ranking de afinidad como guía.
    if (!local.control && productos.length) {
      const sugeridos = rankingAsesor(productos, local.perfil, [], 8).map((r) => r.perfume.id);
      const ia = await preguntarIA(historial, sugeridos);
      if (ia) {
        const base = { ...local.perfil, mostrados: previo.mostrados, recomendo: previo.recomendo };
        const armado = recomendacionesPara(ia.ids || [], base, productos);
        respuesta = { id: respuesta.id, de: "asesor", texto: ia.texto!, recomendaciones: armado.recomendaciones };
        nuevoPerfil = armado.perfil;
        if (ia.sugerencias?.length) nuevasSugerencias = ia.sugerencias;
      }
    }

    // Una pausa mínima para que se sienta como una conversación.
    const espera = Math.max(0, 450 + Math.min(600, respuesta.texto.length * 4) - (Date.now() - inicio));
    window.setTimeout(() => {
      setPerfil(nuevoPerfil);
      setMensajes((m) => [...m, respuesta]);
      setSugerencias(nuevasSugerencias);
      setEscribiendo(false);
    }, espera);
  };

  const reiniciar = () => {
    setMensajes([{ id: contador++, de: "asesor", texto: SALUDO_ASESOR.texto }]);
    setSugerencias(SALUDO_ASESOR.sugerencias);
    setPerfil(perfilVacio());
    setTexto("");
  };

  const abrir = (id: number) => {
    setPerfil((p) => registrarClic(p, id));
    onAbrir(id);
  };

  const etiquetas = etiquetasPerfil(perfil);

  return (
    <div className="rounded-[2px] overflow-hidden border border-[#2F2E2B] flex flex-col md:flex-row md:h-[600px]">
      {/* Panel oscuro: quién es el asesor y lo que ha entendido */}
      <div className="bg-[#0A0A09] px-6 md:px-8 py-5 md:py-10 md:w-[32%] flex flex-row md:flex-col items-center md:items-start gap-4 md:gap-0">
        <span className="fr-huella block w-5 h-8 text-[#ECE6DA] flex-shrink-0 md:mb-6" aria-hidden="true" />
        <div className="min-w-0 flex-1 md:flex-none">
          <span className="fr-label">Asesor Fraganti</span>
          <div className="font-serif text-xl md:text-3xl leading-tight text-[#ECE6DA] mt-1">Tu perfume, conversando</div>
          <p className="hidden md:block text-sm text-[#8B867C] mt-4 leading-relaxed">
            Escríbeme como le hablarías a un asesor en la tienda. Solo te recomiendo perfumes que tenemos disponibles.
          </p>
        </div>
        {etiquetas.length > 0 && (
          <div className="hidden md:block mt-10 w-full">
            <span className="fr-label">Lo que tengo en cuenta</span>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {etiquetas.map((e) => (
                <span key={e} className="text-xs text-[#D9D1C3] border border-[#2F2E2B] rounded-full px-2.5 py-1">{e}</span>
              ))}
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={reiniciar}
          className="md:mt-auto inline-flex items-center gap-1.5 text-xs text-[#8B867C] hover:text-[#ECE6DA] transition-colors flex-shrink-0"
        >
          <RotateCcw size={13} aria-hidden="true" /> <span className="hidden sm:inline">Empezar de nuevo</span>
        </button>
      </div>

      {/* Conversación */}
      <div className="bg-[#1D1C1A] md:w-[68%] flex flex-col min-h-0 h-[560px] md:h-auto">
        <div ref={listaRef} className="flex-1 overflow-y-auto px-4 md:px-8 py-6 space-y-5" aria-live="polite">
          {mensajes.map((m) => (
            <div key={m.id} className={m.de === "cliente" ? "flex justify-end" : ""}>
              {m.de === "cliente" ? (
                <p className="max-w-[85%] bg-[#ECE6DA] text-[#121211] text-[15px] leading-snug rounded-[14px] rounded-br-[3px] px-4 py-2.5">{m.texto}</p>
              ) : (
                <div className="max-w-[95%]">
                  {m.texto.split("\n").map((linea, i) => (
                    <p key={i} className={`text-[15px] leading-relaxed ${i === 0 ? "text-[#ECE6DA]" : "text-[#B8B2A6] mt-2"}`}>{linea}</p>
                  ))}
                  {m.recomendaciones && m.recomendaciones.length > 0 && (
                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {m.recomendaciones.map((r) => (
                        <TarjetaRecomendacion key={r.perfume.id} r={r} onAbrir={abrir} />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          {escribiendo && (
            <div className="flex gap-1.5 py-2" aria-label="El asesor está escribiendo">
              {[0, 1, 2].map((i) => (
                <span key={i} className="w-1.5 h-1.5 rounded-full bg-[#8B867C] animate-pulse" style={{ animationDelay: `${i * 150}ms` }} />
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-[#2F2E2B] px-4 md:px-8 pt-3 pb-4">
          {sugerencias.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-3 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
              {sugerencias.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => enviar(s)}
                  className="flex-shrink-0 text-sm text-[#D9D1C3] border border-[#3A3935] hover:border-[#9AA684] hover:text-[#ECE6DA] rounded-full px-3.5 py-1.5 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => { e.preventDefault(); enviar(texto); }}
            className="flex items-center gap-2 bg-[#121211] border border-[#2F2E2B] focus-within:border-[#8B867C] rounded-[2px] pl-4 pr-1.5 py-1.5"
          >
            <label htmlFor="asesor-mensaje" className="sr-only">Escríbele al asesor</label>
            <input
              id="asesor-mensaje"
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, MAX_CARACTERES))}
              placeholder="Ej: algo dulce para mi novia, hasta 200 mil"
              autoComplete="off"
              className="flex-1 min-w-0 bg-transparent text-[16px] text-[#ECE6DA] placeholder:text-[#6B675F] outline-none py-1.5"
            />
            <button
              type="submit"
              disabled={!texto.trim() || escribiendo}
              aria-label="Enviar"
              className="w-9 h-9 flex items-center justify-center rounded-[2px] bg-[#ECE6DA] text-[#121211] disabled:opacity-30 transition-opacity flex-shrink-0"
            >
              <ArrowUp size={18} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function TarjetaRecomendacion({ r, onAbrir }: { r: Recomendacion; onAbrir: (id: number) => void }) {
  const p = r.perfume;
  return (
    <button
      type="button"
      onClick={() => onAbrir(p.id)}
      className="group text-left flex sm:flex-col gap-3 bg-[#121211] border border-[#2F2E2B] hover:border-[#8B867C] rounded-[2px] p-2.5 sm:p-0 sm:pb-3 transition-colors"
    >
      <div className="relative w-20 sm:w-full aspect-[3/4] sm:aspect-[4/3] flex-shrink-0 overflow-hidden rounded-[2px] sm:rounded-none bg-[#0A0A09]">
        <img src={resolverImagen(p.image)} alt={p.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
        {perfumeEnOferta(p) && (
          <span className="absolute top-2 left-2 text-[11px] font-semibold px-1.5 py-0.5 rounded-[2px] bg-[var(--fr-oferta,#9AA684)] text-[#121211]">Oferta</span>
        )}
      </div>
      <div className="min-w-0 sm:px-3 flex flex-col">
        <span className="text-[15px] font-semibold text-[#ECE6DA] leading-tight">{p.name.trim()}</span>
        {r.precio > 0 && <span className="fr-price text-sm text-[#D9D1C3] mt-1">Desde {formatearCOP(r.precio)}</span>}
        <span className="text-xs text-[#8B867C] leading-snug mt-1.5">{r.motivo}</span>
        <span className="text-xs text-[#9AA684] mt-2 group-hover:underline">Ver perfume</span>
      </div>
    </button>
  );
}
