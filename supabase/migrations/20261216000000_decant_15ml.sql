-- Decant de 15 ml: crear_pedido acepta el formato "decant15" igual que
-- "decant5" y "decant10" (mismo chequeo de disponible, stock, precio y oferta).
-- Se modifica la función que ya está en la base, sin reescribirla entera,
-- para no pisar cambios previos (puntos, ofertas con vencimiento).
do $$
declare
  d text;
begin
  d := pg_get_functiondef('public.crear_pedido(text, jsonb, text, text, integer)'::regprocedure);
  if position('decant15' in d) > 0 then
    return;
  end if;
  d := replace(d,
    $a$if v_formato in ('decant5', 'decant10') then$a$,
    $a$if v_formato in ('decant5', 'decant10', 'decant15') then$a$);
  d := replace(d,
    $a$v_label := case v_formato when 'decant5' then 'Decant 5ml' else 'Decant 10ml' end;$a$,
    $a$v_label := case v_formato when 'decant5' then 'Decant 5ml' when 'decant10' then 'Decant 10ml' else 'Decant 15ml' end;$a$);
  if position('decant15' in d) = 0 then
    raise exception 'No se encontró el chequeo de decants en crear_pedido';
  end if;
  execute d;
end;
$$;
