-- 0001: extensões, telefone, conta e equipe, RLS

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;
grant usage on schema extensions to authenticated, service_role;

-- 55 + DDD + 9 + número; entrada inválida (ou telefone fixo) devolve null
create or replace function public.normalizar_telefone(telefone text)
returns text language plpgsql immutable set search_path = public as $$
declare
  t text := btrim(coalesce(telefone, ''));
  d text;
begin
  if t = '' or t !~ '^\+?[0-9 ().\-]+$' then return null; end if;
  d := regexp_replace(t, '\D', '', 'g');
  if left(t, 1) = '+' and left(d, 2) <> '55' then return null; end if;
  d := ltrim(d, '0');
  if length(d) in (12, 13) and left(d, 2) = '55' then
    d := substr(d, 3);
  elsif left(t, 1) = '+' then
    return null;
  end if;
  if d ~ '^[1-9][1-9][6-9][0-9]{7}$' then
    d := left(d, 2) || '9' || substr(d, 3);
  end if;
  if d !~ '^[1-9][1-9]9[0-9]{8}$' then return null; end if;
  return '55' || d;
end $$;

create table if not exists public.barbearias (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text not null unique,
  cidade text,
  uf text,
  bairro text,
  fuso text not null default 'America/Sao_Paulo',
  logo text,
  cor text,
  plano_id uuid,
  status text not null default 'teste',
  teste_ate timestamptz,
  vence_em timestamptz,
  criado_em timestamptz not null default now()
);

-- unique (barbearia_id, id) permite chave estrangeira composta: nada aponta para outra barbearia
create table if not exists public.unidades (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  endereco text,
  telefone text,
  horario_funcionamento jsonb,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id)
);

create table if not exists public.barbeiros (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  foto text,
  telefone text,
  cor text,
  modelo text not null default 'comissao' check (modelo in ('comissao','aluguel','salario')),
  comissao_servico_pct numeric(5,2) not null default 0 check (comissao_servico_pct between 0 and 100),
  comissao_produto_pct numeric(5,2) not null default 0 check (comissao_produto_pct between 0 and 100),
  ordem_rodizio int not null default 0,
  aparencia jsonb,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id)
);

create table if not exists public.membros (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  papel text not null check (papel in ('dono','gerente','barbeiro','recepcao')),
  barbeiro_id uuid,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, user_id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);
create index if not exists membros_user_idx on public.membros (user_id);

-- dia_semana: 0 = domingo ... 6 = sábado
create table if not exists public.horarios_trabalho (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  barbeiro_id uuid not null,
  dia_semana int not null check (dia_semana between 0 and 6),
  inicio time not null,
  fim time not null,
  pausa_inicio time,
  pausa_fim time,
  criado_em timestamptz not null default now(),
  unique (unidade_id, barbeiro_id, dia_semana),
  check (fim > inicio),
  check ((pausa_inicio is null and pausa_fim is null)
      or (pausa_inicio is not null and pausa_fim is not null and pausa_fim > pausa_inicio)),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);

-- unidade_id nulo: o bloqueio vale para o barbeiro em qualquer unidade
create table if not exists public.bloqueios (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  barbeiro_id uuid not null,
  inicio timestamptz not null,
  fim timestamptz not null,
  motivo text,
  criado_em timestamptz not null default now(),
  check (fim > inicio),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);
create index if not exists bloqueios_barbeiro_idx on public.bloqueios (barbeiro_id, inicio);

create table if not exists public.config (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  chave text not null,
  valor jsonb not null,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, chave)
);

create table if not exists public.auditoria (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  user_id uuid,
  acao text not null,
  tabela text not null,
  registro_id uuid,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);

create table if not exists public.logs_erro (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  funcao text not null,
  mensagem text not null,
  contexto jsonb,
  criado_em timestamptz not null default now()
);

-- ===== quem é quem =====
create or replace function public.eh_membro(barbearia_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.membros m
                 where m.barbearia_id = eh_membro.barbearia_id and m.user_id = auth.uid());
$$;

