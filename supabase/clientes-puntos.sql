-- ============================================================================
-- FRAGANTI — Cuentas de clientes y programa de puntos ("huellas")
--
-- CÓMO USARLO (una sola vez, DESPUÉS de supabase/seguridad.sql):
--   Supabase → SQL Editor → New query → pega TODO este archivo → Run.
--   Se puede correr varias veces sin problema.
--
-- QUÉ HACE:
--   * Tabla `clientes`: el perfil de cada cliente que se registra en la tienda
--     (nombre, celular, ciudad, cumpleaños y si aceptó recibir correos).
--   * Tabla `movimientos_puntos`: cada punto ganado o usado queda anotado con
--     su motivo. El saldo es la suma. Nadie escribe aquí desde el navegador:
--     solo las funciones de este archivo.
--   * Los puntos se GANAN solos cuando tú, en /admin, pasas un pedido a
--     "Pago confirmado" o "Enviado". Si lo cancelas, se descuentan otra vez y
--     al cliente se le devuelven los puntos que había usado en ese pedido.
--   * Los puntos se USAN en el carrito: crear_pedido calcula el descuento aquí
--     en el servidor, con el saldo real del cliente.
--   * Un cliente NO es administrador: todas las reglas de seguridad.sql siguen
--     pidiendo es_admin(). Un cliente solo puede ver y editar SU perfil y ver
--     SUS puntos.
--
-- LEY 1581 DE 2012 (datos personales en Colombia):
--   * Se guarda cuándo el cliente aceptó la política de datos y, aparte,
--     cuándo aceptó (o retiró) el permiso para correos con ofertas, en
--     `historial_consentimiento`. Ese historial es tu prueba de autorización.
--   * El cliente puede retirar el permiso de correos y borrar su cuenta él
--     mismo desde la tienda (función eliminar_mi_cuenta).
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Ajustes del programa (una sola fila, la editas desde /admin → Clientes)
-- ----------------------------------------------------------------------------
create table if not exists public.ajustes_puntos (
  id                    int primary key default 1 check (id = 1),
  pesos_por_punto       int not null default 1000 check (pesos_por_punto between 100 and 1000000),
  valor_punto           int not null default 50   check (valor_punto between 1 and 100000),
  minimo_canje          int not null default 100  check (minimo_canje >= 1),
  max_porcentaje_canje  int not null default 50   check (max_porcentaje_canje between 1 and 100),
  puntos_bienvenida     int not null default 0    check (puntos_bienvenida between 0 and 100000)
);
insert into public.ajustes_puntos (id) values (1) on conflict do nothing;

alter table public.ajustes_puntos enable row level security;
drop policy if exists "Lectura publica" on public.ajustes_puntos;
drop policy if exists "Solo admin edita" on public.ajustes_puntos;
create policy "Lectura publica" on public.ajustes_puntos
  for select to anon, authenticated using (true);
create policy "Solo admin edita" on public.ajustes_puntos
  for update to authenticated using (public.es_admin()) with check (public.es_admin());
revoke all on table public.ajustes_puntos from anon, authenticated;
grant select on table public.ajustes_puntos to anon, authenticated;
grant update (pesos_por_punto, valor_punto, minimo_canje, max_porcentaje_canje, puntos_bienvenida)
  on table public.ajustes_puntos to authenticated;


-- ----------------------------------------------------------------------------
-- 2. Clientes
-- ----------------------------------------------------------------------------
create table if not exists public.clientes (
  id                  uuid primary key references auth.users(id) on delete cascade,
  nombre              text not null check (length(nombre) between 1 and 80),
  email               text not null,
  telefono            text check (telefono is null or length(telefono) <= 20),
  ciudad              text check (ciudad is null or length(ciudad) <= 60),
  cumpleanos          date,
  acepta_correos      boolean not null default false,
  acepta_correos_en   timestamptz,
  acepta_politica_en  timestamptz not null default now(),
  creado_en           timestamptz not null default now()
);

create table if not exists public.historial_consentimiento (
  id          bigint generated always as identity primary key,
  cliente_id  uuid not null references public.clientes(id) on delete cascade,
  tipo        text not null check (tipo in ('politica_datos', 'correos')),
  acepta      boolean not null,
  creado_en   timestamptz not null default now()
);

