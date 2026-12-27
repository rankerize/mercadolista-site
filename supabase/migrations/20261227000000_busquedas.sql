-- Búsquedas guardadas: lo que la web lee al instante y lo que la gente busca.
-- Los precios son públicos. El registro de búsquedas es anónimo (sin IP ni usuario)
-- y solo se escribe a través de log_search().

create table public.search_pages (
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  city text not null,
  title text not null,
  query text not null,
  origin text not null check (origin in ('catalogo', 'categoria', 'busqueda')),
  offers jsonb not null,
  stores jsonb not null,
  variants jsonb not null default '[]'::jsonb,
  offers_count integer not null default 0,
  stores_count integer not null default 0,
  min_price numeric,
  indexable boolean not null default false,
  refreshed_at timestamptz not null default now(),
  primary key (slug, city)
);
create index search_pages_indexable on public.search_pages (city, slug) where indexable;

create table public.search_terms (
  slug text not null,
  city text not null,
  day date not null,
  query text not null,
  kind text not null check (kind in ('busqueda', 'categoria')),
  hits integer not null default 1,
  max_results integer not null default 0,
  primary key (slug, city, day)
);
create index search_terms_day on public.search_terms (day);

alter table public.search_pages enable row level security;
alter table public.search_terms enable row level security;

create policy search_pages_read on public.search_pages for select to anon, authenticated using (true);

revoke all on public.search_pages, public.search_terms from anon, authenticated;
grant select on public.search_pages to anon, authenticated;
grant all on public.search_pages, public.search_terms to service_role;

create function public.log_search(p_slug text, p_query text, p_city text, p_results integer, p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Bogota')::date;
begin
  -- Nada de correos, teléfonos, enlaces ni textos largos.
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 80 then return; end if;
  if p_query is null or length(p_query) not between 3 and 60 then return; end if;
  if p_query !~ '^[a-z0-9 ]+$' or p_query !~ '[a-z]{2}' then return; end if;
  if p_query ~ '[0-9]{7,}' or p_query ~ '([0-9] ?){9,}' then return; end if;
  if p_city is null or p_city not in ('bogota', 'medellin', 'cali', 'barranquilla', 'cartagena',
    'bucaramanga', 'pereira', 'manizales', 'cucuta', 'ibague', 'santa-marta', 'villavicencio') then return; end if;
  if p_kind is null or p_kind not in ('busqueda', 'categoria') then return; end if;

  update public.search_terms t
     set hits = least(t.hits + 1, 100000),
         max_results = greatest(t.max_results, least(greatest(coalesce(p_results, 0), 0), 5000))
   where t.slug = p_slug and t.city = p_city and t.day = today;
  if found then return; end if;

  -- Tope de términos nuevos por día para que nadie llene la base.
  if (select count(*) from public.search_terms t where t.day = today) >= 3000 then return; end if;

  insert into public.search_terms (slug, city, day, query, kind, max_results)
  values (p_slug, p_city, today, p_query, p_kind, least(greatest(coalesce(p_results, 0), 0), 5000))
  on conflict (slug, city, day) do update set hits = public.search_terms.hits + 1;
end
$$;

revoke all on function public.log_search(text, text, text, integer, text) from public;
grant execute on function public.log_search(text, text, text, integer, text) to anon, authenticated, service_role;

notify pgrst, 'reload schema';
