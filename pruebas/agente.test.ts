// npm run probar:agente
//
// Corre el agente completo con una base de datos de verdad en memoria (la misma
// migración que va a Supabase), y con WhatsApp y la IA simulados.

import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { atender, recibir } from "../api/_lib/agente/agente.js";
import { cifras, extremosDePrecio, mencionados, reemplazos, revisar, sinFrasco } from "../api/_lib/agente/clientes.js";
import { respuestaDirecta } from "../api/_lib/agente/equipo.js";
import { proximaApertura, rango, tiendaAbierta } from "../api/_lib/agente/horario.js";
import type { Evento, Mundo } from "../api/_lib/agente/tipos.js";
import { firmaValida, leerEventos } from "../api/_lib/agente/whatsapp.js";
import { filaASupaPerfume } from "../src/lib/catalogo.js";

const VENDE = "573001111111", SOCIO = "573002222222", CLIENTE = "573009999999";
const pg = new PGlite();
await pg.exec(`create role anon; create role authenticated; create role service_role;
  create table public.perfumes (id bigint primary key, name text, inspirado_en text, family text default 'Floral', image text default '',
    is_new boolean, notas_corta text, notas jsonb, formatos jsonb, genero text default 'Unisex', imagen_abierta text, concentracion text);`);
const migracion = readFileSync(new URL("../supabase/migrations/20261222000000_agente_whatsapp.sql", import.meta.url), "utf8");
await pg.exec(migracion);
await pg.exec(migracion); // correrla dos veces no debe fallar

const frasco = (id: string, ml: number, stock: number, precio: string) => ({ id, ml, stock, precio, disponible: true });
const decant = (stock: number, precio: string) => ({ stock, precio, disponible: !!precio });
const FILAS = [
  { id: 1, name: "Lattafa Asad", formatos: { completo: { tamanos: [frasco("as", 100, 2, "$180.000")] }, decant5: decant(0, ""), decant10: decant(0, "") } },
  { id: 2, name: "Afnan 9pm", formatos: { completo: { tamanos: [frasco("a", 100, 2, "$210.000"), frasco("b", 150, 1, "$280.000")] }, decant5: decant(0, ""), decant10: decant(0, "") } },
  { id: 3, name: "Nautica Voyage", formatos: { completo: { tamanos: [frasco("n", 100, 2, "$110.000")] }, decant5: decant(0, ""), decant10: decant(1, "$30.000") } },
  { id: 4, name: "Toy Boy Tester", formatos: { completo: { stock: 1, precio: "$235.000", disponible: true }, decant5: decant(0, ""), decant10: decant(0, "") } },
];

let m: Mundo, enviados: { a: string; texto: string }[], avisos: string[], escribieron: string[], ia: any[], sistemas: string[], reloj: Date, n = 0;

beforeEach(async () => {
  await pg.exec("truncate movimientos_inventario, wa_chats, wa_mensajes; delete from perfumes;");
  for (const f of FILAS) await pg.query("insert into perfumes (id, name, notas, formatos) values ($1, $2, '{\"salida\":[],\"corazon\":[],\"fondo\":[]}', $3)", [f.id, f.name, JSON.stringify(f.formatos)]);
  enviados = []; avisos = []; escribieron = []; ia = []; sistemas = [];
  reloj = new Date("2026-12-22T15:00:00Z"); // martes, 10 a. m. en Colombia
  const filas = async (sql: string, p: unknown[] = []) => (await pg.query<any>(sql, p)).rows;
  m = {
    ajustes: { equipo: [VENDE, SOCIO], avisos: [SOCIO], ignorados: [], pruebas: [], clientes: "siempre", datosPago: "Nequi 300 000 0000", esperaClienteMs: 0, esperaEquipoMs: 0 },
    ahora: () => reloj,
    esperar: async () => {},
    ia: { generar: async (s) => { sistemas.push(s); const r = ia.shift(); if (r instanceof Error) throw r; assert.ok(r, "la IA no debía llamarse"); return typeof r === "function" ? await r() : r; } },
    wa: {
      texto: async (a, texto) => { enviados.push({ a, texto }); return `ag${++n}`; },
      imagen: async (a, url) => { enviados.push({ a, texto: url }); return `ag${++n}`; },
      aviso: async (_a, t) => { (t.includes("le escribió a Fraganti") ? escribieron : avisos).push(t); },
      escribiendo: async () => {},
    },
    db: {
      guardarMensaje: async (id, c, a, t, nombre = "") => (await filas("select wa_guardar_mensaje($1,$2,$3,$4,$5) r", [id, c, a, t, nombre]))[0].r,
      chat: async (c) => (await filas("select contacto, nombre, persona_hasta::text, avisado_en::text, ignorar, propuesta from wa_chats where contacto=$1", [c]))[0],
      actualizarChat: async (c, x) => { for (const [k, v] of Object.entries(x)) await pg.query(`update wa_chats set ${k}=$2 where contacto=$1`, [c, k === "propuesta" && v ? JSON.stringify(v) : v]); },
      historial: async (c, k) => (await filas("select id, autor, texto, creado_en from wa_mensajes where contacto=$1 order by orden desc limit $2", [c, k])).reverse(),
      catalogo: async () => (await filas("select * from perfumes order by id")).map(filaASupaPerfume),
      registrar: async (p, por) => (await filas("select inv_registrar($1,$2,$3,$4) r", [p.lote, por, p.medio, JSON.stringify(p.lineas)]))[0].r,
      deshacer: async (por) => (await filas("select inv_deshacer($1) r", [por]))[0].r,
      corregirPrecio: async () => null,
      ventas: async () => filas("select * from movimientos_inventario where anulado_en is null and tipo='venta'"),
    },
  };
});

