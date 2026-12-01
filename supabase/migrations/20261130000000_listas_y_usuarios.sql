-- Mercado Lista: usuarios, perfiles y listas colaborativas en Supabase.
-- Equivale a las colecciones de Firestore `user_profiles`, `shared_lists`
-- y `users/{uid}/lists`. Las cuentas viven en auth.users.
--
-- No lleva begin/commit: aplicar con `psql -v ON_ERROR_STOP=1 --single-transaction`.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- ---------------------------------------------------------------- Tablas

-- Relación entre el UID de Firebase y la cuenta nueva. Solo para la migración.
create table private.firebase_user_map (
  firebase_uid text primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text,
  telefono text,
  ciudad_principal text,
  direccion_principal text,
  barrio_principal text,
  direccion_secundaria text,
  barrio_secundario text,
  notas_ubicacion text,
  updated_at timestamptz not null default now()
);

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  firebase_id text unique,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nombre text not null default 'Sin título',
  ciudad text not null default 'bogota',
  tipo text not null default 'mercado' check (tipo in ('mercado', 'receta')),
  porciones numeric check (porciones > 0),
  descripcion text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lists_owner_idx on public.lists (owner_id);

-- En Firestore los productos son un arreglo dentro de la lista. Aquí cada uno es
-- una fila, así dos personas pueden marcar productos distintos sin pisarse.
create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists (id) on delete cascade,
  posicion integer not null default 0,
  nombre text not null default '',
  marca text not null default 'TODAS',
  formato text not null default 'unidades' check (formato in ('gramos', 'mililitros', 'unidades')),
  cantidad numeric not null default 1 check (cantidad > 0),
  comprado boolean not null default false,
  added_by uuid references auth.users (id) on delete set null,
  added_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index list_items_list_idx on public.list_items (list_id, posicion);

