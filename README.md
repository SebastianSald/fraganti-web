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
2. Escribe nombre, género y concentración.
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
4. Deploy. No se requiere ninguna variable de entorno.
5. A partir de ahí, cada vez que actualices `perfumes.json` (paso anterior)
   y hagas commit en GitHub, Vercel vuelve a desplegar solo.

## Estructura

```
public/
  admin/editor.html      ← EDITOR VISUAL — abre esto para cambiar el catálogo
  data/perfumes.json     ← el catálogo en sí (lo edita el editor visual)
  images/                ← fotos de perfumes y secciones
src/
  data/perfumes.ts        ← tipos + carga del JSON (no hace falta tocarlo)
  components/
    Landing.tsx            ← la página completa (idéntica visualmente al original)
    QuickViewModal.tsx      ← modal de pirámide olfativa
  App.tsx
  main.tsx
  index.css
```
