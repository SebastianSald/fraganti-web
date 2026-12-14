import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { X, ArrowLeft, Check } from "lucide-react";
import { useCliente } from "../context/ClienteContext";
import { formatearCOP } from "../context/CartContext";
import { ESTADO_LABELS, type EstadoPedido } from "../data/pedidos";
import { POLITICA_SECCIONES, POLITICA_DATOS } from "../data/politicaDatos";
import {
  actualizarMiPerfil,
  cambiarContrasena,
  cargarMisCompras,
  cargarMisMovimientos,
  cerrarSesionCliente,
  eliminarMiCuenta,
  enviarRecuperacion,
  iniciarSesionCliente,
  registrarCliente,
  TIPO_MOVIMIENTO_LABELS,
  type CompraCliente,
  type MovimientoPuntos,
} from "../data/clientes";

export type VistaCuenta = "inicio" | "entrar" | "registro" | "recuperar" | "nueva-contrasena" | "politica";

// Colores del manual de marca (Para la web).
const C = {
  carbon: "#121211",
  grafito: "#1D1C1A",
  linea: "#2F2E2B",
  hueso: "#ECE6DA",
  hueso2: "#D9D1C3",
  piedra: "#8B867C",
  vetiver: "#4F5A40",
  vetiverCl: "#9AA684",
  error: "#C7614E",
};
const FUENTE = { fontFamily: '"Archivo", "Helvetica Neue", Arial, sans-serif' };

const inputCls =
  "w-full min-h-[48px] px-4 bg-[#1D1C1A] border border-[#2F2E2B] rounded-[2px] text-[#ECE6DA] text-[15px] placeholder:text-[#8B867C] outline-none focus:border-[#9AA684] transition-colors duration-200";
const btnPrimario =
  "w-full min-h-[48px] px-6 rounded-[2px] bg-[#ECE6DA] text-[#121211] text-[15px] font-semibold disabled:opacity-50 hover:bg-[#D9D1C3] transition-colors duration-200";
const btnSecundario =
  "w-full min-h-[48px] px-6 rounded-[2px] border border-[#2F2E2B] text-[#ECE6DA] text-[15px] font-semibold hover:border-[#8B867C] transition-colors duration-200";
const linkCls = "text-[#9AA684] underline underline-offset-4 hover:text-[#ECE6DA] transition-colors";
const labelCls = "block text-[13px] tracking-wide text-[#8B867C] mb-1.5";

function Campo({ label, children, opcional }: { label: string; children: ReactNode; opcional?: boolean }) {
  return (
    <label className="block">
      <span className={labelCls}>
        {label}
        {opcional && <span className="text-[#8B867C]/70"> · opcional</span>}
      </span>
      {children}
    </label>
  );
}