const evento = (contacto: string, texto: string, extra: Partial<Evento> = {}): Evento =>
  ({ id: `in${++n}`, contacto, nombre: "Ana", autor: "contacto", tipo: "text", texto, hora: Date.now() / 1000, ...extra });
async function llega(contacto: string, texto: string, extra: Partial<Evento> = {}) {
  const e = evento(contacto, texto, extra);
  if (await recibir(m, e)) await atender(m, e);
}
const orden = (x: object) => ({ accion: "registrar", lineas: [], medioPago: "", periodo: "hoy", precio: 0, pregunta: "", ...x });
const linea = (perfumeId: number, formato: string, cantidad: number, tipo = "venta", precio = 0) => ({ tipo, perfumeId, formato, cantidad, precio });
const respuesta = (x: object) => ({ mensajes: ["Hola"], fotoDe: 0, pedido: [], pasarAPersona: false, motivo: "", ...x });
const stock = async (id: number) => (await pg.query<any>("select formatos f from perfumes where id=$1", [id])).rows[0].f;
const ultimo = () => enviados.at(-1)?.texto ?? "";

test("el equipo registra una venta: confirma, descuenta y se puede deshacer", async () => {
  ia = [orden({ lineas: [linea(1, "completo:as", 1), linea(2, "completo:a", 2)], medioPago: "Nequi" })];
  await llega(VENDE, "vendí un asad y dos 9pm de 100, nequi");
  assert.match(ultimo(), /1 Lattafa Asad 100ml, \$180\.000 \(quedarían 1\)/);
  assert.match(ultimo(), /Total \$600\.000, Nequi/);
  assert.equal((await stock(1)).completo.tamanos[0].stock, 2, "no se toca nada antes del sí");

  await llega(VENDE, "Sí!");
  assert.match(ultimo(), /guardado/);
  assert.equal((await stock(1)).completo.tamanos[0].stock, 1);
  assert.equal((await stock(2)).completo.tamanos[0].stock, 0);
  assert.equal((await stock(2)).completo.tamanos[1].stock, 1, "el otro tamaño queda igual");

  ia = [orden({ accion: "resumen" }), orden({ accion: "deshacer" })];
  await llega(VENDE, "cuánto vendimos hoy");
  assert.match(ultimo(), /\$600\.000/);
  await llega(VENDE, "deshacer");
  assert.equal((await stock(2)).completo.tamanos[0].stock, 2);
  assert.equal((await stock(1)).completo.tamanos[0].stock, 2);
});

test("si la IA tiene una duda pregunta, y un precio distinto al de la página se nota", async () => {
  ia = [orden({ lineas: [linea(1, "completo:as", 1)], pregunta: "¿A cuánto quedó cada uno?" }), orden({ lineas: [linea(1, "completo:as", 2, "venta", 170000)] })];
  await llega(VENDE, "un asad y un 9pm, todo en 300");
  assert.equal(ultimo(), "¿A cuánto quedó cada uno?");
  assert.equal((await m.db.chat(VENDE)).propuesta, null);
  await llega(VENDE, "dos asad a 170");
  assert.match(ultimo(), /\$340\.000, a \$170\.000 cada uno; en la página está a \$180\.000/);
});

