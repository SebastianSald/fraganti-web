// ============================================================================
// Cuenta regresiva de Año Nuevo: "El reloj de las 12 uvas".
//
// Un reloj dorado con una uva en cada hora y las agujas en la hora de Colombia.
// Al tocar una uva sale su deseo. En los últimos 12 segundos se enciende una
// por campanada, y a la medianoche queda "¡Feliz 2027!" con pólvora de fondo.
//
// Sale sola hasta el 1 de enero inclusive; desde el 2 vuelve la tarjeta de la
// temporada (ver CuentaRegresivaEspecial en Navidad.tsx).
// ============================================================================

import React from "react";

/** Medianoche del 31 de diciembre en Colombia (UTC-5). */
const MEDIANOCHE = Date.UTC(2027, 0, 1, 5);
/** Desde aquí ya no sale: 2 de enero, 0:00 en Colombia. */
const HASTA = MEDIANOCHE + 24 * 3600 * 1000;

export function esTiempoDeAnoNuevo(ahora: number = Date.now()): boolean {
  return ahora < HASTA;
}

const DESEOS = ["salud", "amor", "un viaje", "un buen trabajo", "más risas", "la familia unida", "calma", "plata", "buenos amigos", "un reto nuevo", "suerte", "oler delicioso"];

const C = 104; // centro del reloj
const dos = (n: number) => String(n).padStart(2, "0");
const punto = (hora: number, r: number): [number, number] => [
  Number((C + Math.sin((hora * Math.PI) / 6) * r).toFixed(1)),
  Number((C - Math.cos((hora * Math.PI) / 6) * r).toFixed(1)),
];

const ESTILOS = `
  .fr-an { container-type: inline-size; border: 1px solid rgba(232,194,126,.5); border-radius: 4px; color: #F6EEDF; line-height: 1.2;
    background: radial-gradient(75% 110% at 24% 45%, #7A4A1E 0, #42201F 45%, #1B0C14 100%); box-shadow: 0 4px 12px rgba(0,0,0,.35); }
  .fr-an-in { position: relative; display: flex; align-items: center; gap: 14px; padding: 18px 16px 18px 12px; }
  .fr-an-reloj { flex: none; width: 132px; overflow: visible; filter: drop-shadow(0 10px 14px rgba(0,0,0,.45)); }
  .fr-an-tit { font-stretch: 118%; font-weight: 650; font-size: 20px; line-height: 1.12; text-wrap: balance; }
  .fr-an-num { display: flex; gap: 9px; margin-top: 13px; }
  .fr-an-num span { font-size: 11.5px; color: #D9C9B4; }
  .fr-an-num b { display: block; font-stretch: 104%; font-weight: 700; font-size: 24px; line-height: 1.05; font-variant-numeric: tabular-nums;
    background: linear-gradient(180deg, #FFF3CF 10%, #E8C27E 50%, #C08A48 95%); -webkit-background-clip: text; background-clip: text; color: transparent; }
  .fr-an-sub { font-size: 13.5px; line-height: 1.4; color: #E4D8C6; margin-top: 11px; text-wrap: pretty; min-height: 2.8em; }
  .fr-an-sub strong { color: #FFE2A0; font-weight: 650; }
  .fr-an-uva { cursor: pointer; transform-box: fill-box; transform-origin: center; transition: transform .35s cubic-bezier(.3,1.7,.5,1); outline: none; -webkit-tap-highlight-color: transparent; }
  .fr-an-uva:hover, .fr-an-uva.elegida { transform: scale(1.13); }
  .fr-an-uva .oro { opacity: 0; transition: opacity .3s; }
  .fr-an-uva.canto .oro, .fr-an-uva.elegida .oro { opacity: 1; }
  .fr-an-uva:focus-visible .foco { stroke: #FFF6DC; stroke-width: 3; }
  .fr-an-brillo { transform-box: fill-box; transform-origin: center; animation: fr-an-brillar 3.4s ease-in-out infinite; }
  @keyframes fr-an-brillar { 0%, 100% { transform: scale(.2); opacity: 0; } 50% { transform: scale(1); opacity: 1; } }
  @container (min-width: 460px) {
    .fr-an-in { gap: 26px; padding: 24px 28px 24px 24px; }
    .fr-an-reloj { width: 200px; }
    .fr-an-tit { font-size: 27px; }
    .fr-an-num { gap: 16px; } .fr-an-num b { font-size: 34px; } .fr-an-num span { font-size: 13px; }
    .fr-an-sub { font-size: 15px; }
  }
  @container (max-width: 300px) {
    .fr-an-in { gap: 10px; padding: 14px 10px 14px 8px; }
    .fr-an-reloj { width: 98px; }
    .fr-an-tit { font-size: 16.5px; }
    .fr-an-num { gap: 7px; } .fr-an-num b { font-size: 19px; } .fr-an-num span { font-size: 10.5px; }
    .fr-an-sub { font-size: 12.5px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .fr-an-uva, .fr-an-uva .oro { transition: none; }
    .fr-an-brillo { animation: none; opacity: .8; }
  }
`;

