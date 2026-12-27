-- Se ejecuta después de la migración, dentro de una transacción que termina en ROLLBACK.
do $$
declare
  n integer;
begin
  insert into public.search_pages (slug, city, title, query, origin, offers, stores)
  values ('prueba-rls', 'bogota', 'Prueba', 'prueba', 'catalogo', '[]', '[]');

  execute 'set local role anon';

  select count(*) into n from public.search_pages where slug = 'prueba-rls';
  assert n = 1, 'anon debe poder leer las páginas';

  begin
    insert into public.search_pages (slug, city, title, query, origin, offers, stores)
    values ('falso', 'bogota', 'x', 'x', 'catalogo', '[]', '[]');
    assert false, 'anon no puede inventar precios';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.search_pages set title = 'x' where slug = 'prueba-rls';
    assert false, 'anon no puede cambiar precios';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.search_pages;
    assert false, 'anon no puede borrar';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.search_terms;
    assert false, 'anon no puede leer lo que la gente busca';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.search_terms (slug, city, day, query, kind) values ('x', 'bogota', current_date, 'x', 'busqueda');
    assert false, 'anon solo registra con la función';
  exception when insufficient_privilege then null;
  end;

  perform public.log_search('leche-rara', 'leche rara', 'bogota', 12, 'busqueda');
  perform public.log_search('leche-rara', 'leche rara', 'bogota', 8, 'busqueda');
  -- Todo esto debe ignorarse.
  perform public.log_search('correo', 'juan@correo.com', 'bogota', 1, 'busqueda');
  perform public.log_search('telefono', '300 123 4567', 'bogota', 1, 'busqueda');
  perform public.log_search('numero', 'cedula 1020304050', 'bogota', 1, 'busqueda');
  perform public.log_search('MAL SLUG', 'leche', 'bogota', 1, 'busqueda');
  perform public.log_search('ciudad', 'leche', 'narnia', 1, 'busqueda');
  perform public.log_search('tipo', 'leche', 'bogota', 1, 'otro');
  perform public.log_search('largo', repeat('a', 61), 'bogota', 1, 'busqueda');
  perform public.log_search('html', '<script>', 'bogota', 1, 'busqueda');

  execute 'reset role';

  select count(*) into n from public.search_terms;
  assert n = 1, format('solo debía quedar un término, hay %s', n);
  select hits into n from public.search_terms where slug = 'leche-rara';
  assert n = 2, 'las repeticiones suman';
  select max_results into n from public.search_terms where slug = 'leche-rara';
  assert n = 12, 'se conserva el mayor número de resultados';

  raise notice 'PRUEBAS DE BUSQUEDAS: TODAS PASARON';
end
$$;