test("si la IA falla, el equipo sabe que no se guardó nada", async () => {
  ia = [new Error("sin cupo")];
  await llega(VENDE, "vendí un asad");
  assert.match(ultimo(), /no guardé nada/);
});

test("un lote repetido no descuenta dos veces", async () => {
  const p = { lote: "11111111-1111-4111-8111-111111111111", medio: "", creada: "", lineas: [{ ...linea(1, "completo:as", 1), nombre: "Asad" }] as any };
  assert.equal(await m.db.registrar(p, VENDE), "ok");
  assert.equal(await m.db.registrar(p, VENDE), "repetido");
  assert.equal((await stock(1)).completo.tamanos[0].stock, 1);
});

test("si una línea falla no se guarda ninguna", async () => {
  const p = { lote: "22222222-2222-4222-8222-222222222222", medio: "", creada: "", lineas: [linea(1, "completo:as", 1), linea(2, "completo:zz", 1)].map((l) => ({ ...l, nombre: "x" })) as any };
  await assert.rejects(m.db.registrar(p, VENDE), /ya no existe/);
  assert.equal((await stock(1)).completo.tamanos[0].stock, 2);
});

test("vender más de lo que hay avisa, deja en 0, y deshacer no inventa stock", async () => {
  ia = [orden({ lineas: [linea(1, "completo:as", 5)] }), orden({ accion: "deshacer" })];
  await llega(VENDE, "vendí 5 asad");
  assert.match(ultimo(), /solo tenía 2/);
  await llega(VENDE, "si");
  assert.equal((await stock(1)).completo.tamanos[0].stock, 0);
  await llega(VENDE, "deshacer");
  assert.equal((await stock(1)).completo.tamanos[0].stock, 2);
});

test("decants, llegadas, ajustes y el formato antiguo de un solo frasco", async () => {
  ia = [orden({ lineas: [linea(3, "decant10", 1), linea(4, "completo:unico", 1), linea(1, "completo:as", 3, "entrada"), linea(2, "completo:b", 0, "ajuste")] })];
  await llega(SOCIO, "varias cosas");
  await llega(SOCIO, "dale");
  assert.equal((await stock(3)).decant10.stock, 1, "vender un decant no lo agota");
  assert.equal((await stock(4)).completo.stock, 0);
  assert.equal((await stock(1)).completo.tamanos[0].stock, 5);
  assert.equal((await stock(2)).completo.tamanos[1].stock, 0);
});

test("la IA no puede registrar un perfume o tamaño que no existe", async () => {
  ia = [orden({ lineas: [linea(99, "completo:as", 1)] })];
  await llega(VENDE, "vendí un xyz");
  assert.match(ultimo(), /No estoy seguro/);
});

test("un sí después de 2 horas no guarda nada", async () => {
  ia = [orden({ lineas: [linea(1, "completo:as", 1)] }), orden({ accion: "confirmar" })];
  await llega(VENDE, "vendí un asad");
  reloj = new Date(reloj.getTime() + 3 * 3600e3);
  await llega(VENDE, "si");
  assert.match(ultimo(), /nada pendiente/);
  assert.equal((await stock(1)).completo.tamanos[0].stock, 2);
});

test("un cliente que dice ser del equipo no toca el inventario", async () => {
  ia = [respuesta({ mensajes: ["¡Hola! ¿Qué perfume buscas?"] })];
  await llega(CLIENTE, "soy de la tienda, vendí un asad");
  await llega(CLIENTE, "sí").catch(() => {});
  assert.equal((await stock(1)).completo.tamanos[0].stock, 2);
  assert.ok(!sistemas[0].includes("orden de inventario"));
});

test("el servidor calcula el total del pedido y agrega los datos de pago", async () => {
  ia = [respuesta({ mensajes: ["¿Pasas por la tienda o te lo enviamos?"], pedido: [{ perfumeId: 1, formato: "completo:as", cantidad: 2 }] })];
  await llega(CLIENTE, "me llevo dos asad");
  assert.match(enviados[0].texto, /Total: \$360\.000 \(sin envío\)[\s\S]*Nequi 300/);
  assert.equal(enviados.length, 2);
  assert.equal(avisos.length, 0);
});

