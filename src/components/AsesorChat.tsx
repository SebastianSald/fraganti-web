// ============================================================================
// Asesor olfativo por chat (reemplaza el test de 4 preguntas).
// Todo el "cerebro" vive en src/lib/asesor.ts y corre en el navegador: no
// llama a ningún servicio de IA, así que no tiene costo.
// ============================================================================

import React, { useEffect, useRef, useState } from "react";
import { ArrowUp, RotateCcw } from "lucide-react";
import { Habibi, CaraHabibi, EstilosHabibi, NOMBRE_MASCOTA, LEMA_MASCOTA, type EstadoHabibi } from "./Habibi";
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
  hora: string;
}

function horaActual(): string {
  return new Date().toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
}

const MAX_CARACTERES = 300;
let contador = 0;
/** Pasa a false si la IA no está disponible (sin crédito, error): desde ahí todo es local. */
let iaDisponible = true;

interface RespuestaIA { ia: boolean; texto?: string; ids?: number[]; sugerencias?: string[] }

/** Pide la respuesta a la capa de IA (api/asesor.ts). Devuelve null si no está disponible. */
async function preguntarIA(historial: Mensaje[], sugeridos: number[], genero: PerfilAsesor["genero"]): Promise<RespuestaIA | null> {
  if (!iaDisponible) return null;
  const mensajes = historial.slice(-12).map((m) => ({
    role: m.de === "cliente" ? "user" : "assistant",
    content: m.texto + (m.recomendaciones?.length ? ` (Recomendé: ${m.recomendaciones.map((r) => `#${r.perfume.id} ${r.perfume.name.trim()}`).join(", ")})` : ""),
  }));
  try {
    const res = await fetch("/api/asesor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensajes, sugeridos, genero }),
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
  const [mensajes, setMensajes] = useState<Mensaje[]>([{ id: contador++, de: "asesor", texto: SALUDO_ASESOR.texto, hora: horaActual() }]);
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
    const delCliente: Mensaje = { id: contador++, de: "cliente", texto: limpio, hora: horaActual() };
    const historial = [...mensajes, delCliente];
    setMensajes(historial);
    setTexto("");
    setSugerencias([]);
    setEscribiendo(true);
    const inicio = Date.now();
    const previo = perfilRef.current;

    // 1) El asesor local siempre responde (gratis, al instante) y entiende el perfil.
    const local = responderAsesor(limpio, previo, productos);
    let respuesta: Mensaje = { id: contador++, de: "asesor", texto: local.texto, recomendaciones: local.recomendaciones, hora: "" };
    let nuevoPerfil = local.perfil;
    let nuevasSugerencias = local.sugerencias;

    // 2) Si la IA está disponible, redacta la respuesta usando el ranking de afinidad como guía.
    if (!local.control && productos.length) {
      const sugeridos = rankingAsesor(productos, local.perfil, [], 8).map((r) => r.perfume.id);
      const ia = await preguntarIA(historial, sugeridos, local.perfil.genero);
      if (ia) {
        const base = { ...local.perfil, mostrados: previo.mostrados, recomendo: previo.recomendo };
        const armado = recomendacionesPara(ia.ids || [], base, productos);
        respuesta = { id: respuesta.id, de: "asesor", texto: ia.texto!, recomendaciones: armado.recomendaciones, hora: "" };
        nuevoPerfil = armado.perfil;
        if (ia.sugerencias?.length) nuevasSugerencias = ia.sugerencias;
      }
    }

    // Una pausa mínima para que se sienta como una conversación.
    const espera = Math.max(0, 450 + Math.min(600, respuesta.texto.length * 4) - (Date.now() - inicio));
    window.setTimeout(() => {
      setPerfil(nuevoPerfil);
      setMensajes((m) => [...m, { ...respuesta, hora: horaActual() }]);
      setSugerencias(nuevasSugerencias);
      setEscribiendo(false);
    }, espera);
  };

  const reiniciar = () => {
    setMensajes([{ id: contador++, de: "asesor", texto: SALUDO_ASESOR.texto, hora: horaActual() }]);
    setSugerencias(SALUDO_ASESOR.sugerencias);
    setPerfil(perfilVacio());
    setTexto("");
  };

  const abrir = (id: number) => {
    setPerfil((p) => registrarClic(p, id));
    onAbrir(id);
  };

  const etiquetas = etiquetasPerfil(perfil);
  const ultima = mensajes[mensajes.length - 1];
  const estado: EstadoHabibi = escribiendo ? "pensando" : ultima?.de === "asesor" && ultima.recomendaciones?.length ? "feliz" : "tranquilo";

  return (
    <div className="rounded-[2px] overflow-hidden border border-[#2F2E2B] flex flex-col md:flex-row md:h-[640px] bg-[#0A0A09]">
      <EstilosHabibi />

      {/* Presentación de Habibi (escritorio) */}
      <aside className="hidden md:flex md:w-[32%] flex-col px-8 py-10 border-r border-[#2F2E2B]">
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <p className="font-caveat text-[28px] leading-none text-[#C9A15A] -rotate-3 mb-3" aria-hidden="true">{LEMA_MASCOTA}</p>
          <div className="relative">
            <div className="absolute inset-x-4 -bottom-1 h-5 rounded-[50%] bg-[#C9A15A]/15 blur-md" aria-hidden="true" />
            <Habibi estado={estado} ancho={168} flotar />
          </div>
          <p className="fr-label mt-6">Original y sellado</p>
          <h3 className="font-serif text-3xl text-[#ECE6DA] mt-1">{NOMBRE_MASCOTA}</h3>
          <p className="text-sm text-[#8B867C] mt-3 leading-relaxed max-w-[250px]">
            Se vino del Golfo a vivir al calor de Caucasia. Se sabe cada nota de cada perfume de la tienda y no deja que nadie salga oliendo a falso.
          </p>
        </div>
        {etiquetas.length > 0 && (
          <div className="mt-6">
            <span className="fr-label">Lo que sé de tu gusto</span>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {etiquetas.map((e) => (
                <span key={e} className="text-xs text-[#D9D1C3] border border-[#2F2E2B] rounded-full px-2.5 py-1">{e}</span>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Presentación de Habibi (celular) */}
      <div className="md:hidden flex items-end gap-4 px-5 pt-5 bg-[#0A0A09] border-b border-[#2F2E2B]">
        <Habibi estado={estado} ancho={78} />
        <div className="pb-4 min-w-0">
          <p className="font-caveat text-[24px] leading-none text-[#C9A15A] -rotate-2">{LEMA_MASCOTA}</p>
          <p className="text-[13px] text-[#8B867C] mt-2 leading-snug">Habibi se sabe cada nota de la tienda. Original y sellado, como él.</p>
        </div>
      </div>

      {/* La conversación, como una app de mensajería */}
      <div className="md:w-[68%] flex flex-col min-h-0 h-[620px] md:h-auto bg-[#151513]">
        <header className="flex items-center gap-3 px-4 md:px-6 py-3 border-b border-[#2F2E2B] bg-[#121211]">
          <div className="relative w-11 h-11 flex-shrink-0">
            <CaraHabibi estado={estado} size={44} />
            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#7FB069] ring-2 ring-[#121211]" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-[15px] font-semibold text-[#ECE6DA]">{NOMBRE_MASCOTA}</p>
            <p className={`text-xs ${escribiendo ? "text-[#9AA684]" : "text-[#8B867C]"}`}>
              {escribiendo ? "oliendo opciones…" : "Asesor olfativo de Fraganti · en línea"}
            </p>
          </div>
          <button
            type="button"
            onClick={reiniciar}
            title="Empezar de nuevo"
            className="inline-flex items-center gap-1.5 text-xs text-[#8B867C] hover:text-[#ECE6DA] transition-colors px-2 py-1.5"
          >
            <RotateCcw size={14} aria-hidden="true" /> <span className="hidden sm:inline">Nueva conversación</span>
          </button>
        </header>

        <div ref={listaRef} className="flex-1 overflow-y-auto px-3 md:px-6 py-5" aria-live="polite">
          <p className="text-center text-[11px] text-[#6B675F] mb-4">Hoy</p>
          {mensajes.map((m, i) => {
            const siguiente = mensajes[i + 1];
            const finDeGrupo = !siguiente || siguiente.de !== m.de;
            return m.de === "cliente" ? (
              <div key={m.id} className={`flex justify-end burbuja-entra ${finDeGrupo ? "mb-4" : "mb-1"}`}>
                <div className="max-w-[80%]">
                  <p className="bg-[#ECE6DA] text-[#121211] text-[15px] leading-snug rounded-[18px] rounded-br-[5px] px-4 py-2.5">{m.texto}</p>
                  {finDeGrupo && <p className="text-[10px] text-[#6B675F] text-right mt-1">{m.hora}</p>}
                </div>
              </div>
            ) : (
              <div key={m.id} className={`flex items-end gap-2 burbuja-entra ${finDeGrupo ? "mb-4" : "mb-1"}`}>
                <div className="w-8 flex-shrink-0">
                  {finDeGrupo && (
                    <CaraHabibi size={32} />
                  )}
                </div>
                <div className="min-w-0 max-w-[88%]">
                  <div className="bg-[#262522] text-[#ECE6DA] rounded-[18px] rounded-bl-[5px] px-4 py-2.5 inline-block">
                    {m.texto.split("\n").map((linea, j) => (
                      <p key={j} className={`text-[15px] leading-snug ${j > 0 ? "text-[#C9C2B4] mt-1.5" : ""}`}>{linea}</p>
                    ))}
                  </div>
                  {m.recomendaciones && m.recomendaciones.length > 0 && (
                    <div className="mt-2 -mr-3 md:mr-0 flex gap-2.5 overflow-x-auto snap-x snap-mandatory pb-1" style={{ scrollbarWidth: "none" }}>
                      {m.recomendaciones.map((r) => (
                        <TarjetaRecomendacion key={r.perfume.id} r={r} onAbrir={abrir} />
                      ))}
                    </div>
                  )}
                  {finDeGrupo && <p className="text-[10px] text-[#6B675F] mt-1 ml-1">{NOMBRE_MASCOTA} · {m.hora}</p>}
                </div>
              </div>
            );
          })}
          {escribiendo && (
            <div className="flex items-end gap-2 burbuja-entra mb-4">
              <CaraHabibi size={32} estado="pensando" className="flex-shrink-0" />
              <div className="bg-[#262522] rounded-[18px] rounded-bl-[5px] px-4 py-3.5 puntos-escribiendo flex gap-1" aria-label={`${NOMBRE_MASCOTA} está escribiendo`}>
                <span className="w-1.5 h-1.5 rounded-full bg-[#B8B2A6]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#B8B2A6]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#B8B2A6]" />
              </div>
            </div>
          )}
        </div>

        <div className="px-3 md:px-6 pt-2 pb-3 bg-[#121211] border-t border-[#2F2E2B]">
          {sugerencias.length > 0 && !escribiendo && (
            <div className="flex gap-2 overflow-x-auto pb-2.5 pt-1 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
              {sugerencias.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => enviar(s)}
                  className="flex-shrink-0 text-sm text-[#D9D1C3] bg-[#1D1C1A] border border-[#3A3935] hover:border-[#9AA684] hover:text-[#ECE6DA] rounded-full px-3.5 py-1.5 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); enviar(texto); }} className="flex items-center gap-2">
            <label htmlFor="asesor-mensaje" className="sr-only">Escríbele a {NOMBRE_MASCOTA}</label>
            <input
              id="asesor-mensaje"
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, MAX_CARACTERES))}
              placeholder={`Escríbele a ${NOMBRE_MASCOTA}…`}
              autoComplete="off"
              className="flex-1 min-w-0 bg-[#1D1C1A] border border-[#2F2E2B] focus:border-[#8B867C] rounded-full px-4 py-2.5 text-[16px] text-[#ECE6DA] placeholder:text-[#6B675F] outline-none transition-colors"
            />
            <button
              type="submit"
              disabled={!texto.trim() || escribiendo}
              aria-label="Enviar"
              className="w-11 h-11 flex items-center justify-center rounded-full bg-[#9AA684] text-[#121211] hover:bg-[#AEB998] disabled:bg-[#2F2E2B] disabled:text-[#6B675F] transition-colors flex-shrink-0"
            >
              <ArrowUp size={19} />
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
      className="group snap-start flex-shrink-0 w-[168px] text-left bg-[#121211] border border-[#2F2E2B] hover:border-[#8B867C] rounded-[14px] overflow-hidden transition-colors"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#0A0A09]">
        <img src={resolverImagen(p.image)} alt={p.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500" />
        {perfumeEnOferta(p) && (
          <span className="absolute top-2 left-2 text-[11px] font-semibold px-1.5 py-0.5 rounded-[3px] bg-[var(--fr-oferta,#9AA684)] text-[#121211]">Oferta</span>
        )}
      </div>
      <div className="p-3">
        <span className="block text-sm font-semibold text-[#ECE6DA] leading-tight line-clamp-2">{p.name.trim()}</span>
        {r.precio > 0 && <span className="block fr-price text-[13px] text-[#D9D1C3] mt-1">Desde {formatearCOP(r.precio)}</span>}
        <span className="block text-[11.5px] text-[#8B867C] leading-snug mt-1.5 line-clamp-3">{r.motivo}</span>
        <span className="block text-xs text-[#9AA684] mt-2 group-hover:underline">Ver perfume →</span>
      </div>
    </button>
  );
}
