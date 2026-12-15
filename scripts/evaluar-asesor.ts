// ============================================================================
// Evaluación medible del asesor olfativo.
//
//   npm run evaluar:asesor
//
// Corre conversaciones de clientes típicos contra una copia del catálogo
// (scripts/datos/catalogo-prueba.json) y revisa que las recomendaciones
// cumplan lo que el cliente pidió. Imprime la tasa de acierto, la afinidad
// promedio (similitud del coseno con lo pedido) y la diversidad del top 3.
// Úsalo cada vez que cambies el diccionario o los pesos del modelo.
//
// Para usar el catálogo en vivo, exporta de nuevo el JSON desde Supabase.
// ============================================================================

import { readFileSync } from "node:fs";
import { filaASupaPerfume, type Perfume } from "../src/lib/catalogo";
import { acordesDePerfume, claveNota, type AcordeId } from "../src/data/notas";
import {
  perfilVacio, responderAsesor, similitudEntrePerfumes, registrarClic,
  type PerfilAsesor, type RespuestaAsesor,
} from "../src/lib/asesor";

const filas = JSON.parse(readFileSync(new URL("./datos/catalogo-prueba.json", import.meta.url), "utf8"));
const catalogo: Perfume[] = filas.map(filaASupaPerfume);

const prop = (p: Perfume, ids: AcordeId[]) =>
  acordesDePerfume(p.notas).filter((a) => ids.includes(a.acorde.id)).reduce((s, a) => s + a.proporcion, 0);
const tieneNota = (p: Perfume, n: string) =>
  [...p.notas.salida, ...p.notas.corazon, ...p.notas.fondo].some((x) => claveNota(x).includes(n));

interface Caso {
  nombre: string;
  mensajes: string[];
  /** Revisa la ÚLTIMA respuesta. Devuelve "" si pasa o el motivo del fallo. */
  revisar: (r: RespuestaAsesor, anteriores: RespuestaAsesor[]) => string;
  /** Simula que el cliente abre este perfume antes del último mensaje. */
  clic?: number;
}

const top = (r: RespuestaAsesor) => r.recomendaciones.map((x) => x.perfume);
const nombres = (r: RespuestaAsesor) => top(r).map((p) => `${p.name} (${p.genero})`).join(", ");
const exigir = (cond: boolean, msg: string) => (cond ? "" : msg);