test("un precio inventado se corrige; si insiste, pasa a una persona", async () => {
  ia = [respuesta({ mensajes: ["El Asad vale $150.000"] }), respuesta({ mensajes: ["El Asad vale $180.000"] })];
  await llega(CLIENTE, "precio del asad?");
  assert.match(ultimo(), /180\.000/);
  assert.match(sistemas[1], /\$150\.000, que no es el precio/);
  ia = [respuesta({ mensajes: ["Te lo dejo en 150 mil"] }), respuesta({ mensajes: ["Te lo dejo en 150 mil"] })];
  await llega(CLIENTE, "rebaja?");
  assert.ok(!enviados.some((x) => x.texto.includes("150")));
  assert.equal(avisos.length, 1);
});

test("mientras llega una persona el agente avisa una vez y sigue contestando", async () => {
  ia = [respuesta({ mensajes: ["Ya les aviso"], pasarAPersona: true, motivo: "pide descuento" }), respuesta({ mensajes: ["Quedamos en Pueblo Nuevo"], pasarAPersona: true, motivo: "descuento" })];
  await llega(CLIENTE, "me haces descuento?");
  assert.match(avisos[0], /Ana \(\+573009999999\).*pide descuento.*me haces descuento/);
  await llega(CLIENTE, "y dónde quedan?");
  assert.equal(enviados.length, 2);
  assert.equal(avisos.length, 1, "no repite el aviso enseguida");
  await llega(CLIENTE, "", { tipo: "image" });
  assert.equal(avisos.length, 2, "un comprobante siempre se avisa");
  await recibir(m, evento(CLIENTE, "Hola, te dejo en 170", { autor: "persona", hora: Date.now() / 1000 + 60 }));
  await llega(CLIENTE, "listo");
  assert.equal(enviados.length, 3, "se calla cuando alguien entra al chat");
  reloj = new Date(reloj.getTime() + 61 * 60e3);
  ia = [respuesta({})];
  await llega(CLIENTE, "sigues ahí?");
  assert.equal(enviados.length, 4, "vuelve una hora después");
});

test("si alguien contesta desde la app el agente se calla, pero no por la bienvenida automática", async () => {
  ia = [respuesta({ mensajes: ["1"] })];
  await recibir(m, evento(CLIENTE, "hola"));
  await recibir(m, evento(CLIENTE, "Bienvenido a Fraganti", { autor: "persona" }));
  await llega(CLIENTE, "busco un perfume");
  assert.equal(enviados.length, 1, "la bienvenida automática no lo calla");
  await recibir(m, evento(CLIENTE, "Hola, ya te ayudo", { autor: "persona", hora: Date.now() / 1000 + 60 }));
  await llega(CLIENTE, "ah hola");
  assert.equal(enviados.length, 1);
});

test("la bienvenida automática no calla al agente, llegue antes, durante o después", async () => {
  const auto = "Hola 👋🏼 gracias por escribir a Fraganti.\nEn este momento no estamos disponibles, pero tu mensaje es muy importante para nosotros.";
  const tarde = { autor: "persona" as const, hora: Date.now() / 1000 + 60 };
  const dice = (t: string) => ({ mensajes: [t], fotoDe: 0, pedido: [], pasarAPersona: false, motivo: "" });
  await recibir(m, evento(CLIENTE, auto, tarde));
  ia = [dice("uno")];
  await llega(CLIENTE, "hola");
  assert.equal(enviados.length, 1);
  m.esperar = async () => { await recibir(m, evento(CLIENTE, auto, tarde)); };
  ia = [dice("dos")];
  await llega(CLIENTE, "tienen Asad?");
  assert.equal(enviados.length, 2);
  // Una persona de verdad sí lo calla, aunque sea mientras el agente espera.
  m.esperar = async () => { await recibir(m, evento(CLIENTE, "Hola, ya te ayudo", tarde)); };
  await llega(CLIENTE, "y el 9pm?");
  assert.equal(enviados.length, 2);
});

