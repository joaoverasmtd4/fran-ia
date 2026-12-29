-- 0003: agenda, comanda e caixa. Escrita só pelas funções (0004 e 0005).

create table if not exists public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  cliente_id uuid,
  barbeiro_id uuid not null,
  inicio timestamptz not null,
  fim timestamptz not null,
  status text not null default 'agendado'
    check (status in ('agendado','confirmado','em_atendimento','concluido','cancelado','faltou')),
  origem text not null default 'painel'
    check (origem in ('painel','ia','link','totem','fila','tapa_furo','retorno','recorrente')),
  barbeiro_escolhido boolean not null default true,
  valor_previsto numeric(12,2) not null default 0,
  sinal_pago numeric(12,2) not null default 0,
  google_event_id text,
  comanda_id uuid,
  motivo_cancelamento text,
  cancelado_por uuid,
  cancelado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  check (fim > inicio),
  constraint agendamentos_sem_conflito exclude using gist
    (barbeiro_id with =, tstzrange(inicio, fim) with &&) where (status not in ('cancelado','faltou')),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);
create index if not exists agendamentos_dia_idx on public.agendamentos (unidade_id, inicio);
create index if not exists agendamentos_barbeiro_idx on public.agendamentos (barbearia_id, barbeiro_id, inicio);
create index if not exists agendamentos_cliente_idx on public.agendamentos (cliente_id, inicio);

create table if not exists public.agendamento_servicos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  agendamento_id uuid not null,
  servico_id uuid not null,
  preco numeric(12,2) not null,
  duracao_min int not null,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, servico_id) references public.servicos (barbearia_id, id)
);
create index if not exists agendamento_servicos_idx on public.agendamento_servicos (agendamento_id);

create table if not exists public.caixas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  aberto_por uuid not null,
  valor_inicial numeric(12,2) not null default 0 check (valor_inicial >= 0),
  valor_contado numeric(12,2),
  diferenca numeric(12,2),
  resumo jsonb,
  fechado_por uuid,
  fechado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id)
);
create unique index if not exists caixas_um_aberto on public.caixas (unidade_id) where fechado_em is null;

create table if not exists public.caixa_movimentos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  caixa_id uuid not null,
  tipo text not null check (tipo in ('sangria','suprimento')),
  valor numeric(12,2) not null check (valor > 0),
  motivo text,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, caixa_id) references public.caixas (barbearia_id, id)
);
create index if not exists caixa_movimentos_idx on public.caixa_movimentos (caixa_id);

-- um contador por barbearia: a trava da linha serializa a numeração
create table if not exists public.comanda_contadores (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null unique references public.barbearias(id) on delete cascade,
  ultimo int not null default 0,
  criado_em timestamptz not null default now()
);

create table if not exists public.comandas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  numero int not null,
  cliente_id uuid,
  barbeiro_id uuid,
  agendamento_id uuid,
  status text not null default 'aberta' check (status in ('aberta','fechada','cancelada')),
  subtotal numeric(12,2) not null default 0,
  desconto numeric(12,2) not null default 0 check (desconto >= 0),
  desconto_pct numeric(5,2) check (desconto_pct between 0 and 100),
  gorjeta numeric(12,2) not null default 0 check (gorjeta >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  caixa_id uuid,
  fechada_em timestamptz,
  primeira_fechada_em timestamptz,
  cliente_ultimo_anterior timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  unique (barbearia_id, numero),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id),
  foreign key (barbearia_id, caixa_id) references public.caixas (barbearia_id, id)
);
create unique index if not exists comandas_agendamento_idx on public.comandas (agendamento_id) where status <> 'cancelada';
create index if not exists comandas_status_idx on public.comandas (unidade_id, status, fechada_em);
create index if not exists comandas_caixa_idx on public.comandas (caixa_id);
create index if not exists comandas_cliente_idx on public.comandas (cliente_id);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'agendamentos_comanda_fk') then
    alter table public.agendamentos add constraint agendamentos_comanda_fk
      foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id);
  end if;
end $$;

create table if not exists public.comanda_itens (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  comanda_id uuid not null,
  tipo text not null check (tipo in ('servico','produto','bebida','pacote','assinatura','vale_presente')),
  ref_id uuid not null,
  nome text not null,
  barbeiro_id uuid,
  qtd int not null check (qtd > 0),
  preco_unit numeric(12,2) not null check (preco_unit >= 0),
  desconto numeric(12,2) not null default 0 check (desconto >= 0),
  total numeric(12,2) not null check (total >= 0),
  comissao_pct numeric(5,2),
  comissao_valor numeric(12,2),
  promocao_id uuid,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);
