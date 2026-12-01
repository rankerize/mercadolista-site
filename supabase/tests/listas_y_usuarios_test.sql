-- Pruebas de permisos con usuarios ficticios.
-- Se ejecutan DESPUÉS de la migración, dentro de una transacción que se deshace:
--
--   ( echo 'begin;'
--     cat supabase/migrations/20261130000000_listas_y_usuarios.sql
--     cat supabase/tests/listas_y_usuarios_test.sql
--     echo 'rollback;' ) | psql -v ON_ERROR_STOP=1
--
-- Solo para una base donde la migración todavía no esté aplicada.

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'authenticated', 'authenticated', 'ana@prueba.test',   now(), '{"full_name":"Ana"}'),
  ('00000000-0000-4000-8000-00000000000b', 'authenticated', 'authenticated', 'beto@prueba.test',  now(), '{"full_name":"Beto"}'),
  ('00000000-0000-4000-8000-00000000000c', 'authenticated', 'authenticated', 'carla@prueba.test', now(), '{"full_name":"Carla"}'),
  ('00000000-0000-4000-8000-00000000000d', 'authenticated', 'authenticated', 'dani@prueba.test',  now(), '{"full_name":"Dani"}'),
  ('00000000-0000-4000-8000-00000000000e', 'authenticated', 'authenticated', 'eva@prueba.test',   null,  '{"full_name":"Eva"}');

-- ---- Ana crea una lista y su perfil
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

insert into public.lists (id, nombre) values ('10000000-0000-4000-8000-000000000001', 'Mercado de prueba')
  returning nombre;
insert into public.list_items (id, list_id, nombre)
  values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Leche');
insert into public.profiles (id, telefono) values ('00000000-0000-4000-8000-00000000000a', '000');

do $$ begin
  if (select count(*) from public.list_members) <> 1 then raise exception 'FALLA: el dueño no quedó como miembro'; end if;
  if (select count(*) from public.list_share_links) <> 1 then raise exception 'FALLA: falta el enlace'; end if;
end $$;
select set_config('prueba.token', (select token from public.list_share_links), true) is not null as token_guardado;

-- ---- Dani, un extraño, no ve ni cambia nada
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000d","role":"authenticated"}', true);
do $$
declare n int;
begin
  if exists (select 1 from public.lists) or exists (select 1 from public.list_items)
     or exists (select 1 from public.list_members) or exists (select 1 from public.list_share_links)
     or exists (select 1 from public.profiles) then
    raise exception 'FALLA: un extraño puede leer datos';
  end if;
  update public.lists set nombre = 'hackeada';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA: un extraño editó la lista'; end if;

  begin
    insert into public.list_items (list_id, nombre) values ('10000000-0000-4000-8000-000000000001', 'intruso');
    raise exception 'FALLA: un extraño agregó productos';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.list_invites (list_id, email) values ('10000000-0000-4000-8000-000000000001', 'dani@prueba.test');
    raise exception 'FALLA: un extraño se invitó solo';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.list_members (list_id, user_id)
    values ('10000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-00000000000d');
    raise exception 'FALLA: un extraño se hizo miembro';
  exception when insufficient_privilege then null; end;
end $$;

-- ---- Beto entra con el enlace
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
select public.join_list(current_setting('prueba.token'));
update public.list_items set comprado = true where id = '20000000-0000-4000-8000-000000000001';
insert into public.list_items (list_id, nombre) values ('10000000-0000-4000-8000-000000000001', 'Pan');
do $$
declare n int;
begin
  if not exists (select 1 from public.list_items where nombre = 'Leche' and comprado) then
    raise exception 'FALLA: el colaborador no pudo marcar el producto'; end if;
  if not exists (select 1 from public.list_items where nombre = 'Pan' and added_by_name = 'Beto') then
    raise exception 'FALLA: autor incorrecto'; end if;
  if exists (select 1 from public.profiles) then raise exception 'FALLA: ve el perfil de otra persona'; end if;
  delete from public.lists;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA: un colaborador borró la lista'; end if;
  begin
    update public.lists set owner_id = '00000000-0000-4000-8000-00000000000b';
    raise exception 'FALLA: un colaborador se apropió de la lista';
  exception when insufficient_privilege then null; end;
  begin
    perform public.rotate_share_link('10000000-0000-4000-8000-000000000001');
    raise exception 'FALLA: un colaborador cambió el enlace';
  exception when insufficient_privilege then null; end;