create or replace function public.papel_atual(barbearia_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select m.papel from public.membros m
  where m.barbearia_id = papel_atual.barbearia_id and m.user_id = auth.uid();
$$;

create or replace function public.meu_barbeiro_id(barbearia_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select m.barbeiro_id from public.membros m
  where m.barbearia_id = meu_barbeiro_id.barbearia_id and m.user_id = auth.uid();
$$;

-- dono ou gerente
create or replace function public.eh_gestor(barbearia_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.papel_atual(eh_gestor.barbearia_id) in ('dono','gerente'), false);
$$;

revoke all on function public.eh_membro(uuid), public.papel_atual(uuid),
  public.meu_barbeiro_id(uuid), public.eh_gestor(uuid), public.normalizar_telefone(text)
  from public, anon;
grant execute on function public.eh_membro(uuid), public.papel_atual(uuid),
  public.meu_barbeiro_id(uuid), public.eh_gestor(uuid), public.normalizar_telefone(text)
  to authenticated, service_role;

-- ===== permissões e RLS =====
do $$
declare t text;
begin
  foreach t in array array['barbearias','unidades','barbeiros','membros','horarios_trabalho',
                           'bloqueios','config','auditoria','logs_erro'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;

  -- membro lê, dono e gerente escrevem
  foreach t in array array['unidades','barbeiros','horarios_trabalho','bloqueios','config'] loop
    execute format('drop policy if exists ler on public.%I', t);
    execute format('create policy ler on public.%I for select to authenticated using (public.eh_membro(barbearia_id))', t);
    execute format('drop policy if exists escrever on public.%I', t);
    execute format('create policy escrever on public.%I for all to authenticated using (public.eh_gestor(barbearia_id)) with check (public.eh_gestor(barbearia_id))', t);
  end loop;
end $$;

grant select, insert, update, delete on public.unidades, public.horarios_trabalho,
  public.bloqueios, public.config, public.membros to authenticated;

-- percentuais de comissão não são legíveis direto: usar ver_comissoes_barbeiros()
grant select (id, barbearia_id, nome, foto, telefone, cor, modelo, ordem_rodizio, aparencia, ativo, criado_em)
  on public.barbeiros to authenticated;
grant insert, update, delete on public.barbeiros to authenticated;

-- plano, status e vencimento só pelo servidor
grant select on public.barbearias, public.auditoria, public.logs_erro to authenticated;
grant update (nome, slug, cidade, uf, bairro, fuso, logo, cor) on public.barbearias to authenticated;

drop policy if exists ler on public.barbearias;
create policy ler on public.barbearias for select to authenticated using (public.eh_membro(id));
drop policy if exists alterar on public.barbearias;
create policy alterar on public.barbearias for update to authenticated
  using (public.eh_gestor(id)) with check (public.eh_gestor(id));

drop policy if exists ler on public.membros;
create policy ler on public.membros for select to authenticated
  using (user_id = auth.uid() or public.eh_gestor(barbearia_id));
-- gerente não cria, altera nem remove dono
drop policy if exists escrever on public.membros;
create policy escrever on public.membros for all to authenticated
  using (public.papel_atual(barbearia_id) = 'dono'
         or (public.papel_atual(barbearia_id) = 'gerente' and papel <> 'dono'))
  with check (public.papel_atual(barbearia_id) = 'dono'
         or (public.papel_atual(barbearia_id) = 'gerente' and papel <> 'dono'));

drop policy if exists ler on public.auditoria;
create policy ler on public.auditoria for select to authenticated using (public.eh_gestor(barbearia_id));
drop policy if exists ler on public.logs_erro;
create policy ler on public.logs_erro for select to authenticated using (public.eh_gestor(barbearia_id));

create or replace function public.ver_comissoes_barbeiros(p_barbearia uuid)
returns table (barbeiro_id uuid, comissao_servico_pct numeric, comissao_produto_pct numeric)
language sql stable security definer set search_path = public as $$
  select b.id, b.comissao_servico_pct, b.comissao_produto_pct from public.barbeiros b
  where b.barbearia_id = p_barbearia
    and (public.eh_gestor(p_barbearia) or b.id = public.meu_barbeiro_id(p_barbearia));
$$;
revoke all on function public.ver_comissoes_barbeiros(uuid) from public, anon;
grant execute on function public.ver_comissoes_barbeiros(uuid) to authenticated, service_role;