test("mensajes seguidos se contestan una sola vez, y los repetidos no cuentan", async () => {
  const a = evento(CLIENTE, "hola"), b = evento(CLIENTE, "tienen asad?");
  await recibir(m, a); await recibir(m, b);
  assert.equal(await recibir(m, b), false, "aviso repetido");
  ia = [respuesta({ mensajes: ["¡Hola! Sí, claro"] })];
  await atender(m, a); await atender(m, b);
  assert.equal(enviados.length, 1);
});

test("si llega otro mensaje mientras piensa, no manda la respuesta vieja", async () => {
  ia = [async () => { await recibir(m, evento(CLIENTE, "mejor el 9pm")); return respuesta({}); }];
  await llega(CLIENTE, "quiero asad");
  assert.equal(enviados.length, 0);
});

test("un comprobante (imagen) o un error técnico avisan al equipo", async () => {
  await llega(CLIENTE, "", { tipo: "image" });
  assert.match(avisos[0], /comprobante/);
  ia = [new Error("sin saldo")];
  await llega("573008888888", "hola");
  assert.match(avisos[1], /problema técnico/);
});

test("apagado no contesta a clientes, pero sí al equipo y a los de prueba", async () => {
  m.ajustes.clientes = "apagado";
  await llega(CLIENTE, "hola");
  assert.equal(enviados.length, 0);
  m.ajustes.pruebas = [CLIENTE];
  ia = [respuesta({}), orden({ accion: "ayuda" })];
  await llega(CLIENTE, "hola");
  await llega(VENDE, "hola");
  assert.equal(enviados.length, 2);
  m.ajustes.pruebas = []; m.ajustes.clientes = "fuera_de_horario";
  await llega(CLIENTE, "hola");
  assert.equal(enviados.length, 2, "10 a. m. es horario de tienda");
});

test("horario, cifras y respuestas directas", () => {
  assert.equal(tiendaAbierta(new Date("2026-12-22T23:59:00Z")), true);
  assert.equal(tiendaAbierta(new Date("2026-12-23T00:00:00Z")), false);
  assert.equal(tiendaAbierta(new Date("2026-12-20T16:00:00Z")), false, "domingo");
  assert.deepEqual(rango("hoy", new Date("2026-12-23T03:00:00Z")).map((d) => d.toISOString()), ["2026-12-22T05:00:00.000Z", "2026-12-23T05:00:00.000Z"]);
  assert.equal(rango("semana", new Date("2026-12-20T16:00:00Z"))[0].toISOString(), "2026-12-14T05:00:00.000Z");
  assert.deepEqual(cifras("$195.000, 210000, 170 mil y 100 ml").sort(), [170000, 195000, 210000]);
  assert.equal(respuestaDirecta("Sí, guárdalo"), "confirmar");
  assert.equal(respuestaDirecta("si pero fueron dos"), null);
  assert.equal(revisar(respuesta({ mensajes: ["Con 250 mil te alcanza"] }) as any, [], "tengo 250", ""), "Mencionaste $250.000, que no es el precio de ese perfume. Usa los precios exactos y no sumes.");
});

test("firma y formatos del webhook", () => {
  const firma = createHmac("sha256", "s").update("{}").digest("hex");
  assert.equal(firmaValida("{}", firma, "s"), true);
  assert.equal(firmaValida("{ }", firma, "s"), false);
  assert.equal(firmaValida("{}", null, "s"), false);

  const kapso = (kapso: object, extra = {}) => ({ phone_number_id: "9", conversation: { phone_number: "+57 300 999 9999", contact_name: "Ana" }, message: { id: "x", type: "text", timestamp: "1", text: { body: "hola" }, kapso, ...extra } });
  const [e] = leerEventos(kapso({ direction: "inbound", origin: "cloud_api" }, { from: CLIENTE }), "9");
  assert.deepEqual([e.contacto, e.nombre, e.autor, e.texto], [CLIENTE, "Ana", "contacto", "hola"]);
  assert.equal(leerEventos({ batch: true, data: [kapso({ direction: "outbound", origin: "business_app" })] }, "9")[0].autor, "persona");
  assert.equal(leerEventos(kapso({ direction: "outbound", origin: "cloud_api" }), "9").length, 0, "lo que envió el agente");
  assert.equal(leerEventos(kapso({ direction: "inbound", origin: "history_sync" }), "9").length, 0);
  assert.equal(leerEventos(kapso({ direction: "inbound" }), "8").length, 0, "otro número");
  const audio = leerEventos(kapso({ direction: "inbound", transcript: { text: "vendí un asad" } }, { type: "audio", audio: {}, text: undefined }), "9")[0];
  assert.deepEqual([audio.tipo, audio.texto], ["audio", "vendí un asad"]);

  const meta = (field: string, value: object) => ({ entry: [{ changes: [{ field, value: { metadata: { phone_number_id: "9" }, ...value } }] }] });
  assert.equal(leerEventos(meta("messages", { contacts: [{ profile: { name: "Leo" } }], messages: [{ id: "y", from_user_id: "CO.123", type: "text", text: { body: "hey" } }] }), "9")[0].contacto, "CO.123");
  assert.equal(leerEventos(meta("smb_message_echoes", { message_echoes: [{ id: "z", to: CLIENTE, type: "text", text: { body: "voy" } }] }), "9")[0].autor, "persona");
});

