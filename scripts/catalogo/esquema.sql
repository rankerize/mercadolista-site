-- Tablas del catálogo propio. Se puede repetir. Después va plp.sql.
--
-- Viven en el esquema «catalogo» y no en «public»: en Supabase toda tabla nueva de public nace
-- con permisos de lectura y escritura para visitantes. Este esquema no se expone en la API
-- (PGRST_DB_SCHEMAS) ni da permisos a nadie; la web solo entra por public.catalogo_plp.
create schema if not exists catalogo;
revoke all on schema catalogo from public;

create table if not exists catalogo.tiendas (
  id text primary key,
  nombre text not null,
  motor text not null check (motor in ('vtex', 'algolia', 'falabella', 'bloomreach')),
  sitio text not null,
  activa boolean not null default true
);

-- Las bases creadas antes de PriceSmart no admiten su motor.
alter table catalogo.tiendas drop constraint if exists tiendas_motor_check;
alter table catalogo.tiendas add constraint tiendas_motor_check check (motor in ('vtex', 'algolia', 'falabella', 'bloomreach'));

-- Árbol TaxCo. Una sección ocupa los lugares de «desde» a «hasta», así que una página lee un
-- tramo seguido de la vitrina en vez de recorrer el árbol.
create table if not exists catalogo.categorias (
  id text primary key,
  madre_id text,
  slug text not null,
  nombre text not null,
  nivel int not null,
  es_hoja boolean not null
);
alter table catalogo.categorias add column if not exists desde int, add column if not exists hasta int;
create index if not exists categorias_madre on catalogo.categorias (madre_id);

create table if not exists catalogo.productos (
  id uuid primary key default gen_random_uuid(),
  ean text unique,                           -- une la misma referencia entre tiendas
  nombre text not null,
  marca text,
  categoria_id text,                         -- CatId del árbol TaxCo
  cantidad numeric,
  formato text check (formato in ('gramos', 'mililitros', 'unidades')),
  creado_en timestamptz not null default now()
);

create table if not exists catalogo.ofertas (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid references catalogo.productos(id) on delete set null,
  tienda_id text not null references catalogo.tiendas(id),
  sku text not null,
  vendedor text,
  nombre_tienda text not null,
  url text not null,
  imagen text,
  activa boolean not null default true,
  visto_en timestamptz not null default now(),
  categoria_id text,                         -- la que le dio su tienda
  unique (tienda_id, sku)
);
create index if not exists ofertas_producto on catalogo.ofertas (producto_id);

create table if not exists catalogo.precios (
  oferta_id uuid not null references catalogo.ofertas(id) on delete cascade,
  ciudad text not null,
  precio numeric not null,
  precio_lista numeric,
  medido_en timestamptz not null default now(),
  primary key (oferta_id, ciudad)
);

create table if not exists catalogo.sincronizaciones (
  id bigserial primary key,
  tienda_id text references catalogo.tiendas(id),
  inicio timestamptz not null default now(),
  fin timestamptz,
  estado text not null default 'en_curso',
  filas integer not null default 0,
  error text
);

revoke all on all tables in schema catalogo from public;
revoke all on all sequences in schema catalogo from public;