function ErrorMsg({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return (
    <p role="alert" className="text-sm" style={{ color: C.error }}>
      {msg}
    </p>
  );
}

function Check18({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex gap-3 items-start cursor-pointer text-sm text-[#D9D1C3] leading-snug">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-[18px] h-[18px] flex-shrink-0 accent-[#4F5A40]"
      />
      <span>{children}</span>
    </label>
  );
}

// ---------------------------------------------------------------------------

export function CuentaModal({
  vistaInicial,
  emailInicial,
  onClose,
}: {
  vistaInicial: VistaCuenta;
  emailInicial?: string;
  onClose: () => void;
}) {
  const { session, cliente, cargando } = useCliente();
  const [vista, setVista] = useState<VistaCuenta>(vistaInicial);
  const [volverA, setVolverA] = useState<VistaCuenta>("inicio");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const verPolitica = () => {
    setVolverA(vista);
    setVista("politica");
  };

  // Sin sesión, "inicio" es la pantalla de bienvenida; con sesión, la cuenta.
  let contenido: ReactNode;
  if (vista === "politica") {
    contenido = <Politica onVolver={() => setVista(volverA)} />;
  } else if (vista === "nueva-contrasena") {
    contenido = <NuevaContrasena onListo={() => setVista("inicio")} />;
  } else if (session && cargando) {
    contenido = <p className="text-[#8B867C] text-sm py-10 text-center">Cargando tu cuenta…</p>;
  } else if (session && cliente) {
    contenido = <MiCuenta onVerPolitica={verPolitica} />;
  } else if (session && !cliente) {
    contenido = <SinPerfil />;
  } else if (vista === "registro") {
    contenido = <Registro emailInicial={emailInicial} onEntrar={() => setVista("entrar")} onVerPolitica={verPolitica} />;
  } else if (vista === "entrar") {
    contenido = <Entrar emailInicial={emailInicial} onRegistro={() => setVista("registro")} onRecuperar={() => setVista("recuperar")} />;
  } else if (vista === "recuperar") {
    contenido = <Recuperar onVolver={() => setVista("entrar")} />;
  } else {
    contenido = <Bienvenida onRegistro={() => setVista("registro")} onEntrar={() => setVista("entrar")} />;
  }

  return (
    <div className="fixed inset-0 z-[400] flex justify-end" role="dialog" aria-modal="true" aria-label="Mi cuenta Fraganti" style={FUENTE}>
      <div className="absolute inset-0 bg-[#0A0A09]/70" onClick={onClose} />
      <div
        className="relative w-full max-w-[440px] h-full overflow-y-auto border-l border-[#2F2E2B]"
        style={{ background: C.carbon, color: C.hueso }}
      >
        <div className="flex items-center justify-between px-6 pt-6 pb-2">
          <span className="text-[13px] tracking-[0.18em] uppercase text-[#8B867C]" style={{ fontStretch: "85%" }}>
            Fraganti · Mi cuenta
          </span>
          <button
            onClick={onClose}
            aria-label="Cerrar"
            className="w-10 h-10 -mr-2 flex items-center justify-center text-[#8B867C] hover:text-[#ECE6DA] transition-colors"
          >
            <X size={20} />
          </button>
        </div>
        <div className="px-6 pb-10">{contenido}</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Titulo({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6 mt-2">
      <h2 className="text-[28px] leading-[1.05] font-semibold tracking-[-0.01em]" style={{ fontStretch: "125%" }}>
        {children}
      </h2>
      {sub && <p className="text-[15px] text-[#D9D1C3] mt-3 leading-relaxed">{sub}</p>}
    </div>
  );
}

function ComoFunciona() {
  const { ajustes } = useCliente();
  return (
    <ul className="space-y-3 text-[15px] text-[#D9D1C3] border-t border-[#2F2E2B] pt-5">
      <li className="flex gap-3">
        <span className="text-[#9AA684] tabular-nums font-semibold w-5">1</span>
        <span>
          Por cada {formatearCOP(ajustes.pesosPorPunto)} que pagas, ganas 1 punto. Se suman cuando confirmamos tu pago.
        </span>
      </li>
      <li className="flex gap-3">
        <span className="text-[#9AA684] tabular-nums font-semibold w-5">2</span>
        <span>
          Cada punto vale {formatearCOP(ajustes.valorPunto)} en tu próxima compra. Desde {ajustes.minimoCanje} puntos los usas en el carrito.
        </span>
      </li>
      <li className="flex gap-3">
        <span className="text-[#9AA684] tabular-nums font-semibold w-5">3</span>
        <span>Si quieres, te escribimos cuando llegue algo que va contigo o haya un descuento. Nada más.</span>
      </li>
    </ul>
  );
}

function Bienvenida({ onRegistro, onEntrar }: { onRegistro: () => void; onEntrar: () => void }) {
  const { ajustes, disponible } = useCliente();
  return (
    <div>
      <Titulo sub="Crea tu cuenta y cada compra te deja puntos para la siguiente.">Cada compra deja huella.</Titulo>
      {ajustes.puntosBienvenida > 0 && (
        <p className="inline-block mb-6 border border-[#9AA684] text-[#9AA684] text-xs px-2 py-1 rounded-[2px]">
          {ajustes.puntosBienvenida} puntos de bienvenida
        </p>
      )}
      <div className="space-y-3 mb-8">
        <button className={btnPrimario} onClick={onRegistro} disabled={!disponible}>
          Crear mi cuenta
        </button>
        <button className={btnSecundario} onClick={onEntrar} disabled={!disponible}>
          Ya tengo cuenta
        </button>
      </div>
      <ComoFunciona />
    </div>
  );
}

function Registro({
  emailInicial,
  onEntrar,
  onVerPolitica,
}: {
  emailInicial?: string;
  onEntrar: () => void;
  onVerPolitica: () => void;
}) {
  const { refrescar } = useCliente();
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState(emailInicial || "");
  const [password, setPassword] = useState("");
  const [telefono, setTelefono] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [cumpleanos, setCumpleanos] = useState("");
  const [politica, setPolitica] = useState(false);
  const [correos, setCorreos] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revisarCorreo, setRevisarCorreo] = useState(false);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!politica) return setError("Para crear la cuenta necesitamos que aceptes la política de datos.");
    if (password.length < 8) return setError("Usa una contraseña de al menos 8 caracteres.");
    setEnviando(true);
    try {
      const conSesion = await registrarCliente({ nombre, email, password, telefono, ciudad, cumpleanos, aceptaCorreos: correos });
      if (conSesion) await refrescar();
      else setRevisarCorreo(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  if (revisarCorreo) {
    return (
      <div>
        <Titulo sub={<>Te enviamos un enlace a <strong className="text-[#ECE6DA]">{email}</strong>. Ábrelo para activar tu cuenta. Si no llega en unos minutos, revisa spam.</>}>
          Revisa tu correo.
        </Titulo>
        <button className={btnSecundario} onClick={onEntrar}>Ya la activé, entrar</button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      <Titulo sub="Tarda un minuto. Lo opcional nos ayuda a recomendarte mejor.">Crea tu cuenta.</Titulo>
      <Campo label="Nombre">
        <input className={inputCls} value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={80} autoComplete="name" />
      </Campo>
      <Campo label="Correo">
        <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      </Campo>
      <Campo label="Contraseña">
        <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" placeholder="Mínimo 8 caracteres" />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Celular" opcional>
          <input className={inputCls} type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={20} autoComplete="tel" />
        </Campo>
        <Campo label="Ciudad" opcional>
          <input className={inputCls} value={ciudad} onChange={(e) => setCiudad(e.target.value)} maxLength={60} autoComplete="address-level2" />
        </Campo>
      </div>
      <Campo label="Cumpleaños" opcional>
        <input className={inputCls} type="date" value={cumpleanos} onChange={(e) => setCumpleanos(e.target.value)} max={new Date().toISOString().slice(0, 10)} />
      </Campo>

      <div className="space-y-3 pt-2">
        <Check18 checked={politica} onChange={setPolitica}>
          Acepto el tratamiento de mis datos según la{" "}
          <button type="button" className={linkCls} onClick={onVerPolitica}>política de datos</button>.
        </Check18>
        <Check18 checked={correos} onChange={setCorreos}>
          Quiero recibir por correo ofertas, lanzamientos y descuentos. Puedo darme de baja cuando quiera.
        </Check18>
      </div>

      <ErrorMsg msg={error} />
      <button type="submit" className={btnPrimario} disabled={enviando}>
        {enviando ? "Creando…" : "Crear mi cuenta"}
      </button>
      <p className="text-sm text-[#8B867C] text-center">
        ¿Ya tienes cuenta?{" "}
        <button type="button" className={linkCls} onClick={onEntrar}>Entra</button>
      </p>
    </form>
  );
}

function Entrar({ emailInicial, onRegistro, onRecuperar }: { emailInicial?: string; onRegistro: () => void; onRecuperar: () => void }) {
  const { refrescar } = useCliente();
  const [email, setEmail] = useState(emailInicial || "");
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await iniciarSesionCliente(email, password);
      await refrescar();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      <Titulo>Qué bueno verte.</Titulo>
      <Campo label="Correo">
        <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      </Campo>
      <Campo label="Contraseña">
        <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
      </Campo>
      <ErrorMsg msg={error} />
      <button type="submit" className={btnPrimario} disabled={enviando}>
        {enviando ? "Entrando…" : "Entrar"}
      </button>
      <div className="flex justify-between text-sm">
        <button type="button" className={linkCls} onClick={onRecuperar}>Olvidé mi contraseña</button>
        <button type="button" className={linkCls} onClick={onRegistro}>Crear cuenta</button>
      </div>
    </form>
  );
}

function Recuperar({ onVolver }: { onVolver: () => void }) {
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      await enviarRecuperacion(email);
      setEnviado(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div>
      <button onClick={onVolver} className="flex items-center gap-2 text-sm text-[#8B867C] hover:text-[#ECE6DA] mb-2">
        <ArrowLeft size={15} /> Volver
      </button>
      {enviado ? (
        <Titulo sub="Si hay una cuenta con ese correo, te llega un enlace para crear una contraseña nueva.">Listo, revisa tu correo.</Titulo>
      ) : (
        <form onSubmit={enviar} className="space-y-4">
          <Titulo sub="Escribe tu correo y te mandamos un enlace.">Nueva contraseña.</Titulo>
          <Campo label="Correo">
            <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          </Campo>
          <ErrorMsg msg={error} />
          <button type="submit" className={btnPrimario} disabled={enviando}>
            {enviando ? "Enviando…" : "Enviar enlace"}
          </button>
        </form>
      )}
    </div>
  );
}

function NuevaContrasena({ onListo }: { onListo: () => void }) {
  const [password, setPassword] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("Usa al menos 8 caracteres.");
    setError(null);
    setEnviando(true);
    try {
      await cambiarContrasena(password);
      onListo();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      <Titulo>Elige tu nueva contraseña.</Titulo>
      <Campo label="Contraseña nueva">
        <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
      </Campo>
      <ErrorMsg msg={error} />
      <button type="submit" className={btnPrimario} disabled={enviando}>
        {enviando ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}

function SinPerfil() {
  return (
    <div>
      <Titulo sub="Esta sesión es de una cuenta sin perfil de cliente (por ejemplo, la del panel de administración). Cierra sesión para entrar o registrarte como cliente.">
        Cuenta sin perfil.
      </Titulo>
      <button className={btnSecundario} onClick={() => cerrarSesionCliente()}>Cerrar sesión</button>
    </div>
  );
}

function Politica({ onVolver }: { onVolver: () => void }) {
  return (
    <div>
      <button onClick={onVolver} className="flex items-center gap-2 text-sm text-[#8B867C] hover:text-[#ECE6DA] mb-2">
        <ArrowLeft size={15} /> Volver
      </button>
      <Titulo sub={`Actualizada el ${POLITICA_DATOS.actualizada}. Ley 1581 de 2012.`}>Tus datos, claros.</Titulo>
      <div className="space-y-5">
        {POLITICA_SECCIONES.map((s) => (
          <section key={s.titulo}>
            <h3 className="text-[17px] font-semibold mb-1.5" style={{ fontStretch: "112%" }}>{s.titulo}</h3>
            <p className="text-[15px] text-[#D9D1C3] leading-relaxed">{s.texto}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function MiCuenta({ onVerPolitica }: { onVerPolitica: () => void }) {
  const { cliente, saldo, ajustes, refrescar } = useCliente();
  const [tab, setTab] = useState<"puntos" | "compras" | "datos">("puntos");
  const [movs, setMovs] = useState<MovimientoPuntos[] | null>(null);
  const [compras, setCompras] = useState<CompraCliente[] | null>(null);

  useEffect(() => {
    if (tab === "puntos" && movs === null) cargarMisMovimientos().then(setMovs).catch(() => setMovs([]));
    if (tab === "compras" && compras === null && cliente) cargarMisCompras(cliente.id).then(setCompras).catch(() => setCompras([]));
  }, [tab, movs, compras, cliente]);

  if (!cliente) return null;
  const primerNombre = cliente.nombre.split(" ")[0];
  const faltan = Math.max(0, ajustes.minimoCanje - saldo);

  return (
    <div>
      <Titulo>Hola, {primerNombre}.</Titulo>

      <div className="border border-[#2F2E2B] bg-[#1D1C1A] rounded-[2px] p-5 mb-6">
        <p className="text-[13px] tracking-wide text-[#8B867C]" style={{ fontStretch: "85%" }}>Tus puntos</p>
        <p className="text-[44px] leading-none font-semibold tabular-nums mt-2" style={{ fontStretch: "110%" }}>{saldo.toLocaleString("es-CO")}</p>
        <p className="text-sm text-[#D9D1C3] mt-3">
          {faltan > 0
            ? `Te faltan ${faltan} para empezar a usarlos.`
            : `Valen hasta ${formatearCOP(saldo * ajustes.valorPunto)} en tu próxima compra.`}
        </p>
      </div>

      <div className="flex gap-6 border-b border-[#2F2E2B] mb-5 text-sm">
        {(["puntos", "compras", "datos"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`pb-3 -mb-px border-b-2 transition-colors ${tab === t ? "border-[#ECE6DA] text-[#ECE6DA]" : "border-transparent text-[#8B867C] hover:text-[#ECE6DA]"}`}
          >
            {t === "puntos" ? "Movimientos" : t === "compras" ? "Mis compras" : "Mis datos"}
          </button>
        ))}
      </div>

      {tab === "puntos" && (
        <div>
          {movs === null ? (
            <p className="text-sm text-[#8B867C]">Cargando…</p>
          ) : movs.length === 0 ? (
            <div className="space-y-5">
              <p className="text-sm text-[#8B867C]">Todavía no hay movimientos. Tu primera compra suma.</p>
              <ComoFunciona />
            </div>
          ) : (
            <ul className="divide-y divide-[#2F2E2B]">
              {movs.map((m) => (
                <li key={m.id} className="py-3 flex justify-between gap-4 text-sm">
                  <div>
                    <p className="text-[#ECE6DA]">{TIPO_MOVIMIENTO_LABELS[m.tipo] || m.tipo}</p>
                    <p className="text-xs text-[#8B867C]">
                      {new Date(m.creadoEn).toLocaleDateString("es-CO", { dateStyle: "medium" })}
                      {m.nota ? ` · ${m.nota}` : ""}
                    </p>
                  </div>
                  <span className={`tabular-nums font-semibold ${m.puntos > 0 ? "text-[#9AA684]" : "text-[#8B867C]"}`}>
                    {m.puntos > 0 ? "+" : ""}
                    {m.puntos}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "compras" && (
        <div>
          {compras === null ? (
            <p className="text-sm text-[#8B867C]">Cargando…</p>
          ) : compras.length === 0 ? (
            <p className="text-sm text-[#8B867C]">Aún no tienes compras con esta cuenta. Las que hagas con la sesión abierta aparecen aquí.</p>
          ) : (
            <ul className="divide-y divide-[#2F2E2B]">
              {compras.map((c) => (
                <li key={c.referencia} className="py-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="font-mono text-[#ECE6DA]">{c.referencia}</span>
                    <span className="tabular-nums font-semibold">{formatearCOP(c.total)}</span>
                  </div>
                  <p className="text-xs text-[#8B867C] mt-0.5">
                    {new Date(c.creadoEn).toLocaleDateString("es-CO", { dateStyle: "medium" })} ·{" "}
                    {ESTADO_LABELS[c.estado as EstadoPedido] || c.estado}
                    {c.puntosGanados > 0 && <span className="text-[#9AA684]"> · +{c.puntosGanados} puntos</span>}
                    {c.puntosUsados > 0 && ` · usaste ${c.puntosUsados} puntos`}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "datos" && <MisDatos onVerPolitica={onVerPolitica} onGuardado={refrescar} />}

      <button onClick={() => cerrarSesionCliente()} className={`${btnSecundario} mt-8`}>Cerrar sesión</button>
    </div>
  );
}

function MisDatos({ onVerPolitica, onGuardado }: { onVerPolitica: () => void; onGuardado: () => Promise<void> }) {
  const { cliente } = useCliente();
  const [nombre, setNombre] = useState(cliente?.nombre || "");
  const [telefono, setTelefono] = useState(cliente?.telefono || "");
  const [ciudad, setCiudad] = useState(cliente?.ciudad || "");
  const [cumpleanos, setCumpleanos] = useState(cliente?.cumpleanos || "");
  const [correos, setCorreos] = useState(!!cliente?.aceptaCorreos);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);

  if (!cliente) return null;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      await actualizarMiPerfil(cliente.id, { nombre, telefono, ciudad, cumpleanos, aceptaCorreos: correos });
      await onGuardado();
      setGuardado(true);
      setTimeout(() => setGuardado(false), 2000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  const borrar = async () => {
    setError(null);
    try {
      await eliminarMiCuenta();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-4">
      <Campo label="Nombre">
        <input className={inputCls} value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={80} />
      </Campo>
      <Campo label="Correo">
        <input className={`${inputCls} opacity-60`} value={cliente.email} disabled />
      </Campo>
      <div className="grid grid-cols-2 gap-3">
        <Campo label="Celular" opcional>
          <input className={inputCls} type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} maxLength={20} />
        </Campo>
        <Campo label="Ciudad" opcional>
          <input className={inputCls} value={ciudad} onChange={(e) => setCiudad(e.target.value)} maxLength={60} />
        </Campo>
      </div>
      <Campo label="Cumpleaños" opcional>
        <input className={inputCls} type="date" value={cumpleanos} onChange={(e) => setCumpleanos(e.target.value)} />
      </Campo>
      <Check18 checked={correos} onChange={setCorreos}>
        Recibir por correo ofertas, lanzamientos y descuentos.
      </Check18>
      <ErrorMsg msg={error} />
      <button type="submit" className={btnPrimario} disabled={guardando}>
        {guardado ? (
          <span className="inline-flex items-center gap-2"><Check size={16} /> Guardado</span>
        ) : guardando ? "Guardando…" : "Guardar cambios"}
      </button>

      <div className="pt-6 border-t border-[#2F2E2B] space-y-3 text-sm">
        <button type="button" className={linkCls} onClick={onVerPolitica}>Política de datos</button>
        {confirmarBorrar ? (
          <div className="border border-[#C7614E]/60 rounded-[2px] p-4 space-y-3">
            <p className="text-[#D9D1C3]">
              Se borran tu perfil y tus puntos. Tus pedidos quedan sin tu nombre. No se puede deshacer.
            </p>
            <div className="flex gap-3">
              <button type="button" onClick={borrar} className="px-4 min-h-[40px] rounded-[2px] text-[#121211] font-semibold" style={{ background: C.error }}>
                Sí, borrar mi cuenta
              </button>
              <button type="button" onClick={() => setConfirmarBorrar(false)} className="px-4 min-h-[40px] text-[#8B867C] hover:text-[#ECE6DA]">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmarBorrar(true)} className="block text-[#8B867C] hover:text-[#C7614E] transition-colors">
            Borrar mi cuenta
          </button>
        )}
      </div>
    </form>
  );
}