alter table public.clientes enable row level security;
alter table public.historial_consentimiento enable row level security;

drop policy if exists "Cliente ve su perfil" on public.clientes;
drop policy if exists "Cliente edita su perfil" on public.clientes;
drop policy if exists "Admin ve clientes" on public.clientes;
drop policy if exists "Admin edita clientes" on public.clientes;
create policy "Cliente ve su perfil" on public.clientes
  for select to authenticated using (id = auth.uid());
create policy "Cliente edita su perfil" on public.clientes
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "Admin ve clientes" on public.clientes
  for select to authenticated using (public.es_admin());
create policy "Admin edita clientes" on public.clientes
  for update to authenticated using (public.es_admin()) with check (public.es_admin());

drop policy if exists "Ver historial" on public.historial_consentimiento;
create policy "Ver historial" on public.historial_consentimiento
  for select to authenticated using (cliente_id = auth.uid() or public.es_admin());

revoke all on table public.clientes, public.historial_consentimiento from anon, authenticated;
grant select on table public.clientes, public.historial_consentimiento to authenticated;
-- Solo estas columnas se pueden cambiar desde la página (ni el correo ni las fechas).
grant update (nombre, telefono, ciudad, cumpleanos, acepta_correos) on table public.clientes to authenticated;


-- Cada vez que cambia el permiso de correos, se anota la fecha y el historial.
create or replace function public.clientes_registrar_consentimiento()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.historial_consentimiento (cliente_id, tipo, acepta)
    values (new.id, 'politica_datos', true);
    insert into public.historial_consentimiento (cliente_id, tipo, acepta)
    values (new.id, 'correos', new.acepta_correos);
  elsif new.acepta_correos is distinct from old.acepta_correos then
    new.acepta_correos_en := case when new.acepta_correos then now() end;
    insert into public.historial_consentimiento (cliente_id, tipo, acepta)
    values (new.id, 'correos', new.acepta_correos);
  end if;
  return new;
end;
$$;

drop trigger if exists clientes_consentimiento_ins on public.clientes;
drop trigger if exists clientes_consentimiento_upd on public.clientes;
create trigger clientes_consentimiento_ins after insert on public.clientes
  for each row execute function public.clientes_registrar_consentimiento();
create trigger clientes_consentimiento_upd before update on public.clientes
  for each row execute function public.clientes_registrar_consentimiento();


-- ----------------------------------------------------------------------------
-- 3. Libro de puntos
-- ----------------------------------------------------------------------------
create table if not exists public.movimientos_puntos (
  id          bigint generated always as identity primary key,
  cliente_id  uuid not null references public.clientes(id) on delete cascade,
  pedido_id   bigint references public.pedidos(id) on delete set null,
  puntos      int not null check (puntos <> 0),
  tipo        text not null check (tipo in ('compra', 'canje', 'devolucion_canje', 'anulacion', 'ajuste', 'bienvenida')),
  nota        text check (nota is null or length(nota) <= 200),
  creado_en   timestamptz not null default now()
);
create index if not exists movimientos_puntos_cliente_idx on public.movimientos_puntos (cliente_id);

alter table public.movimientos_puntos enable row level security;
drop policy if exists "Ver movimientos" on public.movimientos_puntos;
create policy "Ver movimientos" on public.movimientos_puntos
  for select to authenticated using (cliente_id = auth.uid() or public.es_admin());
revoke all on table public.movimientos_puntos from anon, authenticated;
grant select on table public.movimientos_puntos to authenticated;

create or replace function public.saldo_puntos(p_cliente uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(puntos), 0)::int from public.movimientos_puntos where cliente_id = p_cliente;
$$;
revoke all on function public.saldo_puntos(uuid) from public;

-- El cliente pregunta por SU saldo.
create or replace function public.mis_puntos()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select public.saldo_puntos(auth.uid());
$$;
revoke all on function public.mis_puntos() from public;
grant execute on function public.mis_puntos() to authenticated;


