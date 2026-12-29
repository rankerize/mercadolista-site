-- Lo que necesita la web para armar una página de categoría desde el catálogo.
-- Se puede repetir; va después de esquema.sql y con las tablas ya cargadas o vacías.
-- En Supabase se llama por HTTPS: POST /rest/v1/rpc/catalogo_plp.

-- Lo que va en sitemap-productos.xml: [código, nombre] de lo que venden dos o más cadenas distintas.
-- Éxito y Carulla cuentan como una: son del mismo grupo y casi siempre tienen el mismo precio.
-- El nombre sale de la misma tienda que usa la página de producto (PREFERENCIA en src/lib/producto.ts),
-- aunque ahí esté agotado: así la dirección coincide con la canónica.
-- Se calcula al rehacer la vitrina y se guarda en una sola fila: armarla en cada visita leía unos
-- 230 MB y, en frío, pasaba de los 3 segundos que tiene un visitante.
create table if not exists catalogo.sitemap (
  unica boolean primary key default true check (unica),
  lista jsonb not null,
  hecho timestamptz not null
);

-- La vitrina es lo que se puede mostrar, ya unido y en el orden del árbol: una fila por producto,
-- tienda y ciudad, con la oferta más barata. Se rehace completa después de cada carga y se cambia
-- de un golpe al final, para que las visitas sigan leyendo la anterior mientras tanto.
create or replace function catalogo.armar_vitrina() returns bigint
language plpgsql set search_path = catalogo, pg_temp as $$
declare filas bigint;
begin
  with recursive arbol as (
    select id, array[id] as ruta from categorias where madre_id is null
    union all
    select c.id, a.ruta || c.id from categorias c join arbol a on c.madre_id = a.id
  ), puestos as (
    select id, ruta, row_number() over (order by ruta)::int as desde from arbol
  ), tramos as (
    select m.id, m.desde, max(h.desde) as hasta
    from puestos h cross join unnest(h.ruta) as r(id) join puestos m on m.id = r.id
    group by 1, 2
  )
  update categorias c set desde = t.desde, hasta = t.hasta from tramos t
  where t.id = c.id and (c.desde, c.hasta) is distinct from (t.desde, t.hasta);

  drop table if exists vitrina_nueva;
  create table vitrina_nueva as
  with vigentes as (
    select o.producto_id, o.tienda_id, o.url, o.imagen, o.visto_en, o.nombre_tienda, pr.ciudad, pr.precio, pr.precio_lista,
           min(pr.precio) over (partition by o.producto_id, pr.ciudad) as minimo
    from ofertas o join precios pr on pr.oferta_id = o.id and pr.precio > 0
    -- Solo lo que salió en la última copia completa de su tienda: lo que falta casi siempre está
    -- agotado. De 283 revisadas en las tiendas el 29 de diciembre de 2026, 260 ya no se vendían.
    join (select tienda_id, max(fin) as fin from sincronizaciones where estado = 'completa' group by 1) s
      on s.tienda_id = o.tienda_id and o.visto_en >= s.fin
    where o.activa
  ), kilos as (
    select distinct tienda_id, url from ofertas where activa and nombre_tienda ~* '\mx ?kg\.?\s*$'
  ), creibles as (
    select v.* from vigentes v
    left join kilos k on k.tienda_id = v.tienda_id and k.url = v.url and v.nombre_tienda ~* '\mx ?und\.?\s*$'
    -- Olímpica vende verduras por kilo y por unidad con el mismo enlace, y el enlace abre el kilo.
    where k.url is null
      -- Diez veces más caro que el mismo código de barras en otra oferta es un error de la tienda
      -- (60 g de jamón al precio del kilo). El barato se queda: suele ser un saldo de verdad.
      and v.precio < v.minimo * 10
  ), unicas as (
    select distinct on (producto_id, tienda_id, ciudad) * from creibles order by producto_id, tienda_id, ciudad, precio, url
  )
  select u.ciudad, c.desde as lugar, dense_rank() over (order by c.desde, p.id)::int as prod,
         p.nombre, coalesce(nullif(trim(p.marca), ''), 'Otras marcas') as marca, p.ean,
         u.tienda_id, t.nombre as tienda, u.url, u.imagen, u.precio, u.precio_lista, u.visto_en,
         -- Para las páginas de tienda: en cuántas está y cuánto cuesta en la más barata de las otras.
         count(*) over mismo::int as en_tiendas,
         min(u.precio) over (mismo rows between unbounded preceding and unbounded following exclude current row) as otra_min
  from unicas u
  join productos p on p.id = u.producto_id
  join categorias c on c.id = p.categoria_id
  join tiendas t on t.id = u.tienda_id
  window mismo as (partition by u.ciudad, u.producto_id)
  order by u.ciudad, lugar, prod;
  get diagnostics filas = row_count;

  create index on vitrina_nueva (ciudad, lugar);
  analyze vitrina_nueva;
  analyze categorias;
  -- El sitemap se calcula antes del cambio, porque desde ahí las visitas esperan.
  with elegidos as materialized (
    select ean from (
      select ean, case tienda_id when 'carulla' then 'exito' else tienda_id end as cadena from vitrina_nueva
      where ciudad = 'bogota' and ean is not null and tienda_id in (
        select tienda_id from sincronizaciones where estado = 'completa' group by 1 having max(fin) > now() - interval '3 days')
    ) v group by ean having min(cadena) <> max(cadena)
  ), nombres as (
    select distinct on (e.ean) e.ean, o.nombre_tienda
    from elegidos e join productos p on p.ean = e.ean join ofertas o on o.producto_id = p.id
    order by e.ean, array_position(array['jumbo', 'olimpica', 'exito', 'carulla'], o.tienda_id), o.activa desc, o.url
  )
  insert into sitemap (lista, hecho)
  select coalesce(jsonb_agg(jsonb_build_array(ean, nombre_tienda) order by ean), '[]'), now() from nombres
  on conflict (unica) do update set lista = excluded.lista, hecho = excluded.hecho;

  drop table if exists vitrina;
  alter table vitrina_nueva rename to vitrina;
  return filas;
