-- ============================================================================
-- AGENTE DE WHATSAPP — aplicada el 21 de diciembre de 2026. Ver docs/AGENTE-WHATSAPP.md.
--
-- Solo AGREGA tablas y funciones: no cambia ni borra nada de lo que existe.
-- Todo es exclusivo del servidor (service_role): ni la tienda ni el navegador
-- pueden leer estas tablas ni llamar estas funciones.
-- ============================================================================

-- 1) Historial de inventario: ventas del local, llegadas y ajustes.
create table if not exists public.movimientos_inventario (
  id bigint generated always as identity primary key,
  lote uuid not null,                       -- un mensaje confirmado = un lote
  tipo text not null check (tipo in ('venta', 'entrada', 'ajuste')),
  perfume_id bigint references public.perfumes(id) on delete set null,
  formato text not null,                    -- 'completo:<id>', 'decant5' o 'decant10'
  nombre text not null,                     -- copia, por si el perfume se borra
  cantidad int not null check (cantidad >= 0),
  precio_unitario int not null default 0,
  medio_pago text not null default '',
  cambio_stock int not null,                -- lo que de verdad se sumó o restó
  registrado_por text not null,
  anulado_en timestamptz,
  creado_en timestamptz not null default now()
);
create index if not exists movimientos_inventario_lote on public.movimientos_inventario (lote);
create index if not exists movimientos_inventario_fecha on public.movimientos_inventario (creado_en);

-- 2) Estado de cada chat.
create table if not exists public.wa_chats (
  contacto text primary key,                -- celular (o id de WhatsApp si lo oculta)
  nombre text not null default '',
  persona_hasta timestamptz,                -- hasta esta hora atiende una persona
  avisado_en timestamptz,                   -- último aviso al equipo por este chat
  ignorar boolean not null default false,   -- contactos personales
  propuesta jsonb,                          -- movimiento del equipo sin confirmar
  actualizado_en timestamptz not null default now()
);

-- 3) Mensajes: contexto de la conversación y freno a los avisos repetidos de Meta.
create table if not exists public.wa_mensajes (
  id text primary key,
  contacto text not null,
  autor text not null check (autor in ('contacto', 'agente', 'persona')),
  texto text not null,
  creado_en timestamptz not null default now(),
  orden bigint generated always as identity
);
create index if not exists wa_mensajes_contacto on public.wa_mensajes (contacto, orden desc);
create index if not exists wa_mensajes_fecha on public.wa_mensajes (creado_en);

alter table public.movimientos_inventario enable row level security;
alter table public.wa_chats enable row level security;
alter table public.wa_mensajes enable row level security;
revoke all on public.movimientos_inventario, public.wa_chats, public.wa_mensajes from public, anon, authenticated;
grant select, insert, update, delete on public.movimientos_inventario, public.wa_chats, public.wa_mensajes to service_role;

-- 4) Cambia el stock de un formato y devuelve cuánto cambió de verdad.
--    Entiende los dos formatos guardados: {tamanos: [...]} y el antiguo de un solo frasco.
create or replace function public.inv_mover(p_perfume bigint, p_formato text, p_delta int, p_fijar int default null)
returns int
language plpgsql
set search_path = ''
as $$
declare
  v_f jsonb;
  v_ruta text[];
  v_idx int;
  v_antes int;
  v_despues int;