/** Segundos que faltan para la medianoche; se actualiza justo al cambiar el segundo. */
function useSegundosQueFaltan(): number {
  const calcular = () => Math.max(0, Math.ceil((MEDIANOCHE - Date.now()) / 1000));
  const [segundos, setSegundos] = React.useState(calcular);
  React.useEffect(() => {
    // Revisa cuatro veces por segundo; React solo redibuja si cambió el número.
    const t = window.setInterval(() => setSegundos(calcular()), 250);
    return () => window.clearInterval(t);
  }, []);
  return segundos;
}

interface Chispa { x: number; y: number; vx: number; vy: number; t: number; dura: number; color: string }

/** Pólvora dorada de fondo: suave durante la cuenta, llena a la medianoche. */
function Polvora({ fiesta }: { fiesta: boolean }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  const enFiesta = React.useRef(fiesta);
  enFiesta.current = fiesta;

  React.useEffect(() => {
    const lienzo = ref.current;
    const g = lienzo?.getContext("2d");
    if (!lienzo || !g) return;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let chispas: Chispa[] = [];
    let ancho = 0, alto = 0, siguiente = 0, cuadro = 0, visible = true;

    const estallar = () => {
      const f = enFiesta.current;
      const x = ancho * (0.3 + Math.random() * 0.68);
      const y = alto * (0.08 + Math.random() * 0.45);
      const cuantas = f ? 46 : 30;
      const fuerza = f ? 1.5 : 1;
      const color = ["#FFE2A0", "#E8C27E", "#F3A8C8", "#FFF6DC"][Math.floor(Math.random() * 4)];
      for (let i = 0; i < cuantas; i++) {
        const a = (i / cuantas) * Math.PI * 2;
        const v = fuerza * (0.75 + Math.random() * 0.5) * (i % 2 ? 1 : 0.62);
        chispas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, dura: 60 + Math.random() * 35, color });
      }
    };
    const avanzar = () => {
      for (const c of chispas) { c.x += c.vx; c.y += c.vy; c.vx *= 0.982; c.vy = c.vy * 0.982 + 0.008; c.t++; }
      chispas = chispas.filter((c) => c.t < c.dura);
    };
    const dibujar = () => {
      g.clearRect(0, 0, ancho, alto);
      g.lineCap = "round";
      g.lineWidth = 1.5;
      for (const c of chispas) {
        g.globalAlpha = Math.max(0, 1 - c.t / c.dura) * (enFiesta.current ? 0.85 : 0.42);
        g.strokeStyle = c.color;
        g.beginPath();
        g.moveTo(c.x, c.y);
        g.lineTo(c.x - c.vx * 5, c.y - c.vy * 5);
        g.stroke();
      }
    };
    const medir = () => {
      ancho = lienzo.clientWidth;
      alto = lienzo.clientHeight;
      lienzo.width = ancho * 2;
      lienzo.height = alto * 2;
      g.setTransform(2, 0, 0, 2, 0, 0);
      if (quieto) dibujar();
    };
    medir();
    estallar();
    for (let i = 0; i < 26; i++) avanzar();
    dibujar();

    const tamano = new ResizeObserver(medir);
    tamano.observe(lienzo);
    if (quieto) return () => tamano.disconnect();

    const ciclo = (t: number) => {
      if (t > siguiente) { estallar(); siguiente = t + (enFiesta.current ? 420 : 2600); }
      avanzar();
      dibujar();
      cuadro = visible ? requestAnimationFrame(ciclo) : 0;
    };
    // Cuando la tarjeta no está en pantalla no se dibuja, para no gastar batería.
    const vista = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !cuadro) cuadro = requestAnimationFrame(ciclo);
    });
    vista.observe(lienzo);
    return () => { cancelAnimationFrame(cuadro); vista.disconnect(); tamano.disconnect(); };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full" />;
}

