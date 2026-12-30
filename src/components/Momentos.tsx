// ============================================================================
// "¿Para qué momento lo quieres?" — sección fija, después del catálogo.
//
// Cuatro escenas dibujadas (sin fotos, cargan al instante). Al tocar una, el
// catálogo queda filtrado por las familias olfativas que van con ese momento.
// Para cambiar qué sale en cada una, edita `familias` (los nombres son los del
// filtro "Familia olfativa", ver src/data/notas.ts).
// ============================================================================

import React from "react";
import { ChevronRight } from "lucide-react";

export interface Momento {
  id: string;
  titulo: string;
  texto: string;
  familias: string[];
  Escena: () => React.ReactElement;
}

const ESTILOS = `
  .fr-mo { display: block; width: 100%; height: 100%; text-align: left; border-radius: 3px; overflow: hidden; background: #1D1C1A;
    border: 1px solid #2F2E2B; transition: border-color .2s; }
  .fr-mo:hover, .fr-mo:focus-visible { border-color: #ECE6DA; outline: none; }
  .fr-mo svg.escena { display: block; width: 100%; height: auto; }
  .fr-mo-frasco { transform-box: fill-box; transform-origin: 50% 100%; transition: transform .45s cubic-bezier(.3,1.5,.5,1); }
  .fr-mo:hover .fr-mo-frasco { transform: translateY(-5px) rotate(-3deg); }
  .fr-mo-late, .fr-mo-titila, .fr-mo-llama { transform-box: fill-box; transform-origin: 50% 50%; }
  .fr-mo-llama { transform-origin: 50% 100%; animation: fr-mo-llama 1.7s ease-in-out infinite; }
  .fr-mo-late { animation: fr-mo-late 5s ease-in-out infinite; }
  .fr-mo-titila { animation: fr-mo-titila 3.6s ease-in-out infinite; }
  .fr-mo-ola { animation: fr-mo-ola 6s ease-in-out infinite alternate; }
  .fr-mo-vapor { animation: fr-mo-vapor 4s ease-in-out infinite; }
  @keyframes fr-mo-late { 0%, 100% { transform: scale(1); opacity: .75; } 50% { transform: scale(1.12); opacity: 1; } }
  @keyframes fr-mo-titila { 0%, 100% { opacity: .25; } 50% { opacity: 1; } }
  @keyframes fr-mo-llama { 0%, 100% { transform: scale(1, 1) rotate(-2deg); } 35% { transform: scale(.88, 1.1) rotate(2deg); } 70% { transform: scale(1.06, .94); } }
  @keyframes fr-mo-ola { from { transform: translateX(-14px); } to { transform: translateX(14px); } }
  @keyframes fr-mo-vapor { 0% { transform: translateY(8px); opacity: 0; } 45% { opacity: .7; } 100% { transform: translateY(-12px); opacity: 0; } }
`;

