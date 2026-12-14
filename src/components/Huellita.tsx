// ============================================================================
// Huellita: la mascota de Fraganti y la cara del asesor olfativo.
// Es la huella del logo con forma de frasco, con carita. Tres estados:
//   - "tranquila": flota suave y parpadea
//   - "pensando": mira hacia arriba y suelta un "spritz" del atomizador
//   - "feliz": ojitos cerrados de alegría (cuando recomienda)
// Dibujada en SVG, sin imágenes: pesa casi nada y se ve nítida en cualquier tamaño.
// ============================================================================

import React, { useId } from "react";

export type EstadoHuellita = "tranquila" | "pensando" | "feliz";

export const NOMBRE_MASCOTA = "Huellita";

export function Huellita({ estado = "tranquila", size = 48, flotar = false, className = "" }: {
  estado?: EstadoHuellita;
  size?: number;
  /** Movimiento suave de arriba a abajo (para la versión grande). */
  flotar?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const hueso = "#ECE6DA";
  const surco = "#C9BEA8";
  const tinta = "#1A1917";
  const mejillas = "#E3A08F";
  return (
    <svg
      viewBox="0 0 64 80"
      width={size}
      height={(size * 80) / 64}
      className={`huellita ${flotar ? "huellita-flota" : ""} huellita-${estado} ${className}`}
      role="img"
      aria-label={NOMBRE_MASCOTA}
    >
      <defs>
        <clipPath id={`cuerpo-${id}`}>
          <path d="M32 23c13 0 22 10.5 22 26.5C54 66 44 77 32 77S10 66 10 49.5C10 33.5 19 23 32 23z" />
        </clipPath>
      </defs>

      {/* Spritz del atomizador (solo pensando) */}
      <g className="huellita-spritz" fill={hueso}>
        <circle cx="50" cy="6" r="1.6" />
        <circle cx="56" cy="3" r="1.1" />
        <circle cx="55" cy="10" r="1.2" />
      </g>

      {/* Tapa y cuello, como en el logo */}
      <rect x="20" y="3" width="24" height="9" rx="1.5" fill="none" stroke={hueso} strokeWidth="3.2" />
      <path d="M25.5 15.5v3.5h13v-3.5" fill="none" stroke={hueso} strokeWidth="3.2" strokeLinejoin="round" />

      {/* Cuerpo: la huella */}
      <path d="M32 23c13 0 22 10.5 22 26.5C54 66 44 77 32 77S10 66 10 49.5C10 33.5 19 23 32 23z" fill={hueso} />
      <g clipPath={`url(#cuerpo-${id})`} fill="none" stroke={surco} strokeWidth="1.8" strokeLinecap="round">
        <path d="M8 76c4-10 12-16 24-16s20 6 24 16" />
        <path d="M13 80c3-8 10-13 19-13s16 5 19 13" />
        <path d="M19 82c2-5 7-8 13-8s11 3 13 8" />
      </g>

      {/* Carita */}
      <g className="huellita-ojos" fill={tinta}>
        {estado === "feliz" ? (
          <g fill="none" stroke={tinta} strokeWidth="2.2" strokeLinecap="round">
            <path d="M21.5 46.5q3-3.5 6 0" />
            <path d="M36.5 46.5q3-3.5 6 0" />
          </g>
        ) : (
          <g className="huellita-parpado">
            <ellipse cx={estado === "pensando" ? 26 : 24.5} cy={estado === "pensando" ? 44 : 45.5} rx="2.4" ry="3" />
            <ellipse cx={estado === "pensando" ? 41 : 39.5} cy={estado === "pensando" ? 44 : 45.5} rx="2.4" ry="3" />
            <circle cx={estado === "pensando" ? 26.3 : 25.3} cy={estado === "pensando" ? 42.4 : 44.4} r="0.8" fill={hueso} />
            <circle cx={estado === "pensando" ? 41.3 : 40.3} cy={estado === "pensando" ? 42.4 : 44.4} r="0.8" fill={hueso} />
          </g>
        )}
      </g>
      <circle cx="19" cy="52" r="2.8" fill={mejillas} opacity="0.55" />
      <circle cx="45" cy="52" r="2.8" fill={mejillas} opacity="0.55" />
      {estado === "pensando" ? (
        <path d="M29 52.5q3.5 1.8 7 -0.5" fill="none" stroke={tinta} strokeWidth="2.2" strokeLinecap="round" />
      ) : (
        <path d={estado === "feliz" ? "M27 52q5 6 10 0" : "M28 52.5q4 3.5 8 0"} fill="none" stroke={tinta} strokeWidth="2.2" strokeLinecap="round" />
      )}
    </svg>
  );
}

/** Animaciones de Huellita. Se monta una sola vez (dentro del chat). */
export function EstilosHuellita() {
  return (
    <style>{`
      .huellita { overflow: visible; }
      .huellita-flota { animation: huellita-flota 4s ease-in-out infinite; }
      @keyframes huellita-flota { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-6px) } }
      .huellita-parpado { transform-origin: 32px 45px; animation: huellita-parpadeo 5s infinite; }
      @keyframes huellita-parpadeo { 0%,92%,100% { transform: scaleY(1) } 95% { transform: scaleY(0.1) } }
      .huellita-spritz { opacity: 0; }
      .huellita-pensando .huellita-spritz { animation: huellita-spritz 1.2s ease-out infinite; }
      @keyframes huellita-spritz { 0% { opacity: 0; transform: translate(0,4px) } 30% { opacity: .9 } 100% { opacity: 0; transform: translate(4px,-3px) } }
      .huellita-feliz { animation: huellita-salto .6s ease-out 1; }
      @keyframes huellita-salto { 0%,100% { transform: translateY(0) } 40% { transform: translateY(-5px) } }
      @media (prefers-reduced-motion: reduce) {
        .huellita-flota, .huellita-parpado, .huellita-pensando .huellita-spritz, .huellita-feliz { animation: none; }
      }
      .burbuja-entra { animation: burbuja-entra .28s ease-out both; }
      @keyframes burbuja-entra { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
      .puntos-escribiendo span { animation: puntos 1.1s infinite ease-in-out; }
      .puntos-escribiendo span:nth-child(2) { animation-delay: .15s }
      .puntos-escribiendo span:nth-child(3) { animation-delay: .3s }
      @keyframes puntos { 0%,60%,100% { transform: translateY(0); opacity: .45 } 30% { transform: translateY(-3px); opacity: 1 } }
    `}</style>
  );
}
