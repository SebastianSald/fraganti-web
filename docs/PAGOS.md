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

## Lo que ya está hecho (en este repositorio)

| Pieza | Archivo | Estado |
|---|---|---|
| Precios como números en un solo lugar | `src/lib/precio.ts` | ✅ en uso |
| Lógica del catálogo sin dependencias del navegador | `src/lib/catalogo.ts` | ✅ en uso |
| Cálculo del pedido (precios, stock, cupón) | `src/lib/pedido.ts` | ✅ en uso |
| Cotización en el servidor | `api/cotizar.ts` → `POST /api/cotizar` | ✅ funciona ya |
| Crear el cobro | `api/pagos/crear.ts` → `POST /api/pagos/crear` | ⏸ responde "no activo" |
| Recibir la confirmación | `api/pagos/webhook.ts` → `POST /api/pagos/webhook` | ⏸ responde "no activo" |
| Columnas de pago + confirmar y descontar stock en una sola operación | `supabase/migrations/20261214000000_preparar_pagos.sql` | ⏸ **no aplicada** |
| Los pedidos guardan `perfumeId` y `formato` de cada producto | `src/components/CartDrawer.tsx` | ✅ en uso |
| El carrito guardado se actualiza con precios y stock reales al abrir la tienda | `src/context/CartContext.tsx` | ✅ en uso |

Probar la cotización (desde cualquier terminal, con tu dominio):

```bash
curl -X POST https://TU-DOMINIO/api/cotizar \
  -H "Content-Type: application/json" \
  -d '{"items":[{"perfumeId":1,"formato":"decant5","cantidad":2}],"cupon":""}'
```

## Cuando tengas el NIT: pasos para activarlo

1. **Elegir pasarela.** Para Colombia, las más comunes son Wompi (Bancolombia),
   Mercado Pago y ePayco. Todas aceptan tarjeta, PSE y Nequi. Compara
   comisiones y tiempos de desembolso con tus datos reales.
2. **Abrir la cuenta** con el NIT y pedir las llaves de **pruebas** (sandbox).
3. **Correr la migración** `supabase/migrations/20261214000000_preparar_pagos.sql`
   en Supabase → SQL Editor. No borra nada; solo agrega columnas, índices y la
   función `confirmar_pago_pedido`. (Si falla por "referencias repetidas",
   revisa esos pedidos antes.)
4. **Variables de entorno en Vercel** (Settings → Environment Variables).
   Ninguna empieza con `VITE_`, para que nunca lleguen al navegador:
   - `PASARELA_PAGO` — nombre de la pasarela, ej. `wompi`. Mientras no exista,
     las rutas de pago responden "no activo".
   - `PASARELA_LLAVE_PRIVADA` — llave privada de la pasarela.
   - `PASARELA_SECRETO_EVENTOS` — secreto para verificar los webhooks.
   - `SUPABASE_SERVICE_ROLE_KEY` — llave de servicio de Supabase (solo
     servidor; permite marcar pedidos como pagados y descontar stock).
5. **Completar `api/pagos/crear.ts`** (los pasos están escritos en el archivo):
   recalcular con `calcularPedido`, guardar el pedido "pendiente" con
   referencia única, pedir a la pasarela el link de pago por ese total y
   devolver solo la URL.
6. **Completar `api/pagos/webhook.ts`**: verificar la firma, comprobar monto y
   referencia, y llamar `confirmar_pago_pedido` (que es idempotente: si la
   pasarela reenvía el evento, no descuenta el stock dos veces).
7. **Botón "Pagar en línea" en el carrito** (`CartDrawer.tsx`): llamar a
   `/api/pagos/crear` con `items` (solo `perfumeId`, `formato`, `cantidad`) y
   `cupon`, y redirigir a la URL que devuelve.
8. **Probar en sandbox** con las tarjetas de prueba de la pasarela: pago
   aprobado, rechazado, y el mismo webhook enviado dos veces.
9. Cambiar a llaves de **producción**.

## Notas

- Los precios se siguen guardando como texto (`"$195.000"`) en Supabase para
  no tocar la base de datos ni el admin. El admin ahora los deja siempre en
  ese mismo formato al guardar, y todo el código los convierte a número con
  `parsePrecioCOP` de `src/lib/precio.ts`.
- Si algún día se migra la columna a número, solo cambia `src/lib/precio.ts`
  y el mapeo de filas en `src/lib/catalogo.ts`.
