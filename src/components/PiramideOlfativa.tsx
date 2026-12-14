import {
  Citrus, Cherry, Flower2, Flame, Sprout, Leaf, Waves, Trees, Sparkles, Candy, Feather, Wind, Droplet,
  type LucideIcon,
} from "lucide-react";
import type { FragranceNotes } from "../data/perfumes";
import { acordeDeNota, acordesDePerfume, type AcordeId } from "../data/notas";

// ============================================================================
// Pirámide olfativa con diseño propio: barras de "acordes principales"
// (calculadas de las notas) y las notas de salida, corazón y fondo, cada una
// con el ícono y el color de su acorde. Se usa en la vista rápida de la tienda
// y como vista previa en el admin.
// ============================================================================

const ICONOS: Record<AcordeId, LucideIcon> = {
  citrico: Citrus,
  frutal: Cherry,
  floral: Flower2,
  especiado: Flame,
  aromatico: Sprout,
  verde: Leaf,
  acuatico: Waves,
  amaderado: Trees,
  ambar: Sparkles,
  gourmand: Candy,
  almizclado: Feather,
  cuero: Wind,
};

function Nota({ nombre }: { nombre: string }) {
  const acorde = acordeDeNota(nombre);
  const Icono = acorde ? ICONOS[acorde.id] : Droplet;
  const color = acorde?.color || "#A0A0A0";
  return (
    <div className="flex flex-col items-center gap-1.5 w-[72px]" title={acorde ? `${nombre} · ${acorde.nombre}` : nombre}>
      <span
        className="w-11 h-11 rounded-full flex items-center justify-center border"
        style={{ background: `${color}1A`, borderColor: `${color}55`, color }}
      >
        <Icono size={19} strokeWidth={1.6} />
      </span>
      <span className="text-[11px] leading-tight text-center text-[#333]">{nombre}</span>
    </div>
  );
}

function Nivel({ titulo, subtitulo, notas }: { titulo: string; subtitulo: string; notas: string[] }) {
  if (notas.length === 0) return null;
  return (
    <div className="mb-5 last:mb-0">
      <div className="flex items-baseline gap-2 mb-3">
        <span className="text-[#C9A96E] text-xs font-semibold tracking-widest uppercase">{titulo}</span>
        <span className="text-[10px] text-[#A0A0A0] italic">{subtitulo}</span>
      </div>
      <div className="flex flex-wrap gap-x-1 gap-y-3">
        {notas.map((n) => <Nota key={n} nombre={n} />)}
      </div>
    </div>
  );
}

export function AcordesPrincipales({ notas, maximo = 5 }: { notas: FragranceNotes; maximo?: number }) {
  const acordes = acordesDePerfume(notas).slice(0, maximo);
  if (acordes.length === 0) return null;
  return (
    <div className="mb-6">
      <span className="text-[#C9A96E] text-xs font-semibold tracking-widest uppercase mb-3 block">Acordes principales</span>
      <div className="space-y-1.5">
        {acordes.map(({ acorde, intensidad }) => (
          <div key={acorde.id} className="h-6 rounded-sm bg-[#EFEAE2] overflow-hidden">
            <div
              className="h-full flex items-center px-2.5 text-[11px] font-medium text-white whitespace-nowrap"
              style={{ width: `${Math.max(intensidad, 28)}%`, background: acorde.color }}
            >
              {acorde.nombre}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PiramideOlfativa({ notas }: { notas: FragranceNotes }) {
  const hayNiveles = notas.salida.length > 0 || notas.fondo.length > 0;
  return (
    <div>
      <AcordesPrincipales notas={notas} />
      {hayNiveles ? (
        <>
          <Nivel titulo="Salida" subtitulo="lo primero que se siente" notas={notas.salida} />
          <Nivel titulo="Corazón" subtitulo="el alma del perfume" notas={notas.corazon} />
          <Nivel titulo="Fondo" subtitulo="lo que queda en la piel" notas={notas.fondo} />
        </>
      ) : (
        <Nivel titulo="Notas" subtitulo="" notas={notas.corazon} />
      )}
    </div>
  );
}