end $$;

-- ---- Ana invita por correo a Carla y a Eva, quita a Beto y cambia el enlace
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
insert into public.list_invites (list_id, email) values
  ('10000000-0000-4000-8000-000000000001', 'carla@prueba.test'),
  ('10000000-0000-4000-8000-000000000001', 'eva@prueba.test');
delete from public.list_members where user_id = '00000000-0000-4000-8000-00000000000b';
select public.rotate_share_link('10000000-0000-4000-8000-000000000001') is not null as enlace_cambiado;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.lists) then raise exception 'FALLA: el miembro retirado aún ve la lista'; end if;
  begin
    perform public.join_list(current_setting('prueba.token'));
    raise exception 'FALLA: el enlace viejo todavía sirve';
  exception when no_data_found then null; end;
end $$;

-- ---- Correo sin confirmar: sin acceso
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000e","role":"authenticated"}', true);
do $$ begin
  if exists (select 1 from public.lists) then raise exception 'FALLA: un correo sin confirmar tiene acceso'; end if;
end $$;

-- ---- Carla accede por invitación y luego sale
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000c","role":"authenticated"}', true);
do $$ begin
  if (select count(*) from public.lists) <> 1 then raise exception 'FALLA: la invitada no ve la lista'; end if;
  perform public.leave_list('10000000-0000-4000-8000-000000000001');
  if exists (select 1 from public.lists) then raise exception 'FALLA: sigue viendo la lista tras salir'; end if;
end $$;

-- ---- La dueña borra la lista y no quedan restos
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
delete from public.lists where id = '10000000-0000-4000-8000-000000000001';
reset role;
do $$ begin
  if exists (select 1 from public.list_items) or exists (select 1 from public.list_members)
     or exists (select 1 from public.list_invites) or exists (select 1 from public.list_share_links) then
    raise exception 'FALLA: quedaron datos de una lista borrada'; end if;
end $$;

-- ---- Sin sesión no hay acceso
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$ begin
  begin
    perform 1 from public.lists;
    raise exception 'FALLA: anon puede consultar listas';
  exception when insufficient_privilege then null; end;
  begin
    perform public.join_list('cualquiera');
    raise exception 'FALLA: anon puede unirse';
  exception when insufficient_privilege then null; end;
end $$;

-- ---- Migración: conserva fechas y los enlaces antiguos
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.lists (id, firebase_id, owner_id, created_at, updated_at)
  values ('10000000-0000-4000-8000-000000000002', 'idAntiguoDeFirebase',
          '00000000-0000-4000-8000-00000000000a', '2026-01-01', '2026-01-02');
insert into public.list_items (list_id, nombre, added_by_name)
  values ('10000000-0000-4000-8000-000000000002', 'Arroz', 'Autor original');
do $$ begin
  if (select updated_at from public.lists where firebase_id = 'idAntiguoDeFirebase') <> '2026-01-02'::timestamptz then
    raise exception 'FALLA: se perdió la fecha original'; end if;
  if not exists (select 1 from public.list_share_links where token = 'idAntiguoDeFirebase') then
    raise exception 'FALLA: el enlace antiguo no se conserva'; end if;
  if not exists (select 1 from public.list_items where nombre = 'Arroz' and added_by_name = 'Autor original') then
    raise exception 'FALLA: se perdió el autor original'; end if;
end $$;

select 'TODAS LAS PRUEBAS PASARON' as resultado;