function Uva({ hora, encendida, elegida, onElegir }: { hora: number; encendida: boolean; elegida: boolean; onElegir: () => void }) {
  const [x, y] = punto(hora, 70);
  const r = 16.2;
  return (
    <g
      className={`fr-an-uva ${encendida ? "canto" : ""} ${elegida ? "elegida" : ""}`}
      role="button"
      tabIndex={0}
      aria-label={`Uva ${hora}: ver su deseo`}
      aria-pressed={elegida}
      onClick={onElegir}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onElegir(); } }}
    >
      <circle className="foco" cx={x} cy={y} r={r + 0.8} fill="#1E0522" fillOpacity="0.75" />
      <circle cx={x} cy={y} r={r} fill={`url(#fr-an-${hora % 3 === 2 ? "vino" : "uva"})`} />
      <circle className="oro" cx={x} cy={y} r={r} fill="url(#fr-an-oro)" />
      <path d={`M${x + r * 0.15} ${y + r * 0.84}A${r * 0.86} ${r * 0.86} 0 0 0 ${x + r * 0.84} ${y + r * 0.15}`} stroke="#FFC9E6" strokeOpacity="0.55" strokeWidth={r * 0.1} strokeLinecap="round" fill="none" />
      <ellipse cx={x - r * 0.36} cy={y - r * 0.42} rx={r * 0.3} ry={r * 0.17} transform={`rotate(-38 ${x - r * 0.36} ${y - r * 0.42})`} fill="#fff" opacity="0.88" />
      <circle cx={x - r * 0.62} cy={y - r * 0.02} r={r * 0.07} fill="#fff" opacity="0.7" />
    </g>
  );
}