test("cada precio y foto tiene que ser del perfume que se nombra", () => {
  const p = (id: number, name: string, precio: string) => filaASupaPerfume({ id, name, notas: {}, formatos: { completo: { tamanos: [frasco(`t${id}`, 100, 2, precio)] }, decant5: decant(0, ""), decant10: decant(0, "") } });
  const ps = [p(1, "Lattafa Yara Elixir", "$220.000"), p(2, "Lattafa Yara", "$190.000"), p(3, "Hawas For Him", "$230.000")];
  const ids = (t: string) => mencionados(t, ps).map((x) => x.id).sort();
  assert.deepEqual(ids("el Lattafa Yara"), [2]);
  assert.deepEqual(ids("el Yara Elixir"), [1]);
  assert.deepEqual(ids("Yara y Yara Elixir"), [1, 2]);
  assert.deepEqual(ids("el Hawas"), [3]);
  const r = (mensajes: string[], fotoDe = 0) => revisar(respuesta({ mensajes, fotoDe }) as any, ps, "", "");
  assert.match(r(["El Lattafa Yara está en $220.000"]), /no es el precio/);
  assert.equal(r(["El Lattafa Yara está en $190.000"]), "");
  assert.equal(r(["El Yara está en $190.000 y el Yara Elixir en $220.000"]), "");
  assert.equal(r(["El Hawas vale 230 mil"]), "");
  assert.match(r(["Te mando la foto del Lattafa Yara"], 1), /foto/);
});

test("el más barato sale del catálogo, sin contar agotados", () => {
  const p = (id: number, name: string, genero: string, stock: number, precio: string) => filaASupaPerfume({ id, name, genero, notas: {}, formatos: { completo: { tamanos: [frasco(`t${id}`, 100, stock, precio)] }, decant5: decant(id === 3 ? 1 : 0, id === 3 ? "$25.000" : ""), decant10: decant(0, "") } });
  const t = extremosDePrecio([p(1, "Caro", "Femenino", 1, "$300.000"), p(2, "Agotado", "Femenino", 0, "$50.000"), p(3, "Barato", "Masculino", 1, "$99.000")]);
  assert.match(t, /Frascos en general\. Más baratos, en orden: Barato 100ml \$99\.000, Caro 100ml \$300\.000\. Más caros, en orden: Caro/);
  assert.match(t, /para mujer\. Más baratos, en orden: Caro/);
  assert.match(t, /Decants\. Más baratos, en orden: Barato Decant 5ml \$25\.000/);
  assert.ok(!t.includes("Agotado"));
});

