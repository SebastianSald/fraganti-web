# Pagos en línea — qué está listo y qué falta

Hoy la tienda cobra por **WhatsApp** o **transferencia/QR** (Nequi, Bre-B). El
pago con tarjeta, PSE o Nequi dentro de la página **todavía no está activo**,
porque la pasarela exige el NIT del negocio. Este documento deja el camino
listo para activarlo sin rehacer nada.

## La regla de seguridad

> El navegador del cliente solo dice **qué** quiere comprar. El **precio** y
> el **total** los calcula siempre el servidor con el catálogo real, y el
> pedido se marca como pagado **solo** cuando la pasarela lo confirma al
> servidor (webhook), nunca porque el cliente llegó a una página de "gracias".

## Lo que ya está hecho

| Pieza | Dónde | Estado |
|---|---|---|
| Total calculado en el servidor (precios, ofertas de temporada, cupón, puntos) | función `crear_pedido` en Supabase (`supabase/temporada.sql`) | ✅ en uso |
| Precios como números en un solo lugar | `src/lib/precio.ts` | ✅ en uso |
| Lógica del catálogo sin dependencias del navegador (la usan la tienda y `/api`) | `src/lib/catalogo.ts` | ✅ en uso |
| El carrito guardado se pone al día con precios y stock reales al abrir la tienda | `src/context/CartContext.tsx` | ✅ en uso |
| Crear el cobro | `api/pagos/crear.ts` → `POST /api/pagos/crear` | ⏸ responde "no activo" |
| Recibir la confirmación | `api/pagos/webhook.ts` → `POST /api/pagos/webhook` | ⏸ responde "no activo" |
| Columnas de pago + confirmar y descontar stock en una sola operación | `supabase/migrations/20261214000000_preparar_pagos.sql` | ⏸ **no aplicada** |

## Cuando tengas el NIT: pasos para activarlo

1. **Elegir pasarela.** Para Colombia, las más comunes son Wompi (Bancolombia),
   Mercado Pago y ePayco. Todas aceptan tarjeta, PSE y Nequi. Compara
   comisiones y tiempos de desembolso con tus datos reales.
2. **Abrir la cuenta** con el NIT y pedir las llaves de **pruebas** (sandbox).
3. **Guardar el id del producto en cada pedido:** en `crear_pedido`
   (`supabase/temporada.sql`) agregar `'perfumeId', v_perfume.id` y
   `'formato', v_formato` al `jsonb_build_object` de cada línea, y volver a
   correrla. Así se sabe qué stock descontar al confirmar el pago.
4. **Correr la migración** `supabase/migrations/20261214000000_preparar_pagos.sql`
   en Supabase → SQL Editor. No borra nada; solo agrega columnas, índices y la
   función `confirmar_pago_pedido`. (Si falla por "referencias repetidas",
   revisa esos pedidos antes.)
5. **Variables de entorno en Vercel** (Settings → Environment Variables).
   Ninguna empieza con `VITE_`, para que nunca lleguen al navegador:
   - `PASARELA_PAGO`: nombre de la pasarela, ej. `wompi`. Mientras no exista,
     las rutas de pago responden "no activo".
   - `PASARELA_LLAVE_PRIVADA`: llave privada de la pasarela.
   - `PASARELA_SECRETO_EVENTOS`: secreto para verificar los webhooks.
   - `SUPABASE_SERVICE_ROLE_KEY`: llave de servicio de Supabase (solo
     servidor; permite marcar pedidos como pagados y descontar stock).
6. **Completar `api/pagos/crear.ts`** (los pasos están escritos en el archivo):
   registrar el pedido con `crear_pedido`, pedir a la pasarela el link de pago
   por el total que devolvió y entregar solo la URL.
7. **Completar `api/pagos/webhook.ts`**: verificar la firma, comprobar monto y
   referencia, y llamar `confirmar_pago_pedido` (es idempotente: si la
   pasarela reenvía el evento, no descuenta el stock dos veces).
8. **Botón "Pagar en línea" en el carrito** (`CartDrawer.tsx`): llamar a
   `/api/pagos/crear` y redirigir a la URL que devuelve.
9. **Probar en sandbox** con las tarjetas de prueba de la pasarela: pago
   aprobado, rechazado, y el mismo webhook enviado dos veces.
10. Cambiar a llaves de **producción**.

## Notas

- Los precios se siguen guardando como texto (`"$195.000"`) en Supabase para
  no tocar la base ni `crear_pedido`. El admin ahora los deja siempre en ese
  formato al guardar, y el código los convierte a número con `parsePrecioCOP`
  de `src/lib/precio.ts`.
