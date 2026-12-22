# FRAGANTI — Perfumes Originales y Decants en Colombia

Sitio reconstruido como proyecto **Vite + React + TypeScript** estándar,
100% compatible con Vercel (sin las dependencias de Replit del proyecto
original: sin `PORT`/`BASE_PATH` obligatorios, sin monorepo pnpm, sin
plugins de preview).

## ✏️ Cómo agregar o editar perfumes — SIN TOCAR CÓDIGO

Todo se hace en **`tu-sitio.vercel.app/admin`** (con tu usuario de admin) y
se guarda directo en Supabase: la tienda se actualiza al instante.

### Agregar un perfume nuevo

1. Clic en **"Agregar nuevo perfume"** (arriba de la lista).
2. **Llenar desde fotos de Fragrantica:** en el recuadro de arriba elige,
   arrastra o pega (Ctrl+V) 1 a 4 capturas de la ficha del perfume (donde se
   vean el nombre y la pirámide) y dale a **"Leer y llenar"**. La IA llena
   nombre, género, concentración, la pirámide con NUESTROS nombres de notas
   en español y una frase corta propia. No pisa un nombre ni una frase que ya
   hayas escrito, y tiene **"Deshacer"**. Si la IA no está disponible, sigue
   funcionando "Pegar notas" (paso 4). Usa Vercel AI Gateway, como Habibi
   (modelo cambiable con la variable `LECTOR_MODELO`; menos de USD 0,01 por
   lectura) y solo responde a usuarios admin.
   Lo que no se haya llenado, escríbelo a mano.
3. **Foto:** clic en "Subir foto" y elige la imagen desde el computador o el
   celular. Se achica y se guarda sola en Supabase Storage (ya no hay que
   subir archivos a GitHub).
4. **Notas:** copia la pirámide desde donde la tengas (Fragrantica, la caja,
   la web de la marca), pégala en "Pegar notas" y dale a **"Llenar
   pirámide"**. Entiende español e inglés, por ejemplo
   `Top notes are Bergamot, Lemon; middle notes are Lavender; base notes are Vanilla`.
   Revisa las notas y corrige si hace falta. Al escribir una nota a mano,
   el campo te sugiere los nombres del diccionario.
5. Precios y stock del frasco y/o decants.
6. **"Publicar perfume"**. Hasta ese momento no aparece en la tienda.

Para un perfume parecido a otro, abre el existente y usa **"Usar como base
para uno nuevo"**: copia tamaños, precios y notas (con stock en 0).

### Familias y filtros: salen de las notas

La familia olfativa (Cítrica, Floral, Amaderada, Oriental, Gourmand...) ya
no se elige a mano: se calcula con las notas del perfume, y un perfume puede
tener varias. También se calculan las barras de "Acordes principales" que
ve el cliente. Todo eso vive en `src/data/notas.ts`: cada nota pertenece a un
acorde, y las formas distintas de escribirla ("Jazmin", "jazmín",
"Jasmine") se unifican. Si el admin marca una nota como "No reconozco",
se muestra igual pero no cuenta para la familia: súmala en `NOTAS_BASE`.

### Primera vez: crear el bucket de fotos

En Supabase → SQL Editor, corre `supabase/seguridad.sql` y luego
`supabase/storage-perfumes.sql`. Crea el bucket público `perfumes`, donde
cualquiera puede ver las fotos y solo un admin puede subirlas o borrarlas.

### Respaldo

`public/data/perfumes.json` es solo un respaldo: la tienda lo usa si
Supabase no responde. No hace falta editarlo.

## Cuentas de clientes y puntos

Los clientes crean su cuenta desde el ícono de persona en la tienda (o desde
el cuadro "Newsletter" del pie de página). Cada compra pagada les suma puntos
que usan como descuento en el carrito. Tú los ves en **/admin → Clientes**.

**Para activarlo (una sola vez):**

1. Corre primero `supabase/seguridad.sql` y después `supabase/clientes-puntos.sql`
   en Supabase → SQL Editor.
