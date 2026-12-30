import { useEffect, useMemo, useRef, useState } from "react";
import { X, Share2, Check } from "lucide-react";
import {
  variantesOfrecidas, perfumeAgotado, primeraVarianteDisponible, resolverImagen, rutaPerfume,
  formatoEnOferta, porcentajeDescuento, perfumeEnOferta,
  type Perfume, type Variante,
} from "../data/perfumes";
import { parsePrecioCOP, formatearCOP } from "../lib/precio";
import { perfumesParecidos } from "../lib/similares";
import { useCart } from "../context/CartContext";
import { PiramideOlfativa } from "./PiramideOlfativa";

// ============================================================================
// Detalle de un perfume. Se abre al tocar cualquier tarjeta y tiene su propio
// link (/perfume/<nombre>-<id>) que se puede compartir por WhatsApp o redes.
// Mientras está abierto, el título y la descripción de la pestaña son los del
// perfume (para Google). La vista previa al pegar el link en WhatsApp la arma
// el servidor (api/perfume-page.ts), porque WhatsApp no ejecuta JavaScript.
// ============================================================================

interface QuickViewModalProps {
  product: Perfume | null;
  /** Se abrió desde la sección Decants: llega con el decant elegido en vez del frasco. */
  preferirDecant?: boolean;
  /** Todo el catálogo, para sugerir perfumes parecidos. */
  catalogo: Perfume[];
  /** Abre otro perfume (al tocar uno de los parecidos). */
  onAbrirPerfume: (id: number) => void;
  onClose: () => void;
  /** Se llama al hacer clic en "Inspirado en X" — filtra la colección por esa inspiración. */
  onInspiradoClick: (inspirado: string) => void;
}

/** Texto corto para buscadores y para compartir. */
export function descripcionPerfume(p: Perfume): string {
  const partes = [
    p.inspiradoEn ? `Inspirado en ${p.inspiradoEn}.` : "",
    `${p.family}${p.concentracion ? ` · ${p.concentracion}` : ""} · ${p.genero}.`,
    p.notasCorta ? `Notas: ${p.notasCorta}.` : "",
    "Perfumes originales y decants en Colombia — FRAGANTI.",
  ];
  return partes.filter(Boolean).join(" ");
}

/** Cambia (o crea) una etiqueta <meta> y devuelve una función para dejarla como estaba. */
function fijarMeta(selector: string, crear: () => HTMLElement, atributo: string, valor: string): () => void {
  let el = document.head.querySelector<HTMLElement>(selector);
  const existia = !!el;
  if (!el) {
    el = crear();
    document.head.appendChild(el);
  }
  const anterior = el.getAttribute(atributo);
  el.setAttribute(atributo, valor);
  return () => {
    if (!existia) el!.remove();
    else if (anterior !== null) el!.setAttribute(atributo, anterior);
  };
}

/** "Desde $45.000": el precio más bajo entre lo que hay con stock. */
function precioDesde(p: Perfume): string {
  const precios = variantesOfrecidas(p)
    .filter((v) => v.info.stock > 0)
    .map((v) => parsePrecioCOP(v.info.precio))
    .filter((n) => n > 0);
  return precios.length ? formatearCOP(Math.min(...precios)) : "";
}

