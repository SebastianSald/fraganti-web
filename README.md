# FRAGANTI — Perfumes Originales y Decants en Colombia

Tienda en **Vite + React + TypeScript + Tailwind**, desplegada en **Vercel**,
con el catálogo, los cupones, las reseñas y los pedidos en **Supabase**.

## ✏️ Cómo editar el catálogo — SIN TOCAR CÓDIGO

Entra a **`tu-sitio.vercel.app/admin`** e inicia sesión. Desde ahí cambias
perfumes (nombre, familia, fotos, notas, tamaños, precios, ofertas y stock),
cupones, reseñas y el estado de los pedidos. Los cambios se ven en la tienda
de inmediato, sin pasar por GitHub.

Consejos para que el catálogo se vea parejo:

- **Fotos verticales 3:4** (ej. 900×1200 px), con el frasco centrado. La
  tienda muestra todas las fotos en ese formato.
- **Precios**: escríbelos como quieras (`195000`, `195.000`, `$195.000`); al
  salir del campo y al guardar quedan como `$195.000`.

Si Supabase no responde, la tienda muestra el catálogo de respaldo de
`public/data/perfumes.json` para no quedar en blanco.

## 🔗 Link propio por perfume

Cada perfume tiene su página: `tu-sitio.vercel.app/perfume/lattafa-yara-elixir-1`
(el número final es el id, así el link sigue sirviendo aunque cambies el
nombre). En el detalle hay un botón **Compartir**. Al pegar ese link en
WhatsApp o Instagram se ve la foto y el nombre del perfume: eso lo arma
`api/perfume-page.ts` en el servidor.

## 💳 Pagos

Hoy: WhatsApp y transferencia/QR (`src/data/pagos.ts`). El pago en línea está
preparado pero **no activo** (falta el NIT para abrir la pasarela). Todo lo que
falta y cómo activarlo está en [`docs/PAGOS.md`](docs/PAGOS.md).

## Correr en local

```bash
cp .env.local.example .env.local   # y llena VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Las funciones de `/api` (link por perfume, cotización) solo corren en Vercel o
con `vercel dev`.

## Desplegar en Vercel

1. En Vercel: **Add New Project** → importa el repositorio. `vercel.json` ya
   trae la configuración (Vite, `dist`, rutas `/perfume/...` y `/admin`).
2. **Variables de entorno** (Settings → Environment Variables):
   - `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (llave pública *anon*).
   - Las de pagos se agregan solo al activarlos (ver `docs/PAGOS.md`).
3. Cada push a GitHub vuelve a desplegar solo.

## Estructura

```
api/                       ← funciones del servidor (Vercel)
  perfume-page.ts            página de cada perfume con vista previa para redes
  cotizar.ts                 total del pedido calculado en el servidor
  pagos/crear.ts, webhook.ts pasarela de pago (preparadas, no activas)
  _lib/servidor.ts           lectura de Supabase desde el servidor
docs/PAGOS.md              ← plan para activar el pago en línea
supabase/migrations/       ← SQL para pagos (NO aplicado todavía)
public/
  data/perfumes.json         catálogo de respaldo
  images/                    fotos
src/
  lib/precio.ts              precios: texto ↔ número (único lugar)
  lib/catalogo.ts            tipos, variantes, ofertas y links de perfumes
  lib/pedido.ts              cálculo del pedido (tienda y servidor)
  data/                      lectura/escritura en Supabase
  context/CartContext.tsx    carrito
  components/
    Landing.tsx              la tienda
    QuickViewModal.tsx       detalle del perfume (con link propio)
    CartDrawer.tsx           carrito y checkout
    AdminPanel.tsx           /admin
```
