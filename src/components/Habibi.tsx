// ============================================================================
// Habibi: la mascota de Fraganti y la cara del asesor olfativo.
// Un perfume original y sellado, vestido de árabe, que se vino del Golfo a
// vivir al calor de Caucasia. Ver la biblia del personaje para su lore.
//
// La ilustración es la imagen maestra aprobada (public/images/habibi). Aquí
// solo se anima: flota en reposo, se echa perfume mientras piensa la
// respuesta y da un brinco cuando recomienda.
// ============================================================================

export type EstadoHabibi = "tranquilo" | "pensando" | "feliz";

export const NOMBRE_MASCOTA = "Habibi";
export const LEMA_MASCOTA = "¿Y tú a qué hueles?";

/** Habibi de cuerpo entero (frasco, ghutra, gafas y sandalias). */
export function Habibi({ estado = "tranquilo", ancho = 170, flotar = false, className = "" }: {
  estado?: EstadoHabibi;
  ancho?: number;
  flotar?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`habibi relative ${flotar ? "habibi-flota" : ""} habibi-${estado} ${className}`}
      style={{ width: ancho, aspectRatio: "998 / 1352" }}
    >
      <img
        src="/images/habibi/habibi-220.webp"
        srcSet="/images/habibi/habibi-220.webp 220w, /images/habibi/habibi-440.webp 440w"
        sizes={`${ancho}px`}
        width={ancho}
        height={Math.round((ancho * 1352) / 998)}
        alt="Habibi, el frasco de perfume con ghutra y gafas doradas que es la mascota de Fraganti"
        className="habibi-cuerpo w-full h-full object-contain select-none"
        draggable={false}
        decoding="async"
      />
      {/* Disparos de perfume que salen del atomizador mientras piensa */}
      <span className="habibi-spritz" aria-hidden="true">
        <i /><i /><i />
      </span>
    </div>
  );
}

/** La cara de Habibi en un círculo, para el encabezado y los mensajes. */
export function CaraHabibi({ size = 44, estado = "tranquilo", className = "" }: { size?: number; estado?: EstadoHabibi; className?: string }) {
  return (
    <img
      src={size > 48 ? "/images/habibi/habibi-cara-96.webp" : "/images/habibi/habibi-cara-48.webp"}
      srcSet="/images/habibi/habibi-cara-48.webp 48w, /images/habibi/habibi-cara-96.webp 96w"
      sizes={`${size}px`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      className={`habibi-cara habibi-cara-${estado} rounded-full bg-[#2A2925] object-cover select-none ${className}`}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
}

/** Animaciones de Habibi. Se monta una sola vez (dentro del chat). */
export function EstilosHabibi() {
  return (
    <style>{`
      .habibi-flota .habibi-cuerpo { animation: habibi-flota 4s ease-in-out infinite; }
      @keyframes habibi-flota { 0%,100% { transform: translateY(0) rotate(0) } 50% { transform: translateY(-7px) rotate(-1deg) } }
      .habibi-pensando .habibi-cuerpo { animation: habibi-huele 1.4s ease-in-out infinite; transform-origin: 50% 90%; }
      @keyframes habibi-huele { 0%,100% { transform: rotate(0) } 50% { transform: rotate(-2.5deg) translateY(-2px) } }
      .habibi-feliz .habibi-cuerpo { animation: habibi-brinco .7s ease-out 1; transform-origin: 50% 100%; }
      @keyframes habibi-brinco { 0%,100% { transform: translateY(0) } 35% { transform: translateY(-12px) rotate(2deg) } 60% { transform: translateY(0) scale(1.02, .98) } }

      .habibi-spritz { position: absolute; left: 37%; top: 2.5%; width: 40%; height: 8%; pointer-events: none; }
      .habibi-spritz i { position: absolute; left: 0; top: 40%; width: 6px; height: 6px; border-radius: 50%; background: #ECE6DA; opacity: 0; }
      .habibi-pensando .habibi-spritz i { animation: habibi-spritz 1.4s ease-out infinite; }
      .habibi-pensando .habibi-spritz i:nth-child(2) { animation-delay: .18s; top: 10%; width: 4px; height: 4px; }
      .habibi-pensando .habibi-spritz i:nth-child(3) { animation-delay: .36s; top: 70%; width: 5px; height: 5px; }
      @keyframes habibi-spritz { 0% { opacity: 0; transform: translateX(0) scale(.6) } 25% { opacity: .85 } 100% { opacity: 0; transform: translateX(60px) scale(1.6) } }

      .habibi-cara-pensando { animation: habibi-cara 1.4s ease-in-out infinite; }
      @keyframes habibi-cara { 0%,100% { transform: rotate(0) } 50% { transform: rotate(-6deg) } }

      .burbuja-entra { animation: burbuja-entra .28s ease-out both; }
      @keyframes burbuja-entra { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
      .puntos-escribiendo span { animation: puntos 1.1s infinite ease-in-out; }
      .puntos-escribiendo span:nth-child(2) { animation-delay: .15s }
      .puntos-escribiendo span:nth-child(3) { animation-delay: .3s }
      @keyframes puntos { 0%,60%,100% { transform: translateY(0); opacity: .45 } 30% { transform: translateY(-3px); opacity: 1 } }

      @media (prefers-reduced-motion: reduce) {
        .habibi .habibi-cuerpo, .habibi-pensando .habibi-spritz i, .habibi-cara-pensando, .burbuja-entra, .puntos-escribiendo span { animation: none !important; }
      }
    `}</style>
  );
}