export function QuickViewModal({ product, preferirDecant = false, catalogo, onAbrirPerfume, onClose, onInspiradoClick }: QuickViewModalProps) {
  const [selected, setSelected] = useState<Variante | null>(null);
  const { addToCart } = useCart();
  const [agregado, setAgregado] = useState(false);
  const [linkCopiado, setLinkCopiado] = useState(false);
  const botonCerrarRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // onClose cambia en cada render de la tienda; se guarda en una ref para no
  // volver a enganchar el teclado (ni robar el foco) en cada render.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Cada vez que se abre un producto distinto, preselecciona su primera variante con stock.
  useEffect(() => {
    if (product) {
      const decant = preferirDecant ? variantesOfrecidas(product).find((v) => v.esDecant && v.info.stock > 0) : undefined;
      setSelected(decant ?? primeraVarianteDisponible(product));
    }
    // Al pasar a un perfume parecido, el detalle vuelve arriba.
    panelRef.current?.scrollTo({ top: 0 });
    setAgregado(false);
    setLinkCopiado(false);
  }, [product?.id]);

  // Tecla Escape para cerrar, sin scroll de fondo y foco en el botón de cerrar.
  useEffect(() => {
    if (!product) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onCloseRef.current(); };
    window.addEventListener("keydown", onKey);
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    botonCerrarRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflowAnterior;
    };
  }, [product?.id]);

  // Título, descripción y link canónico de la pestaña mientras el perfume está abierto.
  useEffect(() => {
    if (!product) return;
    const tituloAnterior = document.title;
    document.title = `${product.name} — FRAGANTI`;
    const url = window.location.origin + rutaPerfume(product);
    const deshacer = [
      fijarMeta('meta[name="description"]', () => Object.assign(document.createElement("meta"), { name: "description" }), "content", descripcionPerfume(product)),
      fijarMeta('link[rel="canonical"]', () => Object.assign(document.createElement("link"), { rel: "canonical" }), "href", url),
    ];
    return () => {
      document.title = tituloAnterior;
      deshacer.forEach((f) => f());
    };
  }, [product?.id]);

  // Perfumes del catálogo con notas parecidas (ver src/lib/similares.ts).
  const parecidos = useMemo(
    () => (product ? perfumesParecidos(product, catalogo, 4, perfumeAgotado) : []),
    [product?.id, catalogo],
  );

  if (!product) return null;

  const ofrecidos = variantesOfrecidas(product);
  const agotado = perfumeAgotado(product);
  const selectedInfo = selected?.info ?? null;
  const selectedSinStock = !selectedInfo || selectedInfo.stock <= 0;
  const selectedEnOferta = selectedInfo ? formatoEnOferta(selectedInfo) : false;
  const selectedDescuento = selectedInfo ? porcentajeDescuento(selectedInfo) : null;
  const mostrarAbierta = !!selected?.esDecant && !!product.imagenAbierta;
  const imagenActual = mostrarAbierta ? product.imagenAbierta! : product.image;

  const handleAgregar = () => {
    if (!selected || agotado || selectedSinStock) return;
    addToCart(product, selected);
    setAgregado(true);
    setTimeout(() => setAgregado(false), 1500);
  };

  const compartir = async () => {
    const url = window.location.origin + rutaPerfume(product);
    const datos = { title: `${product.name} — FRAGANTI`, text: `Mira este perfume: ${product.name}`, url };
    try {
      if (navigator.share) {
        await navigator.share(datos);
        return;
      }
    } catch {
      return; // El cliente canceló el menú de compartir.
    }
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopiado(true);
      setTimeout(() => setLinkCopiado(false), 2000);
    } catch {
      window.prompt("Copia este link:", url);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center sm:p-6 md:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detalle-perfume-titulo"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-[#1A1A1A]/70 backdrop-blur-sm animate-in fade-in duration-300"
        onClick={onClose}
      />

      {/* En celular sube desde abajo y ocupa casi toda la pantalla; en computador es una ventana centrada. */}
      <div ref={panelRef} className="relative bg-[#F8F5F2] rounded-t-2xl sm:rounded-lg w-full max-w-4xl max-h-[94dvh] sm:max-h-[90vh] overflow-y-auto custom-scrollbar shadow-2xl animate-in fade-in slide-in-from-bottom-4 sm:zoom-in-95 duration-300">
        <div className="absolute top-3 right-3 z-20 flex gap-2">
          <button
            onClick={compartir}
            aria-label="Compartir este perfume"
            className="h-9 px-3 rounded-full bg-[#F8F5F2]/90 text-[#1A1A1A] flex items-center gap-1.5 text-xs font-medium shadow hover:bg-[#C9A96E] transition-colors"
          >
            {linkCopiado ? <Check size={15} /> : <Share2 size={15} />}
            <span>{linkCopiado ? "Link copiado" : "Compartir"}</span>
          </button>
          <button
            ref={botonCerrarRef}
            onClick={onClose}
            aria-label="Cerrar"
            className="w-9 h-9 rounded-full bg-[#1A1A1A]/80 text-[#F8F5F2] flex items-center justify-center hover:bg-[#C9A96E] hover:text-[#1A1A1A] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Foto: mismo formato vertical 3:4 que en la cuadrícula */}
          <div className="relative bg-[#EFEAE3] md:rounded-l-lg overflow-hidden">
            <div className="relative aspect-[3/4] max-h-[55dvh] md:max-h-none mx-auto">
              {product.isNew && !agotado && (
                <span className="absolute top-4 left-4 z-10 bg-[#C9A96E] text-[#1A1A1A] text-[10px] font-bold px-3 py-1 tracking-widest rounded-sm">
                  NUEVO
                </span>
              )}
              {agotado && (
                <span className="absolute top-4 left-4 z-10 bg-[#5A5A5A] text-white text-[10px] font-bold px-3 py-1 tracking-widest rounded-sm">
                  AGOTADO
                </span>
              )}
              {imagenActual && (
                <img
                  src={resolverImagen(imagenActual)}
                  alt={product.name}
                  className={`absolute inset-0 w-full h-full object-cover ${agotado ? "grayscale" : ""}`}
                />
              )}
            </div>
          </div>

          {/* Details */}
          <div className="p-6 sm:p-8 md:p-10 flex flex-col">
            <span className="text-[#B89250] text-xs font-semibold tracking-widest uppercase mb-2 pr-28 md:pr-0">
              {[product.family, product.concentracion, product.genero].filter(Boolean).join(" · ")}
            </span>
            <h2 id="detalle-perfume-titulo" className="font-serif text-3xl md:text-4xl leading-tight text-[#1A1A1A] mb-1">{product.name}</h2>
            {product.inspiradoEn && (
              <button
                type="button"
                onClick={() => onInspiradoClick(product.inspiradoEn!)}
                className="text-[#8A8A8A] text-sm italic font-serif mb-2 text-left hover:text-[#C9A96E] transition-colors underline decoration-dotted underline-offset-2 w-fit"
              >
                Inspirado en {product.inspiradoEn}
              </button>
            )}
            {product.notasCorta && (
              <p className="text-[#5A5A5A] italic font-serif mb-5">{product.notasCorta}</p>
            )}

            {/* Selector de formato */}
            {ofrecidos.length > 0 && (
              <div className="mb-4">
                <span className="block text-[11px] tracking-widest uppercase text-[#8A8A8A] mb-2">Presentación</span>
                <div className="flex flex-wrap gap-2">
                  {ofrecidos.map((variante) => {
                    const sinStock = variante.info.stock <= 0;
                    const isSelected = selected?.id === variante.id;
                    return (
                      <button
                        key={variante.id}
                        type="button"
                        disabled={sinStock}
                        onClick={() => setSelected(variante)}
                        aria-pressed={isSelected}
                        className={`px-4 py-2 rounded-full text-xs border transition-all ${
                          sinStock
                            ? "border-[#E0E0E0] text-[#B0B0B0] bg-[#F5F5F5] cursor-not-allowed line-through"
                            : isSelected
                            ? "bg-[#1A1A1A] text-[#F8F5F2] border-[#1A1A1A]"
                            : "border-[#d1cec7] text-[#5A5A5A] hover:border-[#1A1A1A] hover:text-[#1A1A1A]"
                        }`}
                      >
                        {variante.label}{sinStock ? " · Agotado" : ""}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap mb-6">
              {!agotado && selectedInfo && !selectedSinStock ? (
                <>
                  {selectedEnOferta && (
                    <span className="text-[#A0A0A0] line-through">{selectedInfo.precioAntes}</span>
                  )}
                  <span className={`text-2xl font-medium tracking-wide ${selectedEnOferta ? "text-red-600" : "text-[#1A1A1A]"}`}>
                    {selectedInfo.precio}
                  </span>
                  {selectedEnOferta && selectedDescuento !== null && (
                    <span className="text-[10px] bg-red-600 text-white font-bold px-2 py-0.5 rounded-full">-{selectedDescuento}%</span>
                  )}
                  {selectedInfo.stock > 0 && selectedInfo.stock <= 3 && (
                    <span className="text-xs text-[#B89250] w-full">
                      {selectedInfo.stock === 1 ? "¡Última unidad!" : `Quedan ${selectedInfo.stock} unidades`}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-xl text-[#5A5A5A]">Agotado</span>
              )}
            </div>

            <button
              onClick={handleAgregar}
              disabled={agotado || selectedSinStock}
              className={`w-full py-4 rounded-sm font-medium tracking-wide text-sm mb-8 transition-colors ${
                agotado || selectedSinStock
                  ? "border border-[#E0E0E0] text-[#B0B0B0] cursor-not-allowed"
                  : agregado
                  ? "bg-[#1A1A1A] text-[#F8F5F2]"
                  : "btn-gold"
              }`}
            >
              {agotado || selectedSinStock ? "AGOTADO" : agregado ? "✓ AGREGADO AL CARRITO" : "AGREGAR AL CARRITO"}
            </button>

            <div className="border-t border-[#E5E0D5] pt-6">
              <h3 className="font-serif text-xl text-[#1A1A1A] mb-4">Pirámide Olfativa</h3>
              <PiramideOlfativa notas={product.notas} />
            </div>
          </div>
        </div>

        {/* Perfumes parecidos: comparten notas o tienen los mismos acordes */}
        {parecidos.length > 0 && (
          <div className="border-t border-[#E5E0D5] px-6 sm:px-8 md:px-10 py-8">
            <h3 className="font-serif text-xl text-[#1A1A1A] mb-1">Perfumes parecidos</h3>
            <p className="text-sm text-[#8A8A8A] mb-5">Si te gusta {product.name}, estos tienen notas en común.</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {parecidos.map(({ perfume, notasEnComun }) => {
                const agotadoP = perfumeAgotado(perfume);
                const desde = precioDesde(perfume);
                return (
                  <a
                    key={perfume.id}
                    href={rutaPerfume(perfume)}
                    onClick={(e) => { e.preventDefault(); onAbrirPerfume(perfume.id); }}
                    className="group text-left"
                  >
                    <div className="relative aspect-[3/4] bg-[#EFEAE3] rounded-sm overflow-hidden mb-2">
                      <img
                        src={resolverImagen(perfume.image)}
                        alt={perfume.name}
                        loading="lazy"
                        className={`absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${agotadoP ? "grayscale" : ""}`}
                      />
                      {!agotadoP && perfumeEnOferta(perfume) && (
                        <span className="absolute top-2 left-2 bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 tracking-widest rounded-sm">OFERTA</span>
                      )}
                      {agotadoP && (
                        <span className="absolute top-2 left-2 bg-[#5A5A5A] text-white text-[9px] font-bold px-2 py-0.5 tracking-widest rounded-sm">AGOTADO</span>
                      )}
                    </div>
                    <p className="font-serif text-[15px] leading-snug text-[#1A1A1A] group-hover:text-[#B89250] transition-colors">{perfume.name}</p>
                    {notasEnComun.length > 0 && (
                      <p className="text-xs text-[#8A8A8A] mt-0.5 line-clamp-2">
                        En común: {notasEnComun.slice(0, 3).join(", ").toLowerCase()}
                      </p>
                    )}
                    {desde && <p className="text-xs text-[#1A1A1A] mt-1">Desde {desde}</p>}
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
