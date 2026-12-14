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

/** Guirnalda de pino con piñas, bayas y canela, como la del catálogo de temporada. */
export function GuirnaldaNavidad({ className = "" }: { className?: string }) {
  const ANCHO = 1600;
  const ALTO = 84;
  const { ramas, adornos } = React.useMemo(() => dibujarGuirnalda(ANCHO, ALTO), []);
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
    </svg>
  );
}

/** Luces desenfocadas de fondo (puntos cobre), quietas, como en el catálogo. */
export function LucesNavidad() {
  const puntos = React.useMemo(() => {
    const azar = crearAzar(2412);
    return Array.from({ length: 34 }, () => ({
      x: azar() * 100,
      y: azar() * 100,
      r: 2 + azar() * 7,
      o: 0.12 + azar() * 0.28,
    }));
  }, []);
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {puntos.map((p, i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.r * 2,
            height: p.r * 2,
            background: NAVIDAD.cobre,
            opacity: p.o,
            filter: p.r > 6 ? "blur(1px)" : undefined,
          }}
        />
      ))}
    </div>
  );
}
