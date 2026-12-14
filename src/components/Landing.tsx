import React, { useState, useEffect, useRef } from "react";
import { 
  Menu, X, Search, ShoppingBag, ChevronRight, Phone, 
  MessageCircle, ArrowDown, MapPin, Clock, 
  Instagram, Check, Droplets, Star, SlidersHorizontal, Tag, User
} from "lucide-react";
import { useCliente } from "../context/ClienteContext";
import {
  loadPerfumes, FAMILIAS_CATALOGO, GENEROS_CATALOGO, CONCENTRACIONES_CATALOGO, QUIZ_QUESTIONS, calcularMatchDelQuiz,
  variantesOfrecidas, perfumeAgotado, primeraVarianteDisponible, resolverImagen,
  formatoEnOferta, perfumeEnOferta, porcentajeDescuento, rutaPerfume, idPerfumeDesdeRuta, idPerfumeDesdeUbicacion,
  type Perfume, type Variante, type Genero, type QuizOption,
} from "../data/perfumes";
import { useCart, parsePrecioCOP, formatearCOP } from "../context/CartContext";
import { loadResenas, resumenResenas, type Resena } from "../data/resenas";
import { CartDrawer } from "./CartDrawer";
import { QuickViewModal } from "./QuickViewModal";
import { buscarPerfumes } from "../lib/busqueda";
import { acordeDeNota, ACORDES } from "../data/notas";
import { GuirnaldaNavidad, LucesNavidad, EsferaColgante, EstilosNavidad, MonoRegalo, IlustracionRegalos, IlustracionDecant, IlustracionFrasco, IlustracionPila, diasParaNochebuena, esTemporadaNavidad, preciosDeTemporadaVigentes, NAVIDAD } from "./Navidad";

/** Precio de referencia para ordenar por precio: el más bajo entre todas las variantes que el perfume ofrezca. */
function precioReferencia(p: Perfume): number {
  const variantes = variantesOfrecidas(p);
  if (variantes.length === 0) return Number.POSITIVE_INFINITY;
  const precios = variantes.map((v) => parsePrecioCOP(v.info.precio)).filter((n) => n > 0);
  return precios.length > 0 ? Math.min(...precios) : Number.POSITIVE_INFINITY;
}

type OrdenCatalogo = "relevancia" | "nombre-asc" | "nombre-desc" | "precio-asc" | "precio-desc";

const OPCIONES_ORDEN: { value: OrdenCatalogo; label: string }[] = [
  { value: "relevancia", label: "Más recientes" },
  { value: "nombre-asc", label: "Nombre: A-Z" },
  { value: "nombre-desc", label: "Nombre: Z-A" },
  { value: "precio-asc", label: "Precio: menor a mayor" },
  { value: "precio-desc", label: "Precio: mayor a menor" },
];

// ============================================================================
// DATOS DE CONTACTO — edita aquí si cambian tus redes o tu número.
// ============================================================================
const CONTACT = {
  whatsappNumber: "+573242695225",
  instagramUrl: "https://www.instagram.com/fraganti.co",
  tiktokUrl: "https://www.tiktok.com/@fraganti.co",
  storeAddress: "Cl. 11 # 14B-4, Barrio Pueblo Nuevo, Caucasia, Antioquia",
  // z=19 para acercar el mapa a nivel de calle/cuadra, mostrando solo Caucasia
  // (no municipios vecinos). La consulta usa el formato exacto de dirección
  // colombiana (sin "Barrio Pueblo Nuevo") porque así Google la geocodifica
  // directo al punto correcto en vez de dudar entre varios lugares.
  // El mapa busca "Fraganti" en la dirección para que muestre la ficha de la
  // tienda en Google Maps (con nombre y reseñas), no solo la dirección suelta.
  mapEmbedUrl: "https://www.google.com/maps?q=Fraganti,+Cl.+11+%23+14B-4,+Caucasia,+Antioquia,+Colombia&z=18&output=embed",
  // Link a la ficha de Fraganti en Google Maps (el que comparte Google
  // Business Profile). Se usa en "Cómo llegar" y en "Ver reseñas".
  mapLinkUrl: "https://share.google/zRt3p8DpYP45ODWq0",
};

/**
 * Link de WhatsApp al número de la tienda, con un saludo ya escrito.
 * Se arma con el número (wa.me/57...) y no con el link corto de WhatsApp
 * Business (wa.me/message/...), porque ese link corto deja de funcionar cada
 * vez que se restablece en la app; el del número no vence nunca.
 */
