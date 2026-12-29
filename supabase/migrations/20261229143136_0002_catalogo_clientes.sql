-- 0002: catálogo e clientes

create table if not exists public.servicos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  categoria text,
  tipo text not null default 'simples' check (tipo in ('simples','combo')),
  duracao_min int not null check (duracao_min > 0 and duracao_min % 5 = 0),
  preco numeric(12,2) not null check (preco >= 0),
  comissao_pct numeric(5,2) check (comissao_pct between 0 and 100),
  conta_no_ciclo boolean not null default true,
  ativo boolean not null default true,
  ordem int not null default 0,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id)
);

create table if not exists public.combo_itens (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  combo_id uuid not null,
  servico_id uuid not null,
  criado_em timestamptz not null default now(),
  unique (combo_id, servico_id),
  check (combo_id <> servico_id),
  foreign key (barbearia_id, combo_id) references public.servicos (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, servico_id) references public.servicos (barbearia_id, id) on delete cascade
);

-- exceção por barbeiro; faz = false: esse barbeiro não faz o serviço
create table if not exists public.servico_barbeiro (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  servico_id uuid not null,
  barbeiro_id uuid not null,
  preco numeric(12,2) check (preco >= 0),
  duracao_min int check (duracao_min > 0 and duracao_min % 5 = 0),
  comissao_pct numeric(5,2) check (comissao_pct between 0 and 100),
  faz boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (servico_id, barbeiro_id),
  foreign key (barbearia_id, servico_id) references public.servicos (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id) on delete cascade
);

create table if not exists public.produtos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  categoria text not null default 'outro' check (categoria in ('cosmetico','bebida','outro')),
  preco numeric(12,2) not null check (preco >= 0),
  custo numeric(12,2) check (custo >= 0),
  estoque_atual int not null default 0,  -- pode ficar negativo
  estoque_minimo int not null default 0,
  comissao_pct numeric(5,2) check (comissao_pct between 0 and 100),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id)
);

create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  telefone text,
  nascimento date,
  barbeiro_preferido_id uuid,
  indicado_por_id uuid,
  ciclo_dias int,
  ciclo_confianca numeric(5,2),
  proxima_data_prevista date,
  ultimo_atendimento_em timestamptz,
  total_atendimentos int not null default 0,
  total_gasto numeric(12,2) not null default 0,
  saldo_cashback numeric(12,2) not null default 0,
  faltas int not null default 0,
  lista_negra boolean not null default false,
  aceita_mensagens boolean not null default true,
  contato_pessoal boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  unique (barbearia_id, telefone),
  foreign key (barbearia_id, barbeiro_preferido_id) references public.barbeiros (barbearia_id, id),
  foreign key (barbearia_id, indicado_por_id) references public.clientes (barbearia_id, id)
);

create or replace function public.clientes_normalizar_telefone()
returns trigger language plpgsql set search_path = public as $$
declare n text;
begin
  if btrim(coalesce(new.telefone, '')) = '' then
    new.telefone := null;
  else
    n := public.normalizar_telefone(new.telefone);
    if n is null then
      raise exception 'Telefone inválido: informe um celular com DDD';
    end if;
    new.telefone := n;
  end if;
  return new;
end $$;
drop trigger if exists normalizar_telefone on public.clientes;
create trigger normalizar_telefone before insert or update of telefone on public.clientes
  for each row execute function public.clientes_normalizar_telefone();

-- busca por nome (sem acento) e por pedaço do telefone
create or replace function public.texto_busca(texto text)
returns text language sql immutable set search_path = public as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, texto));
$$;
create index if not exists clientes_nome_idx on public.clientes using gin (public.texto_busca(nome) extensions.gin_trgm_ops);
create index if not exists clientes_telefone_idx on public.clientes using gin (telefone extensions.gin_trgm_ops);

do $$
declare t text;
begin
  foreach t in array array['servicos','combo_itens','servico_barbeiro','produtos','clientes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists ler on public.%I', t);
    execute format('create policy ler on public.%I for select to authenticated using (public.eh_membro(barbearia_id))', t);
  end loop;
  foreach t in array array['servicos','combo_itens','servico_barbeiro','produtos'] loop
    execute format('drop policy if exists escrever on public.%I', t);
    execute format('create policy escrever on public.%I for all to authenticated using (public.eh_gestor(barbearia_id)) with check (public.eh_gestor(barbearia_id))', t);
  end loop;
end $$;

grant select, insert, update, delete on public.servicos, public.combo_itens, public.produtos to authenticated;
-- comissão por barbeiro só por ver_comissoes_servicos()
grant select (id, barbearia_id, servico_id, barbeiro_id, preco, duracao_min, faz, criado_em)
  on public.servico_barbeiro to authenticated;
grant insert, update, delete on public.servico_barbeiro to authenticated;

-- totais, faltas e saldo só mudam pelas funções
grant select, delete on public.clientes to authenticated;
grant insert (id, barbearia_id, nome, telefone, nascimento, barbeiro_preferido_id, indicado_por_id,
              lista_negra, aceita_mensagens, contato_pessoal),
      update (nome, telefone, nascimento, barbeiro_preferido_id, indicado_por_id,
              lista_negra, aceita_mensagens, contato_pessoal)
  on public.clientes to authenticated;

-- todo membro cadastra cliente; alterar e apagar: dono, gerente e recepção
drop policy if exists criar on public.clientes;
create policy criar on public.clientes for insert to authenticated with check (public.eh_membro(barbearia_id));
drop policy if exists alterar on public.clientes;
create policy alterar on public.clientes for update to authenticated
  using (public.papel_atual(barbearia_id) in ('dono','gerente','recepcao'))
  with check (public.papel_atual(barbearia_id) in ('dono','gerente','recepcao'));
drop policy if exists apagar on public.clientes;
create policy apagar on public.clientes for delete to authenticated
  using (public.papel_atual(barbearia_id) in ('dono','gerente','recepcao'));

revoke all on function public.texto_busca(text), public.clientes_normalizar_telefone() from public, anon;
grant execute on function public.texto_busca(text) to authenticated, service_role;

create or replace function public.ver_comissoes_servicos(p_barbearia uuid)
returns table (servico_id uuid, barbeiro_id uuid, comissao_pct numeric)
language sql stable security definer set search_path = public as $$
  select s.servico_id, s.barbeiro_id, s.comissao_pct from public.servico_barbeiro s
  where s.barbearia_id = p_barbearia
    and (public.eh_gestor(p_barbearia) or s.barbeiro_id = public.meu_barbeiro_id(p_barbearia));
$$;
revoke all on function public.ver_comissoes_servicos(uuid) from public, anon;
grant execute on function public.ver_comissoes_servicos(uuid) to authenticated, service_role;