const CASOS: Caso[] = [
  {
    nombre: "\"Para la noche, de hombre\" no es un regalo",
    mensajes: ["algo dulce para la noche, de hombre"],
    revisar: (r) => exigir(!r.perfil.regalo && r.perfil.genero === "Masculino" && top(r).every((p) => p.genero !== "Femenino"), "es para él mismo, masculino"),
  },
  {
    nombre: "\"Para mi novia\" sí es un regalo",
    mensajes: ["algo floral para mi novia"],
    revisar: (r) => exigir(r.perfil.regalo && r.perfil.genero === "Femenino", "regalo femenino"),
  },
  {
    nombre: "Pide uno femenino famoso y luego dice que es de hombre",
    mensajes: ["algo como yara", "de hombre"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Femenino") && /femenino/.test(r.texto), "nada femenino (ni Yara) y explicar por qué"),
  },
  {
    nombre: "Cambia a hombre a mitad de conversación",
    mensajes: ["algo dulce", "de hombre", "otra opción"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Femenino"), "tras decir hombre, nada femenino"),
  },
  {
    nombre: "Pide uno masculino famoso para mujer",
    mensajes: ["algo como sauvage", "es para mujer"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Masculino"), "nada masculino"),
  },
  {
    nombre: "Dulce para la novia",
    mensajes: ["algo dulce para regalarle a mi novia"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Masculino") && prop(top(r)[0], ["gourmand"]) >= 0.15, "debería ser femenino/unisex y dulce"),
  },
  {
    nombre: "Papá, oficina elegante",
    mensajes: ["regalo para mi papá, algo elegante para la oficina"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Femenino"), "no debería salir nada femenino"),
  },
  {
    nombre: "Fresco y nada dulce",
    mensajes: ["quiero algo fresco para el día, nada dulce"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => prop(p, ["gourmand"]) < 0.2) && prop(top(r)[0], ["citrico", "acuatico", "verde", "aromatico"]) >= 0.3, "fresco y sin dulce"),
  },
  {
    nombre: "Referencia en catálogo: Sauvage",
    mensajes: ["busco algo como sauvage"],
    revisar: (r) => exigir(/sauvage/i.test(top(r)[0]?.inspiradoEn || ""), "el primero debería ser el inspirado en Sauvage"),
  },
  {
    nombre: "Referencia con error: aventus",
    mensajes: ["algo parecido al aventus de creed"],
    revisar: (r) => exigir(/aventus/i.test(top(r)[0]?.inspiradoEn || ""), "el primero debería estar inspirado en Aventus"),
  },
  {
    nombre: "Nota con error de ortografía",
    mensajes: ["me encanta la vainiya"],
    revisar: (r) => exigir(top(r).length > 0 && tieneNota(top(r)[0], "vainilla"), "debería llevar vainilla"),
  },
  {
    nombre: "No floral, sí amaderado",
    mensajes: ["no me gustan los florales, prefiero algo amaderado"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => prop(p, ["floral"]) < 0.25) && prop(top(r)[0], ["amaderado"]) >= 0.15, "amaderado sin floral fuerte"),
  },
  {
    nombre: "Presupuesto 150 mil",
    mensajes: ["tengo hasta 150 mil", "algo fresco"],
    revisar: (r) => {
      return exigir(r.recomendaciones.length > 0 && r.recomendaciones[0].precio <= 150000, `el primero debería costar ≤ $150.000 (${r.recomendaciones[0]?.precio})`);
    },
  },
  {
    nombre: "Quiere decant",
    mensajes: ["quiero probar un decant de algo fresco"],
    revisar: (r) => exigir(r.recomendaciones.some((x) => x.motivo.includes("decant")), "debería sugerir uno con decant"),
  },
  {
    nombre: "Playa, mujer",
    mensajes: ["soy mujer y me voy para la playa"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Masculino") && prop(top(r)[0], ["citrico", "acuatico", "frutal", "verde"]) >= 0.25, "femenino/unisex y fresco"),
  },
  {
    nombre: "Nombre exacto: Khamrah",
    mensajes: ["tienen khamrah?"],
    revisar: (r) => exigir(/khamrah/i.test(top(r)[0]?.name || ""), "debería mostrar Khamrah primero"),
  },
  {
    nombre: "Cuero y tabaco para la noche",
    mensajes: ["algo con cuero y tabaco para la noche"],
    revisar: (r) => exigir(top(r).length > 0 && (prop(top(r)[0], ["cuero"]) > 0 || tieneNota(top(r)[0], "tabaco") || tieneNota(top(r)[0], "cuero")), "debería tener cuero o tabaco"),
  },
  {
    nombre: "Que dure para rumbear",
    mensajes: ["algo que dure mucho para rumbear, soy hombre"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Femenino") && prop(top(r)[0], ["ambar", "gourmand", "especiado", "cuero", "amaderado"]) >= 0.4, "intenso y masculino/unisex"),
  },
  {
    nombre: "Referencia que no tenemos",
    mensajes: ["quiero algo como baccarat rouge"],
    revisar: (r) => exigir(r.texto.includes("No tenemos") && top(r).length > 0, "debería decir que no lo tiene y sugerir parecidos"),
  },
  {
    nombre: "Sin canela",
    mensajes: ["algo especiado pero sin canela"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => !tieneNota(p, "canela")), "ninguno debería tener canela"),
  },
  {
    nombre: "Sin pistas: pregunta primero",
    mensajes: ["hola, quiero un perfume"],
    revisar: (r) => exigir(r.recomendaciones.length === 0 && r.texto.includes("?"), "debería preguntar antes de recomendar"),
  },
  {
    nombre: "Conversación en pasos",
    mensajes: ["es un regalo", "para mi hermana", "le gustan las cosas dulces y frutales"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Masculino") && prop(top(r)[0], ["gourmand", "frutal"]) >= 0.3, "femenino/unisex dulce-frutal"),
  },
  {
    nombre: "Otra opción no repite",
    mensajes: ["algo amaderado para hombre", "otra opción"],
    revisar: (r, prev) => {
      const antes = new Set(top(prev[0]).map((p) => p.id));
      return exigir(top(r).length > 0 && top(r).every((p) => !antes.has(p.id)), "no debería repetir");
    },
  },
  {
    nombre: "Más económico baja el precio",
    mensajes: ["algo amaderado para hombre", "más económico"],
    revisar: (r, prev) => {
      const minAntes = Math.min(...prev[0].recomendaciones.map((x) => x.precio));
      // Si ya se mostró lo más barato del catálogo, lo correcto es decirlo con honestidad.
      const honesto = r.texto.includes("No encontré perfumes con stock por debajo");
      return exigir(r.recomendaciones.length > 0 && (r.recomendaciones[0].precio < minAntes || honesto), `debería costar menos de ${minAntes} o avisar que no hay nada más barato`);
    },
  },
  {
    nombre: "Clic refuerza el perfil (Rocchio)",
    mensajes: ["algo fresco", "otra opción"],
    clic: 12,
    revisar: (r) => exigir(top(r).length > 0 && prop(top(r)[0], ["acuatico", "citrico"]) >= 0.25, "tras abrir uno marino, debería seguir por lo fresco/marino"),
  },
  {
    nombre: "Frío de Bogotá",
    mensajes: ["algo para el frío de bogotá"],
    revisar: (r) => exigir(top(r).length > 0 && prop(top(r)[0], ["ambar", "especiado", "gourmand", "amaderado"]) >= 0.4, "cálido para el frío"),
  },
  {
    nombre: "Mamá que ama las rosas",
    mensajes: ["para mi mamá, le encantan las rosas"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Masculino") && top(r).some((p) => tieneNota(p, "rosa") || prop(p, ["floral"]) >= 0.25), "femenino/unisex y floral"),
  },
  {
    nombre: "Referencia famosa que no tenemos: one million",
    mensajes: ["algo tipo one million"],
    revisar: (r) => exigir(top(r).length > 0 && prop(top(r)[0], ["especiado", "cuero", "gourmand", "ambar"]) >= 0.3, "especiado/dulce como One Million"),
  },
  {
    nombre: "Le marea lo dulce, quiere limpio",
    mensajes: ["me marea lo dulce, busco algo limpio tipo jabón"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => prop(p, ["gourmand"]) < 0.2), "sin dulce"),
  },
  {
    nombre: "Novio, cita, 200 mil",
    mensajes: ["regalo para mi novio, unos 200 mil, que huela rico en una cita"],
    revisar: (r) => exigir(top(r).length > 0 && top(r).every((p) => p.genero !== "Femenino") && r.recomendaciones[0].precio <= 200000, "masculino/unisex y ≤ $200.000"),
  },
];

let aprobados = 0;
let sumaAfinidad = 0, nAfinidad = 0, sumaParecido = 0, nParecido = 0;
for (const caso of CASOS) {
  let perfil: PerfilAsesor = perfilVacio();
  const respuestas: RespuestaAsesor[] = [];
  caso.mensajes.forEach((m, i) => {
    if (caso.clic && i === caso.mensajes.length - 1) perfil = registrarClic(perfil, caso.clic);
    const r = responderAsesor(m, perfil, catalogo);
    perfil = r.perfil;
    respuestas.push(r);
  });
  const ultima = respuestas[respuestas.length - 1];
  const fallo = caso.revisar(ultima, respuestas);
  if (!fallo) aprobados++;
  for (const x of ultima.recomendaciones) { sumaAfinidad += x.afinidad; nAfinidad++; }
  const t = top(ultima);
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) { sumaParecido += similitudEntrePerfumes(t[i], t[j], catalogo); nParecido++; }
  console.log(`${fallo ? "✗" : "✓"} ${caso.nombre}${fallo ? ` — ${fallo}` : ""}`);
  if (fallo || process.argv.includes("--detalle")) {
    console.log(`    respuesta: ${ultima.texto.replace(/\n/g, " / ")}`);
    console.log(`    top: ${nombres(ultima)}`);
  }
}

console.log("\n──────────────");
console.log(`Acierto: ${aprobados}/${CASOS.length} (${Math.round((aprobados / CASOS.length) * 100)}%)`);
console.log(`Afinidad promedio de lo recomendado (coseno 0–1): ${(sumaAfinidad / Math.max(1, nAfinidad)).toFixed(2)}`);
console.log(`Parecido promedio dentro del top 3 (más bajo = más variado): ${(sumaParecido / Math.max(1, nParecido)).toFixed(2)}`);
if (aprobados < CASOS.length) process.exitCode = 1;
