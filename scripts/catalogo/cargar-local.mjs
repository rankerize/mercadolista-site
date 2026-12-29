// Carga en la base LOCAL de prueba lo que dejó un sync-*.mjs y, si existe, repartir.mjs.
// Uso: node scripts/catalogo/cargar-local.mjs <carpeta> [contenedor]
//      node scripts/catalogo/cargar-local.mjs <carpeta> --sql   # solo deja <carpeta>/carga.sql (lo usa vps/copiar.sh)
//
// La base necesita antes esquema.sql y plp.sql (y mover-a-esquema.sql si las tablas estaban en public).
// Se puede repetir sin duplicar. Todo va en una transacción: si algo falla, no queda nada a medias.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TIENDAS } from './tiendas.mjs';

const [dir, container = 'catalogo-fase0'] = process.argv.slice(2);
if (!dir) {
  console.error('Falta la carpeta con productos.csv y resumen.json');
  process.exit(1);
}
const summary = JSON.parse(readFileSync(join(dir, 'resumen.json'), 'utf8'));
const csv = readFileSync(join(dir, 'productos.csv'), 'utf8');

const text = (value) => (value == null ? 'null' : `'${String(value).replace(/'/g, "''")}'`);
const store = text(summary.tienda);
const city = text(summary.ciudad);
const problems = [summary.bloqueo, ...summary.fallos, ...summary.huecos.map((h) => `hueco en precios ${h.rango.join(' a ')}`)].filter(Boolean);

// Cada oferta guarda la categoría de TaxCo que le dio su tienda; el producto toma la mejor de
// todas: antes una hoja que una sección, y entre iguales la que repiten más tiendas.
const taxcoCsv = join(dir, 'categorias-taxco.csv');
const taxonomy = JSON.parse(readFileSync(join(import.meta.dirname, '../../src/data/taxco-tree.json'), 'utf8'));
const categoriesSql = !existsSync(taxcoCsv) ? '-- Sin categorias-taxco.csv: se conservan las categorías que hubiera.' : `
insert into categorias (id, madre_id, slug, nombre, nivel, es_hoja) values
${Object.values(taxonomy.nodes).map((n) => `(${[n.id, n.parentId, n.slugPath, n.name].map(text).join(',')},${n.level},${n.childIds.length === 0})`).join(',\n')}
on conflict (id) do update set madre_id = excluded.madre_id, slug = excluded.slug,
  nombre = excluded.nombre, nivel = excluded.nivel, es_hoja = excluded.es_hoja;

create temp table carga_categorias (sku text primary key, categoria_id text, slug text, nivel text) on commit drop;
copy carga_categorias from stdin with (format csv);
${readFileSync(taxcoCsv, 'utf8')}\\.
update ofertas o set categoria_id = cc.categoria_id
from carga c left join carga_categorias cc on cc.sku = c.sku
where o.tienda_id = ${store} and o.sku = c.sku and o.categoria_id is distinct from cc.categoria_id;

with votos as (
  select o.producto_id, o.categoria_id, count(distinct o.tienda_id) as tiendas
  from ofertas o where o.producto_id in (select producto_id from carga) and o.categoria_id is not null
  group by 1, 2
), mejor as (
  select distinct on (v.producto_id) v.producto_id, v.categoria_id
  from votos v join categorias k on k.id = v.categoria_id
  order by v.producto_id, k.es_hoja desc, v.tiendas desc, k.nivel desc, v.categoria_id
), nuevo as (
  select distinct c.producto_id, m.categoria_id from carga c left join mejor m using (producto_id)
)
update productos p set categoria_id = n.categoria_id
from nuevo n where p.id = n.producto_id and p.categoria_id is distinct from n.categoria_id;`;