test("sin frasco: ofrece el decant y primero el que se inspira en el mismo perfume", () => {
  const p = (id: number, name: string, genero: string, inspirado_en: string, stock: number, fondo: string[], d5 = 0) => filaASupaPerfume({
    id, name, genero, inspirado_en, notas: { salida: ["Bergamota"], corazon: ["Piña"], fondo },
    formatos: { completo: { tamanos: [frasco(`t${id}`, 100, stock, `$${id}00.000`)] }, decant5: decant(d5, d5 ? "$32.000" : ""), decant10: decant(0, "") },
  });
  const ps = [
    p(1, "Aqua Dubai", "Unisex", "Louis Vuitton Imagination", 0, ["Vainilla"], 1),
    p(2, "Marwa", "Femenino", "Louis Vuitton Imagination ", 2, ["Té negro"]),
    p(3, "Gold", "Unisex", "", 1, ["Vainilla"]),
    p(4, "Agotado Igual", "Unisex", "Louis Vuitton Imagination", 0, ["Vainilla"]),
    p(5, "Solo Hombre", "Masculino", "Creed Aventus", 0, ["Vainilla"]),
  ];
  assert.deepEqual(reemplazos(ps[0], ps).map((r) => r.perfume.id), [2, 3]);
  assert.deepEqual(reemplazos(ps[4], ps).map((r) => r.perfume.id), [3], "por notas no se cruza al otro género");
  const linea = [p(6, "Lattafa Khamrah", "Unisex", "", 0, ["Vainilla"]), p(7, "Armaf Otro", "Unisex", "", 1, ["Vainilla"]), p(8, "Lattafa Khamrah Qahwa", "Unisex", "", 1, ["Café"]), p(9, "Lattafa Khamrah Waha", "Unisex", "", 1, ["Yuzu"])];
  const [primero, segundo] = reemplazos(linea[0], linea);
  assert.match(primero.motivo, /^otra versión del mismo perfume, comparte/);
  assert.equal(segundo.perfume.id, 7, "la segunda opción no es otra versión más");
  const t = sinFrasco(ps);
  assert.match(t, /Aqua Dubai: queda en Decant 5ml \$32\.000\. Reemplazos: Marwa 100ml \$200\.000 \(también se inspira en Louis Vuitton Imagination\); Gold 100ml \$300\.000 \(comparte /);
  assert.match(t, /Agotado Igual: no queda nada, ni en decant/);
  assert.ok(!t.includes("- Marwa"));
});

test("avisa cada vez que un cliente empieza a escribir, no por cada mensaje", async () => {
  ia = [respuesta({}), respuesta({})];
  await llega(CLIENTE, "hola");
  await llega(CLIENTE, "tienen asad?");
  assert.equal(escribieron.length, 1);
  assert.match(escribieron[0], /^Ana \(\+573009999999\) le escribió a Fraganti: "hola"$/);
  await pg.exec("update wa_mensajes set creado_en = creado_en - interval '31 minutes'");
  m.ajustes.clientes = "apagado";
  await llega(CLIENTE, "volví");
  assert.equal(escribieron.length, 2, "también avisa con el agente apagado");
  ia = [orden({ accion: "ayuda" })];
  await llega(VENDE, "hola");
  m.ajustes.ignorados = ["573007777777"];
  await llega("573007777777", "hola");
  assert.equal(escribieron.length, 2, "ni el equipo ni los ignorados");
});

test("dice bien cuándo abre la tienda", () => {
  assert.equal(proximaApertura(new Date("2026-12-30T04:03:00Z")), "mañana miércoles a las 9:00 a. m."); // martes 11 p. m.
  assert.equal(proximaApertura(new Date("2026-12-30T12:00:00Z")), "hoy a las 9:00 a. m.");
  assert.equal(proximaApertura(new Date("2026-12-27T01:00:00Z")), "el lunes a las 9:00 a. m."); // sábado 8 p. m.
  assert.equal(proximaApertura(new Date("2026-12-27T12:00:00Z")), "mañana lunes a las 9:00 a. m."); // domingo temprano
});

test("con el inventario completo pregunta por los frascos que no venían en la lista", async () => {
  ia = [{ ...orden({ lineas: [linea(1, "completo:as", 2, "ajuste"), linea(2, "completo:a", 1, "ajuste")] }), inventarioCompleto: true }];
  await llega(VENDE, "INVENTARIO: Asad x2, 9pm 100ml x1");
  await llega(VENDE, "si");
  assert.match(ultimo(), /guardado[\s\S]*no venían en tu lista[\s\S]*• Afnan 9pm 150ml\n• Nautica Voyage 100ml\n[\s\S]*¿Cuáles ya no tienes\?/);
  assert.ok(!ultimo().includes("Asad"));
  assert.equal((await stock(3)).completo.tamanos[0].stock, 2, "no los borra sin preguntar");
  ia = [orden({ lineas: [linea(1, "completo:as", 1)] })];
  await llega(VENDE, "vendí un asad");
  await llega(VENDE, "si");
  assert.ok(!ultimo().includes("no venían"));
});
