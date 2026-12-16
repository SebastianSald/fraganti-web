import { useRef, useState } from "react";
import { Camera, Loader2, Undo2, WandSparkles, X as XIcon } from "lucide-react";
import { supabase } from "../../lib/supabaseClient";
import type { FragranceNotes, Genero, Perfume } from "../../data/perfumes";

// ============================================================================
// "Llenar desde fotos": el admin sube o pega capturas de Fragrantica (o fotos
// de la caja) y la IA llena nombre, género, concentración, pirámide y frase
// corta. Todo pasa por /api/leer-fragrantica, que solo atiende a admins.
// Nada se publica solo: los datos quedan en el formulario para revisar.
// ============================================================================

const MAX_FOTOS = 4;
const LADO_MAX = 1600;

interface Lectura {
  nombre: string;
  marca: string;
  genero: Genero | null;
  concentracion: string;
  notas: FragranceNotes;
  hayPiramide: boolean;
  frase: string;
}

/** Achica la foto en el navegador (lado mayor 1600 px, JPEG) para que suba rápido. */
function achicar(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      const escala = Math.min(1, LADO_MAX / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * escala);
      canvas.height = Math.round(img.height * escala);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("No pude abrir esa imagen.")); };
    img.src = url;
  });
}

function nombreCompleto(marca: string, nombre: string): string {
  if (!nombre) return "";
  if (!marca || nombre.toLowerCase().startsWith(marca.toLowerCase())) return nombre;
  return `${marca} ${nombre}`;
}