const sql = `
begin;
set local search_path = catalogo, public;
-- El contenedor de Supabase tiene 64 MB de memoria compartida y el VPS solo 2 núcleos.
set local max_parallel_workers_per_gather = 0;
-- Jumbo pone códigos internos en el campo EAN, y unían productos distintos (una camiseta de
-- niño con un conjunto de niña). Solo vale un GTIN con dígito de control correcto y que no
-- sea de uso interno de la tienda. UPC y EAN-13 quedan en la misma forma de 13 dígitos.
create function pg_temp.gtin(code text) returns text language sql immutable as $$
  select case
    when code !~ '^([0-9]{8}|[0-9]{12,14})$' then null
    when length(code) = 8 and code ~ '^[02]' then null
    when length(code) > 8 and lpad(code, 14, '0') ~ '^0(2|02|04)' then null
    when (select sum(substr(lpad(code, 14, '0'), i, 1)::int * case when i % 2 = 1 then 3 else 1 end)
          from generate_series(1, 14) i) % 10 <> 0 then null
    when length(code) = 8 then code
    else regexp_replace(lpad(code, 14, '0'), '^0', '')
  end
$$;
create temp table carga (
  sku text, ean text, nombre text, marca text, vendedor text,
  url text, imagen text, precio numeric, precio_lista numeric, producto_id uuid
) on commit drop;
copy carga (sku, ean, nombre, marca, vendedor, url, imagen, precio, precio_lista) from stdin with (format csv);
${csv}\\.
update carga set ean = pg_temp.gtin(ean);
analyze carga;

insert into tiendas (id, nombre, motor, sitio)
values (${[summary.tienda, TIENDAS[summary.tienda].nombre, TIENDAS[summary.tienda].motor, TIENDAS[summary.tienda].sitio].map(text).join(', ')})
on conflict (id) do nothing;

-- Con EAN: el producto se comparte entre tiendas.
insert into productos (ean, nombre, marca)
select distinct on (ean) ean, nombre, marca from carga where ean is not null order by ean, sku
on conflict (ean) do nothing;
update carga c set producto_id = p.id from productos p where p.ean = c.ean;

-- Sin EAN: se conserva el producto que ya tenía la oferta, o se crea uno propio.
update carga c set producto_id = o.producto_id
from ofertas o where c.producto_id is null and o.tienda_id = ${store} and o.sku = c.sku;
update carga set producto_id = gen_random_uuid() where producto_id is null;
insert into productos (id, nombre, marca)
select producto_id, nombre, marca from carga where ean is null
on conflict (id) do nothing;

insert into ofertas (producto_id, tienda_id, sku, vendedor, nombre_tienda, url, imagen, activa, visto_en)
select producto_id, ${store}, sku, vendedor, nombre, url, imagen, precio is not null, ${text(summary.fin)} from carga
on conflict (tienda_id, sku) do update set
  producto_id = excluded.producto_id, vendedor = excluded.vendedor, nombre_tienda = excluded.nombre_tienda,
  url = excluded.url, imagen = excluded.imagen, activa = excluded.activa, visto_en = excluded.visto_en;

${categoriesSql}

insert into precios (oferta_id, ciudad, precio, precio_lista, medido_en)
select o.id, ${city}, c.precio, c.precio_lista, ${text(summary.fin)}
from carga c join ofertas o on o.tienda_id = ${store} and o.sku = c.sku
where c.precio is not null
on conflict (oferta_id, ciudad) do update set
  precio = excluded.precio, precio_lista = excluded.precio_lista, medido_en = excluded.medido_en;
-- Sin estadísticas al día, este borrado tarda minutos al cargar la segunda tienda.
analyze carga;
analyze ofertas;
analyze precios;
-- Lo que ya no se vende en la ciudad no conserva un precio viejo.
delete from precios p using ofertas o, carga c
where p.oferta_id = o.id and o.tienda_id = ${store} and o.sku = c.sku and p.ciudad = ${city} and c.precio is null;

-- Cada pasada se salta unos pocos productos al cambiar de página, y no siempre los mismos:
-- faltar una noche no significa que ya no se venda.
${summary.completa ? `
with retiradas as (
  update ofertas set activa = false
  where tienda_id = ${store} and activa and visto_en < ${text(summary.fin)}::timestamptz - interval '3 days'
  returning id
)
delete from precios where oferta_id in (select id from retiradas);` : '-- Pasada incompleta: no se retira nada.'}

insert into sincronizaciones (tienda_id, inicio, fin, estado, filas, error)
values (${store}, ${text(summary.inicio)}, ${text(summary.fin)}, ${text(summary.completa ? 'completa' : 'incompleta')},
  (select count(*) from carga), ${text(problems.length ? problems.join(' | ').slice(0, 2000) : null)});
-- Al final, porque cambiar la vitrina detiene las visitas hasta que se confirma la carga.
select armar_vitrina() as vitrina;
commit;
set search_path = catalogo;

select (select count(*) from productos) as productos,
       (select count(categoria_id) from productos) as con_categoria,
       (select count(*) from ofertas where tienda_id = ${store}) as ofertas,
       (select count(*) from ofertas where tienda_id = ${store} and activa) as activas,
       (select count(*) from precios) as precios;
`;

if (container === '--sql') {
  writeFileSync(join(dir, 'carga.sql'), sql);
  process.exit(0);
}
const res = spawnSync(
  'docker',
  ['exec', '-i', container, 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-q', '-v', 'ON_ERROR_STOP=1'],
  { input: sql, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
);
process.stdout.write(res.stdout || '');
process.stderr.write(res.stderr || '');
process.exit(res.status ?? 1);
