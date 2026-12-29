-- Comprueba que un visitante solo puede llamar catalogo_plp, catalogo_tienda y catalogo_sitemap. Falla si algo quedó abierto.
-- No cambia datos: todo se deshace al final.
begin;
do $$
declare t text; accion text; rol text;
begin
  foreach rol in array array['anon', 'authenticated'] loop
    if has_schema_privilege(rol, 'catalogo', 'usage') then raise exception '% entra al esquema catalogo', rol; end if;
    execute format('set local role %I', rol);
    foreach t in array array['tiendas', 'categorias', 'productos', 'ofertas', 'precios', 'sincronizaciones', 'vitrina', 'sitemap'] loop
      foreach accion in array array['select 1 from catalogo.%I limit 1', 'delete from catalogo.%I', 'insert into catalogo.%I default values'] loop
        begin
          execute format(accion, t);
          raise exception using errcode = 'P0001', message = format('%s pudo hacer: %s', rol, format(accion, t));
        exception when insufficient_privilege then null;
        end;
      end loop;
    end loop;
    begin
      perform catalogo.armar_vitrina();
      raise exception '% pudo rehacer la vitrina', rol;
    exception when insufficient_privilege then null;
    end;
    if public.catalogo_plp('no-existe') ->> 'total' <> '0' then raise exception 'Respuesta inesperada de catalogo_plp'; end if;
    if public.catalogo_tienda('no-existe') ->> 'total' <> '0' then raise exception 'Respuesta inesperada de catalogo_tienda'; end if;
    if jsonb_typeof(public.catalogo_sitemap()) <> 'array' then raise exception 'Respuesta inesperada de catalogo_sitemap'; end if;
    reset role;
  end loop;
  raise notice 'Permisos correctos';
end $$;
rollback;