export function LectorFragrantica<T extends Omit<Perfume, "id">>({ draft, setDraft }: { draft: T; setDraft: (p: T) => void }) {
  const [fotos, setFotos] = useState<string[]>([]);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resumen, setResumen] = useState<string | null>(null);
  const [antes, setAntes] = useState<T | null>(null);
  const [encima, setEncima] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const agregar = async (archivos: File[]) => {
    const imagenes = archivos.filter((f) => f.type.startsWith("image/"));
    if (imagenes.length === 0) return;
    setError(null);
    setResumen(null);
    try {
      const nuevas = await Promise.all(imagenes.map(achicar));
      setFotos((prev) => {
        const todas = [...prev, ...nuevas];
        if (todas.length > MAX_FOTOS) setError(`Máximo ${MAX_FOTOS} fotos: usé las primeras ${MAX_FOTOS}.`);
        return todas.slice(0, MAX_FOTOS);
      });
    } catch (e: any) {
      setError(e.message || "No pude abrir esa imagen.");
    }
  };

  const leer = async () => {
    if (fotos.length === 0) return;
    setLeyendo(true);
    setError(null);
    setResumen(null);
    try {
      const { data } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
      const token = data.session?.access_token;
      if (!token) throw new Error("Tu sesión se venció. Sal y vuelve a entrar.");
      const res = await fetch("/api/leer-fragrantica", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fotos }),
      });
      const cuerpo = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(cuerpo.error || `No pude leer las fotos (error ${res.status}).`);
      aplicar(cuerpo as Lectura);
      setFotos([]);
    } catch (e: any) {
      setError(e.message || "No pude leer las fotos.");
    } finally {
      setLeyendo(false);
    }
  };

  const aplicar = (l: Lectura) => {
    const cambios: string[] = [];
    const next = { ...draft };
    const nombre = nombreCompleto(l.marca, l.nombre);
    // El nombre solo se llena si está vacío o es una copia sin renombrar; nunca pisa uno ya escrito.
    if (nombre && (!draft.name.trim() || /\(copia\)\s*$/.test(draft.name))) {
      next.name = nombre;
      cambios.push(`nombre "${nombre}"`);
    }
    if (l.genero && l.genero !== draft.genero) { next.genero = l.genero; cambios.push(`género ${l.genero.toLowerCase()}`); }
    if (l.concentracion && l.concentracion !== draft.concentracion) { next.concentracion = l.concentracion; cambios.push(l.concentracion); }
    const total = l.notas.salida.length + l.notas.corazon.length + l.notas.fondo.length;
    if (total > 0) {
      next.notas = l.notas;
      cambios.push(l.hayPiramide
        ? `pirámide (${l.notas.salida.length} de salida, ${l.notas.corazon.length} de corazón, ${l.notas.fondo.length} de fondo)`
        : `${total} notas (la foto no separaba niveles: quedaron en corazón)`);
    }
    if (l.frase && !draft.notasCorta.trim()) { next.notasCorta = l.frase; cambios.push(`frase "${l.frase}"`); }

    if (cambios.length === 0) {
      setResumen("Leí las fotos pero no había nada nuevo para llenar.");
      return;
    }
    setAntes(draft);
    setDraft(next);
    setResumen(`Listo, llené: ${cambios.join(", ")}. Revisa antes de publicar.`);
  };

  const deshacer = () => {
    if (!antes) return;
    setDraft(antes);
    setAntes(null);
    setResumen("Deshecho: el formulario quedó como estaba.");
  };

  return (
    <div
      className={`mb-5 p-4 rounded-lg border-2 border-dashed transition-colors ${encima ? "border-[#C9A96E] bg-[#FBF6EC]" : "border-[#E5E0D5] bg-[#FDFBF7]"}`}
      tabIndex={0}
      onPaste={(e) => {
        const archivos = Array.from(e.clipboardData.files);
        if (archivos.length) { e.preventDefault(); agregar(archivos); }
      }}
      onDragOver={(e) => { e.preventDefault(); setEncima(true); }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => { e.preventDefault(); setEncima(false); agregar(Array.from(e.dataTransfer.files)); }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#B89250]">
            <WandSparkles size={13} /> Llenar desde fotos de Fragrantica
          </span>
          <p className="text-xs text-[#7A7A7A] mt-1 max-w-xl">
            Sube o pega (Ctrl+V) capturas donde se vean el nombre y la pirámide de notas. Se llenan el nombre, género,
            concentración, notas en español y la frase corta. Las fotos de la tienda las subes tú abajo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={leyendo || fotos.length >= MAX_FOTOS}
          className="flex items-center gap-1.5 text-xs text-[#B89250] border border-[#C9A96E] rounded px-3 py-2 hover:bg-[#C9A96E] hover:text-white transition-colors disabled:opacity-40"
        >
          <Camera size={13} /> Elegir fotos
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => { agregar(Array.from(e.target.files || [])); e.target.value = ""; }}
        />
      </div>

      {fotos.length > 0 && (
        <div className="flex flex-wrap items-end gap-3 mt-3">
          {fotos.map((f, i) => (
            <div key={i} className="relative">
              <img src={f} alt={`Captura ${i + 1}`} className="h-24 w-auto rounded border border-[#E0E0E0] bg-white object-contain" />
              {!leyendo && (
                <button
                  type="button"
                  onClick={() => setFotos(fotos.filter((_, j) => j !== i))}
                  className="absolute -top-2 -right-2 bg-white border border-[#E0E0E0] rounded-full p-0.5 text-[#7A7A7A] hover:text-[#1A1A1A]"
                  aria-label="Quitar foto"
                >
                  <XIcon size={12} />
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={leer}
            disabled={leyendo}
            className="flex items-center gap-1.5 bg-[#1A1A1A] text-white px-4 py-2.5 rounded text-xs disabled:opacity-60"
          >
            {leyendo ? <><Loader2 size={13} className="animate-spin" /> Leyendo...</> : <><WandSparkles size={13} /> Leer y llenar</>}
          </button>
        </div>
      )}

      {error && <p className="text-xs text-red-600 mt-3">{error}</p>}
      {resumen && (
        <p className="text-xs text-[#5A5A5A] mt-3 flex flex-wrap items-center gap-2">
          <span>{resumen}</span>
          {antes && (
            <button type="button" onClick={deshacer} className="flex items-center gap-1 text-[#B89250] underline">
              <Undo2 size={12} /> Deshacer
            </button>
          )}
        </p>
      )}
    </div>
  );
}