-- ----------------------------------------------------------------------------
-- 4. Registro: al crear una cuenta desde la tienda se crea su perfil.
--    Los datos vienen de supabase.auth.signUp(... options.data ...).
--    Sin "acepta_politica" = true no se crea perfil de cliente.
-- ----------------------------------------------------------------------------
create or replace function public.crear_perfil_cliente()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_nombre text := left(trim(coalesce(v_meta->>'nombre', '')), 80);
  v_cumple date;
  v_bono int;
begin
  if coalesce((v_meta->>'acepta_politica')::boolean, false) is not true or v_nombre = '' then
    return new;
  end if;
  begin
    v_cumple := (v_meta->>'cumpleanos')::date;
  exception when others then
    v_cumple := null;
  end;

  insert into public.clientes (id, nombre, email, telefono, ciudad, cumpleanos, acepta_correos, acepta_correos_en)
  values (
    new.id,
    v_nombre,
    lower(new.email),
    nullif(left(regexp_replace(coalesce(v_meta->>'telefono', ''), '[^0-9+ ]', '', 'g'), 20), ''),
    nullif(left(trim(coalesce(v_meta->>'ciudad', '')), 60), ''),
    v_cumple,
    coalesce((v_meta->>'acepta_correos')::boolean, false),
    case when coalesce((v_meta->>'acepta_correos')::boolean, false) then now() end
  )
  on conflict (id) do nothing;

  select puntos_bienvenida into v_bono from public.ajustes_puntos where id = 1;
  if coalesce(v_bono, 0) > 0 then
    insert into public.movimientos_puntos (cliente_id, puntos, tipo, nota)
    values (new.id, v_bono, 'bienvenida', 'Bienvenida a Fraganti');
  end if;
  return new;
end;
$$;

drop trigger if exists al_registrarse_cliente on auth.users;
create trigger al_registrarse_cliente after insert on auth.users
  for each row execute function public.crear_perfil_cliente();


-- El cliente borra su propia cuenta (derecho de supresión, Ley 1581).
-- Sus pedidos quedan, pero sin datos personales enlazados.
create or replace function public.eliminar_mi_cuenta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'No hay sesión';
  end if;
  if public.es_admin() then
    raise exception 'Una cuenta de administrador no se borra desde la tienda';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.eliminar_mi_cuenta() from public;
grant execute on function public.eliminar_mi_cuenta() to authenticated;


-- ----------------------------------------------------------------------------
-- 5. Pedidos: quién compró y cuántos puntos se movieron
-- ----------------------------------------------------------------------------
alter table public.pedidos add column if not exists cliente_id uuid references public.clientes(id) on delete set null;
alter table public.pedidos add column if not exists puntos_usados int not null default 0;
alter table public.pedidos add column if not exists descuento_puntos numeric not null default 0;
alter table public.pedidos add column if not exists puntos_ganados int not null default 0;
alter table public.pedidos add column if not exists puntos_devueltos boolean not null default false;
create index if not exists pedidos_cliente_idx on public.pedidos (cliente_id);


-- El cliente ve SUS pedidos (para "Mis compras" en su cuenta).
drop policy if exists "Cliente ve sus pedidos" on public.pedidos;
create policy "Cliente ve sus pedidos" on public.pedidos
  for select to authenticated using (cliente_id is not null and cliente_id = auth.uid());


-- Ganar / devolver puntos cuando el admin cambia el estado del pedido.
create or replace function public.pedidos_mover_puntos()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pagado_antes boolean := old.estado in ('confirmado', 'enviado');
  v_pagado_ahora boolean := new.estado in ('confirmado', 'enviado');
  v_pesos int;
  v_ganar int;
