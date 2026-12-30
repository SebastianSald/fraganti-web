# Agente de WhatsApp

Contesta desde el mismo número de la tienda, sin dejar de usar la app de WhatsApp Business.

- **Al equipo** (`WHATSAPP_EQUIPO`) le registra ventas, llegadas y ajustes, y le responde cuánto queda o cuánto se vendió. Siempre muestra un resumen y espera un "sí" antes de guardar.
  - También añade lo que no existe: un perfume nuevo, otro tamaño de frasco o un decant (5 o 10 ml). Los frascos salen en el Catálogo y los decants en Decants. Si falta el tamaño, la cantidad o el precio, lo pregunta. "deshacer" lo quita. La foto, las notas y el género se ponen en `/admin`. Necesita la migración `20261230000000_agente_whatsapp_nuevos.sql`.
- **A los clientes** les recomienda, les da precios y les toma el pedido. Cuando hay pagos, envíos, descuentos, reclamos, fotos o dudas le avisa al equipo, y sigue atendiendo mientras alguien llega. Viene **apagado**.

Las respuestas automáticas de la app (bienvenida y ausencia) no se tocan.

## Encenderlo

1. **Conectar el número** en [Kapso](https://kapso.com) con la opción *WhatsApp Business App*.
2. **Crear las tablas**: `supabase/migrations/20261222000000_agente_whatsapp.sql` (ya aplicada en Supabase).
3. **Variables en Vercel** (solo Production, marcadas como sensibles). Después de cambiarlas hay que volver a desplegar.

| Variable | Qué es |
| --- | --- |
| `KAPSO_API_KEY` | Llave de API de Kapso |
| `WHATSAPP_NUMERO_ID` | El *phone number ID* que muestra Kapso |
| `WHATSAPP_WEBHOOK_SECRETO` | El secreto del webhook del paso 4 |
| `SUPABASE_SERVICE_ROLE_KEY` | Llave secreta de Supabase (`sb_secret_…`, o la antigua `service_role`). Nunca con el prefijo `VITE_` |
| `WHATSAPP_EQUIPO` | Celulares que registran ventas, separados por comas |
| `WHATSAPP_AVISOS` | Celulares que reciben un aviso cuando un cliente escribe (uno por conversación: se repite tras 30 minutos de silencio) y cuando necesita una persona |
| `WHATSAPP_PRUEBAS` | Opcional. Celulares que prueban el agente de clientes aunque esté apagado |
| `WHATSAPP_IGNORADOS` | Opcional. Celulares a los que nunca contesta (familia, proveedores) |
| `AGENTE_CLIENTES` | `apagado` (por defecto), `siempre` (a cualquier hora, lo que quiere la tienda) o `fuera_de_horario` |
| `WHATSAPP_DATOS_PAGO` | Opcional. Texto con los datos de pago. Sin él, los da una persona |
| `WHATSAPP_PLANTILLA_AVISO` | Opcional. Plantilla aprobada, en español y con una variable, para que los avisos lleguen siempre |
| `AGENTE_MODELO` | Opcional. Modelo que se intenta primero; si falla, siguen los de `api/_lib/agente/ia.ts` |

4. **Webhook en Kapso**, para ese número: `https://fraganti.vercel.app/api/whatsapp/webhook`, tipo Kapso, con los eventos de mensaje recibido y mensaje enviado.

## Para tener en cuenta

- Si alguien contesta un chat desde la app, el agente se calla en ese chat y vuelve una hora después del último mensaje de esa persona.
- Sin `WHATSAPP_PLANTILLA_AVISO`, un aviso solo llega si esa persona le escribió al número en las últimas 24 horas.
- Vender un decant queda en el historial, pero no cambia su disponibilidad. Para agotarlo: "se acabó el decant de…".
- "Deshacer" anula lo último que guardó esa misma persona en las últimas 24 horas.
- Los pedidos de la página no descuentan inventario. Hay que registrarlos por mensaje.
- El plan gratis de AI Gateway solo permite unas pocas respuestas por minuto. Antes de abrirlo a clientes hay que comprar saldo en Vercel › AI Gateway.
- Los mensajes se borran a los 90 días.
- Para apagarlo todo, se pausa el webhook en Kapso.

## Pruebas

`npm run probar:agente` corre el agente con una base de datos en memoria, y con WhatsApp y la IA simulados.
