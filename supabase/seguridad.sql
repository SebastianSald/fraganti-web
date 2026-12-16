-- ============================================================================
-- FRAGANTI — Blindaje de seguridad de Supabase
--
-- CÓMO USARLO (una sola vez):
--   1. Cambia el correo de la línea marcada con  <<< TU CORREO  por el correo
--      con el que entras a /admin.
--   2. Supabase → SQL Editor → New query → pega TODO este archivo → Run.
--   3. Si sale el error "No quedó ningún administrador registrado", el correo
--      no coincide con ningún usuario de Authentication → Users. No se aplicó
--      nada (todo se deshace solo); corrige el correo y vuelve a correrlo.
--
-- Se puede correr varias veces sin problema.
--
-- QUÉ CORRIGE:
--   * Antes, CUALQUIER persona con una cuenta en tu Supabase podía editar
--     perfumes, cupones, reseñas y pedidos (las reglas decían "cualquier
--     usuario autenticado"). Y como Supabase deja registrarse a cualquiera
--     por defecto, un desconocido podía crear su propia cuenta y volverse
--     "admin". Ahora solo los correos de la tabla `admins` pueden hacerlo.
--   * Antes, la lista completa de cupones se podía leer desde el navegador.
--     Ahora solo se puede preguntar "¿este código existe?" (función
--     validar_cupon), sin ver los demás.
--   * Antes, el precio y el total del pedido los decidía el navegador del
--     cliente (se podían falsificar). Ahora el pedido se registra con la
--     función crear_pedido, que recalcula precios, cupón y total con los
--     datos reales de la base de datos.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. Lista de administradores
-- ----------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);

alter table public.admins enable row level security;
-- Sin políticas: nadie puede leerla ni cambiarla desde la página web.
-- Solo se administra desde este SQL Editor.
revoke all on table public.admins from anon, authenticated;

insert into public.admins (user_id)
select id from auth.users
where lower(email) = lower('PON_AQUI_TU_CORREO@ejemplo.com')   -- <<< TU CORREO
on conflict do nothing;

do $$
begin
  if not exists (select 1 from public.admins) then
    raise exception 'No quedó ningún administrador registrado: revisa el correo de la línea "<<< TU CORREO". No se aplicó ningún cambio.';
  end if;
end $$;

-- ¿El usuario que está usando la página es admin?
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

revoke all on function public.es_admin() from public;
grant execute on function public.es_admin() to anon, authenticated;


-- ----------------------------------------------------------------------------
-- 2. Borrar TODAS las reglas viejas de las tablas de la tienda
--    (incluidas las de "cualquier usuario autenticado")
-- ----------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('perfumes', 'cupones', 'resenas', 'pedidos')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.perfumes enable row level security;
alter table public.cupones  enable row level security;
alter table public.resenas  enable row level security;
alter table public.pedidos  enable row level security;

-- Visitantes sin sesión: solo pueden LEER perfumes y reseñas. Nada más.
revoke all on table public.perfumes, public.cupones, public.resenas, public.pedidos from anon;
grant select on table public.perfumes, public.resenas to anon;


-- ----------------------------------------------------------------------------
-- 3. Reglas nuevas
-- ----------------------------------------------------------------------------

-- Perfumes: todos leen, solo admin escribe.
create policy "Lectura publica" on public.perfumes
  for select to anon, authenticated using (true);
create policy "Solo admin crea" on public.perfumes
  for insert to authenticated with check (public.es_admin());
create policy "Solo admin edita" on public.perfumes
  for update to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Solo admin borra" on public.perfumes
  for delete to authenticated using (public.es_admin());

-- Reseñas: todos leen, solo admin escribe.
create policy "Lectura publica" on public.resenas
  for select to anon, authenticated using (true);
create policy "Solo admin crea" on public.resenas
  for insert to authenticated with check (public.es_admin());
create policy "Solo admin edita" on public.resenas
  for update to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Solo admin borra" on public.resenas
  for delete to authenticated using (public.es_admin());

-- Cupones: solo admin ve y edita la tabla. El público usa validar_cupon().
create policy "Solo admin" on public.cupones
  for all to authenticated using (public.es_admin()) with check (public.es_admin());