create table public.list_members (
  list_id uuid not null references public.lists (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  nombre text not null default 'Usuario',
  joined_at timestamptz not null default now(),
  primary key (list_id, user_id)
);
create index list_members_user_idx on public.list_members (user_id);

create table public.list_invites (
  list_id uuid not null references public.lists (id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email like '%_@_%'),
  invited_at timestamptz not null default now(),
  primary key (list_id, email)
);
create index list_invites_email_idx on public.list_invites (email);

create table public.list_share_links (
  list_id uuid primary key references public.lists (id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', '')
);

-- ---------------------------------------------------- Funciones de apoyo
-- security definer: evitan que las políticas se consulten entre sí en bucle.

create function private.display_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    nullif(u.raw_user_meta_data ->> 'full_name', ''),
    nullif(u.raw_user_meta_data ->> 'name', ''),
    nullif(split_part(u.email, '@', 1), ''),
    'Usuario')
  from auth.users u where u.id = p_user
$$;

-- Solo correos confirmados dan acceso por invitación.
create function private.current_confirmed_email() returns text
language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u
  where u.id = auth.uid() and u.email_confirmed_at is not null
$$;

create function private.is_owner(p_list uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lists l where l.id = p_list and l.owner_id = auth.uid())
$$;

create function private.can_access(p_list uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_owner(p_list)
    or exists (select 1 from public.list_members m
               where m.list_id = p_list and m.user_id = auth.uid())
    or exists (select 1 from public.list_invites i
               where i.list_id = p_list and i.email = private.current_confirmed_email())
$$;

-- -------------------------------------------------------------- Triggers

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();
create trigger lists_touch before update on public.lists
  for each row execute function private.touch_updated_at();
create trigger list_items_touch before update on public.list_items
  for each row execute function private.touch_updated_at();

-- Cada lista nueva queda con su dueño como miembro y con un enlace para compartir.
-- En listas migradas el token es el ID de Firebase: los enlaces ya enviados sirven.
create function private.on_list_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.list_members (list_id, user_id, nombre)
  values (new.id, new.owner_id, coalesce(private.display_name(new.owner_id), 'Usuario'));

  if new.firebase_id is null then
    insert into public.list_share_links (list_id) values (new.id);
  else
    insert into public.list_share_links (list_id, token) values (new.id, new.firebase_id);
  end if;
  return null;
end $$;

create trigger lists_created after insert on public.lists
  for each row execute function private.on_list_created();

-- El autor lo pone la base, no el navegador. La migración (sin sesión) lo conserva.
create function private.set_item_author() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.added_by := auth.uid();
    new.added_by_name := private.display_name(auth.uid());
  end if;
  return new;
end $$;

create trigger list_items_author before insert on public.list_items
  for each row execute function private.set_item_author();

-- Cambiar productos actualiza la fecha de la lista (no durante la migración).
create function private.touch_parent_list() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    update public.lists set updated_at = now()
    where id = case when tg_op = 'DELETE' then old.list_id else new.list_id end;
  end if;
  return null;
end $$;

create trigger list_items_touch_parent after insert or update or delete on public.list_items
  for each row execute function private.touch_parent_list();

-- Quitar a un miembro también quita su invitación por correo.
create function private.on_member_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.list_invites i
  using auth.users u
  where u.id = old.user_id and i.list_id = old.list_id and i.email = lower(u.email);
  return null;
end $$;

create trigger list_members_removed after delete on public.list_members
  for each row execute function private.on_member_removed();

-- ------------------------------------------------- Acciones desde la app

-- Unirse con el enlace /?listaId=<token>
create function public.join_list(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_list uuid;
begin
  if auth.uid() is null then
    raise exception 'Inicia sesión para unirte' using errcode = '42501';
  end if;
  select s.list_id into v_list from public.list_share_links s where s.token = p_token;
  if v_list is null then
    raise exception 'Enlace no válido' using errcode = 'P0002';
  end if;
  insert into public.list_members (list_id, user_id, nombre)
  values (v_list, auth.uid(), coalesce(private.display_name(auth.uid()), 'Usuario'))
  on conflict do nothing;
  return v_list;
end $$;

create function public.leave_list(p_list_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.is_owner(p_list_id) then
    raise exception 'No puedes salir de esta lista' using errcode = '42501';
  end if;
  delete from public.list_members where list_id = p_list_id and user_id = auth.uid();
  delete from public.list_invites
  where list_id = p_list_id and email = private.current_confirmed_email();
end $$;

-- Invalida el enlace anterior. Úsalo después de quitar a alguien.
create function public.rotate_share_link(p_list_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text;
begin
  if not private.is_owner(p_list_id) then
    raise exception 'Solo el dueño puede cambiar el enlace' using errcode = '42501';
  end if;
  update public.list_share_links set token = replace(gen_random_uuid()::text, '-', '')
  where list_id = p_list_id returning token into v_token;
  return v_token;
end $$;

revoke all on all functions in schema private from public;
grant execute on function private.is_owner(uuid), private.can_access(uuid) to authenticated;

revoke all on function public.join_list(text), public.leave_list(uuid),
  public.rotate_share_link(uuid) from public, anon;
grant execute on function public.join_list(text), public.leave_list(uuid),
  public.rotate_share_link(uuid) to authenticated;

-- ------------------------------------------------------ Permisos y RLS
-- Supabase da permisos amplios por defecto en public: se quitan y se dan los justos.

revoke all on public.profiles, public.lists, public.list_items, public.list_members,
  public.list_invites, public.list_share_links from anon, authenticated;

alter table public.profiles enable row level security;
alter table public.lists enable row level security;
alter table public.list_items enable row level security;
alter table public.list_members enable row level security;
alter table public.list_invites enable row level security;
alter table public.list_share_links enable row level security;

-- Perfiles: cada quien ve y edita solo el suyo.
grant select, delete on public.profiles to authenticated;
grant insert (id, nombre, telefono, ciudad_principal, direccion_principal, barrio_principal,
  direccion_secundaria, barrio_secundario, notas_ubicacion) on public.profiles to authenticated;
grant update (id, nombre, telefono, ciudad_principal, direccion_principal, barrio_principal,
  direccion_secundaria, barrio_secundario, notas_ubicacion) on public.profiles to authenticated;
create policy profiles_own on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Listas: owner_id y firebase_id no se pueden cambiar desde la app.
grant select, delete on public.lists to authenticated;
grant insert (id, owner_id, nombre, ciudad, tipo, porciones, descripcion)
  on public.lists to authenticated;
grant update (nombre, ciudad, tipo, porciones, descripcion) on public.lists to authenticated;
create policy lists_select on public.lists for select to authenticated
  using (owner_id = (select auth.uid()) or private.can_access(id));
create policy lists_insert on public.lists for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy lists_update on public.lists for update to authenticated
  using (private.can_access(id)) with check (private.can_access(id));
create policy lists_delete on public.lists for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Productos: dueño y colaboradores.
grant select, delete on public.list_items to authenticated;
grant insert (id, list_id, posicion, nombre, marca, formato, cantidad, comprado)
  on public.list_items to authenticated;
grant update (posicion, nombre, marca, formato, cantidad, comprado)
  on public.list_items to authenticated;
create policy list_items_access on public.list_items for all to authenticated
  using (private.can_access(list_id)) with check (private.can_access(list_id));

-- Miembros: solo se entra con join_list; el dueño puede quitar a otros.
grant select, delete on public.list_members to authenticated;
create policy list_members_select on public.list_members for select to authenticated
  using (private.can_access(list_id));
create policy list_members_delete on public.list_members for delete to authenticated
  using (private.is_owner(list_id) and user_id <> (select auth.uid()));

-- Invitaciones: quien tiene acceso invita; solo el dueño las retira.
grant select, delete on public.list_invites to authenticated;
grant insert (list_id, email) on public.list_invites to authenticated;
create policy list_invites_select on public.list_invites for select to authenticated
  using (private.can_access(list_id));
create policy list_invites_insert on public.list_invites for insert to authenticated
  with check (private.can_access(list_id));
create policy list_invites_delete on public.list_invites for delete to authenticated
  using (private.is_owner(list_id));

grant select on public.list_share_links to authenticated;
create policy list_share_links_select on public.list_share_links for select to authenticated
  using (private.can_access(list_id));

-- ----------------------------------------------------------- Tiempo real
-- Reemplaza a onSnapshot de Firestore.
alter publication supabase_realtime add table public.lists, public.list_items, public.list_members;
