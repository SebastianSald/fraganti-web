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
