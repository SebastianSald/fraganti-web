import { useEffect, useMemo, useState } from "react";
import { Search, Download, ChevronDown, Mail, MessageCircle } from "lucide-react";
import {
  adminAjustarPuntos,
  adminCargarClientes,
  adminGuardarAjustes,
  adminQuitarPermisoCorreos,
  AJUSTES_POR_DEFECTO,
  cargarAjustesPuntos,
  csvParaCorreos,
  type AjustesPuntos,
  type ClienteAdmin,
} from "../../data/clientes";

// ============================================================================
// /admin → Clientes: quién se registró, sus puntos, y la lista de quienes
// aceptaron correos (para descargarla e importarla en Brevo).
// ============================================================================

const cop = (n: number) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(n);
const fecha = (s: string | null) => (s ? new Date(s).toLocaleDateString("es-CO", { dateStyle: "medium" }) : "—");

type Filtro = "todos" | "correos" | "sin_volver" | "cumple" | "sin_compras";

const FILTROS: { id: Filtro; label: string; ayuda: string }[] = [
  { id: "todos", label: "Todos", ayuda: "" },
  { id: "correos", label: "Aceptan correos", ayuda: "Solo a estos les puedes mandar ofertas por correo." },
  { id: "sin_volver", label: "No vuelven hace 60+ días", ayuda: "Compraron alguna vez y no han vuelto: buenos para un correo de «te extrañamos»." },
  { id: "cumple", label: "Cumplen este mes", ayuda: "Para un detalle o descuento de cumpleaños." },
  { id: "sin_compras", label: "Nunca han comprado", ayuda: "Se registraron pero no han hecho un pedido pagado." },
];

function diasDesde(s: string | null): number {
  if (!s) return Infinity;
  return Math.floor((Date.now() - new Date(s).getTime()) / 86_400_000);
}