end $$;
revoke all on function catalogo.armar_vitrina() from public;

select catalogo.armar_vitrina();

-- p_vivo: ofertas que la web acaba de buscar en las tiendas que no están copiadas. Se unen por
-- código de barras (EAN de 13 dígitos) y se filtran, ordenan y paginan junto con las demás.
-- «al_dia» dice de qué tiendas hay una copia completa de los últimos 3 días. Las otras no salen:
-- la web las busca en vivo.
create or replace function public.catalogo_plp(
  p_categoria text, p_ciudad text default 'bogota',
  p_tiendas text[] default '{}', p_marcas text[] default '{}',
  p_min numeric default null, p_max numeric default null, p_descuento boolean default false,
  p_orden text default 'price-asc', p_pagina int default 1, p_por_pagina int default 20,
  p_vivo jsonb default '[]'
) returns jsonb language sql stable security definer
set search_path = catalogo, pg_temp set jit = off set work_mem = '32MB' as $$
with al_dia as materialized (
  select tienda_id from sincronizaciones where estado = 'completa'
  group by 1 having max(fin) > now() - interval '3 days'
), copiadas as materialized (
  select v.prod::text as prod, v.nombre, v.marca, v.ean, v.tienda_id, v.tienda, v.url, v.imagen, v.precio, v.precio_lista, v.visto_en
  from vitrina v
  where v.ciudad = p_ciudad
    and v.lugar between (select desde from categorias where id = p_categoria) and (select hasta from categorias where id = p_categoria)
    and v.tienda_id in (select tienda_id from al_dia)
), recibidas as (
  select * from jsonb_to_recordset(p_vivo) as v(nombre text, marca text, ean text, tienda_id text, tienda text, url text, imagen text, precio numeric, precio_lista numeric)
  where v.precio > 0 and v.tienda_id not in (select tienda_id from al_dia)
), vivas as (
  -- Una oferta por tienda y producto: la más barata.
  select distinct on (prod, tienda_id) * from (
    select coalesce(c.prod, 'v:' || v.tienda_id || ':' || v.url) as prod, coalesce(c.nombre, v.nombre) as nombre,
           coalesce(c.marca, nullif(trim(v.marca), ''), 'Otras marcas') as marca, v.ean, v.tienda_id, v.tienda, v.url, v.imagen,
           v.precio, v.precio_lista, null::timestamptz as visto_en
    from recibidas v
    left join (select distinct ean, prod, nombre, marca from copiadas where ean in (select ean from recibidas)) c on c.ean = v.ean
    where exists (select 1 from copiadas)
  ) x order by prod, tienda_id, precio
), todas as materialized (
  select * from copiadas union all select * from vivas
), elegidas as materialized (
  select * from todas
  where (cardinality(p_tiendas) = 0 or tienda = any (p_tiendas))
    and (cardinality(p_marcas) = 0 or lower(marca) in (select lower(m) from unnest(p_marcas) m))
), filtrados as materialized (
  select *, case when precio_lista > precio then round(100 * (precio_lista - precio) / precio_lista) else 0 end as descuento
  from (
    select prod, min(nombre) as nombre, count(*) as tiendas, min(precio) as precio, max(precio) as precio_max,
           (array_agg(precio_lista order by precio, tienda))[1] as precio_lista
    from elegidas group by prod
  ) p
  where (p_min is null or precio >= p_min) and (p_max is null or precio <= p_max)
    and (not p_descuento or round(100 * (precio_lista - precio) / nullif(precio_lista, 0)) > 0)
), pagina as (
  select prod, row_number() over () as puesto from (
    select prod from filtrados order by
      case p_orden when 'price-desc' then -precio when 'discount-desc' then -descuento when 'name-asc' then 0 else precio end,
      lower(nombre), prod
    limit least(p_por_pagina, 60) offset (greatest(p_pagina, 1) - 1) * least(p_por_pagina, 60)
  ) x
), destacado as (
  -- El que más tiendas tienen y, entre esos, donde más se ahorra. Más del triple suele ser un saldo.
  select prod from filtrados where tiendas >= 2 and precio_max > precio and precio_max <= precio * 3
  order by tiendas desc, precio_max / precio desc, prod limit 1
), fichas as materialized (
  -- El detalle solo se arma para lo que se va a mostrar.
  select e.prod, jsonb_build_object(
    'nombre', min(e.nombre), 'marca', min(e.marca), 'ean', max(e.ean), 'tiendas', count(*), 'precio', min(e.precio),
    'precio_lista', (array_agg(e.precio_lista order by e.precio, e.tienda))[1],
    'tienda', (array_agg(e.tienda order by e.precio, e.tienda))[1],
    'tienda_id', (array_agg(e.tienda_id order by e.precio, e.tienda))[1],
    'url', (array_agg(e.url order by e.precio, e.tienda))[1],
    'imagen', (array_agg(e.imagen order by e.precio, e.tienda) filter (where e.imagen is not null))[1],
    'todas_tiendas', array_agg(e.tienda order by e.precio, e.tienda),
    'todos_precios', array_agg(e.precio order by e.precio, e.tienda),
    'todas_urls', array_agg(e.url order by e.precio, e.tienda)) as ficha
  from elegidas e where e.prod in (select prod from pagina union select prod from destacado)
  group by e.prod
)
select jsonb_build_object(
  'al_dia', coalesce((select jsonb_agg(tienda_id order by tienda_id) from al_dia), '[]'),
  'copiados', (select count(*) from copiadas),
  'fecha', (select min(visto_en) from copiadas),
  'total', (select count(*) from filtrados),
  'tiendas', coalesce((select jsonb_agg(jsonb_build_object('nombre', tienda, 'cuenta', n) order by tienda) from (select tienda, count(*) n from todas group by 1) x), '[]'),
  'marcas', coalesce((select jsonb_agg(jsonb_build_object('nombre', nombre, 'cuenta', n) order by n desc, nombre)
    from (select mode() within group (order by marca) as nombre, count(distinct prod) n from todas group by lower(marca) order by 2 desc, 1 limit 40) x), '[]'),
  'destacado', (select ficha from fichas join destacado using (prod)),
  'productos', coalesce((select jsonb_agg(ficha order by puesto) from pagina join fichas using (prod)), '[]')
)
$$;