begin
  if new.estado is not distinct from old.estado or new.cliente_id is null then
    return new;
  end if;

  -- Pasó a pagado: gana puntos sobre lo que realmente pagó.
  if v_pagado_ahora and not v_pagado_antes and new.puntos_ganados = 0 then
    select pesos_por_punto into v_pesos from public.ajustes_puntos where id = 1;
    v_ganar := floor(greatest(new.total, 0) / greatest(coalesce(v_pesos, 1000), 1));
    if v_ganar > 0 then
      insert into public.movimientos_puntos (cliente_id, pedido_id, puntos, tipo, nota)
      values (new.cliente_id, new.id, v_ganar, 'compra', 'Compra ' || new.referencia);
      new.puntos_ganados := v_ganar;
    end if;
  end if;

  -- Dejó de estar pagado (cancelado o devuelto a pendiente): se quitan.
  if v_pagado_antes and not v_pagado_ahora and new.puntos_ganados > 0 then
    insert into public.movimientos_puntos (cliente_id, pedido_id, puntos, tipo, nota)
    values (new.cliente_id, new.id, -new.puntos_ganados, 'anulacion', 'Pedido ' || new.referencia || ' ya no está pagado');
    new.puntos_ganados := 0;
  end if;

  -- Cancelado: se le devuelven los puntos que había usado.
  if new.estado = 'cancelado' and new.puntos_usados > 0 and not new.puntos_devueltos then
    insert into public.movimientos_puntos (cliente_id, pedido_id, puntos, tipo, nota)
    values (new.cliente_id, new.id, new.puntos_usados, 'devolucion_canje', 'Pedido ' || new.referencia || ' cancelado');
    new.puntos_devueltos := true;
  end if;

  -- Se reactiva un pedido cancelado: se vuelven a cobrar esos puntos.
  if old.estado = 'cancelado' and new.estado <> 'cancelado' and new.puntos_devueltos then
    if public.saldo_puntos(new.cliente_id) < new.puntos_usados then
      raise exception 'El cliente ya usó los puntos que se le devolvieron; no se puede reactivar este pedido con descuento de puntos';
    end if;
    insert into public.movimientos_puntos (cliente_id, pedido_id, puntos, tipo, nota)
    values (new.cliente_id, new.id, -new.puntos_usados, 'canje', 'Pedido ' || new.referencia || ' reactivado');
    new.puntos_devueltos := false;
  end if;

  return new;
end;
$$;

drop trigger if exists pedidos_puntos on public.pedidos;
create trigger pedidos_puntos before update of estado on public.pedidos
  for each row execute function public.pedidos_mover_puntos();


-- El admin no puede reescribir a mano los campos de puntos de un pedido.
revoke update on table public.pedidos from authenticated;
grant update (estado) on table public.pedidos to authenticated;


-- ----------------------------------------------------------------------------
-- 6. crear_pedido con puntos. Reemplaza la versión de seguridad.sql: es la
--    misma lógica (precios, stock y cupón recalculados aquí) más:
--      * si quien compra tiene sesión de cliente, el pedido queda a su nombre;
--      * p_puntos: cuántos puntos quiere usar. Se valida contra su saldo real.
-- ----------------------------------------------------------------------------
drop function if exists public.crear_pedido(text, jsonb, text, text);