/** El frasco que se repite en las cuatro escenas; solo cambia el color del perfume. */
function Frasco({ id, x, claro, oscuro }: { id: string; x: number; claro: string; oscuro: string }) {
  return (
    <g transform={`translate(${x} 134)`}>
      <ellipse cx="38" cy="120" rx="50" ry="6" fill="#000" opacity=".35" />
      <g className="fr-mo-frasco">
        <defs>
          <linearGradient id={`${id}-jugo`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={claro} /><stop offset="1" stopColor={oscuro} />
          </linearGradient>
          <linearGradient id={`${id}-tapa`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#0E0D0C" /><stop offset=".35" stopColor="#5A554C" /><stop offset="1" stopColor="#0E0D0C" />
          </linearGradient>
        </defs>
        <rect x="24" y="0" width="28" height="26" rx="2" fill={`url(#${id}-tapa)`} />
        <rect x="29" y="26" width="18" height="8" fill="#C9A878" />
        <rect x="0" y="34" width="76" height="86" rx="8" fill={`url(#${id}-jugo)`} />
        <rect x="1" y="35" width="74" height="84" rx="7" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="2" />
        <rect x="8" y="42" width="7" height="68" rx="3.5" fill="#fff" opacity=".4" />
        <rect x="21" y="62" width="40" height="34" rx="1.5" fill="#121211" />
        <image href="/logo-fraganti-transparent.png" x="31" y="65" width="20" height="28" preserveAspectRatio="xMidYMid meet" style={{ filter: "brightness(0) invert(.92)" }} />
      </g>
    </g>
  );
}

const Lienzo = ({ children }: { children: React.ReactNode }) => (
  <svg className="escena" viewBox="0 0 320 270" aria-hidden="true">{children}</svg>
);

function EscenaCalor() {
  return (
    <Lienzo>
      <defs>
        <linearGradient id="mo1-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F08A4B" /><stop offset=".65" stopColor="#FFC76B" /><stop offset="1" stopColor="#FFE3A3" /></linearGradient>
        <linearGradient id="mo1-mar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3FA7A0" /><stop offset="1" stopColor="#14595F" /></linearGradient>
        <radialGradient id="mo1-sol"><stop offset="0" stopColor="#FFF8DC" /><stop offset=".4" stopColor="#FFE48F" stopOpacity=".8" /><stop offset="1" stopColor="#FFE48F" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="320" height="270" fill="url(#mo1-cielo)" />
      <circle className="fr-mo-late" cx="216" cy="96" r="88" fill="url(#mo1-sol)" />
      <circle cx="216" cy="96" r="35" fill="#FFF6D2" />
      <rect y="156" width="320" height="114" fill="url(#mo1-mar)" />
      <g className="fr-mo-ola" stroke="#FFF1C4" strokeWidth="3" strokeLinecap="round" opacity=".75">
        <path d="M186 168h60M200 180h34M176 193h26M222 193h36M206 207h22" />
      </g>
      <path d="M-10 234C60 214 130 222 190 236C240 247 290 240 330 230V280H-10Z" fill="#E9C48C" />
      {/* Media naranja en la arena */}
      <g transform="translate(222 226)">
        <circle r="27" fill="#F07F23" /><circle r="23" fill="#FFE9BF" />
        {[0, 60, 120, 180, 240, 300].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 -3L-8.5 -17Q0 -23 8.5 -17Z" fill="#FFA23A" />)}
      </g>
      <Frasco id="mo1" x={74} claro="#FFF0A8" oscuro="#F2A130" />
    </Lienzo>
  );
}

function EscenaDiario() {
  return (
    <Lienzo>
      <defs>
        <linearGradient id="mo2-pared" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8FA57B" /><stop offset="1" stopColor="#4C6148" /></linearGradient>
        <linearGradient id="mo2-luz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#CFE7EE" /><stop offset="1" stopColor="#FFF3D1" /></linearGradient>
        <linearGradient id="mo2-mesa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B98555" /><stop offset="1" stopColor="#7D5232" /></linearGradient>
      </defs>
      <rect width="320" height="270" fill="url(#mo2-pared)" />
      <rect x="150" y="22" width="138" height="150" rx="3" fill="#F6EEDF" />
      <rect x="158" y="30" width="122" height="134" fill="url(#mo2-luz)" />
      <path d="M158 142C180 122 204 128 222 138C244 124 262 128 280 136V164H158Z" fill="#89B07A" />
      <path d="M219 30V164M158 92H280" stroke="#F6EEDF" strokeWidth="6" />
      <path className="fr-mo-late" d="M158 30L280 30L200 236L20 236Z" fill="#FFF3D1" opacity=".22" style={{ mixBlendMode: "screen" }} />
      <rect y="226" width="320" height="44" fill="url(#mo2-mesa)" />
      {/* Florero */}
      <g transform="translate(30 0)">
        <path d="M22 200C18 168 10 150 6 132M22 200C24 168 28 144 30 116M22 200C28 176 40 160 50 146" stroke="#2F4430" strokeWidth="3" fill="none" />
        {[[6, 128, "#F4C6C1"], [30, 110, "#FFF3E6"], [51, 141, "#F0A9A0"]].map(([x, y, c]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            {[0, 72, 144, 216, 288].map((a) => <ellipse key={a} transform={`rotate(${a})`} cy="-8" rx="6" ry="9" fill={c as string} />)}
            <circle r="4.5" fill="#E8B04B" />
          </g>
        ))}
        <path d="M8 188H36L40 234Q22 240 4 234Z" fill="#E9F1EE" opacity=".9" />
      </g>
      {/* Tinto */}
      <g transform="translate(216 196)">
        <g className="fr-mo-vapor" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" fill="none"><path d="M18 -8C10 -18 26 -24 18 -36" /><path d="M34 -8C26 -18 42 -24 34 -36" /></g>
        <path d="M50 10H60C70 10 70 28 58 28H48" fill="none" stroke="#F6EEDF" strokeWidth="6" />
        <path d="M0 0H52L47 36Q26 44 5 36Z" fill="#F6EEDF" /><ellipse cx="26" cy="1" rx="26" ry="5.5" fill="#4A2A18" />
      </g>
      <Frasco id="mo2" x={112} claro="#FBE3E0" oscuro="#D98C86" />
    </Lienzo>
  );
}

function EscenaCita() {
  return (
    <Lienzo>
      <defs>
        <radialGradient id="mo3-f" cx=".7" cy=".5" r=".9"><stop offset="0" stopColor="#C2473A" /><stop offset=".55" stopColor="#6E1F2B" /><stop offset="1" stopColor="#2C0D18" /></radialGradient>
        <radialGradient id="mo3-luz"><stop offset="0" stopColor="#FFD98A" stopOpacity=".95" /><stop offset="1" stopColor="#FFB45E" stopOpacity="0" /></radialGradient>
        <linearGradient id="mo3-vino" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E0455A" /><stop offset="1" stopColor="#7C1230" /></linearGradient>
      </defs>
      <rect width="320" height="270" fill="url(#mo3-f)" />
      {[[40, 50, 13], [92, 28, 8], [150, 62, 11], [282, 44, 14], [30, 122, 7], [292, 130, 9]].map(([x, y, r], i) => (
        <circle key={i} className="fr-mo-titila" style={{ animationDelay: `${-i * 0.7}s` }} cx={x} cy={y} r={r} fill="#FFC46B" opacity=".4" />
      ))}
      <circle className="fr-mo-late" cx="196" cy="122" r="84" fill="url(#mo3-luz)" />
      <path d="M0 232H320V270H0Z" fill="#3A1119" /><path d="M0 232H320" stroke="#E39A6A" strokeOpacity=".5" strokeWidth="2" />
      {/* Vela */}
      <rect x="185" y="152" width="22" height="82" rx="3" fill="#F8E6C8" /><path d="M185 156q5 14 9 2q4 20 13 -2v-4h-22z" fill="#fff" opacity=".7" />
      <path className="fr-mo-llama" d="M196 104C208 122 209 134 203 143Q196 151 189 143C183 134 186 120 196 104Z" fill="#FFB02E" />
      <path className="fr-mo-llama" d="M196 122C202 132 202 138 199 143Q196 147 193 143C190 138 191 131 196 122Z" fill="#FFF6D0" />
      {/* Copa */}
      <g transform="translate(232 130)">
        <path d="M4 34C4 62 16 70 28 70C40 70 52 62 52 34Z" fill="url(#mo3-vino)" />
        <path d="M6 4C0 48 10 70 28 70C46 70 56 48 50 4Z" fill="#fff" fillOpacity=".1" stroke="#FFE6D0" strokeOpacity=".85" strokeWidth="2.5" />
        <path d="M28 70V102M12 104H44" stroke="#FFE6D0" strokeWidth="3.5" strokeLinecap="round" /><path d="M13 16Q10 34 14 48" stroke="#fff" strokeOpacity=".6" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>
      <Frasco id="mo3" x={70} claro="#FFC27A" oscuro="#A8461F" />
    </Lienzo>
  );
}

function EscenaNoche() {
  const edificios: [number, number, number][] = [[-4, 118, 44], [40, 92, 36], [150, 104, 34], [184, 70, 40], [224, 122, 34], [258, 88, 38], [296, 112, 30]];
  return (
    <Lienzo>
      <defs>
        <linearGradient id="mo4-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#141A4A" /><stop offset=".6" stopColor="#4A2C73" /><stop offset="1" stopColor="#A3486F" /></linearGradient>
        <radialGradient id="mo4-luna"><stop offset="0" stopColor="#E9E4FF" stopOpacity=".8" /><stop offset="1" stopColor="#B9A8FF" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="320" height="270" fill="url(#mo4-cielo)" />
      {[[28, 40], [70, 22], [150, 34], [176, 60], [204, 20], [296, 60], [120, 70], [16, 84]].map(([x, y], i) => (
        <path key={i} className="fr-mo-titila" style={{ animationDelay: `${-i * 0.55}s` }} transform={`translate(${x} ${y})`} d="M0 -5.5L1.3 -1.3L5.5 0L1.3 1.3L0 5.5L-1.3 1.3L-5.5 0L-1.3 -1.3Z" fill="#FFF4D0" />
      ))}
      <circle className="fr-mo-late" cx="250" cy="50" r="56" fill="url(#mo4-luna)" />
      <path d="M262 26A26 26 0 1 0 274 64A21 21 0 1 1 262 26Z" fill="#FFF6DC" />
      {edificios.map(([x, y, w], e) => (
        <g key={x}>
          <rect x={x} y={y} width={w} height={270 - y} fill={e % 2 ? "#1B1536" : "#241B45"} />
          {[0, 1, 2, 3, 4, 5].map((f) => [0, 1].map((c) => (
            (f * 3 + c * 2 + e) % 4 !== 0 && y + 12 + f * 20 < 222 ? (
              <rect key={`${f}${c}`} className={(f + c + e) % 3 === 0 ? "fr-mo-titila" : undefined} style={{ animationDelay: `${-(f + e) * 0.6}s` }}
                x={x + w * (c ? 0.58 : 0.2)} y={y + 12 + f * 20} width={w * 0.22} height="9" fill="#FFC861" />
            ) : null
          )))}
        </g>
      ))}
      <path d="M0 236H320V270H0Z" fill="#0E0B1E" /><path d="M0 236H320" stroke="#FF8FB1" strokeOpacity=".7" strokeWidth="2" />
      <Frasco id="mo4" x={84} claro="#B79BFF" oscuro="#3B1F7A" />
    </Lienzo>
  );
}

export const MOMENTOS: Momento[] = [
  { id: "calor", titulo: "Para el calor", texto: "Cítricos, frescos y frutales que refrescan y no cansan.", familias: ["Cítrica", "Fresca", "Frutal"], Escena: EscenaCalor },
  { id: "diario", titulo: "Para todos los días", texto: "Florales, aromáticos y limpios, para el trabajo o el estudio.", familias: ["Floral", "Aromática", "Almizclada"], Escena: EscenaDiario },
  { id: "cita", titulo: "Para una cita", texto: "Dulces y cálidos, de los que dan ganas de acercarse.", familias: ["Gourmand"], Escena: EscenaCita },
  { id: "noche", titulo: "Para salir de noche", texto: "Maderas, especias y ámbar, con más presencia.", familias: ["Amaderada", "Oriental", "Especiada"], Escena: EscenaNoche },
];

export function SeccionMomentos({ cuantos, onElegir }: {
  /** Cuántos frascos disponibles hay para esas familias. */
  cuantos: (familias: string[]) => number;
  onElegir: (familias: string[]) => void;
}) {
  const visibles = MOMENTOS.map((m) => ({ ...m, total: cuantos(m.familias) })).filter((m) => m.total > 0);
  if (visibles.length === 0) return null;
  return (
    <div id="momentos" className="border-t border-[#2F2E2B] scroll-mt-16">
      <style>{ESTILOS}</style>
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-12 py-16 md:py-24">
        <p className="fr-label mb-3">Elige por ocasión</p>
        <h2 className="font-serif text-[clamp(28px,4vw,44px)] text-[#ECE6DA] mb-4">¿Para qué momento lo quieres?</h2>
        <p className="text-[#8B867C] max-w-xl mb-9 md:mb-12">Toca una escena y te mostramos los perfumes que mejor le van.</p>
        <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
          {visibles.map(({ id, titulo, texto, familias, total, Escena }) => (
            <li key={id}>
              <button type="button" className="fr-mo" onClick={() => onElegir(familias)}>
                <span className="flex flex-col h-full">
                  <Escena />
                  <span className="flex flex-col flex-1 p-3.5 sm:p-5">
                    <span className="block text-[16px] sm:text-[19px] leading-tight text-[#ECE6DA]" style={{ fontStretch: "112%", fontWeight: 600 }}>{titulo}</span>
                    <span className="block flex-1 mt-2 text-[13px] sm:text-[14.5px] leading-snug text-[#A9A397]">{texto}</span>
                    <span className="mt-4 inline-flex items-center gap-1 text-[13px] sm:text-sm text-[#ECE6DA]">
                      Ver {total} {total === 1 ? "perfume" : "perfumes"} <ChevronRight size={14} aria-hidden="true" />
                    </span>
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
