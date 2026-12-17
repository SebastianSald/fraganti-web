// ============================================================================
// Temporada navideña "Regala una huella" (catálogo de temporada, dic. 2026).
//
// Se enciende sola entre las fechas de TEMPORADA_NAVIDAD (hora de Colombia) y
// se apaga sola al terminar: no hay que tocar nada para volver al estilo normal.
// Para revisar cómo se ve fuera de esas fechas: agrega ?navidad=1 a la URL
// (o ?navidad=0 para verla sin el estilo navideño).
// ============================================================================

import React from "react";
import { hoyEnColombia } from "../data/perfumes";

export const TEMPORADA_NAVIDAD = {
  /** Primer día con estilo navideño. */
  desde: "2026-12-01",
  /** Último día con estilo navideño (inclusive). */
  hasta: "2027-01-06",
  /** Último día de los precios de temporada (inclusive): el 7 de enero vuelven los precios normales. */
  preciosHasta: "2027-01-06",
};

function forzadoPorUrl(): boolean | null {
  if (typeof window === "undefined") return null;
  const valor = new URLSearchParams(window.location.search).get("navidad");
  if (valor === "1") return true;
  if (valor === "0") return false;
  return null;
}

export function esTemporadaNavidad(hoy: string = hoyEnColombia()): boolean {
  const forzado = forzadoPorUrl();
  if (forzado !== null) return forzado;
  return hoy >= TEMPORADA_NAVIDAD.desde && hoy <= TEMPORADA_NAVIDAD.hasta;
}

export function preciosDeTemporadaVigentes(hoy: string = hoyEnColombia()): boolean {
  return esTemporadaNavidad(hoy) && hoy <= TEMPORADA_NAVIDAD.preciosHasta;
}

/** Colores de la temporada, tomados del catálogo en PDF. */
export const NAVIDAD = {
  cobre: "#C4956A",
  miel: "#E8C27E",
  pino: "#4E6B47",
  pinoClaro: "#7E9C6E",
  pinoOscuro: "#2F4430",
  pina: "#7A4F31",
  baya: "#A3302A",
};

