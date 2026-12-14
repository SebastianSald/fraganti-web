import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "../lib/supabaseClient";
import {
  AJUSTES_POR_DEFECTO,
  cargarAjustesPuntos,
  cargarMiPerfil,
  cargarMiSaldo,
  type AjustesPuntos,
  type Cliente,
} from "../data/clientes";
import { CuentaModal, type VistaCuenta } from "../components/CuentaModal";

interface ClienteContextValue {
  /** Hay Supabase configurado (si no, la tienda funciona sin cuentas). */
  disponible: boolean;
  session: Session | null;
  /** Perfil de cliente de la sesión abierta. null = sin sesión o cuenta sin perfil (ej. el admin). */
  cliente: Cliente | null;
  saldo: number;
  ajustes: AjustesPuntos;
  cargando: boolean;
  refrescar: () => Promise<void>;
  abrirCuenta: (vista?: VistaCuenta, emailInicial?: string) => void;
}

const ClienteContext = createContext<ClienteContextValue | null>(null);

export function ClienteProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [saldo, setSaldo] = useState(0);
  const [ajustes, setAjustes] = useState<AjustesPuntos>(AJUSTES_POR_DEFECTO);
  const [cargando, setCargando] = useState(supabaseConfigured);
  const [modal, setModal] = useState<{ vista: VistaCuenta; email?: string } | null>(null);

  useEffect(() => {
    cargarAjustesPuntos().then(setAjustes);
    if (!supabaseConfigured || !supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setCargando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      setSession(s);
      // Llegó desde el enlace de "olvidé mi contraseña" del correo.
      if (evento === "PASSWORD_RECOVERY") setModal({ vista: "nueva-contrasena" });
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const refrescar = useCallback(async () => {
    const uid = session?.user.id;
    if (!uid) {
      setCliente(null);
      setSaldo(0);
      setCargando(false);
      return;
    }
    try {
      const perfil = await cargarMiPerfil(uid);
      setCliente(perfil);
      setSaldo(perfil ? await cargarMiSaldo() : 0);
    } catch (e) {
      console.error("[Cuenta] No se pudo cargar el perfil:", e);
    } finally {
      setCargando(false);
    }
  }, [session?.user.id]);

  useEffect(() => {
    refrescar();
  }, [refrescar]);

  const abrirCuenta = useCallback((vista?: VistaCuenta, emailInicial?: string) => {
    setModal({ vista: vista || "inicio", email: emailInicial });
  }, []);

  return (
    <ClienteContext.Provider
      value={{ disponible: supabaseConfigured, session, cliente, saldo, ajustes, cargando, refrescar, abrirCuenta }}
    >
      {children}
      {modal && <CuentaModal vistaInicial={modal.vista} emailInicial={modal.email} onClose={() => setModal(null)} />}
    </ClienteContext.Provider>
  );
}

export function useCliente(): ClienteContextValue {
  const ctx = useContext(ClienteContext);
  if (!ctx) throw new Error("useCliente debe usarse dentro de <ClienteProvider>");
  return ctx;
}