create or replace function public.crear_pedido(
  p_referencia text,
  p_items jsonb,
  p_metodo text,
  p_cupon text default null,
  p_puntos int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item       jsonb;
  v_perfume    record;
  v_formato    text;
  v_cantidad   int;
  v_info       jsonb;
  v_completo   jsonb;
  v_label      text;
  v_precio     numeric;
  v_items      jsonb := '[]'::jsonb;
  v_subtotal   numeric := 0;
  v_descuento  numeric := 0;
  v_cupon      record;
  v_cupon_cod  text := null;
  v_cliente    uuid := null;
  v_ajustes    record;
  v_saldo      int;
  v_puntos     int := 0;
  v_desc_pts   numeric := 0;
  v_tope       numeric;
  v_pedido_id  bigint;
begin
  if p_referencia is null or p_referencia !~ '^FR-[A-Z0-9]{1,12}$' then
    raise exception 'Referencia inválida';
  end if;
  if p_metodo not in ('whatsapp', 'transferencia') then
    raise exception 'Método inválido';
  end if;
  if jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1
     or jsonb_array_length(p_items) > 30 then
    raise exception 'Carrito inválido';
  end if;

  if exists (select 1 from public.pedidos where referencia = p_referencia) then
    return jsonb_build_object('referencia', p_referencia, 'duplicado', true);
  end if;

  if (select count(*) from public.pedidos where created_at > now() - interval '1 minute') >= 20 then
    raise exception 'Demasiados pedidos seguidos, intenta en un minuto';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_formato  := v_item->>'formato';
    v_cantidad := (v_item->>'cantidad')::int;
    if v_cantidad is null or v_cantidad < 1 or v_cantidad > 20 then
      raise exception 'Cantidad inválida';
    end if;

    select id, name, formatos into v_perfume
    from public.perfumes where id = (v_item->>'perfumeId')::bigint;
    if not found then
      raise exception 'Perfume no encontrado';
    end if;

    v_info := null;
    if v_formato in ('decant5', 'decant10') then
      v_info  := v_perfume.formatos -> v_formato;
      v_label := case v_formato when 'decant5' then 'Decant 5ml' else 'Decant 10ml' end;
    elsif v_formato like 'completo:%' then
      v_completo := v_perfume.formatos -> 'completo';
      if jsonb_typeof(v_completo -> 'tamanos') = 'array' then
        select t into v_info
        from jsonb_array_elements(v_completo -> 'tamanos') t
        where t->>'id' = substr(v_formato, 10)
        limit 1;
      elsif v_completo ? 'precio' then
        v_info := v_completo || '{"ml": 0}'::jsonb;
      end if;
      if v_info is not null then
        v_label := case when coalesce((v_info->>'ml')::numeric, 0) > 0
                        then (v_info->>'ml') || 'ml' else 'Frasco completo' end;
      end if;
    end if;

    if v_info is null or coalesce((v_info->>'disponible')::boolean, false) = false then
      raise exception 'Ese tamaño no está disponible';
    end if;
    if coalesce((v_info->>'stock')::numeric, 0) < v_cantidad then
      raise exception 'No hay stock suficiente';
    end if;

    v_precio := nullif(regexp_replace(coalesce(v_info->>'precio', ''), '[^0-9]', '', 'g'), '')::numeric;
    if v_precio is null or v_precio <= 0 then
      raise exception 'Precio no válido';
    end if;

    v_subtotal := v_subtotal + v_precio * v_cantidad;
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'nombre', v_perfume.name,
      'label', v_label,
      'cantidad', v_cantidad,
      'precioUnitario', v_precio
    ));
  end loop;

  if p_cupon is not null and length(trim(p_cupon)) between 1 and 64 then
    select c.codigo, c.tipo, c.valor into v_cupon
    from public.cupones c
    where c.activo and upper(c.codigo) = upper(trim(p_cupon))
    limit 1;
    if found then
      v_cupon_cod := v_cupon.codigo;
      v_descuento := case when v_cupon.tipo = 'porcentaje'
                          then round(v_subtotal * v_cupon.valor / 100)
                          else round(v_cupon.valor) end;
      v_descuento := least(greatest(v_descuento, 0), v_subtotal);
    end if;
  end if;

  -- ¿Lo compra un cliente registrado?
  if auth.uid() is not null then
    select id into v_cliente from public.clientes where id = auth.uid() for update;
  end if;

  -- Puntos: validados con el saldo real y el tope por pedido.
  if coalesce(p_puntos, 0) > 0 then
    if v_cliente is null then
      raise exception 'Inicia sesión para usar tus puntos';
    end if;
    select * into v_ajustes from public.ajustes_puntos where id = 1;
    v_saldo := public.saldo_puntos(v_cliente);
    if p_puntos > v_saldo then
      raise exception 'No tienes tantos puntos';
    end if;
    if p_puntos < v_ajustes.minimo_canje then
      raise exception 'Necesitas al menos % puntos para usarlos', v_ajustes.minimo_canje;
    end if;
    v_tope := floor((v_subtotal - v_descuento) * v_ajustes.max_porcentaje_canje / 100);
    v_puntos := least(p_puntos, floor(v_tope / v_ajustes.valor_punto)::int);
    v_desc_pts := v_puntos * v_ajustes.valor_punto;
    if v_puntos <= 0 then
      v_puntos := 0;
      v_desc_pts := 0;
    end if;
  end if;

  insert into public.pedidos
    (referencia, items, subtotal, descuento, total, metodo, metodo_pago_nombre, cupon_codigo, estado,
     cliente_id, puntos_usados, descuento_puntos)
  values
    (p_referencia, v_items, v_subtotal, v_descuento, v_subtotal - v_descuento - v_desc_pts, p_metodo,
     case when p_metodo = 'transferencia' then 'Transferencia / QR' end,
     v_cupon_cod, 'pendiente', v_cliente, v_puntos, v_desc_pts)
  returning id into v_pedido_id;

  if v_puntos > 0 then
    insert into public.movimientos_puntos (cliente_id, pedido_id, puntos, tipo, nota)
    values (v_cliente, v_pedido_id, -v_puntos, 'canje', 'Usados en ' || p_referencia);
  end if;

  return jsonb_build_object(
    'referencia',       p_referencia,
    'subtotal',         v_subtotal,
    'descuento',        v_descuento,
    'puntos_usados',    v_puntos,
    'descuento_puntos', v_desc_pts,
    'total',            v_subtotal - v_descuento - v_desc_pts
  );