-- En Supabase una función nueva de public nace abierta a todos: se cierra y se abre a quien toca.
revoke all on function public.catalogo_plp from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant execute on function public.catalogo_plp to anon, authenticated, service_role;
  end if;
end $$;

-- Todo lo que vende una tienda copiada, con lo que cuesta el mismo producto en las otras.
-- Sin copia completa de los últimos 3 días no devuelve nada: la web usa entonces los precios guardados.
create or replace function public.catalogo_tienda(
  p_tienda text, p_ciudad text default 'bogota', p_categoria text default null, p_marcas text[] default '{}',
  p_min numeric default null, p_max numeric default null, p_descuento boolean default false,
  p_orden text default 'ahorro', p_pagina int default 1, p_por_pagina int default 20
) returns jsonb language sql stable security definer
set search_path = catalogo, pg_temp set jit = off set work_mem = '32MB' as $$
with al_dia as materialized (
  select tienda_id from sincronizaciones where estado = 'completa'
  group by 1 having max(fin) > now() - interval '3 days'
), propias as materialized (
  select v.prod, v.lugar, v.nombre, v.marca, v.ean, v.tienda, v.url, v.imagen, v.precio, v.visto_en, v.en_tiendas, v.otra_min,
         -- Un «antes» de más del 70 % no es creíble.
         case when v.precio_lista > v.precio and v.precio >= v.precio_lista * 0.3 then v.precio_lista end as precio_lista
  from vitrina v
  where v.ciudad = p_ciudad and v.tienda_id = p_tienda and p_tienda in (select tienda_id from al_dia)
), seccion as materialized (
  select * from propias
  where p_categoria is null
     or lugar between (select desde from categorias where id = p_categoria) and (select hasta from categorias where id = p_categoria)
), filtrados as materialized (
  select *, coalesce(round(100 * (precio_lista - precio) / precio_lista), 0) as descuento
  from seccion
  where (cardinality(p_marcas) = 0 or lower(marca) in (select lower(m) from unnest(p_marcas) m))
    and (p_min is null or precio >= p_min) and (p_max is null or precio <= p_max)
    and (not p_descuento or precio_lista is not null)
), pagina as materialized (
  select *, row_number() over () as puesto from (
    select * from filtrados order by
      case p_orden when 'price-asc' then precio when 'price-desc' then -precio when 'discount-desc' then -descuento when 'name-asc' then 0
        -- Primero donde esta tienda es la más barata. Más del triple suele ser un saldo o un error.
        else case when otra_min > precio and otra_min <= precio * 3 then 0 else 1 end end,
      -- Entre esos, lo que venden más tiendas: es lo más conocido. Solo por ahorro ganaban los saldos de Navidad.
      case when p_orden = 'ahorro' then -en_tiendas else 0 end,
      case when p_orden = 'ahorro' and otra_min > precio and otra_min <= precio * 3 then precio / otra_min else 1 end,
      case when p_orden = 'ahorro' then -descuento else 0 end,
      lower(nombre), prod
    limit least(p_por_pagina, 60) offset (greatest(p_pagina, 1) - 1) * least(p_por_pagina, 60)
  ) x
), otras as (
  select v.prod, array_agg(v.tienda order by v.precio, v.tienda) as tiendas,
         array_agg(v.precio order by v.precio, v.tienda) as precios, array_agg(v.url order by v.precio, v.tienda) as urls
  from vitrina v
  where v.ciudad = p_ciudad and v.lugar in (select lugar from pagina) and v.prod in (select prod from pagina)
    and v.tienda_id <> p_tienda and v.tienda_id in (select tienda_id from al_dia)
  group by v.prod
), lugares as (
  select lugar, count(*) as n from propias group by lugar
), madre as (
  -- Para navegar: las hijas de la categoría abierta; en una hoja, sus hermanas; sin categoría, los departamentos.
  select case when exists (select 1 from categorias where madre_id = p_categoria) then p_categoria
              else (select madre_id from categorias where id = p_categoria) end as id
)
select jsonb_build_object(
  'copiados', (select count(*) from propias),
  'fecha', (select min(visto_en) from propias),
  'total', (select count(*) from filtrados),
  'categorias', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'cuenta', n) order by n desc, id)
    from (select c.id, sum(l.n) as n from categorias c join lugares l on l.lugar between c.desde and c.hasta
          where c.madre_id is not distinct from (select id from madre) group by 1) x), '[]'),
  'marcas', coalesce((select jsonb_agg(jsonb_build_object('nombre', nombre, 'cuenta', n) order by n desc, nombre)
    from (select mode() within group (order by marca) as nombre, count(*) as n from seccion group by lower(marca) order by 2 desc, 1 limit 40) x), '[]'),
  'productos', coalesce((select jsonb_agg(jsonb_build_object(
      'nombre', p.nombre, 'marca', p.marca, 'ean', p.ean, 'precio', p.precio, 'precio_lista', p.precio_lista,
      'tienda', p.tienda, 'tienda_id', p_tienda, 'url', p.url, 'imagen', p.imagen,
      'todas_tiendas', array[p.tienda] || coalesce(o.tiendas, '{}'),
      'todos_precios', array[p.precio] || coalesce(o.precios, '{}'),
      'todas_urls', array[p.url] || coalesce(o.urls, '{}')) order by p.puesto)
    from pagina p left join otras o using (prod)), '[]')
)
$$;

revoke all on function public.catalogo_tienda from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant execute on function public.catalogo_tienda to anon, authenticated, service_role;
  end if;
end $$;

-- Vacía si la lista tiene más de 3 días: la web sigue entonces con la última que leyó.
create or replace function public.catalogo_sitemap() returns jsonb language sql stable security definer
set search_path = catalogo, pg_temp as $$
  select coalesce((select lista from sitemap where hecho > now() - interval '3 days'), '[]')
$$;

revoke all on function public.catalogo_sitemap from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant execute on function public.catalogo_sitemap to anon, authenticated, service_role;
  end if;
end $$;
