import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { obtenerVariante, type Perfume, type Variante } from "../lib/catalogo";
import { parsePrecioCOP } from "../lib/precio";
import { buscarCuponPorCodigo, calcularDescuento, type Cupon } from "../data/cupones";

export interface CartItem {
  perfumeId: number;
  /** Id de la variante comprada: "completo:<id>" (un tamaño de frasco) o "decant5"/"decant10"/"decant15". */
  formato: string;
  /** Texto legible de la variante en el momento de agregarla, ej. "100ml" o "Decant 5ml". */
  label: string;
  nombre: string;
  imagen: string;
  precioTexto: string;
  precioUnitario: number; // en pesos, sin formato
  cantidad: number;
  stockDisponible: number;
}

interface CartContextValue {
  items: CartItem[];
  cantidadTotal: number;
  subtotal: number;
  cupon: Cupon | null;
  descuento: number;
  total: number;
  cuponError: string | null;
  cuponCargando: boolean;
  addToCart: (perfume: Perfume, variante: Variante) => void;
  removeFromCart: (perfumeId: number, formato: string) => void;
  setCantidad: (perfumeId: number, formato: string, cantidad: number) => void;
  clearCart: () => void;
  /**
   * Actualiza el carrito guardado con el catálogo actual: precios, stock y
   * nombres al día, y quita lo que ya no se vende o se agotó. Así el cliente
   * nunca ve (ni paga) un precio viejo que quedó guardado en su navegador.
   */
  sincronizarConCatalogo: (perfumes: Perfume[]) => void;
  aplicarCupon: (codigo: string) => Promise<void>;
  quitarCupon: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

// v2: el carrito ahora guarda variantes genéricas (tamaños de frasco + decants)
// en vez de un FormatoKey fijo de 3 valores. Se cambia la llave para no
// intentar leer carritos viejos con una forma incompatible.
const STORAGE_KEY = "fraganti_cart_v2";

// Las funciones de precio viven en src/lib/precio.ts; se re-exportan aquí
// para no romper los imports que ya existían.
export { parsePrecioCOP, formatearCOP } from "../lib/precio";

function cargarCarritoGuardado(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => cargarCarritoGuardado());
  const [cupon, setCupon] = useState<Cupon | null>(null);
  const [cuponError, setCuponError] = useState<string | null>(null);
  const [cuponCargando, setCuponCargando] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Si el navegador bloquea localStorage (modo privado, etc.) el carrito
      // sigue funcionando en memoria durante la sesión, solo no persiste.
    }
  }, [items]);

  const addToCart = (perfume: Perfume, variante: Variante) => {
    const info = variante.info;
    if (!info?.disponible || info.stock <= 0) return;
    const formato = variante.id;

    setItems((prev) => {
      const existente = prev.find((i) => i.perfumeId === perfume.id && i.formato === formato);
      if (existente) {
        if (existente.cantidad >= info.stock) return prev; // no exceder el stock
        return prev.map((i) =>
          i.perfumeId === perfume.id && i.formato === formato ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      const nuevo: CartItem = {
        perfumeId: perfume.id,
        formato,
        label: variante.label,
        nombre: perfume.name,
        imagen: perfume.image,
        precioTexto: info.precio,
        precioUnitario: parsePrecioCOP(info.precio),
        cantidad: 1,
        stockDisponible: info.stock,
      };
      return [...prev, nuevo];
    });
  };

  const removeFromCart = (perfumeId: number, formato: string) => {
    setItems((prev) => prev.filter((i) => !(i.perfumeId === perfumeId && i.formato === formato)));
  };

  const setCantidad = (perfumeId: number, formato: string, cantidad: number) => {
    setItems((prev) =>
      prev
        .map((i) => {
          if (i.perfumeId !== perfumeId || i.formato !== formato) return i;
          const limitada = Math.max(1, Math.min(cantidad, i.stockDisponible));
          return { ...i, cantidad: limitada };
        })
        .filter((i) => i.cantidad > 0)
    );
  };

  const clearCart = () => {
    setItems([]);
    setCupon(null);
    setCuponError(null);
  };

  const sincronizarConCatalogo = (perfumes: Perfume[]) => {
    if (perfumes.length === 0) return;
    const porId = new Map(perfumes.map((p) => [p.id, p]));
    setItems((prev) => {
      const siguiente: CartItem[] = [];
      for (const item of prev) {
        const perfume = porId.get(item.perfumeId);
        const variante = perfume ? obtenerVariante(perfume, item.formato) : null;
        const stock = variante?.info.stock ?? 0;
        const precio = parsePrecioCOP(variante?.info.precio);
        if (!perfume || !variante || stock <= 0 || precio <= 0) continue;
        siguiente.push({
          ...item,
          nombre: perfume.name,
          imagen: perfume.image,
          label: variante.label,
          precioTexto: variante.info.precio,
          precioUnitario: precio,
          stockDisponible: stock,
          cantidad: Math.min(item.cantidad, stock),
        });
      }
      // Evita un re-render (y escribir en localStorage) si nada cambió.
      return JSON.stringify(siguiente) === JSON.stringify(prev) ? prev : siguiente;
    });
  };

  const subtotal = useMemo(() => items.reduce((sum, i) => sum + i.precioUnitario * i.cantidad, 0), [items]);
  const cantidadTotal = useMemo(() => items.reduce((sum, i) => sum + i.cantidad, 0), [items]);
  const descuento = useMemo(() => (cupon ? calcularDescuento(cupon, subtotal) : 0), [cupon, subtotal]);
  const total = Math.max(0, subtotal - descuento);

  const aplicarCupon = async (codigo: string) => {
    if (!codigo.trim()) return;
    setCuponCargando(true);
    setCuponError(null);
    try {
      const encontrado = await buscarCuponPorCodigo(codigo);
      if (!encontrado) {
        setCuponError("Ese cupón no existe.");
      } else if (!encontrado.activo) {
        setCuponError("Ese cupón ya no está activo.");
      } else {
        setCupon(encontrado);
      }
    } catch (e: any) {
      setCuponError(e.message || "No se pudo validar el cupón.");
    } finally {
      setCuponCargando(false);
    }
  };

  const quitarCupon = () => {
    setCupon(null);
    setCuponError(null);
  };

  return (
    <CartContext.Provider
      value={{
        items, cantidadTotal, subtotal, cupon, descuento, total, cuponError, cuponCargando,
        addToCart, removeFromCart, setCantidad, clearCart, sincronizarConCatalogo, aplicarCupon, quitarCupon,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart debe usarse dentro de <CartProvider>");
  return ctx;
}
