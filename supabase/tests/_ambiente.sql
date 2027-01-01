-- simula o mínimo do Supabase (só para teste local)
do $$
declare r text;
begin
  foreach r in array array['anon','authenticated','service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I', r); end if;
  end loop;
end $$;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
-- no Supabase de verdade a chave do servidor passa por cima do RLS
alter role service_role bypassrls;
grant usage on schema auth, public to anon, authenticated, service_role;
-- o Supabase libera tudo por padrão: as migrações precisam revogar
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