/** Generador pseudoaleatorio con semilla: la guirnalda sale siempre igual. */
function crearAzar(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface Rama { d: string; color: string; ancho: number }
interface Adorno { tipo: "pina" | "bayas" | "canela"; x: number; y: number; giro: number }

function dibujarGuirnalda(ancho: number, alto: number) {
  const azar = crearAzar(1225);
  const ramas: Rama[] = [];
  const adornos: Adorno[] = [];
  const colores = [NAVIDAD.pinoOscuro, NAVIDAD.pino, NAVIDAD.pinoClaro];

  // Tres capas de ramas, de la más oscura (atrás) a la más clara (adelante).
  colores.forEach((color, capa) => {
    const paso = 18 - capa * 3;
    for (let x = -20; x < ancho + 20; x += paso + azar() * 10) {
      const largo = alto * (0.45 + azar() * 0.55) - capa * 6;
      const angulo = (Math.PI / 2) + (azar() - 0.5) * 1.9; // hacia abajo, con algo de inclinación
      const x0 = x;
      const y0 = -4;
      const x1 = x0 + Math.cos(angulo) * largo;
      const y1 = y0 + Math.sin(angulo) * largo;
      let d = `M${x0.toFixed(1)} ${y0}L${x1.toFixed(1)} ${y1.toFixed(1)}`;
      // Agujas a ambos lados del tallo
      const agujas = Math.floor(largo / 3.2);
      for (let i = 1; i <= agujas; i++) {
        const t = i / (agujas + 1);
        const px = x0 + (x1 - x0) * t;
        const py = y0 + (y1 - y0) * t;
        const largoAguja = 10 * (1 - t * 0.5);
        for (const lado of [-1, 1]) {
          const a = angulo + lado * (0.55 + azar() * 0.35) - 0.25;
          d += `M${px.toFixed(1)} ${py.toFixed(1)}l${(Math.cos(a) * largoAguja).toFixed(1)} ${(Math.sin(a) * largoAguja).toFixed(1)}`;
        }
      }
      ramas.push({ d, color, ancho: 1.3 });
    }
  });

  // Adornos repartidos a lo largo de la guirnalda
  const tipos: Adorno["tipo"][] = ["pina", "bayas", "pina", "canela", "bayas"];
  let i = 0;
  for (let x = 40 + azar() * 40; x < ancho - 20; x += 110 + azar() * 90) {
    adornos.push({ tipo: tipos[i++ % tipos.length], x, y: alto * (0.35 + azar() * 0.3), giro: (azar() - 0.5) * 30 });
  }
  return { ramas, adornos };
}

function AdornoSvg({ a }: { a: Adorno }) {
  const t = `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${a.giro.toFixed(1)})`;
  if (a.tipo === "pina") {
    return (
      <g transform={t}>
        <ellipse cx="0" cy="8" rx="7" ry="11" fill={NAVIDAD.pina} />
        {[0, 5, 10, 15].map((y) => (
          <path key={y} d={`M-6 ${y + 1}Q0 ${y + 5} 6 ${y + 1}`} stroke="#4E311D" strokeWidth="1.2" fill="none" />
        ))}
        <rect x="-1" y="-6" width="2" height="5" fill="#4E311D" />
      </g>
    );
  }
  if (a.tipo === "bayas") {
    return (
      <g transform={t}>
        <circle cx="-4" cy="0" r="4" fill={NAVIDAD.baya} />
        <circle cx="4" cy="1" r="4" fill={NAVIDAD.baya} />
        <circle cx="0" cy="-5" r="4" fill="#8A2620" />
        <circle cx="-5" cy="-1.5" r="1" fill="#E7B3A8" />
      </g>
    );
  }
  return (
    <g transform={t}>
      <rect x="-15" y="-3" width="30" height="5" rx="2" fill="#8E5A34" />
      <rect x="-15" y="1" width="30" height="3" rx="1.5" fill="#6E4325" />
      <path d="M17 0l3 -4l1 5l4 1l-5 2l1 4l-4 -3l-4 2l1 -4l-3 -3z" fill="#6E4325" />
    </g>
  );
}

/**
 * Hilo de luces cálidas que cuelga en ondas sobre la guirnalda. Devuelve el
 * trazo del cable y la posición de cada bombillo, en el mismo sistema de
 * coordenadas que la guirnalda (1600 × 84).
 */
function dibujarLuces(ancho: number) {
  const tramo = 200; // distancia entre dos puntos de amarre
  const arriba = 14;
  const caida = 30; // cuánto cuelga el cable en el centro de cada tramo
  let d = `M-20 ${arriba}`;
  const bombillos: { x: number; y: number; color: string; retraso: number }[] = [];
  const azar = crearAzar(77);
  const colores = [NAVIDAD.miel, NAVIDAD.cobre, "#F3DDB0", NAVIDAD.miel];
  let n = 0;
  for (let x0 = -20; x0 < ancho + 20; x0 += tramo) {
    const x1 = x0 + tramo;
    // Curva cuadrática: el punto de control a 2× la caída deja el centro a "caida".
    d += `Q${x0 + tramo / 2} ${arriba + caida * 2} ${x1} ${arriba}`;
    for (const t of [0.17, 0.39, 0.61, 0.83]) {
      const x = x0 + tramo * t;
      const y = arriba + caida * 4 * t * (1 - t);
      bombillos.push({ x, y, color: colores[n++ % colores.length], retraso: azar() * 4 });
    }
  }
  return { d, bombillos };
}

/** Guirnalda de pino con piñas, bayas, canela y un hilo de luces cálidas. */
export function GuirnaldaNavidad({ className = "", luces = true }: { className?: string; luces?: boolean }) {
  const ANCHO = 1600;
  const ALTO = 84;
  const { ramas, adornos } = React.useMemo(() => dibujarGuirnalda(ANCHO, ALTO), []);
  const hilo = React.useMemo(() => dibujarLuces(ANCHO), []);
  return (
    <svg
      aria-hidden="true"
      className={`pointer-events-none block w-full h-[64px] md:h-[84px] ${className}`}
      viewBox={`0 0 ${ANCHO} ${ALTO}`}
      preserveAspectRatio="xMidYMin slice"
    >
      {ramas.map((r, i) => (
        <path key={i} d={r.d} stroke={r.color} strokeWidth={r.ancho} strokeLinecap="round" fill="none" />
      ))}
      {adornos.map((a, i) => <AdornoSvg key={i} a={a} />)}
      {luces && (
        <g>
          <defs>
            <radialGradient id="fr-brillo">
              <stop offset="0" stopColor={NAVIDAD.miel} stopOpacity="0.75" />
              <stop offset="1" stopColor={NAVIDAD.miel} stopOpacity="0" />
            </radialGradient>
          </defs>
          <path d={hilo.d} stroke="#1B1A17" strokeWidth="1.4" fill="none" />
          {hilo.bombillos.map((b, i) => (
            <g key={i} transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)})`}>
              <circle className="fr-nav-brillo" cx="0" cy="6" r="11" fill="url(#fr-brillo)" style={{ animationDelay: `${b.retraso.toFixed(2)}s` }} />
              <rect x="-1.6" y="-1" width="3.2" height="3" fill="#3A3833" />
              <ellipse cx="0" cy="6" rx="2.6" ry="4" fill={b.color} />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
}

/**
 * Animaciones de la temporada: luces que titilan despacio y esferas que se
 * mecen. Todo se queda quieto si la persona pidió menos movimiento en su
 * teléfono o computador.
 */
export function EstilosNavidad() {
  return (
    <style>{`
      @keyframes fr-nav-titilar { 0%, 100% { opacity: var(--o, .35); } 50% { opacity: calc(var(--o, .35) * .25); } }
      @keyframes fr-nav-brillar { 0%, 100% { opacity: 1; } 50% { opacity: .25; } }
      @keyframes fr-nav-mecer { 0%, 100% { transform: rotate(-2.5deg); } 50% { transform: rotate(2.5deg); } }
      @keyframes fr-nav-destello { 0%, 100% { opacity: 0; transform: scale(.4) rotate(0deg); } 45%, 55% { opacity: .9; transform: scale(1) rotate(20deg); } }
      .fr-nav-titila { animation: fr-nav-titilar 4.5s ease-in-out infinite; }
      .fr-nav-brillo { animation: fr-nav-brillar 3.2s ease-in-out infinite; }
      .fr-nav-esfera { transform-origin: 50% 0; animation: fr-nav-mecer 6s ease-in-out infinite; }
      .fr-nav-destello { animation: fr-nav-destello 5s ease-in-out infinite; }
      @media (prefers-reduced-motion: reduce) {
        .fr-nav-titila, .fr-nav-brillo, .fr-nav-esfera, .fr-nav-destello { animation: none; }
        .fr-nav-destello { opacity: .7; }
      }
    `}</style>
  );
}

/** Destello de cuatro puntas, color miel. */
function Destello({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true">
      <path d="M0 -10C1 -2 2 -1 10 0C2 1 1 2 0 10C-1 2 -2 1 -10 0C-2 -1 -1 -2 0 -10Z" fill={NAVIDAD.miel} />
    </svg>
  );
}

/** Luces desenfocadas de fondo (puntos cobre) que titilan despacio, y algunos destellos. */
export function LucesNavidad({ destellos = 7 }: { destellos?: number }) {
  const { puntos, brillos } = React.useMemo(() => {
    const azar = crearAzar(2412);
    const puntos = Array.from({ length: 44 }, () => ({
      x: azar() * 100,
      y: azar() * 100,
      r: 2 + azar() * 7,
      o: 0.12 + azar() * 0.3,
      titila: azar() < 0.55,
      retraso: azar() * 4.5,
    }));
    const brillos = Array.from({ length: destellos }, () => ({
      x: 4 + azar() * 92,
      y: 12 + azar() * 80,
      s: 9 + azar() * 9,
      retraso: azar() * 5,
    }));
    return { puntos, brillos };
  }, [destellos]);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {puntos.map((p, i) => (
        <span
          key={i}
          className={`absolute rounded-full ${p.titila ? "fr-nav-titila" : ""}`}
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.r * 2,
            height: p.r * 2,
            background: NAVIDAD.cobre,
            opacity: p.o,
            ["--o" as string]: p.o,
            animationDelay: `${p.retraso.toFixed(2)}s`,
            filter: p.r > 6 ? "blur(1.5px)" : undefined,
            boxShadow: p.r > 4 ? `0 0 ${p.r * 2}px ${NAVIDAD.cobre}` : undefined,
          } as React.CSSProperties}
        />
      ))}
      {brillos.map((b, i) => (
        <span
          key={`d${i}`}
          className="absolute fr-nav-destello"
          style={{ left: `${b.x}%`, top: `${b.y}%`, animationDelay: `${b.retraso.toFixed(2)}s` }}
        >
          <Destello size={b.s} />
        </span>
      ))}
    </div>
  );
}

/** Esfera navideña colgando de un hilo fino, que se mece despacio. */
export function EsferaColgante({
  hilo,
  tam,
  color,
  retraso = 0,
  className = "",
}: {
  hilo: number;
  tam: number;
  color: "cobre" | "pino" | "hueso";
  retraso?: number;
  className?: string;
}) {
  const relleno = color === "cobre" ? NAVIDAD.cobre : color === "pino" ? NAVIDAD.pino : "#D9D1C3";
  const sombra = color === "cobre" ? "#8E6440" : color === "pino" ? NAVIDAD.pinoOscuro : "#A9A192";
  // Id propio por esfera: si dos esferas compartieran el degradado y la primera
  // estuviera oculta (celular), la segunda saldría sin color.
  const id = `fr-esfera-${React.useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute fr-nav-esfera ${className}`} style={{ animationDelay: `${retraso}s` }}>
      <svg width={tam} height={hilo + tam + 6} viewBox={`0 0 ${tam} ${hilo + tam + 6}`}>
        <defs>
          <radialGradient id={id} cx="35%" cy="32%" r="75%">
            <stop offset="0" stopColor="#FFF4DF" stopOpacity="0.85" />
            <stop offset="0.22" stopColor={relleno} />
            <stop offset="1" stopColor={sombra} />
          </radialGradient>
        </defs>
        <line x1={tam / 2} y1="0" x2={tam / 2} y2={hilo} stroke="#8B867C" strokeWidth="1" opacity="0.7" />
        <rect x={tam / 2 - tam * 0.12} y={hilo} width={tam * 0.24} height="6" rx="1" fill="#8B867C" />
        <circle cx={tam / 2} cy={hilo + 6 + tam / 2 - 1} r={tam / 2 - 1} fill={`url(#${id})`} />
        {/* Una línea fina alrededor, como las esferas grabadas */}
        <ellipse cx={tam / 2} cy={hilo + 6 + tam / 2 - 1} rx={tam / 2 - 1} ry={tam * 0.1} fill="none" stroke="#FFF4DF" strokeOpacity="0.35" strokeWidth="0.8" />
      </svg>
    </div>
  );
}

/** Moño de cinta cobre, para la franja de regalos y las etiquetas. */
export function MonoRegalo({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 64 40" aria-hidden="true" className={className}>
      <path d="M32 20C24 6 8 2 6 10C4 18 18 22 32 20Z" fill={NAVIDAD.cobre} />
      <path d="M32 20C40 6 56 2 58 10C60 18 46 22 32 20Z" fill={NAVIDAD.cobre} />
      <path d="M32 20C25 12 14 9 12 12C10 15 20 19 32 20Z" fill="#8E6440" opacity="0.55" />
      <path d="M32 20C39 12 50 9 52 12C54 15 44 19 32 20Z" fill="#8E6440" opacity="0.55" />
      <path d="M30 21L20 38L26 36L29 40L32 22Z" fill="#A97C54" />
      <path d="M34 21L44 38L38 36L35 40L32 22Z" fill="#A97C54" />
      <rect x="27" y="15" width="10" height="10" rx="3" fill={NAVIDAD.miel} />
    </svg>
  );
}

/** Días que faltan para Nochebuena (24 de diciembre), en hora de Colombia. */
export function diasParaNochebuena(hoy: string = hoyEnColombia()): number {
  const [a, m, d] = hoy.split("-").map(Number);
  const hoyUtc = Date.UTC(a, m - 1, d);
  const nochebuena = Date.UTC(a, 11, 24);
  return Math.round((nochebuena - hoyUtc) / 86400000);
}

// ----------------------------------------------------------------------------
// Ilustraciones de la guía de regalos: dibujos planos en la paleta de la marca
// (carbón, hueso, cobre, miel y pino), sin fotos para que carguen al instante.
// ----------------------------------------------------------------------------

const PAPEL = { carbon: "#232220", carbonOsc: "#1A1917", hueso: "#ECE6DA", huesoOsc: "#CFC6B5" };

/** Caja de regalo envuelta, con cinta y moño. */
function Caja({ x, y, w, h, papel, papelOsc, cinta, giro = 0, rayas = false }: {
  x: number; y: number; w: number; h: number; papel: string; papelOsc: string; cinta: string; giro?: number; rayas?: boolean;
}) {
  const tapa = Math.max(7, h * 0.2);
  const cx = x + w / 2;
  return (
    <g transform={`rotate(${giro} ${cx} ${y + h})`}>
      {/* Cuerpo */}
      <rect x={x + 2} y={y + tapa} width={w - 4} height={h - tapa} fill={papel} />
      {rayas && Array.from({ length: Math.floor(w / 9) }, (_, i) => (
        <rect key={i} x={x + 6 + i * 9} y={y + tapa} width="2.5" height={h - tapa} fill={papelOsc} opacity="0.55" />
      ))}
      <rect x={x + 2} y={y + tapa} width={w - 4} height="3" fill="#000" opacity="0.18" />
      {/* Tapa */}
      <rect x={x} y={y} width={w} height={tapa} rx="1" fill={papelOsc} />
      {/* Cinta */}
      <rect x={cx - 3.5} y={y} width="7" height={h} fill={cinta} />
      <rect x={x + 2} y={y + tapa + (h - tapa) / 2 - 3.5} width={w - 4} height="7" fill={cinta} opacity="0.92" />
      {/* Moño */}
      <path d={`M${cx} ${y}C${cx - 6} ${y - 13} ${cx - 19} ${y - 12} ${cx - 15} ${y - 4}C${cx - 13} ${y} ${cx - 6} ${y + 1} ${cx} ${y}Z`} fill={cinta} />
      <path d={`M${cx} ${y}C${cx + 6} ${y - 13} ${cx + 19} ${y - 12} ${cx + 15} ${y - 4}C${cx + 13} ${y} ${cx + 6} ${y + 1} ${cx} ${y}Z`} fill={cinta} />
      <path d={`M${cx - 1} ${y}L${cx - 9} ${y + 9}M${cx + 1} ${y}L${cx + 9} ${y + 9}`} stroke={cinta} strokeWidth="3" strokeLinecap="round" />
      <circle cx={cx} cy={y - 1} r="3.4" fill={NAVIDAD.miel} />
    </g>
  );
}

/** Ramita de pino con dos bayas, para acompañar las ilustraciones. */
function Ramita({ x, y, escala = 1, giro = 0 }: { x: number; y: number; escala?: number; giro?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro}) scale(${escala})`}>
      <path d="M0 0L30 -6" stroke={NAVIDAD.pinoOscuro} strokeWidth="1.6" strokeLinecap="round" />
      {[4, 9, 14, 19, 24].map((t) => (
        <g key={t}>
          <path d={`M${t} ${-t * 0.2}l4 -7`} stroke={NAVIDAD.pino} strokeWidth="1.4" strokeLinecap="round" />
          <path d={`M${t} ${-t * 0.2}l5 5`} stroke={NAVIDAD.pinoClaro} strokeWidth="1.4" strokeLinecap="round" />
        </g>
      ))}
      <circle cx="2" cy="2" r="3" fill={NAVIDAD.baya} />
      <circle cx="-3" cy="-1" r="2.6" fill="#8A2620" />
    </g>
  );
}

/** Ilustración: tres regalos apilados (para "¿No sabes cuál regalar?"). */
export function IlustracionRegalos({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" className={className} aria-hidden="true">
      <ellipse cx="80" cy="103" rx="66" ry="5" fill="#000" opacity="0.35" />
      <Caja x={18} y={52} w={56} h={50} papel={PAPEL.hueso} papelOsc={PAPEL.huesoOsc} cinta={NAVIDAD.cobre} rayas />
      <Caja x={78} y={36} w={52} h={66} papel={NAVIDAD.pino} papelOsc={NAVIDAD.pinoOscuro} cinta={NAVIDAD.miel} />
      <Caja x={112} y={74} w={34} h={28} papel={NAVIDAD.cobre} papelOsc="#A97C54" cinta={PAPEL.hueso} giro={4} />
      {/* Etiqueta colgando */}
      <path d="M104 46Q100 58 92 62" stroke={PAPEL.huesoOsc} strokeWidth="0.9" fill="none" />
      <g transform="translate(80 60) rotate(-14)">
        <path d="M0 0h18l5 6l-5 6h-18z" fill={PAPEL.hueso} />
        <circle cx="19" cy="6" r="1.4" fill={NAVIDAD.cobre} />
        <path d="M3 4.5h11M3 8h8" stroke="#8B867C" strokeWidth="1" />
      </g>
      <Ramita x={10} y={100} escala={0.9} giro={-8} />
    </svg>
  );
}

/** Huella de Fraganti (el logo real) pintada en un color, dentro de un SVG. */
function HuellaSvg({ id, x, y, alto, color }: { id: string; x: number; y: number; alto: number; color: string }) {
  const ancho = alto * (296 / 488);
  return (
    <g>
      <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={ancho} height={alto} style={{ maskType: "alpha" }}>
        <image href="/logo-fraganti-transparent.png" x={x} y={y} width={ancho} height={alto} preserveAspectRatio="xMidYMid meet" />
      </mask>
      <rect x={x} y={y} width={ancho} height={alto} fill={color} mask={`url(#${id})`} />
    </g>
  );
}

/** Un decant de vidrio con atomizador y la etiqueta negra de Fraganti. */
function Vial({ cx, base, alto, ancho, ml, idLogo, conMono = false }: {
  cx: number; base: number; alto: number; ancho: number; ml: string; idLogo: string; conMono?: boolean;
}) {
  const x = cx - ancho / 2;
  const arriba = base - alto;
  const cuelloAlto = alto * 0.1;
  const tapaAlto = alto * 0.11;
  const cuerpoY = arriba + cuelloAlto + tapaAlto;
  const cuerpoAlto = base - cuerpoY;
  const etiquetaY = cuerpoY + cuerpoAlto * 0.3;
  const etiquetaAlto = cuerpoAlto * 0.5;
  const logoAlto = etiquetaAlto * 0.5;
  return (
    <g>
      {/* Atomizador: botón negro y collar metálico */}
      <rect x={cx - ancho * 0.24} y={arriba} width={ancho * 0.48} height={tapaAlto} rx="1.5" fill="#2A2926" />
      <rect x={cx - ancho * 0.24} y={arriba} width={ancho * 0.12} height={tapaAlto} rx="1.5" fill="#4A4843" />
      <rect x={cx - ancho * 0.36} y={arriba + tapaAlto} width={ancho * 0.72} height={cuelloAlto} rx="1" fill="url(#fr-vial-metal)" />
      {/* Vidrio con el perfume */}
      <rect x={x} y={cuerpoY} width={ancho} height={cuerpoAlto} rx={ancho * 0.16} fill="#ECE6DA" fillOpacity="0.07" />
      <rect x={x + 1.2} y={cuerpoY + cuerpoAlto * 0.14} width={ancho - 2.4} height={cuerpoAlto * 0.86 - 1.2} rx={ancho * 0.14} fill="url(#fr-vial-jugo)" />
      <rect x={x} y={cuerpoY} width={ancho} height={cuerpoAlto} rx={ancho * 0.16} fill="none" stroke="#ECE6DA" strokeOpacity="0.4" strokeWidth="0.9" />
      <rect x={x + ancho * 0.13} y={cuerpoY + 3} width={ancho * 0.1} height={cuerpoAlto - 6} rx="1" fill="#FFFFFF" opacity="0.28" />
      {/* Etiqueta negra con la huella y la marca */}
      <rect x={x + ancho * 0.1} y={etiquetaY} width={ancho * 0.8} height={etiquetaAlto} rx="0.8" fill="#121211" />
      <HuellaSvg id={idLogo} x={cx - (logoAlto * (296 / 488)) / 2} y={etiquetaY + etiquetaAlto * 0.12} alto={logoAlto} color="#ECE6DA" />
      <text x={cx} y={etiquetaY + etiquetaAlto * 0.78} textAnchor="middle" fontSize={ancho * 0.135} fill="#ECE6DA" style={{ fontFamily: "Archivo, sans-serif", fontWeight: 600, letterSpacing: "0.06em" }}>
        FRAGANTI
      </text>
      <text x={cx} y={etiquetaY + etiquetaAlto * 0.93} textAnchor="middle" fontSize={ancho * 0.13} fill="#8B867C" style={{ fontFamily: "Archivo, sans-serif" }}>
        {ml}
      </text>
      {conMono && (
        <g transform={`translate(${cx} ${arriba + tapaAlto + cuelloAlto + 1})`}>
          <path d="M0 0C-6 -9 -17 -8 -14 -1C-12 3 -5 2 0 0Z" fill={NAVIDAD.cobre} />
          <path d="M0 0C6 -9 17 -8 14 -1C12 3 5 2 0 0Z" fill={NAVIDAD.cobre} />
          <path d="M-1 1L-7 13M1 1L6 12" stroke="#A97C54" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="0" cy="0" r="2.6" fill={NAVIDAD.miel} />
        </g>
      )}
    </g>
  );
}

/** Ilustración: dos decants con la etiqueta de Fraganti (para "Un detalle para descubrir"). */
export function IlustracionDecant({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="fr-vial-jugo" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B9824F" />
          <stop offset="0.45" stopColor={NAVIDAD.miel} />
          <stop offset="1" stopColor="#A87449" />
        </linearGradient>
        <linearGradient id="fr-vial-metal" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8B867C" />
          <stop offset="0.4" stopColor="#E4DED2" />
          <stop offset="1" stopColor="#7A756C" />
        </linearGradient>
      </defs>
      <ellipse cx="80" cy="103" rx="56" ry="5" fill="#000" opacity="0.35" />
      <Vial cx={68} base={102} alto={92} ancho={26} ml="10 ml" idLogo="fr-vial-logo-10" conMono />
      <Vial cx={100} base={102} alto={64} ancho={20} ml="5 ml" idLogo="fr-vial-logo-5" />
      <Ramita x={112} y={100} escala={0.85} giro={-12} />
      <Ramita x={48} y={101} escala={0.7} giro={190} />
    </svg>
  );
}

/** Ilustración: frasco de perfume con etiqueta de precio (para "Precios de temporada"). */
export function IlustracionFrasco({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 110" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="fr-frasco-vidrio" x1="0" x2="1">
          <stop offset="0" stopColor="#5D6B52" />
          <stop offset="0.5" stopColor={NAVIDAD.pino} />
          <stop offset="1" stopColor={NAVIDAD.pinoOscuro} />
        </linearGradient>
      </defs>
      <ellipse cx="78" cy="103" rx="58" ry="5" fill="#000" opacity="0.35" />
      {/* Tapa */}
      <rect x="64" y="12" width="28" height="22" rx="2" fill={NAVIDAD.cobre} />
      <rect x="64" y="12" width="7" height="22" rx="2" fill="#E3B88E" opacity="0.6" />
      <rect x="70" y="34" width="16" height="7" fill="#8B867C" />
      {/* Frasco */}
      <path d="M50 46Q50 40 56 40H100Q106 40 106 46V96Q106 102 100 102H56Q50 102 50 96Z" fill="url(#fr-frasco-vidrio)" />
      <path d="M50 46Q50 40 56 40H100Q106 40 106 46V96Q106 102 100 102H56Q50 102 50 96Z" fill="none" stroke="#ECE6DA" strokeOpacity="0.3" />
      <path d="M57 46V94" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="4" strokeLinecap="round" />
      <rect x="64" y="60" width="28" height="24" rx="1" fill={PAPEL.carbonOsc} />
      <text x="78" y="75.5" textAnchor="middle" fontSize="7.5" fill={PAPEL.hueso} style={{ fontFamily: "Archivo, sans-serif", fontWeight: 600, letterSpacing: "0.04em" }}>
        FRAGANTI
      </text>
      {/* Etiqueta de precio colgando de la tapa */}
      <path d="M90 22Q112 22 118 40" stroke={PAPEL.huesoOsc} strokeWidth="0.9" fill="none" />
      <g transform="translate(110 38) rotate(18)">
        <path d="M6 0h20v34h-26v-28z" fill={NAVIDAD.cobre} />
        <circle cx="9" cy="6" r="2" fill="#121211" />
        <path d="M5 15h16M5 21h12" stroke="#121211" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
        <path d="M5 27h8" stroke="#121211" strokeOpacity="0.7" strokeWidth="2" strokeLinecap="round" />
      </g>
      {/* Destellos */}
      <path d="M36 30C37 35 38 36 43 37C38 38 37 39 36 44C35 39 34 38 29 37C34 36 35 35 36 30Z" fill={NAVIDAD.miel} />
      <path d="M128 78C128.6 81 129 81.4 132 82C129 82.6 128.6 83 128 86C127.4 83 127 82.6 124 82C127 81.4 127.4 81 128 78Z" fill={NAVIDAD.miel} opacity="0.8" />
      <Ramita x={22} y={101} escala={0.9} giro={-6} />
    </svg>
  );
}

/** Ilustración: pila de regalos para los lados de la cuenta regresiva. */
export function IlustracionPila({ className = "", espejo = false }: { className?: string; espejo?: boolean }) {
  return (
    <svg viewBox="0 0 140 100" className={className} aria-hidden="true" style={espejo ? { transform: "scaleX(-1)" } : undefined}>
      <ellipse cx="70" cy="95" rx="62" ry="4" fill="#000" opacity="0.35" />
      <Caja x={8} y={46} w={62} h={48} papel={NAVIDAD.pino} papelOsc={NAVIDAD.pinoOscuro} cinta={NAVIDAD.cobre} />
      <Caja x={72} y={58} w={44} h={36} papel={PAPEL.hueso} papelOsc={PAPEL.huesoOsc} cinta={NAVIDAD.baya} rayas />
      <Caja x={22} y={20} w={36} h={26} papel={NAVIDAD.cobre} papelOsc="#A97C54" cinta={PAPEL.hueso} giro={-5} />
      <Caja x={112} y={74} w={22} h={20} papel={PAPEL.carbon} papelOsc={PAPEL.carbonOsc} cinta={NAVIDAD.miel} giro={6} />
    </svg>
  );
}

// ----------------------------------------------------------------------------
// Cuenta regresiva de la portada.
//
// Dos versiones: "gotico" (noche de luna llena, árbol torcido con luces y
// nieve; un guiño a las navidades góticas, con dibujo propio) y "sencilla"
// (la frase de siempre). Para comparar: ?contador=gotico o ?contador=sencillo.
// ----------------------------------------------------------------------------

export type EstiloContador = "gotico" | "sencillo";

/** Versión que se muestra por defecto. Cambia aquí para dejar la otra. */
export const CONTADOR_POR_DEFECTO: EstiloContador = "gotico";

export function estiloContador(): EstiloContador {
  if (typeof window !== "undefined") {
    const valor = new URLSearchParams(window.location.search).get("contador");
    if (valor === "gotico" || valor === "sencillo") return valor;
  }
  return CONTADOR_POR_DEFECTO;
}

function fraseCuenta(dias: number) {
  if (dias > 1) return { antes: "Faltan", numero: String(dias), despues: "días para Nochebuena" };
  if (dias === 1) return { antes: "Falta", numero: "1", despues: "día para Nochebuena" };
  if (dias === 0) return { antes: "", numero: "", despues: "¡Hoy es Nochebuena!" };
  return { antes: "", numero: "", despues: "Aún hay tiempo para los regalos de Reyes" };
}

/** La frase de siempre, en una línea, con el número en miel. */
export function CuentaRegresivaSencilla({ dias, className = "" }: { dias: number; className?: string }) {
  const f = fraseCuenta(dias);
  return (
    <p className={`text-[#ECE6DA] text-[19px] md:text-[22px] ${className}`} style={{ fontStretch: "112%", fontWeight: 600 }}>
      {f.numero ? (
        <>{f.antes} <span className="fr-price" style={{ color: NAVIDAD.miel }}>{f.numero} días</span> para Nochebuena</>
      ) : (
        <span style={{ color: NAVIDAD.miel }}>{f.despues}</span>
      )}
    </p>
  );
}

/** Lápida de hueso con costuras, para cada cifra. */
function LapidaCifra({ cifra, giro }: { cifra: string; giro: number }) {
  return (
    <span
      className="relative inline-flex items-center justify-center w-[64px] h-[84px] md:w-[78px] md:h-[100px] fr-got-lapida"
      style={{ transform: `rotate(${giro}deg)` }}
    >
      <svg viewBox="0 0 78 100" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <path d="M6 98V34C6 14 20 3 39 3C58 3 72 14 72 34V98Z" fill="#E6DDCB" />
        <path d="M6 98V34C6 14 20 3 39 3C58 3 72 14 72 34V98Z" fill="none" stroke="#121211" strokeOpacity="0.25" strokeWidth="1.2" />
        {/* Costura cobre alrededor, como un remiendo */}
        <path d="M12 94V35C12 18 24 9 39 9C54 9 66 18 66 35V94" fill="none" stroke={NAVIDAD.cobre} strokeWidth="1.6" strokeDasharray="4 3.5" />
        {/* Una grieta pequeña */}
        <path d="M60 22l-5 6l3 4l-4 5" fill="none" stroke="#121211" strokeOpacity="0.35" strokeWidth="1" />
        {/* Nieve acumulada arriba */}
        <path d="M14 22C20 12 30 8 39 8C50 8 58 12 64 22C58 19 52 21 47 18C42 21 36 17 31 20C25 17 19 21 14 22Z" fill="#FFFFFF" opacity="0.9" />
      </svg>
      <span className="relative fr-got-cifra text-[54px] md:text-[66px] leading-none text-[#121211] translate-y-[6px]">{cifra}</span>
    </span>
  );
}

/** Copos de nieve que caen despacio (quietos si se pidió menos movimiento). */
function Nieve({ copos = 26 }: { copos?: number }) {
  const lista = React.useMemo(() => {
    const azar = crearAzar(1031);
    return Array.from({ length: copos }, () => ({
      x: azar() * 100,
      r: 1 + azar() * 2.2,
      dur: 7 + azar() * 8,
      retraso: -azar() * 15,
      o: 0.35 + azar() * 0.5,
    }));
  }, [copos]);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {lista.map((c, i) => (
        <span
          key={i}
          className="absolute top-0 rounded-full bg-white fr-got-copo"
          style={{ left: `${c.x}%`, width: c.r * 2, height: c.r * 2, opacity: c.o, animationDuration: `${c.dur}s`, animationDelay: `${c.retraso}s` }}
        />
      ))}
    </div>
  );
}

/** Paisaje de fondo: luna, colinas, árbol seco con luces y murciélagos, a la derecha (el texto va a la izquierda). */
function PaisajeGotico() {
  return (
    <svg viewBox="0 0 480 170" preserveAspectRatio="xMaxYMax slice" className="absolute inset-0 w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id="fr-got-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#F3E7C9" stopOpacity="0.45" />
          <stop offset="1" stopColor="#F3E7C9" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Estrellas */}
      {[[210, 24], [250, 52], [300, 18], [180, 60], [460, 100], [330, 70], [140, 20]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.9" fill="#ECE6DA" opacity="0.7" className="fr-nav-brillo" style={{ animationDelay: `${i * 0.6}s` }} />
      ))}
      {/* Luna llena con halo */}
      <circle cx="372" cy="56" r="62" fill="url(#fr-got-halo)" />
      <circle cx="372" cy="56" r="32" fill="#EFE4C8" />
      <circle cx="362" cy="47" r="6" fill="#D9CCAA" opacity="0.6" />
      <circle cx="383" cy="66" r="4.5" fill="#D9CCAA" opacity="0.5" />
      <circle cx="378" cy="40" r="2.5" fill="#D9CCAA" opacity="0.5" />
      {/* Murciélagos cruzando la luna */}
      {[[340, 30, 0.9], [318, 46, 0.6], [400, 24, 0.5]].map(([x, y, s], i) => (
        <path key={i} transform={`translate(${x} ${y}) scale(${s})`} d="M0 0C-4 -6 -10 -6 -14 -2C-11 -2 -9 0 -8 2C-6 0 -3 0 0 3C3 0 6 0 8 2C9 0 11 -2 14 -2C10 -6 4 -6 0 0Z" fill="#0B0B0D" />
      ))}
      {/* Colinas */}
      <path d="M0 140C60 122 120 136 190 126C260 116 310 136 370 126C420 118 455 130 480 124V170H0Z" fill="#1E2230" />
      <path d="M0 156C80 144 150 158 230 150C310 142 370 160 430 152C455 149 470 151 480 152V170H0Z" fill="#14161E" />
      {/* Árbol seco y torcido, con ramas que se enroscan */}
      <g stroke="#0B0B0D" strokeLinecap="round" fill="none">
        <path d="M440 170C444 146 436 130 446 112C452 100 448 88 454 78" strokeWidth="6" />
        <path d="M446 112C430 106 418 108 412 98C408 90 414 85 420 89" strokeWidth="3.2" />
        <path d="M450 96C462 92 470 96 474 86C476 80 471 76 467 79" strokeWidth="2.6" />
        <path d="M454 78C452 68 459 62 457 54C456 49 451 49 451 53" strokeWidth="2.2" />
        <path d="M442 132C426 130 416 134 406 126C402 122 405 117 410 120" strokeWidth="2.8" />
      </g>
      {/* Luces colgando entre las ramas */}
      <path d="M420 89Q440 104 467 79" stroke="#2A2620" strokeWidth="0.9" fill="none" />
      <path d="M410 120Q428 136 446 128" stroke="#2A2620" strokeWidth="0.9" fill="none" />
      {([[428, 95, NAVIDAD.miel], [440, 98, NAVIDAD.baya], [452, 94, NAVIDAD.pinoClaro], [462, 86, NAVIDAD.miel],
        [416, 126, NAVIDAD.baya], [428, 130, NAVIDAD.miel], [440, 129, NAVIDAD.pinoClaro]] as [number, number, string][]).map(([x, y, c], i) => (
        <g key={i}>
          <circle cx={x} cy={y + 2} r="5.5" fill={c} opacity="0.3" className="fr-nav-brillo" style={{ animationDelay: `${(i * 0.45).toFixed(2)}s` }} />
          <circle cx={x} cy={y + 2} r="2" fill={c} />
        </g>
      ))}
      {/* Nieve en el suelo */}
      <path d="M0 164C80 159 160 166 240 162C320 158 400 166 480 161V170H0Z" fill="#E6DDCB" opacity="0.2" />
    </svg>
  );
}

/**
 * Cuenta regresiva gótica: las cifras en lápidas de hueso con costuras
 * cobre, sobre una noche de luna llena con un árbol torcido lleno de luces.
 * Inspiración: las navidades "de Halloween"; todo el dibujo es propio.
 */
export function CuentaRegresivaGotica({ dias, className = "" }: { dias: number; className?: string }) {
  const f = fraseCuenta(dias);
  const cifras = f.numero.split("");
  const giros = [-4, 3, -2];
  return (
    <div
      className={`relative overflow-hidden rounded-[3px] border ${className}`}
      style={{ borderColor: "rgba(196,149,106,.35)", background: "linear-gradient(180deg, #0F1119 0%, #1A1B26 60%, #15161D 100%)" }}
      role="timer"
      aria-label={f.numero ? `${f.antes} ${f.numero} ${f.despues}` : f.despues}
    >
      <style>{`
        @keyframes fr-got-caer { from { transform: translate3d(0,-10px,0); } to { transform: translate3d(14px,230px,0); } }
        @keyframes fr-got-flotar { 0%, 100% { translate: 0 0; } 50% { translate: 0 -3px; } }
        .fr-got-copo { animation: fr-got-caer linear infinite; }
        .fr-got-lapida { animation: fr-got-flotar 5s ease-in-out infinite; }
        .fr-got-cifra { font-family: "Mountains of Christmas", "Archivo", serif; font-weight: 700; }
        @media (prefers-reduced-motion: reduce) { .fr-got-copo, .fr-got-lapida { animation: none; } }
      `}</style>
      <PaisajeGotico />
      <Nieve />
      <div className="relative px-5 py-6 md:px-7 md:py-7 min-h-[150px] md:min-h-[170px] flex items-center gap-4 md:gap-6">
        {cifras.length > 0 && (
          <div className="flex items-end gap-1.5 md:gap-2 shrink-0" aria-hidden="true">
            {cifras.map((c, i) => <LapidaCifra key={i} cifra={c} giro={giros[i % giros.length]} />)}
          </div>
        )}
        <div className="min-w-0" aria-hidden="true">
          {f.antes && <p className="fr-got-cifra text-[22px] md:text-[26px] leading-none" style={{ color: NAVIDAD.miel }}>{f.antes}</p>}
          <p className="fr-got-cifra text-[23px] md:text-[32px] leading-[1.05] max-w-[11ch] sm:max-w-none text-[#ECE6DA] mt-1 [text-shadow:0_2px_8px_rgba(0,0,0,.6)]">{f.despues}</p>
        </div>
      </div>
    </div>
  );
}
