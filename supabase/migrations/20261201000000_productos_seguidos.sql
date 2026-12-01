-- Seguimiento de productos: cada persona guarda ofertas y su historial de precios.
-- Requiere 20261130000000_listas_y_usuarios.sql (usa el esquema `private`).
--
-- No lleva begin/commit: aplicar con `psql -v ON_ERROR_STOP=1 --single-transaction`.

create table public.tracked_products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  store_id text not null check (char_length(store_id) between 1 and 60),
  store_name text not null check (char_length(store_name) between 1 and 120),
  product_name text not null check (char_length(product_name) between 1 and 400),
  brand text check (char_length(brand) <= 120),
  ean text check (char_length(ean) <= 32),
  url text not null check (url ~* '^https?://' and char_length(url) <= 2000),
  image text check (image is null or (image ~* '^https?://' and char_length(image) <= 2000)),
  city text not null default 'bogota' check (char_length(city) between 1 and 60),
  initial_price numeric not null check (initial_price > 0),
  created_at timestamptz not null default now(),
  -- El precio depende de la ciudad: la misma URL se puede seguir en dos ciudades.
  unique (user_id, url, city)
);

-- Historial. La persona solo lo lee: lo escribe la base (precio inicial) y,
-- más adelante, el revisor de precios con la service_role.
create table public.price_history (
  id bigint generated always as identity primary key,
  tracked_id uuid not null references public.tracked_products (id) on delete cascade,
  price numeric not null check (price > 0),
  list_price numeric check (list_price > 0),
  checked_at timestamptz not null default now()
);
create index price_history_tracked_idx on public.price_history (tracked_id, checked_at);

-- El registro está abierto: se limita cuántos productos puede seguir una persona,
-- porque cada uno implicará consultas periódicas a las tiendas.
create function private.limit_tracked_products() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.tracked_products t where t.user_id = new.user_id) >= 100 then
    raise exception 'Llegaste al límite de 100 productos seguidos' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger tracked_products_limit before insert on public.tracked_products
  for each row execute function private.limit_tracked_products();

create function private.record_initial_price() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.price_history (tracked_id, price, checked_at)
  values (new.id, new.initial_price, new.created_at);
  return null;
end $$;

create trigger tracked_products_initial_price after insert on public.tracked_products
  for each row execute function private.record_initial_price();

revoke all on function private.limit_tracked_products(), private.record_initial_price() from public;

revoke all on public.tracked_products, public.price_history from anon, authenticated;
alter table public.tracked_products enable row level security;
alter table public.price_history enable row level security;

grant select, delete on public.tracked_products to authenticated;
grant insert (store_id, store_name, product_name, brand, ean, url, image, city, initial_price)
  on public.tracked_products to authenticated;
create policy tracked_select on public.tracked_products for select to authenticated
  using (user_id = (select auth.uid()));
create policy tracked_insert on public.tracked_products for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy tracked_delete on public.tracked_products for delete to authenticated
  using (user_id = (select auth.uid()));

grant select on public.price_history to authenticated;
create policy price_history_select on public.price_history for select to authenticated
  using (exists (select 1 from public.tracked_products t
                 where t.id = tracked_id and t.user_id = (select auth.uid())));