end;
$$;

revoke all on function public.crear_pedido(text, jsonb, text, text, int) from public;
grant execute on function public.crear_pedido(text, jsonb, text, text, int) to anon, authenticated;


-- ----------------------------------------------------------------------------
-- 7. Funciones del panel de admin
-- ----------------------------------------------------------------------------

-- Lista de clientes con su saldo y su historial de compras.
create or replace function public.admin_clientes()
returns table (
  id uuid, nombre text, email text, telefono text, ciudad text, cumpleanos date,
  acepta_correos boolean, acepta_correos_en timestamptz, creado_en timestamptz,
  saldo int, pedidos_pagados int, total_comprado numeric, ultima_compra timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo administradores';
  end if;
  return query
  select c.id, c.nombre, c.email, c.telefono, c.ciudad, c.cumpleanos,
         c.acepta_correos, c.acepta_correos_en, c.creado_en,
         public.saldo_puntos(c.id),
         count(p.id)::int,
         coalesce(sum(p.total), 0)::numeric,
         max(p.created_at)
  from public.clientes c
  left join public.pedidos p on p.cliente_id = c.id and p.estado in ('confirmado', 'enviado')
  group by c.id
  order by c.creado_en desc;
end;
$$;
revoke all on function public.admin_clientes() from public;
grant execute on function public.admin_clientes() to authenticated;

-- Sumar o quitar puntos a mano (ej. regalo, compra en la tienda física).
create or replace function public.ajustar_puntos(p_cliente uuid, p_puntos int, p_nota text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo administradores';
  end if;
  if p_puntos is null or p_puntos = 0 or abs(p_puntos) > 1000000 then
    raise exception 'Cantidad de puntos inválida';
  end if;
  insert into public.movimientos_puntos (cliente_id, puntos, tipo, nota)
  values (p_cliente, p_puntos, 'ajuste', nullif(left(trim(coalesce(p_nota, '')), 200), ''));
  return public.saldo_puntos(p_cliente);
end;
$$;
revoke all on function public.ajustar_puntos(uuid, int, text) from public;
grant execute on function public.ajustar_puntos(uuid, int, text) to authenticated;


-- ----------------------------------------------------------------------------
-- 8. Cerrar funciones internas. Supabase da permiso de ejecutar a anon y
--    authenticated en cada función nueva; estas no deben llamarse desde la
--    página (saldo_puntos dejaría ver el saldo de otro cliente).
-- ----------------------------------------------------------------------------
revoke execute on function public.saldo_puntos(uuid) from anon, authenticated;
revoke execute on function public.clientes_registrar_consentimiento() from public, anon, authenticated;
revoke execute on function public.crear_perfil_cliente() from public, anon, authenticated;
revoke execute on function public.pedidos_mover_puntos() from public, anon, authenticated;
revoke execute on function public.admin_clientes() from anon;
revoke execute on function public.ajustar_puntos(uuid, int, text) from anon;
revoke execute on function public.mis_puntos() from anon;
revoke execute on function public.eliminar_mi_cuenta() from anon;
