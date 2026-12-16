-- ============================================================================
-- Temporada (dic. 2026): ofertas con fecha de vencimiento.
--
-- Cada formato del catálogo puede llevar "ofertaHasta" (AAAA-MM-DD). Hasta ese
-- día se cobra "precio"; desde el día siguiente (hora de Colombia) se cobra
-- "precioAntes", sin que nadie tenga que entrar a cambiar precios.
-- La tienda hace la misma cuenta al mostrar los precios (src/data/perfumes.ts).
--
-- Es la misma función crear_pedido de clientes-puntos.sql (la que tiene puntos), con ese único cambio.
-- Se puede correr más de una vez sin problema.
-- ============================================================================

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
  v_antes      numeric;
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

    -- Oferta con fecha de vencimiento: pasado "ofertaHasta" (hora de Colombia)
    -- se cobra el precio anterior, igual que lo muestra la tienda.
    if coalesce(v_info->>'ofertaHasta', '') ~ '^\d{4}-\d{2}-\d{2}$'
       and (now() at time zone 'America/Bogota')::date > (v_info->>'ofertaHasta')::date then
      v_antes := nullif(regexp_replace(coalesce(v_info->>'precioAntes', ''), '[^0-9]', '', 'g'), '')::numeric;
      if v_antes is not null and v_antes > 0 then
        v_precio := v_antes;
      end if;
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