begin
  select formatos into v_f from public.perfumes where id = p_perfume for update;
  if v_f is null then
    raise exception 'El perfume % ya no existe', p_perfume;
  end if;

  if p_formato in ('decant5', 'decant10') then
    v_ruta := array[p_formato];
  elsif p_formato = 'completo:unico' and not (v_f->'completo' ? 'tamanos') then
    v_ruta := array['completo'];
  elsif p_formato like 'completo:%' then
    -- Un tamaño guardado sin id se llama t0, t1... igual que en src/lib/catalogo.ts.
    select (t.ord - 1)::int into v_idx
      from jsonb_array_elements(v_f->'completo'->'tamanos') with ordinality as t(val, ord)
     where coalesce(nullif(t.val->>'id', ''), 't' || (t.ord - 1)) = substr(p_formato, 10)
     limit 1;
    if v_idx is not null then
      v_ruta := array['completo', 'tamanos', v_idx::text];
    end if;
  end if;
  if v_ruta is null or v_f #> v_ruta is null then
    raise exception 'El tamaño % ya no existe', p_formato;
  end if;

  v_antes := greatest(0, coalesce(floor((v_f #>> (v_ruta || 'stock'::text))::numeric)::int, 0));
  v_despues := greatest(0, coalesce(p_fijar, v_antes + p_delta));
  update public.perfumes
     set formatos = jsonb_set(v_f, v_ruta || 'stock'::text, to_jsonb(v_despues))
   where id = p_perfume;
  return v_despues - v_antes;
end;
$$;

-- 5) Guarda un lote completo o nada. Repetir el mismo lote no lo aplica dos veces.
--    p_lineas: [{tipo, perfumeId, formato, nombre, cantidad, precio}]
--    La venta de un decant queda registrada pero no baja el stock: ahí el stock
--    solo dice si hay o no hay (se marca agotado con un ajuste a 0).
create or replace function public.inv_registrar(p_lote uuid, p_por text, p_medio text, p_lineas jsonb)
returns text
language plpgsql
set search_path = ''
as $$
declare
  l jsonb;
  v_tipo text;
  v_cant int;
  v_cambio int;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_lote::text, 0));
  if exists (select 1 from public.movimientos_inventario where lote = p_lote) then
    return 'repetido';
  end if;
  if jsonb_typeof(p_lineas) <> 'array' or jsonb_array_length(p_lineas) = 0 then
    raise exception 'Sin líneas';
  end if;

  for l in select * from jsonb_array_elements(p_lineas) loop
    v_tipo := l->>'tipo';
    v_cant := (l->>'cantidad')::int;
    if v_cant is null or v_cant < 0 or v_cant > 500 or (v_cant = 0 and v_tipo <> 'ajuste') then
      raise exception 'Cantidad inválida';
    end if;
    v_cambio := case
      when v_tipo = 'venta' and l->>'formato' in ('decant5', 'decant10') then 0
      when v_tipo = 'venta' then public.inv_mover((l->>'perfumeId')::bigint, l->>'formato', -v_cant)
      when v_tipo = 'entrada' then public.inv_mover((l->>'perfumeId')::bigint, l->>'formato', v_cant)
      when v_tipo = 'ajuste' then public.inv_mover((l->>'perfumeId')::bigint, l->>'formato', 0, v_cant)
    end;
    insert into public.movimientos_inventario
      (lote, tipo, perfume_id, formato, nombre, cantidad, precio_unitario, medio_pago, cambio_stock, registrado_por)
    values
      (p_lote, v_tipo, (l->>'perfumeId')::bigint, l->>'formato', l->>'nombre', v_cant,
       coalesce((l->>'precio')::int, 0), coalesce(p_medio, ''), v_cambio, p_por);
  end loop;
  return 'ok';
end;
$$;

-- 6) Deshace el último lote vigente de esa persona (de las últimas 24 horas).
create or replace function public.inv_deshacer(p_por text)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_lote uuid;
  m record;
  v_res jsonb := '[]'::jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended('deshacer:' || p_por, 0));
  select lote into v_lote from public.movimientos_inventario
   where registrado_por = p_por and anulado_en is null and creado_en > now() - interval '24 hours'
   order by id desc limit 1;
  if v_lote is null then
    return v_res;
  end if;
  for m in select * from public.movimientos_inventario where lote = v_lote order by id desc loop
    if m.cambio_stock <> 0 and m.perfume_id is not null then
      perform public.inv_mover(m.perfume_id, m.formato, -m.cambio_stock);
    end if;
    v_res := v_res || jsonb_build_object('tipo', m.tipo, 'nombre', m.nombre, 'cantidad', m.cantidad);
  end loop;
  update public.movimientos_inventario set anulado_en = now() where lote = v_lote;
  return v_res;
end;
$$;

-- 7) Guarda un mensaje. Devuelve false si ya estaba (Meta reenvía los avisos).
--    De paso borra las conversaciones de hace más de 90 días.
create or replace function public.wa_guardar_mensaje(p_id text, p_contacto text, p_autor text, p_texto text, p_nombre text default '')
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_nuevo int;
begin
  delete from public.wa_mensajes where creado_en < now() - interval '90 days';
  insert into public.wa_chats (contacto, nombre) values (p_contacto, coalesce(p_nombre, ''))
  on conflict (contacto) do update
    set nombre = coalesce(nullif(excluded.nombre, ''), public.wa_chats.nombre), actualizado_en = now();
  insert into public.wa_mensajes (id, contacto, autor, texto) values (p_id, p_contacto, p_autor, p_texto)
  on conflict (id) do nothing;
  get diagnostics v_nuevo = row_count;
  return v_nuevo > 0;
end;
$$;

revoke all on function public.inv_mover(bigint, text, int, int) from public, anon, authenticated;
revoke all on function public.inv_registrar(uuid, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.inv_deshacer(text) from public, anon, authenticated;
revoke all on function public.wa_guardar_mensaje(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.inv_mover(bigint, text, int, int) to service_role;
grant execute on function public.inv_registrar(uuid, text, text, jsonb) to service_role;
grant execute on function public.inv_deshacer(text) to service_role;
grant execute on function public.wa_guardar_mensaje(text, text, text, text, text) to service_role;