2. Supabase → Authentication → Sign In / Providers → Email:
   - **Allow new users to sign up**: activado (los clientes no pueden tocar
     nada del admin: eso lo controla la tabla `admins`).
   - **Confirm email**: apágalo mientras no tengas un proveedor de correos
     propio. El correo gratis de Supabase solo le llega a los miembros de tu
     equipo de Supabase, no a los clientes.
3. Revisa el borrador de política de datos en `src/data/politicaDatos.ts`
   (nombre legal, NIT o cédula y correo de contacto).

**Cómo se mueven los puntos:**

- Se ganan cuando pasas un pedido a "Pago confirmado" o "Enviado" (1 punto
  por cada $1.000 pagados, ajustable en /admin → Clientes → Reglas).
- Si lo cancelas, se quitan los ganados y se devuelven los usados.
- Solo cuentan las compras hechas con la sesión abierta. Para compras en la
  tienda física, súmalos a mano desde la ficha del cliente.

**Correos con descuentos:** en /admin → Clientes, el botón **CSV** descarga
solo a quienes aceptaron recibir correos, listo para importar en Brevo.

## 🔗 Link propio por perfume

Cada perfume tiene su página: `tu-sitio.vercel.app/perfume/lattafa-yara-elixir-1`
(el número final es el id, así el link sigue sirviendo aunque cambies el
nombre). En el detalle hay un botón **Compartir**. Al pegar ese link en
WhatsApp o Instagram se ve la foto y el nombre del perfume: eso lo arma
`api/perfume-page.ts` en el servidor.

Para que el catálogo se vea parejo, sube fotos **verticales** con el frasco
centrado. Los precios puedes escribirlos como quieras (`195000`, `195.000`):
al guardar quedan como `$195.000`.

## 💳 Pagos en línea

Hoy: WhatsApp y transferencia/QR (`src/data/pagos.ts`). El pago en línea está
preparado pero **no activo** (falta el NIT para abrir la pasarela). Qué falta
y cómo activarlo: [`docs/PAGOS.md`](docs/PAGOS.md).

## Correr en local

```bash
npm install
npm run dev
```

## Desplegar en Vercel vía GitHub

1. Sube esta carpeta completa a un repositorio de GitHub.
2. En Vercel: **Add New Project** → importa el repositorio.
3. Vercel detecta automáticamente que es un proyecto Vite (el archivo
   `vercel.json` incluido lo deja explícito de todas formas):
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Variables de entorno: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`
   (las de pagos solo al activarlos, ver `docs/PAGOS.md`).
5. Cada push a GitHub vuelve a desplegar solo.

## Estructura

```
api/                       ← funciones del servidor (Vercel)
  perfume-page.ts            página de cada perfume con vista previa para redes
  pagos/crear.ts, webhook.ts pasarela de pago (preparadas, no activas)
  whatsapp/webhook.ts        agente de WhatsApp (preparado, no activo)
  _lib/agente/               ventas del equipo y conversación con clientes
  _lib/servidor.ts           lectura del catálogo desde el servidor
docs/PAGOS.md              ← plan para activar el pago en línea
docs/AGENTE-WHATSAPP.md    ← cómo encender el agente de WhatsApp
pruebas/                   ← pruebas del agente (npm run probar:agente)
supabase/                  ← SQL (migrations/: la de pagos NO está aplicada todavía)
public/
  data/perfumes.json         catálogo de respaldo
  images/                    fotos
src/
  lib/precio.ts              precios: texto ↔ número (único lugar)
  lib/catalogo.ts            tipos, variantes, ofertas y links de perfumes
  data/                      lectura/escritura en Supabase, notas olfativas
  context/                   carrito y cuenta del cliente
  components/
    Landing.tsx              la tienda
    QuickViewModal.tsx       detalle del perfume (con link propio)
    CartDrawer.tsx           carrito y checkout
    AdminPanel.tsx           /admin
```
