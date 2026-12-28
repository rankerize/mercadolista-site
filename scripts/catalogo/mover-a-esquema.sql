-- Solo para bases LOCALES hechas antes de esquema.sql, con las tablas en public.
-- Orden: este archivo, esquema.sql y plp.sql. En Supabase no hace falta.
create schema if not exists catalogo;
do $$ declare t text; begin
  if to_regclass('catalogo.ofertas') is null then
    drop function if exists public.catalogo_plp;
    foreach t in array array['tiendas', 'categorias', 'productos', 'ofertas', 'precios', 'sincronizaciones'] loop
      execute format('alter table if exists public.%I set schema catalogo', t);
    end loop;
  end if;
end $$;