function AjustesPrograma() {
  const [abierto, setAbierto] = useState(false);
  const [a, setA] = useState<AjustesPuntos>(AJUSTES_POR_DEFECTO);
  const [estado, setEstado] = useState<string | null>(null);

  useEffect(() => {
    cargarAjustesPuntos().then(setA);
  }, []);

  const campo = (k: keyof AjustesPuntos, label: string, ayuda: string) => (
    <label className="block">
      <span className="text-xs font-medium text-[#1A1A1A]">{label}</span>
      <input
        type="number"
        min={0}
        value={a[k]}
        onChange={(e) => setA({ ...a, [k]: Math.max(0, Math.round(Number(e.target.value) || 0)) })}
        className="mt-1 w-full px-3 py-2 rounded border border-[#E0E0E0] bg-white text-sm outline-none focus:border-[#C9A96E]"
      />
      <span className="text-[10px] text-[#A0A0A0]">{ayuda}</span>
    </label>
  );

  const guardar = async () => {
    setEstado("Guardando...");
    try {
      await adminGuardarAjustes(a);
      setEstado("Guardado ✓");
    } catch (e: any) {
      setEstado(e.message);
    }
  };

  const ejemplo = 200000;
  const ganados = Math.floor(ejemplo / Math.max(a.pesosPorPunto, 1));
  const devolucion = a.pesosPorPunto > 0 ? ((a.valorPunto / a.pesosPorPunto) * 100).toFixed(1) : "0";

  return (
    <div className="bg-white border border-[#E5E0D5] rounded-lg mb-6">
      <button onClick={() => setAbierto(!abierto)} className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium">
        Reglas del programa de puntos
        <ChevronDown size={16} className={`transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>
      {abierto && (
        <div className="px-4 pb-4 space-y-3 border-t border-[#F0EEE9] pt-3">
          <div className="grid grid-cols-2 gap-3">
            {campo("pesosPorPunto", "Pesos por punto", "Cada cuántos pesos pagados se gana 1 punto")}
            {campo("valorPunto", "Valor de 1 punto (COP)", "Cuánto descuenta cada punto")}
            {campo("minimoCanje", "Mínimo para usar", "Puntos mínimos para poder canjear")}
            {campo("maxPorcentajeCanje", "Tope por pedido (%)", "Máximo del pedido que se paga con puntos")}
            {campo("puntosBienvenida", "Puntos de bienvenida", "Se regalan al registrarse (0 = ninguno)")}
          </div>
          <p className="text-xs text-[#5A5A5A] bg-[#F8F5F2] rounded p-3">
            Ejemplo: una compra de {cop(ejemplo)} gana {ganados} puntos, que valen {cop(ganados * a.valorPunto)} en la siguiente.
            Eso es devolverle al cliente un {devolucion}% de lo que compra.
          </p>
          <div className="flex items-center gap-3">
            <button onClick={guardar} className="bg-[#1A1A1A] text-white px-5 py-2 rounded text-sm">Guardar reglas</button>
            {estado && <span className="text-xs text-[#5A5A5A]">{estado}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

function FilaCliente({ c, onCambio }: { c: ClienteAdmin; onCambio: (c: ClienteAdmin) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [puntos, setPuntos] = useState("");
  const [nota, setNota] = useState("");
  const [error, setError] = useState<string | null>(null);

  const ajustar = async () => {
    const n = Math.round(Number(puntos));
    if (!n) return setError("Escribe cuántos puntos (negativo para quitar).");
    setError(null);
    try {
      const saldo = await adminAjustarPuntos(c.id, n, nota);
      onCambio({ ...c, saldo });
      setPuntos("");
      setNota("");
    } catch (e: any) {
      setError(e.message);
    }
  };

  const quitarCorreos = async () => {
    if (!confirm(`¿Quitar el permiso de correos de ${c.nombre}? Hazlo solo si te lo pidió.`)) return;
    try {
      await adminQuitarPermisoCorreos(c.id);
      onCambio({ ...c, aceptaCorreos: false, aceptaCorreosEn: null });
    } catch (e: any) {
      setError(e.message);
    }
  };

  const tel = (c.telefono || "").replace(/[^\d]/g, "");
  const telWa = tel.length === 10 ? `57${tel}` : tel;

  return (
    <div className="bg-white border border-[#E5E0D5] rounded-lg">
      <button onClick={() => setAbierto(!abierto)} className="w-full text-left p-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-sm text-[#1A1A1A] truncate">
            {c.nombre}
            {c.aceptaCorreos && <Mail size={12} className="inline ml-2 text-[#4F5A40]" aria-label="Acepta correos" />}
          </p>
          <p className="text-xs text-[#A0A0A0] truncate">{c.email}{c.ciudad ? ` · ${c.ciudad}` : ""}</p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-sm font-semibold tabular-nums">{c.saldo.toLocaleString("es-CO")} pts</p>
          <p className="text-[10px] text-[#A0A0A0]">
            {c.pedidosPagados} compra{c.pedidosPagados === 1 ? "" : "s"} · {cop(c.totalComprado)}
          </p>
        </div>
      </button>
      {abierto && (
        <div className="px-4 pb-4 border-t border-[#F0EEE9] pt-3 space-y-3 text-xs text-[#5A5A5A]">
          <div className="grid grid-cols-2 gap-2">
            <p>Registro: {fecha(c.creadoEn)}</p>
            <p>Última compra: {fecha(c.ultimaCompra)}</p>
            <p>Celular: {c.telefono || "—"}</p>
            <p>Cumpleaños: {c.cumpleanos ? new Date(c.cumpleanos + "T12:00:00").toLocaleDateString("es-CO", { day: "numeric", month: "long" }) : "—"}</p>
            <p className="col-span-2">
              Correos: {c.aceptaCorreos ? `sí, desde ${fecha(c.aceptaCorreosEn)}` : "no aceptó"}
            </p>
          </div>
          {telWa && (
            <a href={`https://wa.me/${telWa}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#4F5A40] underline">
              <MessageCircle size={12} /> Escribirle por WhatsApp
            </a>
          )}
          <div className="flex gap-2 items-end">
            <label className="w-24">
              <span className="block mb-1">Puntos</span>
              <input value={puntos} onChange={(e) => setPuntos(e.target.value)} type="number" placeholder="+50" className="w-full px-2 py-1.5 border border-[#E0E0E0] rounded text-sm" />
            </label>
            <label className="flex-1">
              <span className="block mb-1">Motivo</span>
              <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={200} placeholder="Compra en la tienda física" className="w-full px-2 py-1.5 border border-[#E0E0E0] rounded text-sm" />
            </label>
            <button onClick={ajustar} className="bg-[#1A1A1A] text-white px-3 py-1.5 rounded text-sm">Ajustar</button>
          </div>
          {error && <p className="text-red-600">{error}</p>}
          {c.aceptaCorreos && (
            <button onClick={quitarCorreos} className="text-[#A0A0A0] hover:text-red-600 underline">
              Quitar permiso de correos (si el cliente lo pidió)
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function ClientesPanel() {
  const [clientes, setClientes] = useState<ClienteAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busqueda, setBusqueda] = useState("");

  useEffect(() => {
    adminCargarClientes()
      .then(setClientes)
      .catch((e) => setError(e.message.includes("admin_clientes") ? "Falta correr supabase/clientes-puntos.sql en Supabase." : e.message))
      .finally(() => setLoading(false));
  }, []);

  const mesActual = new Date().getMonth() + 1;
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return clientes.filter((c) => {
      if (q && !`${c.nombre} ${c.email} ${c.telefono || ""} ${c.ciudad || ""}`.toLowerCase().includes(q)) return false;
      switch (filtro) {
        case "correos": return c.aceptaCorreos;
        case "sin_volver": return c.pedidosPagados > 0 && diasDesde(c.ultimaCompra) >= 60;
        case "cumple": return !!c.cumpleanos && Number(c.cumpleanos.slice(5, 7)) === mesActual;
        case "sin_compras": return c.pedidosPagados === 0;
        default: return true;
      }
    });
  }, [clientes, filtro, busqueda, mesActual]);

  const conCorreo = visibles.filter((c) => c.aceptaCorreos).length;

  const descargar = () => {
    const csv = csvParaCorreos(visibles);
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fraganti-clientes-${filtro}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const ayuda = FILTROS.find((f) => f.id === filtro)?.ayuda;

  return (
    <div>
      <p className="text-xs text-[#A0A0A0] mb-5">
        Clientes que crearon su cuenta en la tienda. Ganan puntos solos cuando pasas su pedido a «Pago confirmado».
      </p>

      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="bg-white border border-[#E5E0D5] rounded-lg p-3">
          <p className="text-2xl font-semibold tabular-nums">{clientes.length}</p>
          <p className="text-[10px] text-[#A0A0A0]">Registrados</p>
        </div>
        <div className="bg-white border border-[#E5E0D5] rounded-lg p-3">
          <p className="text-2xl font-semibold tabular-nums">{clientes.filter((c) => c.aceptaCorreos).length}</p>
          <p className="text-[10px] text-[#A0A0A0]">Aceptan correos</p>
        </div>
        <div className="bg-white border border-[#E5E0D5] rounded-lg p-3">
          <p className="text-2xl font-semibold tabular-nums">{clientes.filter((c) => c.pedidosPagados > 0 && diasDesde(c.ultimaCompra) >= 60).length}</p>
          <p className="text-[10px] text-[#A0A0A0]">No vuelven hace 60+ días</p>
        </div>
      </div>

      <AjustesPrograma />

      <div className="flex flex-wrap gap-2 mb-3">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            className={`px-3 py-1 rounded-full text-xs border transition-colors ${filtro === f.id ? "bg-[#1A1A1A] text-white border-[#1A1A1A]" : "bg-white text-[#5A5A5A] border-[#E0E0E0] hover:border-[#1A1A1A]"}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {ayuda && <p className="text-xs text-[#5A5A5A] mb-3">{ayuda}</p>}

      <div className="flex gap-2 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#A0A0A0]" />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, correo, celular o ciudad..."
            className="w-full pl-9 pr-4 py-2.5 rounded border border-[#E0E0E0] bg-white text-sm outline-none focus:border-[#C9A96E]"
          />
        </div>
        <button
          onClick={descargar}
          disabled={conCorreo === 0}
          title="Descarga solo a quienes aceptaron correos, para importarlos en Brevo"
          className="flex items-center gap-1.5 px-4 rounded border border-[#1A1A1A] text-sm disabled:opacity-40"
        >
          <Download size={15} /> CSV ({conCorreo})
        </button>
      </div>

      {error && <p className="text-red-600 text-sm mb-4">{error}</p>}
      {loading && <p className="text-[#5A5A5A] text-sm">Cargando clientes...</p>}
      {!loading && !error && visibles.length === 0 && (
        <p className="text-center text-[#A0A0A0] py-10 text-sm">
          {clientes.length === 0 ? "Todavía no se ha registrado ningún cliente." : "Nadie coincide con este filtro."}
        </p>
      )}

      <div className="space-y-2">
        {visibles.map((c) => (
          <FilaCliente key={c.id} c={c} onCambio={(nuevo) => setClientes((prev) => prev.map((x) => (x.id === nuevo.id ? nuevo : x)))} />
        ))}
      </div>
    </div>
  );
}
