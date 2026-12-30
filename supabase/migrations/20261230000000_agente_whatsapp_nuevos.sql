-- ============================================================================
-- AGENTE DE WHATSAPP: añadir perfumes, tamaños y decants nuevos.
--
-- Antes el equipo solo podía mover stock de lo que ya existía en la página.
-- Ahora una llegada puede traer "nuevo" y se crea en su lugar: los frascos en
-- `completo.tamanos` (sección Catálogo) y los decants en `decant5`/`decant10`
-- (sección Decants). Todo sigue siendo exclusivo del servidor (service_role).
-- ============================================================================

-- Qué creó cada movimiento, para que "deshacer" también lo quite de la página.
alter table public.movimientos_inventario add column if not exists creo text check (creo in ('perfume', 'formato'));

-- 1) Crea lo que falte (el perfume, el tamaño o el decant) con stock 0; la llegada
--    le suma las unidades. Si ya existía, no lo duplica ni le cambia el precio.
--    p_nuevo: {nombre, ml, precio, genero}. p_perfume null = perfume nuevo.
create or replace function public.inv_crear(p_perfume bigint, p_formato text, p_nuevo jsonb,
  out o_perfume bigint, out o_formato text, out o_creo text)
language plpgsql
set search_path = ''
as $$
declare
  v_nombre text := btrim(p_nuevo->>'nombre');
  v_ml int := coalesce((p_nuevo->>'ml')::int, 0);
  v_precio text := p_nuevo->>'precio';
  v_f jsonb;
  v_idx int;
  v_ruta text[];