create index if not exists comanda_itens_idx on public.comanda_itens (comanda_id);
create index if not exists comanda_itens_barbeiro_idx on public.comanda_itens (barbeiro_id, criado_em);

create table if not exists public.pagamentos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  comanda_id uuid not null,
  forma text not null check (forma in ('dinheiro','pix','credito','debito','cashback','vale_presente','assinatura','pacote')),
  valor numeric(12,2) not null check (valor > 0),
  taxa numeric(12,2) not null default 0,
  cobranca_id uuid,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id) on delete cascade
);
create index if not exists pagamentos_idx on public.pagamentos (comanda_id);

-- barbeiro tem item dele na comanda? (definer evita recursão entre as políticas)
create or replace function public.tenho_item_na_comanda(p_comanda uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.comanda_itens i
                 where i.comanda_id = p_comanda and i.barbeiro_id = public.meu_barbeiro_id(i.barbearia_id));
$$;
revoke all on function public.tenho_item_na_comanda(uuid) from public, anon;
grant execute on function public.tenho_item_na_comanda(uuid) to authenticated, service_role;

do $$
declare t text;
begin
  foreach t in array array['agendamentos','agendamento_servicos','caixas','caixa_movimentos',
                           'comanda_contadores','comandas','comanda_itens','pagamentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
  -- caixa: nunca para o barbeiro
  foreach t in array array['caixas','caixa_movimentos'] loop
    execute format('drop policy if exists ler on public.%I', t);
    execute format('create policy ler on public.%I for select to authenticated using (public.papel_atual(barbearia_id) in (''dono'',''gerente'',''recepcao''))', t);
  end loop;
end $$;

grant select on public.agendamentos, public.agendamento_servicos, public.caixas,
  public.caixa_movimentos, public.comandas, public.pagamentos to authenticated;
-- comissão dos itens só por ver_comissoes_itens()
grant select (id, barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, barbeiro_id, qtd,
              preco_unit, desconto, total, promocao_id, criado_em)
  on public.comanda_itens to authenticated;

drop policy if exists ler on public.agendamentos;
create policy ler on public.agendamentos for select to authenticated using (
  public.papel_atual(barbearia_id) in ('dono','gerente','recepcao')
  or barbeiro_id = public.meu_barbeiro_id(barbearia_id));
drop policy if exists ler on public.agendamento_servicos;
create policy ler on public.agendamento_servicos for select to authenticated using (
  exists (select 1 from public.agendamentos a where a.id = agendamento_id));

drop policy if exists ler on public.comandas;
create policy ler on public.comandas for select to authenticated using (
  public.papel_atual(barbearia_id) in ('dono','gerente','recepcao')
  or barbeiro_id = public.meu_barbeiro_id(barbearia_id)
  or public.tenho_item_na_comanda(id));
drop policy if exists ler on public.comanda_itens;
create policy ler on public.comanda_itens for select to authenticated using (
  barbeiro_id = public.meu_barbeiro_id(barbearia_id)
  or exists (select 1 from public.comandas c where c.id = comanda_id
             and (c.barbeiro_id = public.meu_barbeiro_id(c.barbearia_id)
                  or public.papel_atual(c.barbearia_id) in ('dono','gerente','recepcao'))));
drop policy if exists ler on public.pagamentos;
create policy ler on public.pagamentos for select to authenticated using (
  exists (select 1 from public.comandas c where c.id = comanda_id
          and (c.barbeiro_id = public.meu_barbeiro_id(c.barbearia_id)
               or public.papel_atual(c.barbearia_id) in ('dono','gerente','recepcao'))));

create or replace function public.ver_comissoes_itens(p_barbearia uuid, p_comanda uuid default null)
returns table (item_id uuid, comanda_id uuid, barbeiro_id uuid, comissao_pct numeric,
               comissao_valor numeric, fechada_em timestamptz)
language sql stable security definer set search_path = public as $$
  select i.id, i.comanda_id, i.barbeiro_id, i.comissao_pct, i.comissao_valor, c.fechada_em
  from public.comanda_itens i join public.comandas c on c.id = i.comanda_id
  where i.barbearia_id = p_barbearia and c.status = 'fechada'
    and (p_comanda is null or i.comanda_id = p_comanda)
    and (public.eh_gestor(p_barbearia) or i.barbeiro_id = public.meu_barbeiro_id(p_barbearia));
$$;
revoke all on function public.ver_comissoes_itens(uuid, uuid) from public, anon;
grant execute on function public.ver_comissoes_itens(uuid, uuid) to authenticated, service_role;
