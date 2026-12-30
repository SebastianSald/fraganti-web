// Lo que el agente necesita del mundo exterior. En producción lo implementan
// db.ts, ia.ts y whatsapp.ts; en las pruebas, versiones de mentira.

import type { Perfume } from "../../../src/lib/catalogo.js";

/** Un mensaje de WhatsApp ya normalizado (ver whatsapp.ts). */
export interface Evento {
  id: string;
  /** Celular solo en dígitos ("573001234567"), o el id de WhatsApp si la persona lo oculta. */
  contacto: string;
  nombre: string;
  /** "contacto" = nos escribieron. "persona" = alguien de la tienda contestó desde la app. */
  autor: "contacto" | "persona";
  tipo: string;
  /** Texto, pie de foto o transcripción del audio. */
  texto: string;
  /** Segundos Unix. */
  hora: number;
}

export interface Chat {
  contacto: string;
  nombre: string;
  persona_hasta: string | null;
  avisado_en: string | null;
  ignorar: boolean;
  propuesta: Propuesta | null;
}

export interface MensajeGuardado { id: string; autor: "contacto" | "agente" | "persona"; texto: string; creado_en: string }

export type TipoMovimiento = "venta" | "entrada" | "ajuste";

/** Algo que todavía no está en la página y se crea al guardar la llegada. */
export interface Nuevo { nombre: string; ml: number; precio: string; genero: string }

export interface Linea {
  tipo: TipoMovimiento;
  /** null = perfume nuevo, se crea con los datos de `nuevo`. */
  perfumeId: number | null;
  /** "completo:<id>", "decant5" o "decant10", igual que en la tienda. */
  formato: string;
  nombre: string;
  cantidad: number;
  /** Pesos por unidad. Solo importa en las ventas. */
  precio: number;
  nuevo?: Nuevo;
}

/** Movimiento del equipo que espera un "sí". */
export interface Propuesta {
  lote: string; medio: string; lineas: Linea[]; creada: string;
  /** Si mandó el inventario completo: frascos con stock que no venían en su lista. */
  faltan?: string[];
}

export interface Movimiento {
  tipo: TipoMovimiento; nombre: string; cantidad: number; precio_unitario: number; medio_pago: string; creado_en: string;
}

export interface BaseDatos {
  /** false si el mensaje ya estaba guardado. */
  guardarMensaje(id: string, contacto: string, autor: MensajeGuardado["autor"], texto: string, nombre?: string): Promise<boolean>;
  chat(contacto: string): Promise<Chat>;
  actualizarChat(contacto: string, cambios: Partial<Pick<Chat, "persona_hasta" | "avisado_en" | "propuesta">>): Promise<void>;
  /** Del más viejo al más nuevo. */
  historial(contacto: string, cuantos: number): Promise<MensajeGuardado[]>;
  catalogo(): Promise<Perfume[]>;
  registrar(p: Propuesta, por: string): Promise<"ok" | "repetido">;
  deshacer(por: string): Promise<{ tipo: TipoMovimiento; nombre: string; cantidad: number }[]>;
  /** Cambia el precio de la última venta de esa persona, si fue de una sola línea. */
  corregirPrecio(por: string, precio: number): Promise<Movimiento | null>;
  /** Ventas vigentes entre dos fechas. */
  ventas(desde: Date, hasta: Date): Promise<Movimiento[]>;
}

export interface MensajeIA { role: "user" | "assistant"; content: string }

export interface IA {
  generar<T>(sistema: string, mensajes: MensajeIA[], esquema: Record<string, unknown>): Promise<T>;
}

export interface WhatsApp {
  /** Devuelve el id del mensaje enviado. */
  texto(contacto: string, texto: string): Promise<string>;
  imagen(contacto: string, url: string, pie: string): Promise<string>;
  /** Avisa al equipo aunque lleve más de 24 horas sin escribir (usa la plantilla si hace falta). */
  aviso(contacto: string, texto: string): Promise<void>;
  /** Marca como leído y muestra "escribiendo...". */
  escribiendo(idMensaje: string): Promise<void>;
}

export interface Ajustes {
  /** Celulares que registran ventas. */
  equipo: string[];
  /** Celulares que reciben el aviso cuando un cliente necesita una persona. */
  avisos: string[];
  /** Celulares a los que el agente nunca contesta (familia, proveedores). */
  ignorados: string[];
  /** Celulares que prueban el agente de clientes aunque esté apagado. */
  pruebas: string[];
  clientes: "apagado" | "fuera_de_horario" | "siempre";
  /** Texto con los datos de pago. Vacío = los da una persona. */
  datosPago: string;
  esperaClienteMs: number;
  esperaEquipoMs: number;
}

export interface Mundo {
  db: BaseDatos;
  ia: IA;
  wa: WhatsApp;
  ajustes: Ajustes;
  ahora: () => Date;
  esperar: (ms: number) => Promise<void>;
}
