-- Pruebas de permisos del seguimiento de productos, con usuarios ficticios.
-- Para una base con la primera migración aplicada y SIN la de productos seguidos:
--
--   ( echo 'begin;'
--     cat supabase/migrations/20261201000000_productos_seguidos.sql
--     cat supabase/tests/productos_seguidos_test.sql
--     echo 'rollback;' ) | psql -v ON_ERROR_STOP=1

insert into auth.users (id, aud, role, email, email_confirmed_at) values
  ('30000000-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'sigue-a@prueba.test', now()),
  ('30000000-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'sigue-b@prueba.test', now());

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"30000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

insert into public.tracked_products (store_id, store_name, product_name, url, city, initial_price)
  values ('d1', 'D1', 'Leche de prueba', 'https://tienda.prueba.test/leche', 'bogota', 4000)
  returning product_name;

do $$ begin
  if (select count(*) from public.tracked_products) <> 1 then raise exception 'FALLA: no ve su producto'; end if;
  if (select count(*) from public.price_history where price = 4000) <> 1 then
    raise exception 'FALLA: falta el precio inicial'; end if;
  begin
    insert into public.tracked_products (store_id, store_name, product_name, url, city, initial_price)
    values ('d1', 'D1', 'Repetido', 'https://tienda.prueba.test/leche', 'bogota', 4000);
    raise exception 'FALLA: permitió seguir dos veces lo mismo';
  exception when unique_violation then null; end;
  begin
    insert into public.price_history (tracked_id, price) select id, 1 from public.tracked_products;
    raise exception 'FALLA: la persona pudo escribir el historial';
  exception when insufficient_privilege then null; end;
  begin
    update public.tracked_products set initial_price = 1;
    raise exception 'FALLA: pudo cambiar el precio inicial';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.tracked_products (user_id, store_id, store_name, product_name, url, initial_price)
    values ('30000000-0000-4000-8000-00000000000b', 'd1', 'D1', 'Ajeno', 'https://tienda.prueba.test/x', 1);
    raise exception 'FALLA: creó un producto a nombre de otra persona';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.tracked_products (store_id, store_name, product_name, url, initial_price)
    values ('d1', 'D1', 'Enlace malo', 'javascript:alert(1)', 1);
    raise exception 'FALLA: aceptó un enlace que no es web';
  exception when check_violation then null; end;
end $$;

-- La misma URL en otra ciudad sí se puede.
insert into public.tracked_products (store_id, store_name, product_name, url, city, initial_price)
  values ('d1', 'D1', 'Leche de prueba', 'https://tienda.prueba.test/leche', 'medellin', 4100);

-- Otra persona no ve ni borra nada.
select set_config('request.jwt.claims', '{"sub":"30000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
declare n int;
begin
  if exists (select 1 from public.tracked_products) or exists (select 1 from public.price_history) then
    raise exception 'FALLA: ve lo que sigue otra persona'; end if;
  delete from public.tracked_products;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA: borró lo de otra persona'; end if;
end $$;

-- Límite de 100 por persona.
insert into public.tracked_products (store_id, store_name, product_name, url, initial_price)
  select 'd1', 'D1', 'P' || g, 'https://tienda.prueba.test/p/' || g, 1000 from generate_series(1, 100) g;
do $$ begin
  begin
    insert into public.tracked_products (store_id, store_name, product_name, url, initial_price)
    values ('d1', 'D1', 'El 101', 'https://tienda.prueba.test/p/101', 1000);
    raise exception 'FALLA: superó el límite de 100';
  exception when raise_exception then
    if sqlerrm like 'FALLA%' then raise; end if;
  end;
end $$;

-- Dejar de seguir borra el historial.
select set_config('request.jwt.claims', '{"sub":"30000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
delete from public.tracked_products;
reset role;
do $$ begin
  if exists (select 1 from public.price_history h
             where not exists (select 1 from public.tracked_products t where t.id = h.tracked_id)) then
    raise exception 'FALLA: quedó historial huérfano'; end if;
  if exists (select 1 from public.tracked_products where user_id = '30000000-0000-4000-8000-00000000000a') then
    raise exception 'FALLA: no se borró al dejar de seguir'; end if;
end $$;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$ begin
  begin
    perform 1 from public.tracked_products;
    raise exception 'FALLA: anon puede consultar';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from public.price_history;
    raise exception 'FALLA: anon puede ver precios guardados';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

select 'TODAS LAS PRUEBAS PASARON' as resultado;
