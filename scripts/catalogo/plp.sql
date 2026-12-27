-- Lo que necesita la web para armar una página de categoría desde el catálogo.
-- Se puede repetir. En Supabase se llama por HTTPS: POST /rest/v1/rpc/catalogo_plp.
create index if not exists productos_categoria on productos (categoria_id);

alter table categorias enable row level security;
drop policy if exists "lectura publica categorias" on categorias;
create policy "lectura publica categorias" on categorias for select using (true);

-- p_vivo: ofertas que la web acaba de buscar en las tiendas que no están copiadas. Se unen por
-- código de barras (EAN de 13 dígitos) y se filtran, ordenan y paginan junto con las demás.
create or replace function catalogo_plp(
  p_categoria text, p_ciudad text default 'bogota',
  p_tiendas text[] default '{}', p_marcas text[] default '{}',
  p_min numeric default null, p_max numeric default null, p_descuento boolean default false,
  p_orden text default 'price-asc', p_pagina int default 1, p_por_pagina int default 20,
  p_vivo jsonb default '[]'
) returns jsonb language sql stable set search_path = public set jit = off set work_mem = '32MB' as $$
with recursive rama as (
  select id from categorias where id = p_categoria
  union all
  select c.id from categorias c join rama r on c.madre_id = r.id
), copiadas as (
  select p.id::text as prod, p.nombre, p.marca, p.ean, t.id as tienda_id, t.nombre as tienda, o.url, o.imagen,
         pr.precio, pr.precio_lista, o.visto_en
  from productos p
  join ofertas o on o.producto_id = p.id and o.activa
  join precios pr on pr.oferta_id = o.id and pr.ciudad = p_ciudad and pr.precio > 0
  join tiendas t on t.id = o.tienda_id
  where p.categoria_id in (select id from rama)
), vivas as (
  select coalesce(c.prod, 'v:' || v.tienda_id || ':' || v.url) as prod, coalesce(c.nombre, v.nombre) as nombre,
         coalesce(c.marca, v.marca) as marca, v.ean, v.tienda_id, v.tienda, v.url, v.imagen,
         v.precio, v.precio_lista, null::timestamptz as visto_en
  from jsonb_to_recordset(p_vivo) as v(nombre text, marca text, ean text, tienda_id text, tienda text, url text, imagen text, precio numeric, precio_lista numeric)
  left join (select distinct on (ean) ean, prod, nombre, marca from copiadas where ean is not null order by ean, prod) c on c.ean = v.ean
  where v.precio > 0 and exists (select 1 from copiadas)
), todas as (
  -- Una oferta por tienda y producto: la más barata.
  select distinct on (prod, tienda_id) prod, nombre, coalesce(nullif(trim(marca), ''), 'Otras marcas') as marca,
         ean, tienda_id, tienda, url, imagen, precio, precio_lista, visto_en
  from (select * from copiadas union all select * from vivas) u
  order by prod, tienda_id, precio
), productos_f as (
  select prod, min(nombre) as nombre, min(marca) as marca, max(ean) as ean, count(*) as tiendas,
         min(precio) as precio, max(precio) as precio_max,
         (array_agg(precio_lista order by precio, tienda))[1] as precio_lista,
         (array_agg(tienda order by precio, tienda))[1] as tienda,
         (array_agg(tienda_id order by precio, tienda))[1] as tienda_id,
         (array_agg(url order by precio, tienda))[1] as url,
         (array_agg(imagen order by precio, tienda) filter (where imagen is not null))[1] as imagen,
         array_agg(tienda order by precio, tienda) as todas_tiendas,
         array_agg(precio order by precio, tienda) as todos_precios,
         array_agg(url order by precio, tienda) as todas_urls
  from todas
  where (cardinality(p_tiendas) = 0 or tienda = any (p_tiendas))
    and (cardinality(p_marcas) = 0 or lower(marca) in (select lower(m) from unnest(p_marcas) m))
  group by prod
), filtrados as (
  select *, case when precio_lista > precio then round(100 * (precio_lista - precio) / precio_lista) else 0 end as descuento
  from productos_f
  where (p_min is null or precio >= p_min) and (p_max is null or precio <= p_max)
    and (not p_descuento or round(100 * (precio_lista - precio) / nullif(precio_lista, 0)) > 0)
), ordenados as (
  select *, row_number() over (order by
    case when p_orden = 'price-desc' then -precio when p_orden = 'discount-desc' then -descuento when p_orden = 'name-asc' then 0 else precio end,
    lower(nombre), prod) as puesto
  from filtrados
), destacado as (
  -- El que más tiendas tienen y, entre esos, donde más se ahorra. Más del triple suele ser un saldo.
  select * from filtrados where tiendas >= 2 and precio_max > precio and precio_max <= precio * 3
  order by tiendas desc, precio_max / precio desc, prod limit 1
)
select jsonb_build_object(
  'copiados', (select count(distinct prod) from copiadas),
  'fecha', (select min(visto_en) from copiadas),
  'total', (select count(*) from filtrados),
  'tiendas', coalesce((select jsonb_agg(jsonb_build_object('nombre', tienda, 'cuenta', n) order by tienda) from (select tienda, count(*) n from todas group by 1) x), '[]'),
  'marcas', coalesce((select jsonb_agg(jsonb_build_object('nombre', nombre, 'cuenta', n) order by n desc, nombre)
    from (select mode() within group (order by marca) as nombre, count(distinct prod) n from todas group by lower(marca) order by 2 desc, 1 limit 40) x), '[]'),
  'destacado', (select to_jsonb(d) from destacado d),
  'productos', coalesce((select jsonb_agg(to_jsonb(o) order by puesto) from ordenados o
    where puesto > (greatest(p_pagina, 1) - 1) * least(p_por_pagina, 60) and puesto <= greatest(p_pagina, 1) * least(p_por_pagina, 60)), '[]')
)
$$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    grant select on categorias to anon, authenticated;
    grant execute on function catalogo_plp to anon, authenticated;
  end if;
end $$;