begin
  o_perfume := p_perfume;
  o_formato := p_formato;
  if coalesce(v_precio, '') !~ '^\$[1-9]' then
    raise exception 'Falta el precio';
  end if;

  if o_perfume is null then
    if coalesce(v_nombre, '') = '' then
      raise exception 'Falta el nombre';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('perfume:' || lower(v_nombre), 0));
    select id into o_perfume from public.perfumes where lower(btrim(name)) = lower(v_nombre) order by id limit 1;
    if o_perfume is null then
      insert into public.perfumes (name, family, genero, is_new, formatos)
      values (v_nombre, '', coalesce(nullif(p_nuevo->>'genero', ''), 'Unisex'), true,
        '{"completo":{"tamanos":[]},"decant5":{"disponible":false,"precio":"","precioAntes":"","stock":0},"decant10":{"disponible":false,"precio":"","precioAntes":"","stock":0}}')
      returning id into o_perfume;
      o_creo := 'perfume';
    end if;
  end if;

  select formatos into v_f from public.perfumes where id = o_perfume for update;
  if v_f is null then
    raise exception 'El perfume % ya no existe', o_perfume;
  end if;

  if p_formato in ('decant5', 'decant10') then
    v_ruta := array[p_formato];
  elsif p_formato like 'completo:%' and v_ml > 0 then
    -- El formato antiguo de un solo frasco pasa a la lista de tamaños.
    if not (coalesce(v_f->'completo', '{}'::jsonb) ? 'tamanos') then
      v_f := jsonb_set(v_f, '{completo}', jsonb_build_object('tamanos',
        case when coalesce((v_f#>>'{completo,disponible}')::boolean, false)
          then jsonb_build_array(v_f->'completo' || '{"id":"unico","ml":0}'::jsonb) else '[]'::jsonb end));
    end if;
    select (t.ord - 1)::int, 'completo:' || coalesce(nullif(t.val->>'id', ''), 't' || (t.ord - 1)) into v_idx, o_formato
      from jsonb_array_elements(v_f#>'{completo,tamanos}') with ordinality as t(val, ord)
     where (t.val->>'ml')::numeric = v_ml limit 1;
    if v_idx is null then
      o_formato := p_formato;
      v_idx := jsonb_array_length(v_f#>'{completo,tamanos}');
      v_f := jsonb_set(v_f, '{completo,tamanos}', v_f#>'{completo,tamanos}' || jsonb_build_object('id', substr(p_formato, 10), 'ml', v_ml));
    end if;
    v_ruta := array['completo', 'tamanos', v_idx::text];
  else
    raise exception 'El tamaño % no se puede crear', p_formato;
  end if;

  if not coalesce((v_f #>> (v_ruta || 'disponible'::text))::boolean, false) then
    v_f := jsonb_set(v_f, v_ruta, coalesce(v_f #> v_ruta, '{}'::jsonb)
      || jsonb_build_object('disponible', true, 'precio', v_precio, 'precioAntes', '', 'ofertaHasta', '', 'stock', 0));
    o_creo := coalesce(o_creo, 'formato');
  end if;
  update public.perfumes set formatos = v_f where id = o_perfume;
end;
$$;

-- 2) Lo contrario: al deshacer, lo creado deja de salir en la página. El perfume
--    se borra solo si se creó en ese mismo lote y nadie más lo ha movido.
create or replace function public.inv_quitar(p_perfume bigint, p_formato text, p_borrar boolean)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_f jsonb;
  v_idx int;
  v_ruta text[];
begin
  if p_borrar then
    delete from public.perfumes where id = p_perfume;
    return;
  end if;
  select formatos into v_f from public.perfumes where id = p_perfume for update;
  if p_formato in ('decant5', 'decant10') then
    v_ruta := array[p_formato];
  else
    select (t.ord - 1)::int into v_idx
      from jsonb_array_elements(v_f#>'{completo,tamanos}') with ordinality as t(val, ord)
     where t.val->>'id' = substr(p_formato, 10) limit 1;
    if v_idx is null then return; end if;
    v_ruta := array['completo', 'tamanos', v_idx::text];
  end if;
  -- Si después entraron más unidades, sigue a la venta.
  if coalesce((v_f #>> (v_ruta || 'stock'::text))::numeric, 0) <= 0 then
    update public.perfumes set formatos = jsonb_set(v_f, v_ruta || 'disponible'::text, 'false') where id = p_perfume;
  end if;
end;
$$;

-- 3) Igual que antes, más las líneas con "nuevo".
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
  v_perfume bigint;
  v_formato text;
  v_creo text;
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
    v_perfume := (l->>'perfumeId')::bigint;
    v_formato := l->>'formato';
    v_creo := null;
    if l ? 'nuevo' then
      if v_tipo <> 'entrada' then
        raise exception 'Solo una llegada puede crear algo nuevo';
      end if;
      select c.o_perfume, c.o_formato, c.o_creo into v_perfume, v_formato, v_creo
        from public.inv_crear(v_perfume, v_formato, l->'nuevo') c;
    end if;
    v_cambio := case
      when v_tipo = 'venta' and v_formato in ('decant5', 'decant10') then 0
      when v_tipo = 'venta' then public.inv_mover(v_perfume, v_formato, -v_cant)
      when v_tipo = 'entrada' then public.inv_mover(v_perfume, v_formato, v_cant)
      when v_tipo = 'ajuste' then public.inv_mover(v_perfume, v_formato, 0, v_cant)
    end;
    insert into public.movimientos_inventario
      (lote, tipo, perfume_id, formato, nombre, cantidad, precio_unitario, medio_pago, cambio_stock, registrado_por, creo)
    values
      (p_lote, v_tipo, v_perfume, v_formato, l->>'nombre', v_cant,
       coalesce((l->>'precio')::int, 0), coalesce(p_medio, ''), v_cambio, p_por, v_creo);
  end loop;
  return 'ok';
end;
$$;

-- 4) Igual que antes, y además quita de la página lo que ese lote creó.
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
    if m.creo is not null and m.perfume_id is not null then
      perform public.inv_quitar(m.perfume_id, m.formato, m.creo = 'perfume' and not exists (
        select 1 from public.movimientos_inventario o
         where o.perfume_id = m.perfume_id and o.lote <> v_lote and o.anulado_en is null));
    end if;
    v_res := v_res || jsonb_build_object('tipo', m.tipo, 'nombre', m.nombre, 'cantidad', m.cantidad);
  end loop;
  update public.movimientos_inventario set anulado_en = now() where lote = v_lote;
  return v_res;
end;
$$;

revoke all on function public.inv_crear(bigint, text, jsonb) from public, anon, authenticated;
revoke all on function public.inv_quitar(bigint, text, boolean) from public, anon, authenticated;
grant execute on function public.inv_crear(bigint, text, jsonb) to service_role;
grant execute on function public.inv_quitar(bigint, text, boolean) to service_role;
