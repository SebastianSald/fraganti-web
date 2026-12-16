-- ============================================================================
-- PREPARACIÓN PARA PAGOS EN LÍNEA — ⚠️ NO APLICADA TODAVÍA.
--
-- Córrela en Supabase (SQL Editor) solo cuando vayas a activar la pasarela.
-- Es segura de correr más de una vez y no borra ni cambia datos existentes:
-- solo agrega columnas, índices y una función. Ver docs/PAGOS.md.
--
-- ANTES de usarla: la función crear_pedido (supabase/temporada.sql) guarda en
-- "items" solo nombre, label, cantidad y precio. Para que confirmar_pago_pedido
-- sepa qué stock descontar, agrega en su jsonb_build_object estas dos llaves:
--     'perfumeId', v_perfume.id,
--     'formato',   v_formato,
-- Las líneas que no las tengan quedan anotadas en nota_pago para revisarlas a mano.
-- ============================================================================

-- 1) Datos del pago en cada pedido.
alter table public.pedidos
  add column if not exists pasarela text,                 -- ej. 'wompi'
  add column if not exists pasarela_transaccion_id text,  -- id del pago en la pasarela
  add column if not exists pagado_en timestamptz,         -- cuándo se confirmó el pago
  add column if not exists nota_pago text;                -- ej. faltantes de stock al confirmar

-- 2) Una referencia = un pedido, y una transacción de la pasarela = un pedido.
--    (Si ya hubiera referencias repetidas, este paso falla y hay que revisarlas antes.)
create unique index if not exists pedidos_referencia_unica
  on public.pedidos (referencia);
create unique index if not exists pedidos_transaccion_unica
  on public.pedidos (pasarela, pasarela_transaccion_id)
  where pasarela_transaccion_id is not null;

-- 3) Confirmar un pago y descontar el stock en UNA sola operación.
--    La llama SOLO el servidor (api/pagos/webhook.ts) con la service_role key,
--    después de verificar la firma del evento de la pasarela.
--    Devuelve: 'ok' | 'ok_con_faltantes' | 'ya_pagado' | 'no_existe' | 'monto_distinto'
create or replace function public.confirmar_pago_pedido(
  p_referencia text,
  p_pasarela text,
  p_transaccion text,
  p_monto bigint
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pedido public.pedidos%rowtype;
  v_item jsonb;
  v_perfume_id bigint;
  v_formato text;
  v_cantidad int;
  v_formatos jsonb;
  v_idx int;
  v_stock int;
  v_faltantes text[] := '{}';
begin
  -- Bloquea el pedido: si la pasarela manda el mismo evento dos veces a la vez,
  -- el segundo espera y luego ve 'ya_pagado'.
  select * into v_pedido from public.pedidos where referencia = p_referencia for update;
  if not found then
    return 'no_existe';
  end if;
  if v_pedido.pagado_en is not null then
    return 'ya_pagado';
  end if;
  if round(v_pedido.total)::bigint <> p_monto then
    return 'monto_distinto';
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(v_pedido.items, '[]'::jsonb)) loop
    v_perfume_id := nullif(v_item->>'perfumeId', '')::bigint;
    v_formato := v_item->>'formato';
    v_cantidad := coalesce((v_item->>'cantidad')::int, 0);
    if v_perfume_id is null or v_formato is null or v_cantidad <= 0 then
      v_faltantes := v_faltantes || format('Línea sin datos: %s', v_item->>'nombre');
      continue;
    end if;

    select formatos into v_formatos from public.perfumes where id = v_perfume_id for update;
    if v_formatos is null then
      v_faltantes := v_faltantes || format('Perfume %s ya no existe', v_perfume_id);
      continue;
    end if;

    if v_formato in ('decant5', 'decant10', 'decant15') then
      v_stock := coalesce((v_formatos->v_formato->>'stock')::int, 0);
      if v_stock < v_cantidad then
        v_faltantes := v_faltantes || format('%s %s: pedidas %s, había %s', v_item->>'nombre', v_formato, v_cantidad, v_stock);
      end if;
      v_formatos := jsonb_set(v_formatos, array[v_formato, 'stock'], to_jsonb(greatest(0, v_stock - v_cantidad)));
    elsif v_formato like 'completo:%' then
      select (t.ord - 1)::int into v_idx
        from jsonb_array_elements(v_formatos->'completo'->'tamanos') with ordinality as t(val, ord)
        where t.val->>'id' = substr(v_formato, 10)
        limit 1;
      if v_idx is null then
        v_faltantes := v_faltantes || format('%s: tamaño %s ya no existe', v_item->>'nombre', v_formato);
        continue;
      end if;
      v_stock := coalesce((v_formatos->'completo'->'tamanos'->v_idx->>'stock')::int, 0);
      if v_stock < v_cantidad then
        v_faltantes := v_faltantes || format('%s %s: pedidas %s, había %s', v_item->>'nombre', v_formato, v_cantidad, v_stock);
      end if;
      v_formatos := jsonb_set(
        v_formatos,
        array['completo', 'tamanos', v_idx::text, 'stock'],
        to_jsonb(greatest(0, v_stock - v_cantidad))
      );
    else
      v_faltantes := v_faltantes || format('%s: formato desconocido %s', v_item->>'nombre', v_formato);
      continue;
    end if;

    update public.perfumes set formatos = v_formatos where id = v_perfume_id;
  end loop;

  -- El pago se confirma SIEMPRE (el cliente ya pagó). Si faltó stock, queda
  -- anotado para que lo resuelvas a mano (reembolso o reposición).
  update public.pedidos
     set estado = 'confirmado',
         pasarela = p_pasarela,
         pasarela_transaccion_id = p_transaccion,
         pagado_en = now(),
         nota_pago = case when array_length(v_faltantes, 1) is null then null
                          else array_to_string(v_faltantes, E'\n') end
   where id = v_pedido.id;

  return case when array_length(v_faltantes, 1) is null then 'ok' else 'ok_con_faltantes' end;
end;
$$;

-- Nadie desde el navegador puede llamarla: solo el servidor con la service_role key.
revoke all on function public.confirmar_pago_pedido(text, text, text, bigint) from public, anon, authenticated;
grant execute on function public.confirmar_pago_pedido(text, text, text, bigint) to service_role;