function linkWhatsApp(mensaje = "Hola Fraganti, quiero asesoría para elegir un perfume.") {
  const numero = CONTACT.whatsappNumber.replace(/[^\d]/g, "");
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

/**
 * Franja de temporada bajo la portada: una cinta cobre con su moño, la cuenta
 * regresiva a Nochebuena y tres ideas para regalar. Solo sale en temporada.
 */
function FranjaRegalos({ preciosDeTemporada, onPrecios }: { preciosDeTemporada: boolean; onPrecios: () => void }) {
  const dias = diasParaNochebuena();
  const cuenta =
    dias > 1 ? <>Faltan <span className="fr-price" style={{ color: NAVIDAD.miel }}>{dias} días</span> para Nochebuena</>
    : dias === 1 ? <>Mañana es <span style={{ color: NAVIDAD.miel }}>Nochebuena</span></>
    : dias === 0 ? <>Hoy es <span style={{ color: NAVIDAD.miel }}>Nochebuena</span></>
    : <>Felices fiestas: aún hay tiempo para <span style={{ color: NAVIDAD.miel }}>los regalos de Reyes</span></>;
  const ideas: { titulo: string; texto: string; accion: React.ReactNode; dibujo: React.ReactNode }[] = [
    {
      titulo: "¿No sabes cuál regalar?",
      dibujo: <IlustracionRegalos className="w-full h-full" />,
      texto: "Cuéntanos cómo es la persona, qué le gusta y tu presupuesto. Te proponemos dos o tres opciones.",
      accion: (
        <a href={linkWhatsApp("Hola Fraganti, quiero regalar un perfume y me gustaría que me ayudaran a elegir.")} target="_blank" rel="noopener noreferrer" className="fr-link text-sm">
          Pedir una recomendación
        </a>
      ),
    },
    {
      titulo: "Un detalle para descubrir",
      dibujo: <IlustracionDecant className="w-full h-full" />,
      texto: "Un decant de 5 o 10 ml del frasco sellado: perfecto para el amigo secreto o para acompañar otro regalo.",
      accion: <a href="#decants" className="fr-link text-sm">Ver decants</a>,
    },
    preciosDeTemporada
      ? {
          titulo: "Precios de temporada",
          dibujo: <IlustracionFrasco className="w-full h-full" />,
          texto: "Perfumes seleccionados con precio especial hasta el 6 de enero. Después vuelven a su precio normal.",
          accion: <button type="button" onClick={onPrecios} className="fr-link text-sm">Ver los de precio especial</button>,
        }
      : {
          titulo: "Llega a tiempo",
          dibujo: <IlustracionRegalos className="w-full h-full" />,
          texto: "Envíos a toda Colombia en 24 a 48 horas, o ven a olerlos a la tienda en Caucasia.",
          accion: <a href="#coleccion" className="fr-link text-sm">Ver catálogo</a>,
        },
  ];
  return (
    <div className="relative z-[1] border-t border-[#2F2E2B] bg-[#161614]">
      <LucesNavidad destellos={4} />
      {/* La cinta cobre de lado a lado, con el moño en el centro */}
      <div aria-hidden="true" className="absolute left-0 right-0 top-0 -translate-y-1/2">
        <div className="h-[9px] border-y" style={{ borderColor: NAVIDAD.cobre, background: "#8E6440" }} />
        <MonoRegalo size={92} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[45%]" />
      </div>
      <div className="max-w-[1240px] mx-auto px-6 lg:px-12 relative pt-16 pb-12 md:pt-20 md:pb-14">
        <div className="flex items-end justify-center gap-6 lg:gap-10">
          <IlustracionPila className="hidden md:block w-[140px] lg:w-[170px] shrink-0" />
          <div className="pb-1">
            <IlustracionPila className="md:hidden w-[120px] mx-auto mb-3" />
            <p className="fr-label text-center mb-2">Guía de regalos</p>
            <p className="text-center text-[#ECE6DA] text-[19px] md:text-[22px]" style={{ fontStretch: "112%", fontWeight: 600 }}>
              {cuenta}
            </p>
          </div>
          <IlustracionPila espejo className="hidden md:block w-[140px] lg:w-[170px] shrink-0" />
        </div>
        <ul className="mt-9 grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#2F2E2B] border border-[#2F2E2B] rounded-[2px] overflow-hidden">
          {ideas.map((idea) => (
            <li key={idea.titulo} className="bg-[#161614]/95 p-6 md:p-7 flex flex-col gap-2">
              <div className="h-[112px] md:h-[128px] -mx-2 mb-3 rounded-[2px] bg-[#1D1C1A] flex items-end justify-center px-4 pt-3">
                <div className="h-full aspect-[16/11]">{idea.dibujo}</div>
              </div>
              <h3 className="text-[16px] text-[#ECE6DA]" style={{ fontStretch: "112%", fontWeight: 600 }}>{idea.titulo}</h3>
              <p className="text-[14.5px] text-[#8B867C] leading-relaxed flex-1">{idea.texto}</p>
              <div className="mt-2">{idea.accion}</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function TikTokIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12.53.02C13.84 0 15.14.01 16.44 0c.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

// Intersection Observer Hook for fade-in animations
function useIntersectionObserver(options: IntersectionObserverInit = {}) {
  const [isIntersecting, setIsIntersecting] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = ref.current;
    if (!target) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsIntersecting(true);
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.1, ...options });

    observer.observe(target);
    return () => {
      observer.unobserve(target);
    };
  }, [options]);

  return [ref, isIntersecting] as const;
}

// FadeIn Wrapper Component
function FadeIn({ children, delay = 0, className = "", direction = "up" }: { children: React.ReactNode, delay?: number, className?: string, direction?: "up" | "left" | "right" | "none" }) {
  const [ref, isVisible] = useIntersectionObserver();
  
  // Aparición suave y corta (200 ms), como pide el manual: sin saltos ni deslizamientos largos.
  let transformInit = "translate-y-2";
  if (direction === "left") transformInit = "translate-x-2";
  if (direction === "right") transformInit = "-translate-x-2";
  if (direction === "none") transformInit = "translate-x-0 translate-y-0";

  return (
    <div
      ref={ref}
      className={`transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none ${
        isVisible ? "opacity-100 translate-y-0 translate-x-0" : `opacity-0 ${transformInit}`
      } ${className}`}
      style={{ transitionDelay: `${Math.min(delay, 240)}ms` }}
    >
      {children}
    </div>
  );
}

// Tarjeta de producto individual — maneja su propia variante seleccionada
// (un tamaño de frasco completo, o un decant) y refleja el stock de cada una.
function ProductCard({
  product,
  delay,
  onQuickView,
  soloDecants,
  onInspiradoClick,
}: {
  product: Perfume;
  delay: number;
  onQuickView: () => void;
  /** Si está activo, esta tarjeta solo muestra y permite elegir decants — sin precios ni opción de frasco completo. */
  soloDecants: boolean;
  /** Se llama al hacer clic en "Inspirado en X" — filtra la colección por esa inspiración. */
  onInspiradoClick: (inspirado: string) => void;
}) {
  const todasVariantes = variantesOfrecidas(product);
  const variantesVisibles = soloDecants ? todasVariantes.filter((v) => v.esDecant) : todasVariantes;
  const agotado = perfumeAgotado(product);
  const enOferta = perfumeEnOferta(product);
  const { addToCart } = useCart();
  const [agregado, setAgregado] = useState(false);
  const [selected, setSelected] = useState<Variante | null>(
    () => variantesVisibles.find((v) => v.info.stock > 0) ?? variantesVisibles[0] ?? null
  );

  // Si cambia el modo "Solo Decants" (o el producto), y la variante elegida
  // ya no está entre las visibles, se reelige automáticamente una válida.
  useEffect(() => {
    setSelected((actual) => {
      if (actual && variantesVisibles.some((v) => v.id === actual.id)) return actual;
      return variantesVisibles.find((v) => v.info.stock > 0) ?? variantesVisibles[0] ?? null;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soloDecants, product.id]);

  const selectedInfo = selected?.info ?? null;
  const selectedSinStock = !selectedInfo || selectedInfo.stock <= 0;
  const selectedEnOferta = selectedInfo ? formatoEnOferta(selectedInfo) : false;
  const selectedDescuento = selectedInfo ? porcentajeDescuento(selectedInfo) : null;

  // Si el cliente elige un decant y hay foto de botella abierta cargada, se muestra esa foto.
  const mostrarAbierta = !!selected?.esDecant && !!product.imagenAbierta;
  const imagenActual = mostrarAbierta ? product.imagenAbierta! : product.image;
  const href = rutaPerfume(product);

  // La foto y el nombre son links reales (/perfume/...): sirven para abrir en otra
  // pestaña o copiar el link, pero un clic normal abre el detalle sin recargar.
  const abrirDetalle = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onQuickView();
  };

  const handleAgregar = () => {
    if (!selected || agotado || selectedSinStock) return;
    addToCart(product, selected);
    setAgregado(true);
    setTimeout(() => setAgregado(false), 1500);
  };

  return (
    <FadeIn delay={delay} direction="up" className="h-full">
      <div className={`product-card group flex flex-col h-full relative ${agotado ? "opacity-60" : ""}`}>
        {/* Foto 4:5 con la misma puesta en escena del feed. Toda la foto abre la vista rápida. */}
        <a
          href={href}
          onClick={abrirDetalle}
          aria-label={`Ver detalles de ${product.name}`}
          className="product-image-container relative block w-full aspect-[4/5] mb-3 sm:mb-5 bg-[#1D1C1A] rounded-[2px] overflow-hidden"
        >
          <img
            src={resolverImagen(imagenActual)}
            alt={product.name}
            loading={delay < 450 ? "eager" : "lazy"}
            decoding="async"
            className={`w-full h-full object-cover ${agotado ? "grayscale" : ""}`}
          />
          {enOferta && !agotado && preciosDeTemporadaVigentes() ? (
            <span className="fr-label absolute top-3 left-3 bg-[var(--fr-oferta)] !text-[#121211] pl-1.5 pr-2 py-0.5 rounded-[2px] inline-flex items-center gap-1">
              <MonoRegalo size={16} /> Precio de temporada
            </span>
          ) : (
            <>
              {product.isNew && !agotado && (
                <span className="fr-label absolute top-3 left-3 bg-[#4F5A40] !text-[#ECE6DA] px-2 py-0.5 rounded-[2px]">Nuevo</span>
              )}
              {!product.isNew && enOferta && !agotado && (
                <span className="fr-label absolute top-3 left-3 bg-[var(--fr-oferta)] !text-[#121211] px-2 py-0.5 rounded-[2px]">Oferta</span>
              )}
            </>
          )}
          {agotado && (
            <span className="fr-label absolute top-3 left-3 bg-[#0A0A09] !text-[#ECE6DA] px-2 py-0.5 rounded-[2px]">Agotado</span>
          )}
          <span className="fr-label absolute bottom-3 right-3 bg-[#121211]/85 !text-[#ECE6DA] px-2.5 py-1 rounded-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            Ver notas
          </span>
        </a>

        <div className="flex flex-col flex-grow">
          <div className="flex items-center gap-2 mb-2 sm:mb-2.5 min-w-0">
            <span className="border border-[#9AA684] text-[#9AA684] text-[11px] sm:text-[12px] leading-none px-2 py-1 rounded-[2px] truncate" style={{ fontStretch: "85%", fontWeight: 500 }}>
              {product.family}
            </span>
            {product.concentracion && <span className="fr-label hidden sm:inline">{product.concentracion}</span>}
          </div>
          <h3 className="font-serif text-[16px] sm:text-[20px] leading-snug text-[#ECE6DA] mb-1" style={{ fontStretch: "112%" }}>
            <a href={href} onClick={abrirDetalle} className="hover:text-[#9AA684] transition-colors duration-200">{product.name}</a>
          </h3>
          {product.inspiradoEn && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onInspiradoClick(product.inspiradoEn!); }}
              className="self-start text-left text-[#8B867C] text-[11px] sm:text-xs mb-1 hover:text-[#ECE6DA] transition-colors duration-200 underline decoration-dotted underline-offset-2 line-clamp-2"
            >
              Inspirado en {product.inspiradoEn}
            </button>
          )}
          <p className="text-[#8B867C] text-[13px] sm:text-[15px] mb-3 sm:mb-4 flex-grow line-clamp-2">{product.notasCorta || product.familias.slice(0, 2).join(", ").toLowerCase()}</p>

          {/* Selector de variante: solo se muestran las que el negocio ofrece (y, en modo Solo Decants, solo decants) */}
          {variantesVisibles.length > 0 && (
            <div className="flex flex-wrap gap-1.5 sm:gap-2 mb-3 sm:mb-4">
              {variantesVisibles.map((variante) => {
                const sinStock = variante.info.stock <= 0;
                const isSelected = selected?.id === variante.id;
                return (
                  <button
                    key={variante.id}
                    type="button"
                    disabled={sinStock}
                    onClick={() => setSelected(variante)}
                    className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-[2px] text-[11px] sm:text-xs border transition-colors duration-200 ${
                      sinStock
                        ? "border-[#2F2E2B] text-[#5E5A53] cursor-not-allowed line-through"
                        : isSelected
                        ? "border-[#ECE6DA] text-[#ECE6DA]"
                        : "border-[#2F2E2B] text-[#8B867C] hover:border-[#8B867C] hover:text-[#ECE6DA]"
                    }`}
                  >
                    {variante.label}{sinStock ? " · Agotado" : ""}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mb-4 flex items-baseline gap-2 flex-wrap">
            {!agotado && selectedInfo && !selectedSinStock ? (
              <>
                <span className={`fr-price text-base sm:text-lg ${selectedEnOferta ? "text-[color:var(--fr-oferta-precio)]" : "text-[#ECE6DA]"}`}>
                  {selectedInfo.precio}
                </span>
                {selectedEnOferta && (
                  <span className="text-[#8B867C] text-sm line-through">{selectedInfo.precioAntes}</span>
                )}
                {selectedEnOferta && selectedDescuento !== null && (
                  <span className="fr-label !text-[color:var(--fr-oferta)]">-{selectedDescuento}%</span>
                )}
              </>
            ) : (
              <span className="fr-price text-[#8B867C]">Agotado</span>
            )}
          </div>

          <button
            type="button"
            onClick={handleAgregar}
            disabled={agotado || selectedSinStock}
            className={`w-full ${
              agotado || selectedSinStock
                ? "btn-ghost !border-[#2F2E2B] !text-[#5E5A53] !bg-transparent cursor-not-allowed"
                : agregado
                ? "btn-primary"
                : "btn-ghost"
            }`}
          >
            {agotado || selectedSinStock ? "Agotado" : agregado ? "Agregado" : (
              <>
                <span className="sm:hidden">Agregar</span>
                <span className="hidden sm:inline">Agregar al carrito</span>
              </>
            )}
          </button>
        </div>
      </div>
    </FadeIn>
  );
}

export function Landing() {
  const [isScrolled, setIsScrolled] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Búsqueda, orden y filtros de la colección
  const [searchTerm, setSearchTerm] = useState("");
  const [orden, setOrden] = useState<OrdenCatalogo>("relevancia");
  const [filtroFamilias, setFiltroFamilias] = useState<string[]>([]);
  const [filtroGeneros, setFiltroGeneros] = useState<Genero[]>([]);
  const [filtroConcentraciones, setFiltroConcentraciones] = useState<string[]>([]);
  const [filtroAromas, setFiltroAromas] = useState<string[]>([]);
  const [filtroInspirados, setFiltroInspirados] = useState<string[]>([]);
  const [soloDecants, setSoloDecants] = useState(false);
  const [soloOfertas, setSoloOfertas] = useState(false);
  // Temporada navideña: se enciende y se apaga sola según la fecha (ver Navidad.tsx).
  const navidad = React.useMemo(() => esTemporadaNavidad(), []);
  const preciosDeTemporada = React.useMemo(() => preciosDeTemporadaVigentes(), []);
  const [panelFiltrosAbierto, setPanelFiltrosAbierto] = useState(false);
  // De entrada solo se muestra una parte del catálogo (más rápido de cargar);
  // "Ver todo el catálogo" revela el resto sin necesidad de filtrar o buscar.
  const [mostrarTodoElCatalogo, setMostrarTodoElCatalogo] = useState(false);
  // 12 porque se divide parejo en 2 columnas (celular) y en 3 (computador).
  const LIMITE_CATALOGO_INICIAL = 12;
  
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<QuizOption[]>([]);
  const [quizAnimating, setQuizAnimating] = useState(false);

  // Perfume abierto en detalle. Se sincroniza con la URL (/perfume/<nombre>-<id>)
  // para que cada perfume tenga un link propio que se puede compartir.
  const [quickViewId, setQuickViewId] = useState<number | null>(() => idPerfumeDesdeUbicacion(window.location));
  const [PRODUCTS, setPRODUCTS] = useState<Perfume[]>([]);
  const quickViewProduct = PRODUCTS.find(p => p.id === quickViewId) ?? null;
  const [isCartOpen, setIsCartOpen] = useState(false);
  const { cantidadTotal, sincronizarConCatalogo } = useCart();
  const { cliente, disponible: cuentasDisponibles, abrirCuenta } = useCliente();
  const [correoNewsletter, setCorreoNewsletter] = useState("");
  const [RESENAS, setRESENAS] = useState<Resena[]>([]);

  useEffect(() => {
    loadPerfumes()
      .then((perfumes) => {
        setPRODUCTS(perfumes);
        // El carrito guardado en el navegador puede tener precios o stock viejos.
        sincronizarConCatalogo(perfumes);
      })
      .catch((err) => console.error("Error cargando el catálogo:", err));
    loadResenas()
      .then(setRESENAS)
      .catch((err) => console.error("Error cargando reseñas:", err));
  }, []);

  // ---------------------------------------------------------------------------
  // Detalle de perfume ↔ URL
  // Abrir un perfume cambia la URL a /perfume/<nombre>-<id> (sin recargar), y
  // el botón "atrás" del celular lo cierra, como en cualquier tienda.
  // ---------------------------------------------------------------------------
  const abrioDesdeLaTienda = useRef(false);

  const abrirPerfume = (id: number) => {
    const perfume = PRODUCTS.find((p) => p.id === id);
    if (perfume) {
      const ruta = rutaPerfume(perfume);
      if (window.location.pathname !== ruta) {
        if (idPerfumeDesdeRuta(window.location.pathname) !== null) {
          // Ya hay un perfume abierto (se tocó uno de los "parecidos"): se cambia
          // la URL sin sumar otro paso al historial, así "atrás" o la X cierran
          // el detalle de una vez en vez de volver al perfume anterior.
          window.history.replaceState({ perfumeId: id }, "", ruta);
        } else {
          window.history.pushState({ perfumeId: id }, "", ruta);
          abrioDesdeLaTienda.current = true;
        }
      }
    }
    setQuickViewId(id);
  };

  const cerrarPerfume = () => {
    setQuickViewId(null);
    if (idPerfumeDesdeRuta(window.location.pathname) === null) return;
    if (abrioDesdeLaTienda.current) {
      abrioDesdeLaTienda.current = false;
      window.history.back();
    } else {
      // Entró directo al link del perfume: al cerrar queda en la tienda.
      window.history.replaceState(null, "", "/");
    }
  };

  useEffect(() => {
    const onPopState = () => {
      const id = idPerfumeDesdeRuta(window.location.pathname);
      if (id === null) abrioDesdeLaTienda.current = false;
      setQuickViewId(id);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Si el link trae un nombre viejo o mal escrito (pero el id existe), se corrige
  // la URL al nombre actual. También convierte "/?perfume=12" en el link bonito.
  // Si el id no existe, se vuelve a la tienda.
  useEffect(() => {
    if (quickViewId === null || PRODUCTS.length === 0) return;
    const perfume = PRODUCTS.find((p) => p.id === quickViewId);
    if (!perfume) {
      setQuickViewId(null);
      if (idPerfumeDesdeUbicacion(window.location) !== null) window.history.replaceState(null, "", "/");
      return;
    }
    const ruta = rutaPerfume(perfume);
    if (idPerfumeDesdeUbicacion(window.location) !== null && window.location.pathname !== ruta) {
      window.history.replaceState(window.history.state, "", ruta);
    }
  }, [quickViewId, PRODUCTS]);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleQuizAnswer = (option: QuizOption) => {
    if (quizAnimating) return;
    setQuizAnimating(true);
    setTimeout(() => {
      setQuizAnswers([...quizAnswers, option]);
      setQuizStep(prev => prev + 1);
      setQuizAnimating(false);
    }, 400);
  };

  const resetQuiz = () => {
    setQuizAnimating(true);
    setTimeout(() => {
      setQuizStep(0);
      setQuizAnswers([]);
      setQuizAnimating(false);
    }, 400);
  };

  // Todos los aromas/notas distintos que existen en el catálogo actual,
  // para armar el filtro de "Aroma" dinámicamente (no hay que mantenerlo a mano).
  // Orden aleatorio del catálogo — se calcula una sola vez por carga de página (no se re-mezcla
  // en cada clic de filtro), para que la colección se sienta distinta cada visita sin "saltar"
  // mientras el cliente está filtrando o buscando.
  const ordenAleatorioIndex = React.useMemo(() => {
    const ids = PRODUCTS.map((p) => p.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const mapa = new Map<number, number>();
    ids.forEach((id, idx) => mapa.set(id, idx));
    return mapa;
  }, [PRODUCTS]);

  // Las notas ya vienen normalizadas al cargar (sin repetidos por tildes o mayúsculas),
  // y se ordenan por acorde para que las de un mismo tipo queden juntas.
  const todosLosAromas = React.useMemo(() => {
    const set = new Set<string>();
    PRODUCTS.forEach((p) => {
      [...p.notas.salida, ...p.notas.corazon, ...p.notas.fondo].forEach((n) => set.add(n));
    });
    const ordenAcorde = Object.keys(ACORDES);
    const posicion = (n: string) => {
      const a = acordeDeNota(n);
      return a ? ordenAcorde.indexOf(a.id) : ordenAcorde.length;
    };
    return Array.from(set).sort((a, b) => posicion(a) - posicion(b) || a.localeCompare(b, "es"));
  }, [PRODUCTS]);

  // Solo se ofrecen en el filtro las familias que tiene al menos un perfume del catálogo.
  const familiasDisponibles = React.useMemo(
    () => FAMILIAS_CATALOGO.filter((f) => PRODUCTS.some((p) => p.familias.includes(f))),
    [PRODUCTS],
  );

  // Todos los "inspirado en" distintos que existen en el catálogo actual (sin vacíos), para el filtro.
  const todosLosInspirados = React.useMemo(() => {
    const set = new Set<string>();
    PRODUCTS.forEach((p) => { if (p.inspiradoEn?.trim()) set.add(p.inspiradoEn.trim()); });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [PRODUCTS]);

  const toggleEnLista = <T,>(lista: T[], valor: T): T[] =>
    lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];

  const hayFiltrosActivos = filtroFamilias.length > 0 || filtroGeneros.length > 0 || filtroConcentraciones.length > 0 || filtroAromas.length > 0 || filtroInspirados.length > 0 || soloDecants || soloOfertas || searchTerm.trim() !== "";

  // Resumen de todos los filtros activos, como etiquetas individuales que se pueden quitar una por una.
  const chipsActivos = React.useMemo(() => {
    const chips: { key: string; label: string; onQuitar: () => void }[] = [];
    if (searchTerm.trim()) chips.push({ key: "buscar", label: `"${searchTerm.trim()}"`, onQuitar: () => setSearchTerm("") });
    filtroFamilias.forEach((f) => chips.push({ key: `familia-${f}`, label: f, onQuitar: () => setFiltroFamilias((prev) => prev.filter((x) => x !== f)) }));
    filtroGeneros.forEach((g) => chips.push({ key: `genero-${g}`, label: g, onQuitar: () => setFiltroGeneros((prev) => prev.filter((x) => x !== g)) }));
    filtroConcentraciones.forEach((c) => chips.push({ key: `concentracion-${c}`, label: c, onQuitar: () => setFiltroConcentraciones((prev) => prev.filter((x) => x !== c)) }));
    filtroAromas.forEach((a) => chips.push({ key: `aroma-${a}`, label: a, onQuitar: () => setFiltroAromas((prev) => prev.filter((x) => x !== a)) }));
    filtroInspirados.forEach((i) => chips.push({ key: `inspirado-${i}`, label: `Inspirado en ${i}`, onQuitar: () => setFiltroInspirados((prev) => prev.filter((x) => x !== i)) }));
    if (soloDecants) chips.push({ key: "decants", label: "Solo Decants", onQuitar: () => setSoloDecants(false) });
    if (soloOfertas) chips.push({ key: "ofertas", label: preciosDeTemporada ? "Precios de temporada" : "En Oferta", onQuitar: () => setSoloOfertas(false) });
    return chips;
  }, [searchTerm, filtroFamilias, filtroGeneros, filtroConcentraciones, filtroAromas, filtroInspirados, soloDecants, soloOfertas]);

  const limpiarFiltros = () => {
    setSearchTerm("");
    setFiltroFamilias([]);
    setFiltroGeneros([]);
    setFiltroConcentraciones([]);
    setFiltroAromas([]);
    setFiltroInspirados([]);
    setSoloDecants(false);
    setSoloOfertas(false);
    setOrden("relevancia");
  };

  // Búsqueda tolerante a errores (ver src/lib/busqueda.ts): si está mal escrito
  // muestra lo más parecido, y si es un perfume que no tenemos, los nuestros con
  // notas parecidas. El resultado trae su propio orden (lo más parecido primero).
  const resultadoBusqueda = React.useMemo(() => buscarPerfumes(searchTerm, PRODUCTS), [searchTerm, PRODUCTS]);

  const filteredProducts = React.useMemo(() => {
    let lista = PRODUCTS;
    const buscando = resultadoBusqueda.tipo !== "vacia";
    const posicionEnBusqueda = new Map(resultadoBusqueda.perfumes.map((p, i) => [p.id, i]));

    if (buscando) {
      lista = resultadoBusqueda.perfumes;
    }

    // Entre grupos distintos los filtros se suman (Floral + Femenino = florales
    // femeninos). Dentro de Familia, Género, Concentración e Inspirado en, marcar
    // varias opciones AMPLÍA la búsqueda (Floral o Cítrica), porque un perfume
    // tiene un solo género o concentración — pedir "las dos a la vez" nunca
    // mostraría nada. En Notas sí se exige tenerlas TODAS: "Vainilla" y
    // "Bergamota" muestra solo perfumes con ambas notas.
    // Las familias salen de las notas de cada perfume (ver src/data/notas.ts).
    if (filtroFamilias.length > 0) {
      lista = lista.filter((p) => filtroFamilias.some((f) => p.familias.includes(f)));
    }

    if (filtroGeneros.length > 0) {
      lista = lista.filter((p) => filtroGeneros.includes(p.genero));
    }

    if (filtroConcentraciones.length > 0) {
      lista = lista.filter((p) => filtroConcentraciones.includes(p.concentracion || ""));
    }

    if (filtroAromas.length > 0) {
      lista = lista.filter((p) => {
        const notasPerfume = [...p.notas.salida, ...p.notas.corazon, ...p.notas.fondo];
        return filtroAromas.every((aroma) => notasPerfume.includes(aroma));
      });
    }

    if (filtroInspirados.length > 0) {
      lista = lista.filter((p) => filtroInspirados.includes((p.inspiradoEn || "").trim()));
    }

    if (soloDecants) {
      lista = lista.filter((p) => p.formatos.decant5.disponible || p.formatos.decant10.disponible);
    }

    if (soloOfertas) {
      lista = lista.filter((p) => perfumeEnOferta(p));
    }

    const ordenada = [...lista];
    switch (orden) {
      case "nombre-asc":
        ordenada.sort((a, b) => a.name.localeCompare(b.name, "es"));
        break;
      case "nombre-desc":
        ordenada.sort((a, b) => b.name.localeCompare(a.name, "es"));
        break;
      case "precio-asc":
        ordenada.sort((a, b) => precioReferencia(a) - precioReferencia(b));
        break;
      case "precio-desc":
        ordenada.sort((a, b) => {
          const pa = precioReferencia(a);
          const pb = precioReferencia(b);
          // Los que no tienen precio (agotados/sin formato) siempre quedan al final,
          // sin importar la dirección del orden.
          if (pa === Number.POSITIVE_INFINITY) return 1;
          if (pb === Number.POSITIVE_INFINITY) return -1;
          return pb - pa;
        });
        break;
      default:
        // Buscando: lo más parecido a lo que escribió va primero.
        if (buscando) ordenada.sort((a, b) => (posicionEnBusqueda.get(a.id) ?? 0) - (posicionEnBusqueda.get(b.id) ?? 0));
        // Sin búsqueda, "relevancia" = orden aleatorio, estable mientras no se recargue el catálogo
        else ordenada.sort((a, b) => (ordenAleatorioIndex.get(a.id) ?? 0) - (ordenAleatorioIndex.get(b.id) ?? 0));
        break;
    }

    // Sin importar el orden elegido: los agotados nunca se muestran de primeros.
    // A medida que un perfume se agota, va bajando solo hasta el final de la lista.
    ordenada.sort((a, b) => (perfumeAgotado(a) ? 1 : 0) - (perfumeAgotado(b) ? 1 : 0));

    return ordenada;
  }, [PRODUCTS, resultadoBusqueda, filtroFamilias, filtroGeneros, filtroConcentraciones, filtroAromas, filtroInspirados, soloDecants, soloOfertas, orden, ordenAleatorioIndex]);

  // De entrada solo se muestra un adelanto del catálogo (más liviano de cargar).
  // Apenas hay una búsqueda o un filtro activo, o el cliente pide ver todo, se muestran todos los resultados.
  const productosAMostrar = React.useMemo(() => {
    if (mostrarTodoElCatalogo || hayFiltrosActivos) return filteredProducts;
    return filteredProducts.slice(0, LIMITE_CATALOGO_INICIAL);
  }, [filteredProducts, mostrarTodoElCatalogo, hayFiltrosActivos]);

  // Perfumes que sí se venden en decant (5ml o 10ml) — para la sección de Decants.
  const productosConDecants = React.useMemo(
    () => PRODUCTS.filter((p) => p.formatos.decant5.disponible || p.formatos.decant10.disponible),
    [PRODUCTS]
  );

  const precioDecantMinimo = React.useMemo(() => {
    let minimo = Number.POSITIVE_INFINITY;
    productosConDecants.forEach((p) => {
      (["decant5", "decant10"] as const).forEach((key) => {
        const f = p.formatos[key];
        if (f.disponible) {
          const precio = parsePrecioCOP(f.precio);
          if (precio > 0 && precio < minimo) minimo = precio;
        }
      });
    });
    return minimo === Number.POSITIVE_INFINITY ? null : minimo;
  }, [productosConDecants]);

  // Al hacer clic en la lupa del encabezado: baja hasta el buscador de la colección y lo enfoca.
  const irABuscar = () => {
    document.getElementById("coleccion")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => searchInputRef.current?.focus(), 450);
  };

  // Pestaña "Ofertas": muestra sola los perfumes que hoy tienen un precio
  // anterior mayor al actual. Las ofertas con fecha (ofertaHasta, ej. los precios
  // de temporada hasta el 6 de enero) desaparecen solas al vencer, porque al
  // cargar el catálogo ya se les quita el descuento (ver aplicarVencimientoOferta).
  const irAOfertas = () => {
    limpiarFiltros();
    setSoloOfertas(true);
    setMostrarTodoElCatalogo(true);
    setIsMobileMenuOpen(false);
    if (window.location.hash !== "#ofertas" && idPerfumeDesdeRuta(window.location.pathname) === null) {
      window.history.replaceState(window.history.state, "", "#ofertas");
    }
    setTimeout(() => {
      document.getElementById("coleccion")?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  };
  const irATemporada = irAOfertas;

  // Perfumes en oferta con stock (para el número junto a la pestaña).
  const cantidadOfertas = React.useMemo(
    () => PRODUCTS.filter((p) => perfumeEnOferta(p) && !perfumeAgotado(p)).length,
    [PRODUCTS],
  );

  // Al quitar el filtro de ofertas, el link deja de decir #ofertas.
  const habiaOfertas = useRef(false);
  useEffect(() => {
    if (habiaOfertas.current && !soloOfertas && window.location.hash === "#ofertas") {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    habiaOfertas.current = soloOfertas;
  }, [soloOfertas]);

  // El link fraganti.vercel.app/#ofertas abre directo la pestaña de ofertas.
  useEffect(() => {
    if (PRODUCTS.length === 0) return;
    if (window.location.hash === "#ofertas") irAOfertas();
    const onHash = () => { if (window.location.hash === "#ofertas") irAOfertas(); };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [PRODUCTS.length > 0]);

  const irADecants = () => {
    limpiarFiltros();
    setSoloDecants(true);
    setTimeout(() => {
      document.getElementById("coleccion")?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  };

  // Al hacer clic en "Inspirado en X" (tarjeta o vista rápida), filtra la colección por esa inspiración.
  const filtrarPorInspirado = (inspirado: string) => {
    limpiarFiltros();
    setFiltroInspirados([inspirado]);
    if (quickViewId !== null) cerrarPerfume();
    setTimeout(() => {
      document.getElementById("coleccion")?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  };

  // Perfume real del catálogo que mejor encaja con las respuestas del test.
  const quizMatch = React.useMemo(() => {
    if (quizAnswers.length < QUIZ_QUESTIONS.length) return null;
    return calcularMatchDelQuiz(quizAnswers, PRODUCTS);
  }, [quizAnswers, PRODUCTS]);

  const resumenGoogle = React.useMemo(() => resumenResenas(RESENAS), [RESENAS]);

  // Foto de la portada: el último perfume que se haya subido con foto y que tenga stock.
  // Así la portada cambia sola cada vez que subes un perfume nuevo, con tus propias fotos.
  const fotoPortada = React.useMemo(() => {
    // Las fotos de catálogo (fondo blanco, carpeta temporada/) solo se usan si no hay ninguna foto propia.
    const disponibles = PRODUCTS.filter((p) => p.image && !perfumeAgotado(p));
    const propias = disponibles.filter((p) => !p.image.startsWith("temporada/"));
    const conFoto = propias.length > 0 ? propias : disponibles;
    if (conFoto.length === 0) return null;
    return conFoto.reduce((ultimo, p) => (p.id > ultimo.id ? p : ultimo));
  }, [PRODUCTS]);

  return (
    <div className={`fr-root min-h-screen bg-[#121211] text-[#ECE6DA] ${navidad ? "fr-navidad" : ""}`}>
      <style dangerouslySetInnerHTML={{__html: `
        /* Identidad Fraganti (manual de marca, dic. 2026): carbón, hueso, piedra y
           un acento vetiver. Una sola familia tipográfica, Archivo, con eje de ancho:
           expandida para titulares, normal para leer, condensada para etiquetas.
           Sin dorado, sin degradados, esquinas casi rectas y animaciones de 200 ms. */
        .fr-root {
          --fr-carbon: #121211;
          --fr-negro: #0A0A09;
          --fr-grafito: #1D1C1A;
          --fr-linea: #2F2E2B;
          --fr-hueso: #ECE6DA;
          --fr-hueso-2: #D9D1C3;
          --fr-piedra: #8B867C;
          --fr-vetiver: #4F5A40;
          --fr-vetiver-cl: #9AA684;
          --fr-font: "Archivo", "Helvetica Neue", Arial, sans-serif;
          --fr-ease: 200ms cubic-bezier(.2,.7,.2,1);
          --fr-oferta: #C7614E;
          --fr-oferta-precio: #C7614E;
          font-family: var(--fr-font);
          font-size: 16px;
          line-height: 1.6;
        }

        /* Los títulos que antes usaban la serifa ahora van en Archivo expandida 600. */
        .fr-root .font-serif {
          font-family: var(--fr-font);
          font-stretch: 125%;
          font-weight: 600;
          font-style: normal;
          letter-spacing: -0.01em;
          line-height: 1.1;
        }
        .fr-root .font-sans { font-family: var(--fr-font); }

        /* Temporada navideña (temporal): cobre y miel del catálogo "Regala una huella". */
        .fr-root.fr-navidad {
          --fr-oferta: ${NAVIDAD.cobre};
          --fr-oferta-precio: ${NAVIDAD.miel};
        }

        .fr-display {
          font-family: var(--fr-font);
          font-stretch: 125%;
          font-weight: 600;
          line-height: 1.02;
          letter-spacing: -0.015em;
          font-size: clamp(42px, 5.6vw, 72px);
        }
        .fr-label {
          font-stretch: 85%;
          font-weight: 500;
          font-size: 13px;
          letter-spacing: 0.02em;
          color: var(--fr-piedra);
        }
        .fr-price {
          font-stretch: 110%;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
        }

        .btn-primary, .btn-ghost {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          min-height: 48px;
          padding: 0 24px;
          border-radius: 2px;
          font: 600 15px/1 var(--fr-font);
          font-stretch: 110%;
          transition: background-color var(--fr-ease), color var(--fr-ease), border-color var(--fr-ease);
        }
        .btn-primary { background: var(--fr-hueso); color: var(--fr-carbon); }
        .btn-primary:hover { background: var(--fr-hueso-2); }
        .btn-ghost { background: transparent; color: var(--fr-hueso); border: 1px solid var(--fr-hueso); }
        .btn-ghost:hover { background: var(--fr-hueso); color: var(--fr-carbon); }

        .fr-link {
          color: var(--fr-hueso);
          font-weight: 500;
          border-bottom: 1px solid var(--fr-linea);
          padding-bottom: 2px;
          transition: border-color var(--fr-ease), color var(--fr-ease);
        }
        .fr-link:hover { border-color: var(--fr-hueso); }

        /* La huella del logo, pintada con el color que se quiera (máscara sobre el PNG). */
        .fr-huella {
          -webkit-mask: url('/logo-fraganti-transparent.png') center / contain no-repeat;
          mask: url('/logo-fraganti-transparent.png') center / contain no-repeat;
          background: currentColor;
        }

        .map-ring {
          animation: map-ring-pulse 2.5s cubic-bezier(0.2, 0.8, 0.2, 1) infinite;
        }
        .map-ring-delay { animation-delay: 1.1s; }
        @keyframes map-ring-pulse {
          0% { transform: scale(0.6); opacity: 0.9; }
          70% { transform: scale(1.6); opacity: 0; }
          100% { transform: scale(1.6); opacity: 0; }
        }

        .product-card { transition: opacity var(--fr-ease); }
        .product-image-container img { transition: transform var(--fr-ease); }
        .product-card:hover .product-image-container img,
        .fr-zoom:hover img { transform: scale(1.03); }
        .fr-zoom img { transition: transform var(--fr-ease); }

        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--fr-linea); border-radius: 2px; }

        .fr-root ::selection { background: var(--fr-vetiver); color: var(--fr-hueso); }

        @media (prefers-reduced-motion: reduce) {
          .fr-root *, .fr-root *::before, .fr-root *::after {
            animation: none !important;
            transition: none !important;
            scroll-behavior: auto !important;
          }
          .product-card:hover .product-image-container img, .fr-zoom:hover img { transform: none; }
        }
      `}} />

      {/* NAVEGACIÓN */}
      <nav className={`fixed top-0 w-full z-50 transition-colors duration-200 border-b ${isScrolled ? "bg-[#0A0A09] border-[#2F2E2B]" : "bg-transparent border-transparent"}`}>
        <div className="max-w-[1240px] mx-auto px-6 lg:px-12 h-16 md:h-20 flex justify-between items-center">
          {/* Botón del menú en celular */}
          <button
            className="md:hidden text-[#ECE6DA]"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            aria-label={isMobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
          >
            {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          {/* Logo: la huella-frasco y el nombre en Archivo expandida */}
          <a href="#" className="flex items-center gap-2.5 text-[#ECE6DA]" aria-label="Fraganti, ir al inicio">
            <span className="fr-huella block w-[18px] h-[30px] md:w-[22px] md:h-9" aria-hidden="true" />
            <span className="font-serif text-lg md:text-xl">Fraganti</span>
          </a>

          {/* Enlaces en escritorio */}
          <div className="hidden md:flex items-center gap-9 text-[15px]">
            <a href="#coleccion" className="text-[#D9D1C3] hover:text-[#ECE6DA] transition-colors duration-200">Catálogo</a>
            <a
              href="#ofertas"
              onClick={(e) => { e.preventDefault(); irAOfertas(); }}
              className="flex items-center gap-1.5 text-[color:var(--fr-oferta)] hover:text-[#ECE6DA] transition-colors duration-200"
            >
              <Tag size={14} aria-hidden="true" />
              Ofertas
              {cantidadOfertas > 0 && (
                <span className="fr-price text-[11px] leading-none px-1.5 py-0.5 rounded-[2px] bg-[var(--fr-oferta)] text-[#121211]" aria-label={`${cantidadOfertas} perfumes en oferta`}>
                  {cantidadOfertas}
                </span>
              )}
            </a>
            <a href="#decants" className="text-[#D9D1C3] hover:text-[#ECE6DA] transition-colors duration-200">Decants</a>
            <a href="#test" className="text-[#D9D1C3] hover:text-[#ECE6DA] transition-colors duration-200">Test olfativo</a>
            <a href="#contacto" className="text-[#D9D1C3] hover:text-[#ECE6DA] transition-colors duration-200">Tienda</a>
          </div>

          {/* Íconos */}
          <div className="flex items-center gap-3 md:gap-4 text-[#ECE6DA]">
            {/* Redes, junto al buscador en todas las pantallas, incluido el celular */}
            <div className="flex items-center gap-3 pr-3 md:pr-4 border-r border-[#2F2E2B]">
              <a href={CONTACT.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram de Fraganti" className="hover:text-[#9AA684] transition-colors duration-200">
                <Instagram size={16} />
              </a>
              <a href={CONTACT.tiktokUrl} target="_blank" rel="noopener noreferrer" aria-label="TikTok de Fraganti" className="hover:text-[#9AA684] transition-colors duration-200">
                <TikTokIcon size={15} />
              </a>
            </div>
            <button onClick={irABuscar} aria-label="Buscar en el catálogo" className="hover:text-[#9AA684] transition-colors duration-200">
              <Search size={19} />
            </button>
            {cuentasDisponibles && (
              <button
                onClick={() => abrirCuenta()}
                aria-label={cliente ? `Mi cuenta (${cliente.nombre})` : "Entrar o crear cuenta"}
                title={cliente ? "Mi cuenta" : "Entrar o crear cuenta"}
                className="hover:text-[#9AA684] transition-colors duration-200 relative"
              >
                <User size={19} />
                {cliente && <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#9AA684]" aria-hidden="true" />}
              </button>
            )}
            <button onClick={() => setIsCartOpen(true)} aria-label="Ver carrito" className="hover:text-[#9AA684] transition-colors duration-200 relative">
              <ShoppingBag size={19} />
              {cantidadTotal > 0 && (
                <span className="fr-price absolute -top-1.5 -right-2.5 bg-[#ECE6DA] text-[#121211] text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                  {cantidadTotal}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Menú desplegable en celular */}
        <div className={`md:hidden absolute top-full left-0 w-full bg-[#0A0A09] border-t transition-all duration-200 overflow-hidden ${isMobileMenuOpen ? "max-h-[400px] border-[#2F2E2B]" : "max-h-0 border-transparent"}`}>
          <div className="flex flex-col px-6 py-4">
            <a
              href="#ofertas"
              onClick={(e) => { e.preventDefault(); irAOfertas(); }}
              className="font-serif text-lg text-[color:var(--fr-oferta)] py-3 border-b border-[#2F2E2B] flex items-center gap-2"
            >
              <Tag size={16} aria-hidden="true" /> Ofertas
              {cantidadOfertas > 0 && <span className="fr-price text-xs px-1.5 py-0.5 rounded-[2px] bg-[var(--fr-oferta)] text-[#121211]">{cantidadOfertas}</span>}
            </a>
            {[
              ["#coleccion", "Catálogo"],
              ["#decants", "Decants"],
              ["#test", "Test olfativo"],
              ["#contacto", "Tienda y contacto"],
            ].map(([href, label]) => (
              <a key={href} href={href} onClick={() => setIsMobileMenuOpen(false)} className="font-serif text-lg text-[#ECE6DA] py-3 border-b border-[#2F2E2B] last:border-b-0">
                {label}
              </a>
            ))}
          </div>
        </div>
      </nav>

      {/* PORTADA — una foto real de producto, el titular de la marca y un botón */}
      <section className="relative overflow-hidden bg-[#121211]">
        {/* Temporada navideña: guirnalda bajo el menú y luces cobre de fondo (se quita sola el 7 de enero) */}
        {navidad && (
          <>
            <EstilosNavidad />
            <LucesNavidad />
            <GuirnaldaNavidad className="absolute left-0 right-0 top-16 md:top-20 z-[1]" />
            {/* Esferas que cuelgan de la guirnalda, en los márgenes para no tapar el texto */}
            <EsferaColgante className="hidden md:block top-[136px] left-[4%] z-[1]" hilo={40} tam={30} color="cobre" />
            <EsferaColgante className="hidden lg:block top-[136px] left-[25%] z-[1]" hilo={20} tam={20} color="hueso" retraso={2.6} />
            <EsferaColgante className="hidden md:block top-[136px] left-[47%] z-[1]" hilo={76} tam={36} color="pino" retraso={1.4} />
            <EsferaColgante className="hidden md:block top-[136px] right-[9%] z-[1]" hilo={16} tam={20} color="cobre" retraso={3.1} />
            <EsferaColgante className="top-[112px] right-[5%] md:top-[136px] md:right-[3%] z-[1]" hilo={18} tam={22} color="hueso" retraso={0.8} />
          </>
        )}
        {/* La huella en grande, tono sobre tono, como los stickers negro sobre negro */}
        <span
          aria-hidden="true"
          className="fr-huella pointer-events-none absolute -left-32 md:-left-36 top-24 w-[300px] h-[495px] md:w-[440px] md:h-[725px] text-[#171716]"
        />

        <div className={`relative max-w-[1240px] mx-auto px-6 lg:px-12 ${navidad ? "pt-40 md:pt-48" : "pt-28 md:pt-32"} pb-16 md:pb-20 grid grid-cols-1 md:grid-cols-12 gap-12 md:gap-8 items-center md:min-h-[88dvh]`}>
          <div className="md:col-span-7">
            {navidad ? (
              <>
                <p className="fr-label mb-6">Temporada de regalos · Caucasia</p>
                <h1 className="fr-display text-[#ECE6DA]">
                  Regala una <br className="hidden sm:block" />huella.
                </h1>
                {preciosDeTemporada && (
                  <p
                    className="mt-6 inline-block px-3 py-1.5 rounded-[2px] text-[14px] text-[#121211]"
                    style={{ background: NAVIDAD.cobre, fontStretch: "100%", fontWeight: 500 }}
                  >
                    Precios de temporada hasta el 6 de enero
                  </p>
                )}
                <p className="mt-6 text-[17px] leading-relaxed text-[#D9D1C3] max-w-[30rem]">
                  Árabes y de diseñador, originales y sellados. Si no sabes cuál regalar, cuéntanos cómo es la persona y te ayudamos a elegir.
                </p>
              </>
            ) : (
              <>
                <p className="fr-label mb-6">Caucasia · Originales árabes y de diseñador</p>
                <h1 className="fr-display text-[#ECE6DA]">
                  Perfumes que <br className="hidden sm:block" />dejan huella.
                </h1>
                <p className="mt-7 text-[17px] leading-relaxed text-[#D9D1C3] max-w-[30rem]">
                  Originales y sellados, elegidos por alguien que sabe de esto. Cuéntanos para qué, cuándo y cómo eres, y te ayudamos a encontrar tu firma.
                </p>
              </>
            )}
            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5">
              {preciosDeTemporada ? (
                <button type="button" onClick={irATemporada} className="btn-primary">Ver precios de temporada</button>
              ) : (
                <a href="#coleccion" className="btn-primary">Ver catálogo</a>
              )}
              <a
                href={navidad ? linkWhatsApp("Hola Fraganti, quiero regalar un perfume y me gustaría que me ayudaran a elegir.") : linkWhatsApp()}
                target="_blank"
                rel="noopener noreferrer"
                className="fr-link text-[15px]"
              >
                Hablar con un asesor
              </a>
            </div>
          </div>

          {/* La foto sale del catálogo: el último perfume que subas con foto y en stock */}
          <figure className="md:col-span-5 lg:col-start-8">
            <button
              type="button"
              onClick={() => fotoPortada && abrirPerfume(fotoPortada.id)}
              className="fr-zoom block w-full aspect-[4/5] overflow-hidden rounded-[2px] bg-[#1D1C1A]"
              aria-label={fotoPortada ? `Ver ${fotoPortada.name}` : "Cargando foto"}
            >
              {fotoPortada && (
                <img
                  src={resolverImagen(fotoPortada.image)}
                  alt={fotoPortada.name}
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              )}
            </button>
            <figcaption className="mt-4 flex items-baseline justify-between gap-4 min-h-[1.5rem]">
              <span className="fr-label shrink-0">Recién llegado</span>
              {fotoPortada && (
                <button type="button" onClick={() => abrirPerfume(fotoPortada.id)} className="text-sm text-[#ECE6DA] truncate hover:text-[#9AA684] transition-colors duration-200">
                  {fotoPortada.name}
                </button>
              )}
            </figcaption>
          </figure>
        </div>

        {navidad && <FranjaRegalos preciosDeTemporada={preciosDeTemporada} onPrecios={irATemporada} />}

        {/* Por qué nos eligen — tres razones, sin adornos */}
        <div className="relative bg-[#0A0A09] border-t border-[#2F2E2B]">
          <ul className="max-w-[1240px] mx-auto px-6 lg:px-12 py-10 md:py-12 grid grid-cols-1 sm:grid-cols-3 gap-8 md:gap-14">
            {[
              ["Sellados de fábrica", "Cada frasco llega cerrado, tal como sale de fábrica. Réplicas, nunca."],
              ["Pruébalo antes en decant", "5 o 10 ml del mismo frasco sellado. Si te enamora, vas por el completo."],
              ["En tus manos en 24 a 48 horas", "Envíos a toda Colombia y domicilios en Medellín. O ven a olerlos a la tienda en Caucasia."],
            ].map(([titulo, texto]) => (
              <li key={titulo}>
                <h2 className="text-[17px] text-[#ECE6DA] mb-1.5" style={{ fontStretch: "112%", fontWeight: 600 }}>{titulo}</h2>
                <p className="text-[15px] text-[#8B867C] leading-relaxed">{texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* COLECCIÓN DE PERFUMES */}
      <section id="coleccion" className="py-20 md:py-28 px-4 sm:px-6 lg:px-12 max-w-[1240px] mx-auto bg-[#121211] scroll-mt-16">
        <FadeIn>
          <div className="flex flex-col items-start mb-12">
            <p className="fr-label mb-3">Catálogo</p>
            <h2 className="font-serif text-[clamp(28px,4vw,44px)] text-[#ECE6DA] mb-3">Encuentra tu firma</h2>
            <p className="text-[#8B867C] max-w-xl mb-10">Árabes primero, porque son nuestro fuerte, y de diseñador. Todos originales y sellados.</p>

            {/* Búsqueda + Orden */}
            <div className="flex flex-col sm:flex-row gap-3 w-full max-w-2xl mb-5">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8B867C]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar un perfume"
                  className="w-full pl-11 pr-4 py-3 rounded-[2px] border border-[#2F2E2B] bg-[#1D1C1A] text-sm outline-none focus:border-[#9AA684] transition-colors"
                />
              </div>
              <select
                value={orden}
                onChange={(e) => setOrden(e.target.value as OrdenCatalogo)}
                className="px-4 py-3 rounded-[2px] border border-[#2F2E2B] bg-[#1D1C1A] text-sm outline-none focus:border-[#9AA684] cursor-pointer"
                aria-label="Ordenar por"
              >
                {OPCIONES_ORDEN.map((op) => (
                  <option key={op.value} value={op.value}>{op.label}</option>
                ))}
              </select>
            </div>

            {/* Resumen de filtros activos — se ve de un vistazo qué está aplicado y se puede quitar uno por uno */}
            {chipsActivos.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 w-full max-w-2xl mb-6">
                {chipsActivos.map((chip) => (
                  <button
                    key={chip.key}
                    onClick={chip.onQuitar}
                    className="flex items-center gap-1.5 bg-[#1D1C1A] border border-[#2F2E2B] text-[#ECE6DA] text-xs font-medium pl-3 pr-2 py-1.5 rounded-[2px] hover:border-[#ECE6DA] transition-colors duration-200"
                  >
                    {chip.label}
                    <X size={12} className="text-[#9AA684]" />
                  </button>
                ))}
                <button
                  onClick={limpiarFiltros}
                  className="text-xs text-[#8B867C] underline hover:text-[#C7614E] transition-colors ml-1"
                >
                  Limpiar todo
                </button>
              </div>
            )}

            {/* Un solo botón de entrada a todos los filtros — familia, género, presentación y notas */}
            <button
              onClick={() => setPanelFiltrosAbierto((v) => !v)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-[2px] text-sm border transition-colors duration-200 ${
                panelFiltrosAbierto || filtroFamilias.length > 0 || filtroGeneros.length > 0 || filtroConcentraciones.length > 0 || filtroAromas.length > 0 || filtroInspirados.length > 0 || soloDecants || soloOfertas
                ? "bg-[#ECE6DA] text-[#121211] border-[#ECE6DA]"
                : "bg-transparent text-[#8B867C] border-[#2F2E2B] hover:border-[#ECE6DA] hover:text-[#ECE6DA]"
              }`}
            >
              <SlidersHorizontal size={14} />
              Filtros
              {(filtroFamilias.length + filtroGeneros.length + filtroConcentraciones.length + filtroAromas.length + filtroInspirados.length + Number(soloDecants) + Number(soloOfertas)) > 0 &&
                ` (${filtroFamilias.length + filtroGeneros.length + filtroConcentraciones.length + filtroAromas.length + filtroInspirados.length + Number(soloDecants) + Number(soloOfertas)})`}
              <ChevronRight size={14} className={`transition-transform duration-200 ${panelFiltrosAbierto ? "rotate-90" : ""}`} />
            </button>

            {/* Panel de filtros: familia, género, presentación y notas — agrupados y rotulados, no palabras sueltas */}
            {panelFiltrosAbierto && (
              <div className="w-full max-w-3xl bg-[#1D1C1A] border border-[#2F2E2B] rounded-[2px] p-6 md:p-8 mt-4 text-left">
                <p className="text-[11px] text-[#8B867C] mb-5 -mt-1">
                  La familia se calcula con las notas de cada perfume. Si marcas varias familias verás perfumes de cualquiera de ellas; si marcas varias notas, solo los que tengan todas.
                </p>
                <div className="mb-6">
                  <span className="fr-label block !text-[#9AA684] mb-2.5">Familia olfativa</span>
                  <div className="flex flex-wrap gap-2">
                    {familiasDisponibles.map((familia) => (
                      <button
                        key={familia}
                        onClick={() => setFiltroFamilias((prev) => toggleEnLista(prev, familia))}
                        className={`px-4 py-1.5 rounded-[2px] text-xs border transition-colors ${
                          filtroFamilias.includes(familia)
                          ? "bg-[#ECE6DA] text-[#121211] border-[#ECE6DA]"
                          : "border-[#2F2E2B] text-[#8B867C] hover:border-[#ECE6DA] hover:text-[#ECE6DA]"
                        }`}
                      >
                        {familia}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-px bg-[#2F2E2B] mb-6"></div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                  <div>
                    <span className="fr-label block !text-[#9AA684] mb-2.5">Género</span>
                    <div className="flex flex-wrap gap-2">
                      {GENEROS_CATALOGO.map((genero) => (
                        <button
                          key={genero}
                          onClick={() => setFiltroGeneros((prev) => toggleEnLista(prev, genero))}
                          className={`px-4 py-1.5 rounded-[2px] text-xs border transition-colors ${
                            filtroGeneros.includes(genero)
                            ? "bg-[#ECE6DA] text-[#121211] border-[#ECE6DA]"
                            : "border-[#2F2E2B] text-[#8B867C] hover:border-[#ECE6DA] hover:text-[#ECE6DA]"
                          }`}
                        >
                          {genero}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="fr-label block !text-[#9AA684] mb-2.5">Concentración</span>
                    <div className="flex flex-wrap gap-2">
                      {CONCENTRACIONES_CATALOGO.map((c) => (
                        <button
                          key={c}
                          onClick={() => setFiltroConcentraciones((prev) => toggleEnLista(prev, c))}
                          className={`px-4 py-1.5 rounded-[2px] text-xs border transition-colors ${
                            filtroConcentraciones.includes(c)
                            ? "bg-[#ECE6DA] text-[#121211] border-[#ECE6DA]"
                            : "border-[#2F2E2B] text-[#8B867C] hover:border-[#ECE6DA] hover:text-[#ECE6DA]"
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="fr-label block !text-[#9AA684] mb-2.5">Presentación</span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setSoloDecants((v) => !v)}
                        className={`px-4 py-1.5 rounded-[2px] text-xs border transition-colors flex items-center gap-1.5 ${
                          soloDecants
                          ? "bg-[#ECE6DA] text-[#121211] border-[#ECE6DA]"
                          : "border-[#2F2E2B] text-[#8B867C] hover:border-[#ECE6DA] hover:text-[#ECE6DA]"
                        }`}
                      >
                        <Droplets size={12} /> Solo Decants
                      </button>
                      <button
                        onClick={() => setSoloOfertas((v) => !v)}
                        className={`px-4 py-1.5 rounded-[2px] text-xs border transition-colors flex items-center gap-1.5 ${
                          soloOfertas
                          ? "bg-[var(--fr-oferta)] text-[#121211] border-[var(--fr-oferta)]"
                          : "border-[#2F2E2B] text-[#8B867C] hover:border-[var(--fr-oferta)] hover:text-[color:var(--fr-oferta)]"
                        }`}
                      >
                        <Tag size={12} /> {preciosDeTemporada ? "Precios de temporada" : "En Oferta"}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="h-px bg-[#2F2E2B] mb-6"></div>

                <div>
                  <span className="fr-label block !text-[#9AA684] mb-2.5">Notas y aromas</span>
                  <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                    {todosLosAromas.map((aroma) => (
                      <button
                        key={aroma}
                        onClick={() => setFiltroAromas((prev) => toggleEnLista(prev, aroma))}
                        className={`px-3 py-1.5 rounded-[2px] text-xs border transition-colors flex items-center gap-1.5 ${
                          filtroAromas.includes(aroma)
                          ? "bg-[#ECE6DA] text-[#121211] border-[#ECE6DA]"
                          : "border-[#2F2E2B] text-[#8B867C] hover:border-[#ECE6DA] hover:text-[#ECE6DA]"
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: acordeDeNota(aroma)?.color || "#C9C4B8" }} />
                        {aroma}
                      </button>
                    ))}
                  </div>
                </div>

                {todosLosInspirados.length > 0 && (
                  <>
                    <div className="h-px bg-[#2F2E2B] my-6"></div>
                    <div>
                      <span className="fr-label block !text-[#9AA684] mb-2.5">Inspirado en</span>
                      <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                        {todosLosInspirados.map((insp) => (
                          <button
                            key={insp}
                            onClick={() => setFiltroInspirados((prev) => toggleEnLista(prev, insp))}
                            className={`px-3 py-1.5 rounded-[2px] text-xs border transition-colors ${
                              filtroInspirados.includes(insp)
                              ? "bg-[#ECE6DA] text-[#121211] border-[#ECE6DA]"
                              : "border-[#2F2E2B] text-[#8B867C] hover:border-[#ECE6DA] hover:text-[#ECE6DA]"
                            }`}
                          >
                            {insp}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {hayFiltrosActivos && (
                  <div className="mt-6 pt-5 border-t border-[#2F2E2B] flex items-center justify-between flex-wrap gap-3">
                    <span className="text-xs text-[#8B867C]">{filteredProducts.length} resultado{filteredProducts.length === 1 ? "" : "s"}</span>
                    <button onClick={limpiarFiltros} className="text-sm text-[#9AA684] underline hover:text-[#ECE6DA] transition-colors">
                      Limpiar todos los filtros
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </FadeIn>

        {/* Pestaña Ofertas: título propio arriba de los resultados */}
        {soloOfertas && filteredProducts.length > 0 && (
          <div id="ofertas" className="mb-8 -mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 scroll-mt-24">
            <h3 className="font-serif text-2xl text-[color:var(--fr-oferta)] flex items-center gap-2"><Tag size={18} aria-hidden="true" /> Ofertas</h3>
            <p className="text-[15px] text-[#8B867C]">
              {filteredProducts.filter((p) => !perfumeAgotado(p)).length} perfumes con descuento
              {preciosDeTemporada ? " · precios de temporada hasta el 6 de enero" : ""}
            </p>
          </div>
        )}

        {/* Lo que entendió el buscador cuando no fue una coincidencia exacta */}
        {resultadoBusqueda.tipo === "aproximada" && filteredProducts.length > 0 && (
          <p className="mb-8 -mt-4 max-w-2xl border-l-2 border-[#9AA684] pl-4 text-[15px] text-[#D9D1C3]">
            No encontramos «{searchTerm.trim()}». ¿Quisiste decir{" "}
            <button type="button" onClick={() => setSearchTerm(resultadoBusqueda.quisoDecir)} className="text-[#ECE6DA] underline decoration-[#9AA684] underline-offset-4 hover:text-[#9AA684]">
              {resultadoBusqueda.quisoDecir}
            </button>
            ?
          </p>
        )}
        {resultadoBusqueda.tipo === "no-disponible" && filteredProducts.length > 0 && (
          <div className="mb-8 -mt-4 max-w-2xl border-l-2 border-[#9AA684] pl-4 text-[15px] text-[#D9D1C3]">
            <p>
              Aún no tenemos <span className="text-[#ECE6DA]">{resultadoBusqueda.conocido.nombre}</span>.
              {" "}Estos se le parecen por sus notas
              {resultadoBusqueda.notasEnComun.length > 0 && <> ({resultadoBusqueda.notasEnComun.join(", ").toLowerCase()})</>}.
            </p>
          </div>
        )}
        {resultadoBusqueda.tipo === "nota" && filteredProducts.length > 0 && (
          <p className="mb-8 -mt-4 max-w-2xl border-l-2 border-[#9AA684] pl-4 text-[15px] text-[#D9D1C3]">
            Perfumes con {resultadoBusqueda.notas.join(" y ").toLowerCase()} en sus notas.
          </p>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-3 sm:gap-x-6 gap-y-10 sm:gap-y-14">
          {productosAMostrar.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              // Retraso corto y por "fila" visible: antes crecía sin límite (150ms × posición)
              // y los últimos perfumes tardaban varios segundos en aparecer.
              delay={(index % 6) * 70}
              onQuickView={() => abrirPerfume(product.id)}
              soloDecants={soloDecants}
              onInspiradoClick={filtrarPorInspirado}
            />
          ))}
        </div>

        {!hayFiltrosActivos && !mostrarTodoElCatalogo && filteredProducts.length > LIMITE_CATALOGO_INICIAL && (
          <div className="text-center mt-14">
            <button
              onClick={() => setMostrarTodoElCatalogo(true)}
              className="btn-ghost"
            >
              Ver todo el catálogo ({filteredProducts.length})
            </button>
          </div>
        )}

        {!hayFiltrosActivos && mostrarTodoElCatalogo && filteredProducts.length > LIMITE_CATALOGO_INICIAL && (
          <div className="text-center mt-14">
            <button
              onClick={() => {
                setMostrarTodoElCatalogo(false);
                document.getElementById("coleccion")?.scrollIntoView({ behavior: "smooth" });
              }}
              className="text-sm text-[#9AA684] underline hover:text-[#ECE6DA] transition-colors"
            >
              Mostrar menos
            </button>
          </div>
        )}

        {filteredProducts.length === 0 && (
          <div className="text-center py-20 text-[#8B867C]">
            {soloOfertas && !searchTerm.trim() ? (
              <p>En este momento no hay perfumes en oferta. Vuelve pronto.</p>
            ) : resultadoBusqueda.tipo === "sin-resultados" ? (
              <p className="max-w-md mx-auto">
                No encontramos «{searchTerm.trim()}». Prueba con otra forma de escribirlo, con el perfume en el que está inspirado o con una nota (vainilla, café, rosa…).
              </p>
            ) : (
              <p>No se encontraron perfumes con esos filtros.</p>
            )}
            <button onClick={limpiarFiltros} className="mt-4 text-[#9AA684] underline">Ver todos</button>
          </div>
        )}
      </section>

      {/* TEST DE PERSONALIDAD OLFATIVA */}
      <section id="test" className="pt-4 pb-20 md:pb-28 px-6 lg:px-12 bg-[#121211] scroll-mt-16">
        <div className="max-w-[1240px] mx-auto">
          <FadeIn>
            <div className="mb-12">
              <p className="fr-label mb-3">Test olfativo</p>
              <h2 className="font-serif text-[clamp(28px,4vw,44px)] text-[#ECE6DA] mb-4">¿No sabes por dónde empezar?</h2>
              <p className="text-[#8B867C] max-w-xl">Cuatro preguntas y te decimos cuál de nuestros perfumes va contigo.</p>
            </div>
          </FadeIn>

          <div className="rounded-[2px] overflow-hidden border border-[#2F2E2B] min-h-[420px] flex flex-col md:flex-row">
            {quizStep < 4 ? (
              <>
                {/* Panel oscuro: número de pregunta + progreso */}
                <div className={`bg-[#0A0A09] px-6 md:px-8 py-6 md:py-10 md:w-[38%] flex flex-row md:flex-col items-center md:items-start justify-between gap-4 transition-opacity duration-200 ${quizAnimating ? "opacity-0" : "opacity-100"}`}>
                  <div className="flex items-center gap-4 md:flex-col md:items-start">
                    <span className="fr-huella block w-5 h-8 text-[#ECE6DA] flex-shrink-0 md:mb-6" aria-hidden="true" />
                    <div>
                      <span className="fr-label">Pregunta</span>
                      <div className="font-serif text-4xl md:text-6xl leading-none text-[#ECE6DA] mt-1">
                        {String(quizStep + 1).padStart(2, "0")}
                      </div>
                      <div className="font-sans text-xs text-[#8B867C] mt-1">de 04</div>
                    </div>
                  </div>
                  <div className="flex gap-1.5 md:flex-col md:mt-10">
                    {[0, 1, 2, 3].map((step) => (
                      <div key={step} className={`w-5 h-[3px] md:w-5 md:h-[3px] rounded-full ${step <= quizStep ? "bg-[#9AA684]" : "bg-[#2F2E2B]"}`}></div>
                    ))}
                  </div>
                </div>

                {/* Panel claro: pregunta + respuestas */}
                <div className={`bg-[#1D1C1A] px-6 md:px-10 py-10 md:w-[62%] flex flex-col justify-center transition-opacity duration-200 ${quizAnimating ? "opacity-0" : "opacity-100"}`}>
                  <h3 className="font-serif text-2xl md:text-3xl text-[#ECE6DA] mb-6 leading-snug">
                    {QUIZ_QUESTIONS[quizStep].question}
                  </h3>
                  <div>
                    {QUIZ_QUESTIONS[quizStep].options.map((option, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleQuizAnswer(option)}
                        className="w-full flex items-baseline gap-4 py-4 border-b border-[#2F2E2B] last:border-b-0 text-left group hover:pl-1.5 transition-all duration-200"
                      >
                        <span className="font-serif text-sm text-[#9AA684] flex-shrink-0">{String.fromCharCode(65 + idx)}</span>
                        <span className="font-medium text-[#D9D1C3] group-hover:text-[#ECE6DA] transition-colors">{option.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : quizMatch ? (
              <>
                {/* Panel oscuro: foto del perfume recomendado */}
                <div className={`bg-[#0A0A09] px-6 md:px-8 py-8 md:py-10 md:w-[38%] flex flex-row md:flex-col items-center justify-center gap-5 md:gap-0 text-left md:text-center transition-opacity duration-200 ${quizAnimating ? "opacity-0" : "opacity-100"}`}>
                  <div className="relative flex-shrink-0">
                    <div className="relative w-24 h-[120px] md:w-40 md:h-[200px] rounded-[2px] overflow-hidden">
                      <img src={resolverImagen(quizMatch.image)} alt={quizMatch.name} className="w-full h-full object-cover" />
                    </div>
                  </div>
                  <div className="md:mt-6">
                    <span className="fr-label inline-flex items-center gap-1.5 !text-[#9AA684]">
                      Tu perfume
                    </span>
                    <div className="font-serif text-xl md:text-2xl leading-tight text-[#ECE6DA] mt-1">Este va contigo</div>
                  </div>
                </div>

                {/* Panel claro: detalle del perfume + CTA */}
                <div className={`bg-[#1D1C1A] px-6 md:px-10 py-10 md:w-[62%] flex flex-col justify-center transition-opacity duration-200 ${quizAnimating ? "opacity-0" : "opacity-100"}`}>
                  <h3 className="font-serif text-3xl md:text-4xl text-[#ECE6DA] mb-2">
                    {quizMatch.name}
                  </h3>
                  <p className="text-[#8B867C] mb-5 text-[17px]">
                    {quizMatch.family} · {quizMatch.notasCorta}
                  </p>
                  <p className="text-[#D9D1C3] text-sm leading-relaxed mb-8">
                    Basado en tu estilo <strong>{quizAnswers[0]?.label.toLowerCase()}</strong> y tu preferencia por notas <strong>{quizAnswers[3]?.label.toLowerCase()}</strong>, esta fragancia de nuestra colección es la que mejor encaja contigo.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <button
                      onClick={() => abrirPerfume(quizMatch.id)}
                      className="btn-primary w-full sm:w-auto"
                    >
                      Ver perfume
                    </button>
                    <button onClick={resetQuiz} className="text-[#8B867C] text-sm underline hover:text-[#ECE6DA] transition-colors">
                      Volver a empezar
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="w-full bg-[#121211] flex flex-col items-center justify-center text-center text-[#8B867C] py-20 px-8">
                <p className="mb-4">Todavía estamos cargando el catálogo — dale un segundo e inténtalo de nuevo.</p>
                <button onClick={resetQuiz} className="text-[#9AA684] underline text-sm">Reintentar</button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* DECANTS — banda negra, sin foto de fondo ni degradados: los protagonistas son los frascos reales */}
      <section id="decants" className="relative py-20 md:py-28 bg-[#0A0A09] border-y border-[#2F2E2B] scroll-mt-16">
        <div className="max-w-[1240px] mx-auto px-6 lg:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 mb-12 md:mb-14 items-end">
            <FadeIn className="lg:col-span-7">
              <p className="fr-label mb-3">Prueba antes de comprar</p>
              <h2 className="font-serif text-[clamp(28px,4vw,44px)] text-[#ECE6DA] mb-5">Decants de 5 y 10 ml</h2>
              <p className="text-[#D9D1C3] text-[17px] leading-relaxed max-w-xl">
                Llévate el perfume en pequeño, úsalo unos días y decide con calma. Si te enamora, vas por el frasco completo.
              </p>
            </FadeIn>
            <FadeIn delay={100} className="lg:col-span-5">
              <ul className="space-y-3 text-[15px] text-[#D9D1C3] border-l border-[#2F2E2B] pl-6">
                <li className="flex items-center gap-3"><Check size={16} className="text-[#9AA684] shrink-0" /> Del mismo frasco original y sellado</li>
                <li className="flex items-center gap-3">
                  <Check size={16} className="text-[#9AA684] shrink-0" />
                  {precioDecantMinimo
                    ? <span>Desde <span className="fr-price text-[#ECE6DA]">{formatearCOP(precioDecantMinimo)}</span></span>
                    : "Precios para probar sin miedo"}
                </li>
                <li className="flex items-center gap-3"><Check size={16} className="text-[#9AA684] shrink-0" /> Envíos en 24 a 48 horas a toda Colombia</li>
              </ul>
            </FadeIn>
          </div>

          {/* Vitrina real de perfumes disponibles en decant */}
          {productosConDecants.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-8 md:gap-x-6 mb-12">
              {productosConDecants.slice(0, 8).map((p, index) => {
                const key = (["decant5", "decant10"] as const).find((k) => p.formatos[k].disponible)!;
                const info = p.formatos[key];
                return (
                  <FadeIn key={p.id} delay={index * 40}>
                    <button onClick={() => abrirPerfume(p.id)} className="group fr-zoom w-full text-left">
                      <div className="relative aspect-[4/5] rounded-[2px] overflow-hidden bg-[#1D1C1A] mb-3">
                        <img
                          src={resolverImagen(p.imagenAbierta || p.image)}
                          alt={p.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                        <span className="fr-label absolute top-2.5 left-2.5 bg-[#121211]/85 !text-[#ECE6DA] px-2 py-0.5 rounded-[2px]">
                          {key === "decant5" ? "5 ml" : "10 ml"}
                        </span>
                      </div>
                      <p className="text-[#ECE6DA] text-[15px] truncate group-hover:text-[#9AA684] transition-colors duration-200">{p.name}</p>
                      <p className="fr-price text-[#8B867C] text-sm">{info.precio}</p>
                    </button>
                  </FadeIn>
                );
              })}
            </div>
          ) : (
            <p className="text-[#8B867C] text-[15px] mb-12">Muy pronto verás aquí los decants disponibles.</p>
          )}

          <div className="flex flex-wrap items-center gap-x-8 gap-y-4">
            <button onClick={irADecants} className="btn-primary">Ver todos los decants</button>
            <p className="text-[#8B867C] text-sm flex items-center gap-2">
              Comparte tu decant y etiquétanos
              <a href={CONTACT.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="text-[#ECE6DA] hover:text-[#9AA684] transition-colors duration-200"><Instagram size={14} /></a>
              <a href={CONTACT.tiktokUrl} target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="text-[#ECE6DA] hover:text-[#9AA684] transition-colors duration-200"><TikTokIcon size={13} /></a>
              @fraganti.co
            </p>
          </div>
        </div>
      </section>

      {/* CONTACTO Y UBICACIÓN */}
      <section id="contacto" className="py-20 md:py-28 px-6 lg:px-12 max-w-[1240px] mx-auto bg-[#121211] scroll-mt-16">
        <FadeIn>
          <div className="mb-12">
            <p className="fr-label mb-3">La tienda</p>
            <h2 className="font-serif text-[clamp(28px,4vw,44px)] text-[#ECE6DA] mb-4">Ven a probarlos con calma</h2>
            <p className="text-[#8B867C] max-w-xl">Luz cálida, buena música y nadie encima. Si no puedes venir, te asesoramos por WhatsApp.</p>
          </div>
        </FadeIn>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          <FadeIn direction="right">
            <div className="bg-[#1D1C1A] p-8 md:p-12 rounded-[2px] border border-[#2F2E2B] h-full">
              <h3 className="font-serif text-xl text-[#ECE6DA] mb-8 border-b border-[#2F2E2B] pb-4" style={{ fontStretch: "112%" }}>Dónde estamos</h3>
              
              <div className="space-y-8">
                <div className="flex items-start">
                  <MapPin className="text-[#9AA684] mt-1 mr-4 shrink-0" size={20} />
                  <div>
                    <h4 className="font-medium text-[#ECE6DA] mb-1">Caucasia, Antioquia</h4>
                    <p className="text-[#8B867C] text-sm mb-1">{CONTACT.storeAddress}</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <MapPin className="text-[#9AA684] mt-1 mr-4 shrink-0" size={20} />
                  <div>
                    <h4 className="font-medium text-[#ECE6DA] mb-1">Medellín, Colombia</h4>
                    <p className="text-[#8B867C] text-sm mb-1">Domicilios en Medellín</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <MapPin className="text-[#9AA684] mt-1 mr-4 shrink-0" size={20} />
                  <div>
                    <h4 className="font-medium text-[#ECE6DA] mb-1">Resto del país</h4>
                    <p className="text-[#8B867C] text-sm mb-1">Envíos a toda Colombia</p>
                  </div>
                </div>

                <div className="h-px bg-[#2F2E2B] my-2"></div>

                <div className="flex items-start">
                  <Clock className="text-[#9AA684] mt-1 mr-4 shrink-0" size={20} />
                  <div>
                    <h4 className="font-medium text-[#ECE6DA] mb-1">Horario</h4>
                    <p className="text-[#8B867C] text-sm mb-1">Lunes a Sábado: 9:00 am - 7:00 pm</p>
                  </div>
                </div>

                <div className="flex items-start">
                  <Phone className="text-[#9AA684] mt-1 mr-4 shrink-0" size={20} />
                  <div>
                    <h4 className="font-medium text-[#ECE6DA] mb-1">Teléfono y WhatsApp</h4>
                    <a href={`tel:${CONTACT.whatsappNumber}`} className="text-[#8B867C] text-sm hover:text-[#9AA684] transition-colors">+57 324 269 5225</a>
                    <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" className="block mt-1 text-sm text-[#ECE6DA] hover:text-[#9AA684] transition-colors">Escribir por WhatsApp</a>
                  </div>
                </div>
              </div>
            </div>
          </FadeIn>

          <FadeIn direction="left">
            <div className="bg-[#0A0A09] border border-[#2F2E2B] text-[#ECE6DA] p-8 md:p-12 rounded-[2px] h-full relative overflow-hidden flex flex-col">
              <h3 className="font-serif text-xl mb-2 text-[#ECE6DA]" style={{ fontStretch: "112%" }}>Barrio Pueblo Nuevo, Caucasia</h3>
              <p className="text-[#8B867C] text-sm mb-6">{CONTACT.storeAddress}</p>

              <div className="relative flex-grow min-h-[280px] rounded-[2px] overflow-hidden border border-[#2F2E2B]">
                <iframe
                  title="Ubicación de FRAGANTI en Caucasia"
                  src={CONTACT.mapEmbedUrl}
                  width="100%"
                  height="100%"
                  style={{ border: 0, position: "absolute", inset: 0, filter: "grayscale(0.3) contrast(1.1)" }}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                ></iframe>

                {/* Anillo decorativo centrado sobre el pin del mapa,
                    para resaltar visualmente la tienda dentro del barrio. */}
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span className="map-ring w-20 h-20 rounded-full border-2 border-[#9AA684]"></span>
                  <span className="map-ring map-ring-delay w-20 h-20 rounded-full border border-[#9AA684]/60 absolute"></span>
                </div>
              </div>

              <a
                href={CONTACT.mapLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary w-full mt-6"
              >
                <MapPin size={16} />
                Cómo llegar
              </a>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* RESEÑAS DE GOOGLE */}
      {RESENAS.length > 0 && (
        <section className="pb-20 md:pb-28 px-6 lg:px-12 max-w-[1240px] mx-auto bg-[#121211]">
          <FadeIn>
            <div className="mb-10 flex flex-col md:flex-row md:items-end md:justify-between gap-6">
              <div>
                <p className="fr-label mb-3">Clientes</p>
                <h2 className="font-serif text-[clamp(28px,4vw,44px)] text-[#ECE6DA]">Lo que dicen en Google</h2>
              </div>

              <div className="inline-flex self-start md:self-auto items-center gap-3 border border-[#2F2E2B] rounded-[2px] px-5 py-3">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      size={18}
                      className="text-[#ECE6DA]"
                      fill={n <= Math.round(resumenGoogle.promedio) ? "currentColor" : "none"}
                      strokeWidth={1.5}
                    />
                  ))}
                </div>
                <span className="fr-price text-lg text-[#ECE6DA]">{resumenGoogle.promedio}</span>
                <span className="text-[#8B867C] text-sm">
                  ({resumenGoogle.total} {resumenGoogle.total === 1 ? "reseña" : "reseñas"})
                </span>
              </div>
            </div>
          </FadeIn>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {RESENAS.slice(0, 6).map((r, index) => (
              <FadeIn key={r.id} delay={index * 100}>
                <div className="bg-[#1D1C1A] p-6 rounded-[2px] border border-[#2F2E2B] h-full flex flex-col">
                  <div className="flex items-center gap-0.5 mb-3">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={14} className="text-[#ECE6DA]" fill={n <= r.calificacion ? "currentColor" : "none"} strokeWidth={1.5} />
                    ))}
                  </div>
                  <p className="text-[#D9D1C3] text-sm leading-relaxed mb-4 flex-grow">"{r.texto}"</p>
                  <div className="flex items-center justify-between pt-3 border-t border-[#2F2E2B]">
                    <span className="font-medium text-[#ECE6DA] text-sm">{r.autor}</span>
                    {r.fechaTexto && <span className="text-[#8B867C] text-xs">{r.fechaTexto}</span>}
                  </div>
                </div>
              </FadeIn>
            ))}
          </div>

          <FadeIn delay={300}>
            <div className="mt-10">
              <a
                href={CONTACT.mapLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost"
              >
                Ver todas las reseñas en Google <ChevronRight size={16} />
              </a>
            </div>
          </FadeIn>
        </section>
      )}
      <footer className={`relative overflow-hidden bg-[#0A0A09] border-t border-[#2F2E2B] ${navidad ? "pt-28 md:pt-32" : "pt-20"} pb-10 px-6 lg:px-12 text-[#8B867C]`}>
        {navidad && <GuirnaldaNavidad className="absolute left-0 right-0 top-0" />}
        <div className="max-w-[1240px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
            
            {/* Col 1: Brand */}
            <div>
              <div className="flex items-center gap-2.5 text-[#ECE6DA] mb-5">
                <span className="fr-huella block w-[22px] h-9" aria-hidden="true" />
                <span className="font-serif text-xl">Fraganti</span>
              </div>
              <p className="text-[#ECE6DA] font-medium mb-1">Perfumes que dejan huella.</p>
              <p className="text-sm mb-6">Originales árabes y de diseñador. Desde Caucasia para Colombia.</p>
              {navidad && (
                <p className="text-sm mb-6 -mt-3 flex items-center gap-2" style={{ color: NAVIDAD.miel }}>
                  <MonoRegalo size={22} /> Felices fiestas, de parte de todo Fraganti.
                </p>
              )}
              
              <span className="fr-label block mb-3">Síguenos</span>
              <div className="flex space-x-4">
                <a href={CONTACT.instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="w-10 h-10 rounded-full border border-[#2F2E2B] flex items-center justify-center hover:bg-[#ECE6DA] hover:text-[#121211] hover:border-[#ECE6DA] transition-all">
                  <Instagram size={18} />
                </a>
                <a href={CONTACT.tiktokUrl} target="_blank" rel="noopener noreferrer" aria-label="TikTok" className="w-10 h-10 rounded-full border border-[#2F2E2B] flex items-center justify-center hover:bg-[#ECE6DA] hover:text-[#121211] hover:border-[#ECE6DA] transition-all">
                  <TikTokIcon size={18} />
                </a>
              </div>
            </div>

            {/* Col 2: Links */}
            <div>
              <h3 className="text-[#ECE6DA] font-semibold text-[15px] mb-5" style={{ fontStretch: "112%" }}>Explora</h3>
              <ul className="space-y-3 text-sm">
                <li><a href="#coleccion" className="hover:text-[#9AA684] transition-colors">Catálogo</a></li>
                <li><a href="#decants" className="hover:text-[#9AA684] transition-colors">Decants</a></li>
                <li><a href="#test" className="hover:text-[#9AA684] transition-colors">Test Olfativo</a></li>
                <li><a href="#contacto" className="hover:text-[#9AA684] transition-colors">Contacto</a></li>
              </ul>
            </div>

            {/* Col 3: Contact */}
            <div>
              <h3 className="text-[#ECE6DA] font-semibold text-[15px] mb-5" style={{ fontStretch: "112%" }}>Atención</h3>
              <ul className="space-y-3 text-sm">
                <li className="flex items-center gap-2">
                  <Phone size={14} className="text-[#9AA684]" />
                  <a href={`tel:${CONTACT.whatsappNumber}`} className="hover:text-[#9AA684] transition-colors">+57 324 269 5225</a>
                </li>
                <li className="flex items-center gap-2">
                  <MessageCircle size={14} className="text-[#9AA684]" />
                  <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" className="hover:text-[#9AA684] transition-colors">Escríbenos por WhatsApp</a>
                </li>
                <li className="mt-4 text-[#ECE6DA]">Caucasia · Domicilios en Medellín · Envíos a toda Colombia</li>
              </ul>
            </div>

            {/* Col 4: Newsletter */}
            <div>
              <h3 className="text-[#ECE6DA] font-semibold text-[15px] mb-5" style={{ fontStretch: "112%" }}>Novedades</h3>
              <p className="text-sm mb-4">Únete a la comunidad Fraganti y recibe novedades y ofertas exclusivas.</p>
              <form
                className="flex"
                onSubmit={(e) => {
                  e.preventDefault();
                  // Las ofertas van a clientes con cuenta y permiso explícito (Ley 1581):
                  // se abre el registro con el correo ya escrito.
                  abrirCuenta(cliente ? "inicio" : "registro", correoNewsletter.trim() || undefined);
                }}
              >
                <input 
                  type="email" 
                  value={correoNewsletter}
                  onChange={(e) => setCorreoNewsletter(e.target.value)}
                  placeholder="Tu correo" 
                  className="bg-[#1D1C1A] text-[#ECE6DA] px-4 py-2 w-full text-sm outline-none border border-[#2F2E2B] focus:border-[#9AA684] rounded-[2px]"
                />
                <button type="submit" className="bg-[#ECE6DA] text-[#121211] px-4 py-2 text-sm font-semibold hover:bg-[#D9D1C3] transition-colors duration-200 rounded-[2px]">
                  Suscribirme
                </button>
              </form>
            </div>
          </div>

          <div className="border-t border-[#2F2E2B] pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-xs">© 2026 Fraganti. Todos los derechos reservados.</p>
            
            <div className="flex flex-wrap justify-center gap-4 md:gap-6 text-xs text-[#D9D1C3]">
              <span className="flex items-center gap-1"><Check size={12} className="text-[#9AA684]" /> Originales y sellados</span>
              <span className="flex items-center gap-1"><Check size={12} className="text-[#9AA684]" /> Pago Seguro</span>
              <span className="flex items-center gap-1"><Check size={12} className="text-[#9AA684]" /> Envíos a toda Colombia</span>
            </div>

            <div className="flex gap-4 text-xs">
              <a href="#" onClick={(e) => { e.preventDefault(); abrirCuenta("politica"); }} className="hover:text-[#ECE6DA]">Privacidad</a>
              <a href="#" className="hover:text-[#ECE6DA]">Términos</a>
            </div>
          </div>
        </div>
      </footer>

      {/* FLOATING ELEMENTS */}
      
      {/* Mobile Sticky CTA - Appears when scrolled down */}
      <div className={`md:hidden fixed bottom-0 left-0 w-full bg-[#0A0A09] p-4 border-t border-[#2F2E2B] z-40 transition-transform duration-200 ${isScrolled ? 'translate-y-0' : 'translate-y-full'}`}>
        <a
          href="#coleccion"
          className="btn-primary w-full"
        >
          Ver catálogo
        </a>
      </div>

      {/* WhatsApp Floating Button */}
      <a 
        href={linkWhatsApp()}
        target="_blank" 
        rel="noopener noreferrer"
        aria-label="Asesoría por WhatsApp"
        className="fixed bottom-24 md:bottom-8 right-6 z-50 bg-[#121211] text-[#ECE6DA] border border-[#ECE6DA] p-4 rounded-full hover:bg-[#ECE6DA] hover:text-[#121211] transition-colors duration-200 flex items-center justify-center group"
      >
        <MessageCircle size={28} />
        {/* Tooltip */}
        <span className="absolute right-full mr-4 bg-[#0A0A09] text-[#ECE6DA] text-xs py-2 px-3 rounded shadow-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          Asesoría por WhatsApp
        </span>
      </a>

      {/* Phone Call Floating Button (Desktop only, stacked above WA) */}
      <a 
        href={`tel:${CONTACT.whatsappNumber}`}
        aria-label="Llámanos"
        className="hidden md:flex fixed bottom-24 right-6 z-50 bg-[#0A0A09] text-[#ECE6DA] border border-[#2F2E2B] p-3 rounded-full hover:border-[#ECE6DA] transition-colors duration-200 items-center justify-center group"
      >
        <Phone size={20} />
        {/* Tooltip */}
        <span className="absolute right-full mr-4 bg-[#0A0A09] text-[#ECE6DA] text-xs py-2 px-3 rounded shadow-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          Llámanos
        </span>
      </a>

      {/* QUICK VIEW MODAL — pirámide olfativa de Fragantica */}
      <QuickViewModal product={quickViewProduct} catalogo={PRODUCTS} onAbrirPerfume={abrirPerfume} onClose={cerrarPerfume} onInspiradoClick={filtrarPorInspirado} />

      {/* CARRITO */}
      <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} whatsappNumber={CONTACT.whatsappNumber} />

    </div>
  );
}