function Hoja({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M0 0C-8-10-22-8-26-20C-34-18-42-24-42-34C-50-36-54-44-50-52C-42-50-36-54-32-60C-24-56-20-50-20-44C-12-50-2-48 4-42C2-34 6-28 2-20C8-14 6-6 0 0Z" fill="url(#fr-an-hoja)" stroke="#24401F" />
      <path d="M0 0L-32-40M-10-13L-9-36M-17-22L-40-26M-23-29L-28-48" stroke="#DCE8A8" strokeOpacity="0.7" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Aguja({ grados, largo, ancho }: { grados: number; largo: number; ancho: number }) {
  return (
    <path
      transform={`rotate(${grados} ${C} ${C})`}
      d={`M${C - ancho} ${C + 12}L${C - ancho * 0.55} ${C - largo * 0.6}L${C} ${C - largo}L${C + ancho * 0.55} ${C - largo * 0.6}L${C + ancho} ${C + 12}Q${C} ${C + 17} ${C - ancho} ${C + 12}Z`}
      fill="url(#fr-an-metal)"
      stroke="#5B3210"
      strokeWidth="0.7"
    />
  );
}

function Brillo({ x, y, s, retraso }: { x: number; y: number; s: number; retraso: number }) {
  return (
    <path
      className="fr-an-brillo"
      style={{ animationDelay: `${retraso}s` }}
      d={`M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`}
      fill="#FFF0C0"
    />
  );
}

/** Lo que no cambia con el segundo: caja dorada, esfera y minutos. */
const Esfera = React.memo(function Esfera() {
  return (
    <>
      <defs>
        <radialGradient id="fr-an-uva" cx=".34" cy=".28" r=".85"><stop stopColor="#E7A9DF" /><stop offset=".2" stopColor="#B254AC" /><stop offset=".55" stopColor="#742070" /><stop offset=".85" stopColor="#3C0B43" /><stop offset="1" stopColor="#6E2A6B" /></radialGradient>
        <radialGradient id="fr-an-vino" cx=".34" cy=".28" r=".85"><stop stopColor="#F0B4C6" /><stop offset=".22" stopColor="#C2496F" /><stop offset=".55" stopColor="#861F4E" /><stop offset=".85" stopColor="#430A30" /><stop offset="1" stopColor="#80305A" /></radialGradient>
        <radialGradient id="fr-an-oro" cx=".34" cy=".28" r=".85"><stop stopColor="#FFFBE6" /><stop offset=".3" stopColor="#FFDC8A" /><stop offset=".65" stopColor="#D99A3E" /><stop offset="1" stopColor="#8A5420" /></radialGradient>
        <radialGradient id="fr-an-esfera" cy=".4"><stop stopColor="#5A2160" /><stop offset=".65" stopColor="#2F0F38" /><stop offset="1" stopColor="#17071D" /></radialGradient>
        <linearGradient id="fr-an-hoja" x2="1" y2="1"><stop stopColor="#B9CF7E" /><stop offset=".45" stopColor="#6C9148" /><stop offset="1" stopColor="#2C4A26" /></linearGradient>
        <linearGradient id="fr-an-metal" x2="1"><stop stopColor="#8A5420" /><stop offset=".22" stopColor="#FFE9B0" /><stop offset=".5" stopColor="#D9A24E" /><stop offset=".78" stopColor="#FFE3A0" /><stop offset="1" stopColor="#7A4718" /></linearGradient>
      </defs>
      <circle cx={C} cy={C} r="101" fill="url(#fr-an-metal)" />
      <circle cx={C} cy={C} r="95" fill="#6B3D14" />
      <circle cx={C} cy={C} r="93" fill="url(#fr-an-metal)" />
      <circle cx={C} cy={C} r="89" fill="url(#fr-an-esfera)" />
      <circle cx={C} cy={C} r="51" fill="none" stroke="#E8C27E" strokeOpacity=".55" />
      {Array.from({ length: 60 }, (_, i) => {
        const [x1, y1] = punto(i / 5, 51);
        const [x2, y2] = punto(i / 5, i % 5 ? 48 : 45);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#FFE2A0" strokeOpacity={i % 5 ? 0.45 : 1} strokeWidth={i % 5 ? 0.8 : 1.8} />;
      })}
    </>
  );
});

export function RelojAnoNuevo({ className = "" }: { className?: string }) {
  const faltan = useSegundosQueFaltan();
  const [elegida, setElegida] = React.useState<number | null>(null);

  const fin = faltan === 0;
  const campanada = !fin && faltan <= 12 ? 13 - faltan : 0;
  const encendidas = fin ? 12 : campanada;
  const dias = Math.floor(faltan / 86400);
  // Hora del reloj: lo que falta para las doce, contado hacia atrás.
  const hora = (43200 - (faltan % 43200)) % 43200;

  const titulo = fin ? "¡Feliz 2027!" : campanada ? `Uva ${campanada} de 12` : "El reloj de las 12 uvas";
  const cifras: [string, string][] = [
    ...(dias ? [[String(dias), dias === 1 ? "día" : "días"] as [string, string]] : []),
    [dos(Math.floor(faltan / 3600) % 24), "horas"],
    [dos(Math.floor(faltan / 60) % 60), "min"],
    [dos(faltan % 60), "seg"],
  ];

  return (
    <div className={`fr-an relative overflow-hidden ${className}`}>
      <style>{ESTILOS}</style>
      <Polvora fiesta={fin} />
      <div className="fr-an-in">
        <svg className="fr-an-reloj" viewBox="0 -8 208 224" role="group" aria-label="Reloj con doce uvas, una por cada deseo">
          <Esfera />
          {DESEOS.map((_, i) => (
            <Uva key={i} hora={i + 1} encendida={i < encendidas} elegida={elegida === i} onElegir={() => setElegida(i)} />
          ))}
          <g pointerEvents="none">
            <Hoja transform="translate(104 22) scale(.62) rotate(-14)" />
            <Hoja transform="translate(104 22) scale(-.62 .62) rotate(-14)" />
            <g style={{ filter: "drop-shadow(0 2px 2px rgba(0,0,0,.6))" }}>
              <Aguja grados={hora / 120} largo={36} ancho={5} />
              <Aguja grados={(hora / 10) % 360} largo={50} ancho={3.6} />
              <path transform={`rotate(${(hora % 60) * 6} ${C} ${C})`} d={`M${C} ${C + 16}V${C - 50}`} stroke="#FF8FA8" strokeWidth="1.5" strokeLinecap="round" />
              <circle cx={C} cy={C} r="6" fill="url(#fr-an-metal)" />
              <circle cx={C} cy={C} r="2" fill="#4A2410" />
            </g>
            <path d="M38 48A86 86 0 0 1 92 19" stroke="#fff" strokeOpacity=".28" strokeWidth="5" strokeLinecap="round" fill="none" />
            <Brillo x={22} y={36} s={11} retraso={0} />
            <Brillo x={186} y={44} s={9} retraso={1.2} />
            <Brillo x={190} y={170} s={12} retraso={2.1} />
            <Brillo x={20} y={176} s={8} retraso={2.9} />
          </g>
        </svg>
        <div className="flex-1 min-w-0">
          <p className="fr-an-tit">{titulo}</p>
          {!fin && (
            <div className="fr-an-num" role="timer" aria-label="Tiempo que falta para el Año Nuevo">
              {cifras.map(([valor, unidad]) => <span key={unidad}><b>{valor}</b>{unidad}</span>)}
            </div>
          )}
          <p className="fr-an-sub">
            {campanada ? (
              <>Pide <strong>{DESEOS[campanada - 1]}</strong></>
            ) : elegida !== null ? (
              <>Esta uva es para pedir <strong>{DESEOS[elegida]}</strong>.</>
            ) : fin ? (
              "Doce uvas, doce deseos. Que se te cumplan todos."
            ) : (
              "Cuando marque las doce, una uva y un deseo por campanada. Toca una y mira qué pedir."
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