-- Pedidos: solo admin ve y edita. El público solo puede crear pedidos
-- a través de crear_pedido() (no escribe directo en la tabla).
create policy "Solo admin lee" on public.pedidos
  for select to authenticated using (public.es_admin());
create policy "Solo admin edita" on public.pedidos
  for update to authenticated using (public.es_admin()) with check (public.es_admin());
create policy "Solo admin borra" on public.pedidos
  for delete to authenticated using (public.es_admin());


-- ----------------------------------------------------------------------------
-- 4. validar_cupon: dice si UN código existe y está activo, sin mostrar
--    la lista de cupones. Compara el código exacto (antes se usaba una
--    búsqueda con comodines: escribir "%" podía revelar un cupón).
-- ----------------------------------------------------------------------------
create or replace function public.validar_cupon(p_codigo text)
returns table (codigo text, tipo text, valor numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select c.codigo::text, c.tipo::text, c.valor::numeric
  from public.cupones c
  where c.activo
    and length(coalesce(p_codigo, '')) between 1 and 64
    and upper(c.codigo) = upper(trim(p_codigo))
  limit 1;
$$;

revoke all on function public.validar_cupon(text) from public;
grant execute on function public.validar_cupon(text) to anon, authenticated;


-- ----------------------------------------------------------------------------
-- 5. crear_pedido: registra el pedido con precios y total calculados AQUÍ,
--    con los datos reales del catálogo. Lo que mande el navegador sobre
--    precios se ignora: solo se usa qué perfume, qué tamaño y cuántos.
-- ----------------------------------------------------------------------------
create or replace function public.crear_pedido(
  p_referencia text,
  p_items jsonb,
  p_metodo text,
  p_cupon text default null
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
begin
  -- Validaciones básicas de forma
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

  -- Si el mismo pedido se envía dos veces (doble clic), no se duplica.
  if exists (select 1 from public.pedidos where referencia = p_referencia) then
    return jsonb_build_object('referencia', p_referencia, 'duplicado', true);
  end if;

  -- Freno simple contra inundar la tabla con pedidos falsos.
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
    if v_formato in ('decant5', 'decant10', 'decant15') then
      v_info  := v_perfume.formatos -> v_formato;
      v_label := case v_formato when 'decant5' then 'Decant 5ml' when 'decant10' then 'Decant 10ml' else 'Decant 15ml' end;
    elsif v_formato like 'completo:%' then
      v_completo := v_perfume.formatos -> 'completo';
      if jsonb_typeof(v_completo -> 'tamanos') = 'array' then
        select t into v_info
        from jsonb_array_elements(v_completo -> 'tamanos') t
        where t->>'id' = substr(v_formato, 10)
        limit 1;
      elsif v_completo ? 'precio' then
        -- Perfume guardado con el formato antiguo (un solo tamaño)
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

  -- Cupón (se recalcula aquí; el descuento que diga el navegador se ignora)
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

  insert into public.pedidos
    (referencia, items, subtotal, descuento, total, metodo, metodo_pago_nombre, cupon_codigo, estado)
  values
    (p_referencia, v_items, v_subtotal, v_descuento, v_subtotal - v_descuento, p_metodo,
     case when p_metodo = 'transferencia' then 'Transferencia / QR' end,
     v_cupon_cod, 'pendiente');

  return jsonb_build_object(
    'referencia', p_referencia,
    'subtotal',   v_subtotal,
    'descuento',  v_descuento,
    'total',      v_subtotal - v_descuento
  );
end;
$$;

revoke all on function public.crear_pedido(text, jsonb, text, text) from public;
grant execute on function public.crear_pedido(text, jsonb, text, text) to anon, authenticated;


-- ----------------------------------------------------------------------------
-- 6. Revisión: ¿quién tiene cuenta en tu Supabase?
--    Mira el resultado de esta consulta (aparece abajo al correr el archivo).
--    Si ves algún correo que NO reconoces, alguien se registró por su cuenta:
--    bórralo en Authentication → Users.
-- ----------------------------------------------------------------------------
select u.email,
       u.created_at as creado,
       u.last_sign_in_at as ultimo_ingreso,
       (a.user_id is not null) as es_admin
from auth.users u
left join public.admins a on a.user_id = u.id
order by u.created_at;
