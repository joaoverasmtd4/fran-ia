-- 0020: financeiro e estoque (Etapa 4). Só acréscimo; escrita pelas funções.
-- As funções da comanda que alimentam estas tabelas são substituídas na 0021.

-- ===== colunas novas =====
-- contrato do barbeiro; fora do grant de leitura por coluna: usar ver_contratos_barbeiros()
alter table public.barbeiros add column if not exists aluguel_valor numeric(12,2) not null default 0 check (aluguel_valor >= 0);
alter table public.barbeiros add column if not exists aluguel_periodo text not null default 'mensal' check (aluguel_periodo in ('semanal','mensal'));
alter table public.barbeiros add column if not exists salario_valor numeric(12,2) not null default 0 check (salario_valor >= 0);

-- ===== tabelas =====
create table if not exists public.fechamentos_comissao (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  barbeiro_id uuid not null,
  inicio date not null,
  fim date not null,
  comissao numeric(12,2) not null default 0,  -- já inclui prêmios e estornos
  gorjetas numeric(12,2) not null default 0,
  vales numeric(12,2) not null default 0,
  salario numeric(12,2) not null default 0,
  aluguel numeric(12,2) not null default 0,
  liquido numeric(12,2) not null default 0,   -- negativo: o barbeiro deve (aluguel)
  pago_em timestamptz not null default now(),
  pago_por uuid,
  criado_em timestamptz not null default clock_timestamp(),
  unique (barbearia_id, id),
  check (fim >= inicio),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);
create index if not exists fechamentos_barbeiro_idx on public.fechamentos_comissao (barbeiro_id, fim);

create table if not exists public.metas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  escopo text not null check (escopo in ('barbearia','barbeiro')),
  barbeiro_id uuid,
  tipo text not null check (tipo in ('faturamento','produtos','bebidas','ticket','servico')),
  servico_id uuid,
  alvo numeric(12,2) not null check (alvo > 0),
  inicio date not null,
  fim date not null,
  premio numeric(12,2) not null default 0 check (premio >= 0),
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  check (fim >= inicio),
  check ((escopo = 'barbeiro') = (barbeiro_id is not null)),
  check ((tipo = 'servico') = (servico_id is not null)),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id),
  foreign key (barbearia_id, servico_id) references public.servicos (barbearia_id, id)
);

-- comanda_item_id sem chave estrangeira: o item pode ser removido depois de reaberta a comanda
create table if not exists public.comissoes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  barbeiro_id uuid not null,
  tipo text not null check (tipo in ('item','gorjeta','clube','premio','estorno')),
  comanda_id uuid,
  comanda_item_id uuid,
  assinatura_uso_id uuid,
  cobranca_id uuid,
  meta_id uuid,
  descricao text,
  valor numeric(12,2) not null,
  competencia timestamptz not null default now(),
  fechamento_id uuid,
  estornado_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id),
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id),
  foreign key (barbearia_id, fechamento_id) references public.fechamentos_comissao (barbearia_id, id),
  foreign key (barbearia_id, meta_id) references public.metas (barbearia_id, id)
);
create unique index if not exists comissoes_item_unico on public.comissoes (comanda_item_id)
  where tipo = 'item' and estornado_em is null;
create unique index if not exists comissoes_gorjeta_unica on public.comissoes (comanda_id)
  where tipo = 'gorjeta' and cobranca_id is null and estornado_em is null;
create unique index if not exists comissoes_cobranca_unica on public.comissoes (cobranca_id) where cobranca_id is not null;
create unique index if not exists comissoes_uso_unico on public.comissoes (assinatura_uso_id)
  where assinatura_uso_id is not null and tipo = 'clube' and estornado_em is null;
create unique index if not exists comissoes_meta_unica on public.comissoes (meta_id, barbeiro_id) where meta_id is not null;
create index if not exists comissoes_abertas_idx on public.comissoes (barbeiro_id, competencia) where fechamento_id is null;
create index if not exists comissoes_periodo_idx on public.comissoes (barbearia_id, competencia);
create index if not exists comissoes_comanda_idx on public.comissoes (comanda_id);

create table if not exists public.vales (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  barbeiro_id uuid not null,
  valor numeric(12,2) not null check (valor > 0),
  data date not null,
  motivo text,
  status text not null default 'aprovado' check (status in ('pendente','aprovado','recusado')),
  fechamento_id uuid,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id),
  foreign key (barbearia_id, fechamento_id) references public.fechamentos_comissao (barbearia_id, id)
);
create index if not exists vales_barbeiro_idx on public.vales (barbeiro_id, data);

create table if not exists public.despesas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  categoria text not null check (categoria in
    ('aluguel','energia','agua','internet','produtos','marketing','taxas','impostos','outros')),
  descricao text,
  valor numeric(12,2) not null check (valor > 0),
  data date not null,
  recorrente boolean not null default false,
  origem_id uuid references public.despesas(id),
  pago_em timestamptz,
  cancelada_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id)
);
create unique index if not exists despesas_repeticao on public.despesas (origem_id, data);
create index if not exists despesas_data_idx on public.despesas (barbearia_id, data);

-- qtd com sinal: positivo entra, negativo sai; custo unitário do momento
create table if not exists public.estoque_movimentos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  produto_id uuid not null,
  tipo text not null check (tipo in ('entrada','venda','uso_interno','ajuste','perda')),
  qtd int not null check (qtd <> 0),
  custo numeric(12,2) check (custo >= 0),
  comanda_id uuid,
  motivo text,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, produto_id) references public.produtos (barbearia_id, id),
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id)
);
create index if not exists estoque_mov_idx on public.estoque_movimentos (barbearia_id, produto_id, criado_em);

-- ===== RLS =====
do $$
declare t text;
begin
  foreach t in array array['fechamentos_comissao','metas','comissoes','vales','despesas','estoque_movimentos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists ler on public.%I', t);
  end loop;
  -- barbeiro: só o que é dele
  foreach t in array array['fechamentos_comissao','comissoes','vales','metas'] loop
    execute format('create policy ler on public.%I for select to authenticated using (public.eh_gestor(barbearia_id) or barbeiro_id = public.meu_barbeiro_id(barbearia_id))', t);
  end loop;
end $$;
create policy ler on public.despesas for select to authenticated using (public.eh_gestor(barbearia_id));
create policy ler on public.estoque_movimentos for select to authenticated
  using (public.papel_atual(barbearia_id) in ('dono','gerente','recepcao'));
grant insert, update, delete on public.metas to authenticated;
drop policy if exists escrever on public.metas;
create policy escrever on public.metas for all to authenticated
  using (public.eh_gestor(barbearia_id)) with check (public.eh_gestor(barbearia_id));

-- comissão das comandas fechadas antes desta migração
insert into public.comissoes (barbearia_id, barbeiro_id, tipo, comanda_id, comanda_item_id, descricao, valor, competencia)
select i.barbearia_id, i.barbeiro_id, 'item', i.comanda_id, i.id, i.nome, i.comissao_valor, c.fechada_em
from public.comanda_itens i join public.comandas c on c.id = i.comanda_id
where c.status = 'fechada' and i.barbeiro_id is not null and i.comissao_valor is not null
  and not exists (select 1 from public.comissoes k where k.comanda_item_id = i.id)
on conflict do nothing;
insert into public.comissoes (barbearia_id, barbeiro_id, tipo, comanda_id, descricao, valor, competencia)
select c.barbearia_id, c.barbeiro_id, 'gorjeta', c.id, 'Gorjeta', c.gorjeta, c.fechada_em
from public.comandas c
where c.status = 'fechada' and c.barbeiro_id is not null and c.gorjeta > 0
  and not exists (select 1 from public.comissoes k where k.comanda_id = c.id and k.tipo = 'gorjeta')
on conflict do nothing;

-- ===== auxiliares internas =====
create or replace function public.config_texto(p_barbearia uuid, p_chave text, p_padrao text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select c.valor #>> '{}' from public.config c
                   where c.barbearia_id = p_barbearia and c.chave = p_chave), p_padrao);
$$;

create or replace function public.hoje_na_barbearia(p_barbearia uuid)
returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone b.fuso)::date from public.barbearias b where b.id = p_barbearia;
$$;

-- faturamento e prêmios em R$; produtos, bebidas e serviço em unidades; ticket = média por comanda
create or replace function public.valor_da_meta(p_meta uuid)
returns numeric language sql stable security definer set search_path = public as $$
  with m as (
    select x.*, b.fuso from public.metas x join public.barbearias b on b.id = x.barbearia_id where x.id = p_meta
  ), it as (
    select i.comanda_id, i.tipo, i.ref_id, i.qtd,
           case when c.subtotal > 0 then i.total * (c.subtotal - c.desconto) / c.subtotal else 0 end as liquido
    from m
    join public.comandas c on c.barbearia_id = m.barbearia_id and c.status = 'fechada'
         and c.fechada_em >= m.inicio::timestamp at time zone m.fuso
         and c.fechada_em < (m.fim + 1)::timestamp at time zone m.fuso
    join public.comanda_itens i on i.comanda_id = c.id
    where m.barbeiro_id is null or i.barbeiro_id = m.barbeiro_id
  )
  select round(coalesce(case m.tipo
      when 'faturamento' then (select sum(liquido) from it)
      when 'produtos' then (select sum(qtd) from it where tipo = 'produto')
      when 'bebidas' then (select sum(qtd) from it where tipo = 'bebida')
      when 'servico' then (select sum(qtd) from it where tipo = 'servico' and ref_id = m.servico_id)
      when 'ticket' then (select sum(liquido) / nullif(count(distinct comanda_id), 0) from it)
    end, 0), 2)
  from m;
$$;

-- salário: uma vez por mês (do fim do período). Aluguel mensal idem; semanal por semanas do período.
create or replace function public.fixos_do_periodo(p_barbeiro uuid, p_inicio date, p_fim date,
  out salario numeric, out aluguel numeric)
language plpgsql stable security definer set search_path = public as $$
declare b public.barbeiros;
begin
  select * into b from public.barbeiros where id = p_barbeiro;
  salario := 0; aluguel := 0;
  if b.modelo = 'salario' and not exists (select 1 from public.fechamentos_comissao f
       where f.barbeiro_id = b.id and f.salario > 0 and date_trunc('month', f.fim) = date_trunc('month', p_fim)) then
    salario := b.salario_valor;
  end if;
  if b.modelo = 'aluguel' then
    if b.aluguel_periodo = 'mensal' then
      if not exists (select 1 from public.fechamentos_comissao f
           where f.barbeiro_id = b.id and f.aluguel > 0 and date_trunc('month', f.fim) = date_trunc('month', p_fim)) then
        aluguel := b.aluguel_valor;
      end if;
    elsif not exists (select 1 from public.fechamentos_comissao f
           where f.barbeiro_id = b.id and f.aluguel > 0 and f.inicio <= p_fim and f.fim >= p_inicio) then
      aluguel := b.aluguel_valor * greatest(1, round((p_fim - p_inicio + 1) / 7.0));
    end if;
  end if;
end $$;

-- o que um fechamento pagaria agora (não grava nada)
create or replace function public.calcular_acerto(p_barbeiro uuid, p_inicio date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b public.barbeiros; v_fuso text; v_com numeric(12,2); v_gor numeric(12,2); v_vales numeric(12,2);
  v_premios numeric(12,2); f record; v_itens jsonb; v_qtd int; v_nvales int;
begin
  select * into b from public.barbeiros where id = p_barbeiro;
  select fuso into v_fuso from public.barbearias where id = b.barbearia_id;
  select coalesce(sum(valor) filter (where tipo <> 'gorjeta'), 0),
         coalesce(sum(valor) filter (where tipo = 'gorjeta'), 0), count(*),
         coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'descricao', descricao, 'valor', valor,
                  'data', competencia) order by competencia, id), '[]')
    into v_com, v_gor, v_qtd, v_itens
  from public.comissoes
  where barbeiro_id = b.id and fechamento_id is null
    and competencia < (p_fim + 1)::timestamp at time zone v_fuso;
  select coalesce(sum(valor), 0), count(*) into v_vales, v_nvales from public.vales
  where barbeiro_id = b.id and fechamento_id is null and status = 'aprovado' and data <= p_fim;
  select coalesce(sum(m.premio), 0) into v_premios from public.metas m
  where m.barbeiro_id = b.id and m.premio > 0 and m.fim <= p_fim
    and not exists (select 1 from public.comissoes k where k.meta_id = m.id and k.barbeiro_id = b.id)
    and public.valor_da_meta(m.id) >= m.alvo;
  select * into f from public.fixos_do_periodo(b.id, p_inicio, p_fim);
  return jsonb_build_object('comissao', v_com + v_premios, 'premios', v_premios, 'gorjetas', v_gor,
    'vales', v_vales, 'salario', f.salario, 'aluguel', f.aluguel,
    'liquido', v_com + v_premios + v_gor + f.salario - f.aluguel - v_vales,
    'quantidade', v_qtd + v_nvales, 'itens', v_itens);
end $$;

-- ===== acerto =====
create or replace function public.previa_comissao(p_barbeiro uuid, p_inicio date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_barbearia uuid; v_papel text;
begin
  select barbearia_id into v_barbearia from public.barbeiros where id = p_barbeiro;
  if v_barbearia is null then raise exception 'Barbeiro não encontrado'; end if;
  v_papel := public.exigir_papel(v_barbearia, array['dono','gerente','barbeiro']);
  perform public.exigir_dono_do_registro(v_barbearia, v_papel, p_barbeiro);
  if p_inicio is null or p_fim is null or p_fim < p_inicio then raise exception 'Período inválido'; end if;
  return public.calcular_acerto(p_barbeiro, p_inicio, p_fim);
end $$;

-- é o botão "Pagar": trava tudo o que está em aberto até p_fim e grava a data
create or replace function public.fechar_comissao(p_barbeiro uuid, p_inicio date, p_fim date, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_fuso text; v_id uuid; a jsonb; v_liq numeric(12,2); v_modelo text;
begin
  select k.barbearia_id, b.fuso, k.modelo into v_barbearia, v_fuso, v_modelo
  from public.barbeiros k join public.barbearias b on b.id = k.barbearia_id where k.id = p_barbeiro;
  if v_barbearia is null then raise exception 'Barbeiro não encontrado'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente']);
  if p_inicio is null or p_fim is null or p_fim < p_inicio then raise exception 'Período inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_barbeiro::text, 20));
  if p_id is not null and exists (select 1 from public.fechamentos_comissao
                                  where id = p_id and barbeiro_id = p_barbeiro) then
    return p_id;
  end if;

  a := public.calcular_acerto(p_barbeiro, p_inicio, p_fim);
  if (a->>'quantidade')::int = 0 and (a->>'premios')::numeric = 0
     and (a->>'salario')::numeric = 0 and (a->>'aluguel')::numeric = 0 then
    select id into v_id from public.fechamentos_comissao
    where barbeiro_id = p_barbeiro and inicio = p_inicio and fim = p_fim order by criado_em desc limit 1;
    if v_id is not null then return v_id; end if;
    raise exception 'Nada a pagar neste período';
  end if;

  insert into public.fechamentos_comissao (id, barbearia_id, barbeiro_id, inicio, fim, salario, aluguel, pago_por)
  values (coalesce(p_id, gen_random_uuid()), v_barbearia, p_barbeiro, p_inicio, p_fim,
          (a->>'salario')::numeric, (a->>'aluguel')::numeric, auth.uid())
  returning id into v_id;

  -- prêmio de meta batida entra sozinho
  insert into public.comissoes (barbearia_id, barbeiro_id, tipo, meta_id, descricao, valor, competencia)
  select v_barbearia, p_barbeiro, 'premio', m.id, 'Prêmio de meta', m.premio,
         m.fim::timestamp at time zone v_fuso
  from public.metas m
  where m.barbeiro_id = p_barbeiro and m.premio > 0 and m.fim <= p_fim
    and public.valor_da_meta(m.id) >= m.alvo
  on conflict (meta_id, barbeiro_id) where meta_id is not null do nothing;

  update public.comissoes set fechamento_id = v_id
  where barbeiro_id = p_barbeiro and fechamento_id is null
    and competencia < (p_fim + 1)::timestamp at time zone v_fuso;
  update public.vales set fechamento_id = v_id
  where barbeiro_id = p_barbeiro and fechamento_id is null and status = 'aprovado' and data <= p_fim;

  update public.fechamentos_comissao f set
    comissao = (select coalesce(sum(valor), 0) from public.comissoes where fechamento_id = v_id and tipo <> 'gorjeta'),
    gorjetas = (select coalesce(sum(valor), 0) from public.comissoes where fechamento_id = v_id and tipo = 'gorjeta'),
    vales = (select coalesce(sum(valor), 0) from public.vales where fechamento_id = v_id)
  where f.id = v_id;
  select comissao + gorjetas + salario - aluguel - vales into v_liq
  from public.fechamentos_comissao where id = v_id;
  -- vale maior que o ganho: o resto fica para o próximo acerto (aluguel negativo é cobrança)
  if v_liq < 0 and v_modelo <> 'aluguel' then
    insert into public.vales (barbearia_id, barbeiro_id, valor, data, motivo)
    values (v_barbearia, p_barbeiro, -v_liq, p_fim + 1, 'Saldo do acerto anterior');
    v_liq := 0;
  end if;
  update public.fechamentos_comissao set liquido = v_liq where id = v_id;
  return v_id;
end $$;

-- ===== vales =====
create or replace function public.conferir_limite_vale(p_barbearia uuid, p_barbeiro uuid, p_valor numeric)
returns void language plpgsql stable security definer set search_path = public as $$
declare v_max numeric := public.config_numero(p_barbearia, 'vale_limite', 0);
begin
  if v_max > 0 and p_valor + (select coalesce(sum(valor), 0) from public.vales
       where barbeiro_id = p_barbeiro and fechamento_id is null and status = 'aprovado') > v_max then
    raise exception 'Vale acima do limite (R$ %)', v_max;
  end if;
end $$;

-- gestor lança aprovado; barbeiro pede (fica pendente). p_id evita duplicar no toque repetido
create or replace function public.lancar_vale(
  p_barbeiro uuid, p_valor numeric, p_motivo text default null, p_data date default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_papel text; v_id uuid;
begin
  select barbearia_id into v_barbearia from public.barbeiros where id = p_barbeiro and ativo;
  if v_barbearia is null then raise exception 'Barbeiro não encontrado ou inativo'; end if;
  v_papel := public.exigir_papel(v_barbearia, array['dono','gerente','barbeiro']);
  perform public.exigir_dono_do_registro(v_barbearia, v_papel, p_barbeiro);
  if p_valor is null or p_valor <= 0 or p_valor <> round(p_valor, 2) then raise exception 'Valor inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_barbeiro::text, 20));
  if p_id is not null and exists (select 1 from public.vales where id = p_id and barbeiro_id = p_barbeiro) then
    return p_id;
  end if;
  if v_papel <> 'barbeiro' then perform public.conferir_limite_vale(v_barbearia, p_barbeiro, p_valor); end if;
  insert into public.vales (id, barbearia_id, barbeiro_id, valor, data, motivo, status)
  values (coalesce(p_id, gen_random_uuid()), v_barbearia, p_barbeiro, p_valor,
          case when v_papel = 'barbeiro' then public.hoje_na_barbearia(v_barbearia)
               else coalesce(p_data, public.hoje_na_barbearia(v_barbearia)) end,
          p_motivo, case when v_papel = 'barbeiro' then 'pendente' else 'aprovado' end)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.responder_vale(p_vale uuid, p_aprovar boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v public.vales; v_novo text := case when p_aprovar then 'aprovado' else 'recusado' end;
begin
  select * into v from public.vales where id = p_vale;
  if v.id is null then raise exception 'Vale não encontrado'; end if;
  perform public.exigir_papel(v.barbearia_id, array['dono','gerente']);
  if p_aprovar is null then raise exception 'Informe se aprova ou recusa'; end if;
  perform pg_advisory_xact_lock(hashtextextended(v.barbeiro_id::text, 20));
  select * into v from public.vales where id = p_vale for update;
  if v.status = v_novo then return; end if;
  if v.status <> 'pendente' then raise exception 'Este vale já foi respondido'; end if;
  if p_aprovar then perform public.conferir_limite_vale(v.barbearia_id, v.barbeiro_id, v.valor); end if;
  update public.vales set status = v_novo where id = v.id;
end $$;

-- ===== metas =====
create or replace function public.progresso_metas(p_barbearia uuid, p_dia date default null)
returns table (meta_id uuid, barbeiro_id uuid, tipo text, alvo numeric, atual numeric, falta numeric,
               atingida boolean, premio numeric, inicio date, fim date)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_papel text; v_dia date;
begin
  v_papel := public.exigir_papel(p_barbearia, array['dono','gerente','barbeiro']);
  v_dia := coalesce(p_dia, public.hoje_na_barbearia(p_barbearia));
  return query
  select m.id, m.barbeiro_id, m.tipo, m.alvo, a.v, greatest(m.alvo - a.v, 0), a.v >= m.alvo,
         m.premio, m.inicio, m.fim
  from public.metas m cross join lateral (select public.valor_da_meta(m.id) as v) a
  where m.barbearia_id = p_barbearia and v_dia between m.inicio and m.fim
    and (v_papel <> 'barbeiro' or m.barbeiro_id = public.meu_barbeiro_id(p_barbearia))
  order by m.fim, m.id;
end $$;

-- ===== despesas =====
create or replace function public.gerar_recorrentes(p_barbearia uuid, p_ate date)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into public.despesas (barbearia_id, unidade_id, categoria, descricao, valor, data, origem_id)
  select d.barbearia_id, d.unidade_id, d.categoria, d.descricao, d.valor,
         (d.data + make_interval(months => n))::date, d.id
  from public.despesas d
  cross join lateral generate_series(1,
    ((extract(year from p_ate) - extract(year from d.data)) * 12
      + extract(month from p_ate) - extract(month from d.data))::int) n
  where (p_barbearia is null or d.barbearia_id = p_barbearia)
    and d.recorrente and d.origem_id is null and d.cancelada_em is null
    and (d.data + make_interval(months => n))::date <= p_ate
  on conflict (origem_id, data) do nothing;
  get diagnostics v = row_count;
  return v;
end $$;

-- rotina diária (servidor)
create or replace function public.gerar_despesas_recorrentes()
returns int language sql security definer set search_path = public as $$
  select public.gerar_recorrentes(null, current_date);
$$;

create or replace function public.lancar_despesa(
  p_barbearia uuid, p_categoria text, p_valor numeric, p_data date default null,
  p_descricao text default null, p_recorrente boolean default false,
  p_unidade uuid default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_hoje date;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  if p_id is not null and exists (select 1 from public.despesas where id = p_id and barbearia_id = p_barbearia) then
    return p_id;
  end if;
  if p_categoria is null or p_categoria not in
     ('aluguel','energia','agua','internet','produtos','marketing','taxas','impostos','outros') then
    raise exception 'Categoria de despesa inválida';
  end if;
  if p_valor is null or p_valor <= 0 or p_valor <> round(p_valor, 2) then raise exception 'Valor inválido'; end if;
  if p_unidade is not null and not exists
     (select 1 from public.unidades where id = p_unidade and barbearia_id = p_barbearia) then
    raise exception 'Unidade não encontrada';
  end if;
  v_hoje := public.hoje_na_barbearia(p_barbearia);
  insert into public.despesas (id, barbearia_id, unidade_id, categoria, descricao, valor, data, recorrente)
  values (coalesce(p_id, gen_random_uuid()), p_barbearia, p_unidade, p_categoria, p_descricao, p_valor,
          coalesce(p_data, v_hoje), coalesce(p_recorrente, false))
  returning id into v_id;
  if p_recorrente then perform public.gerar_recorrentes(p_barbearia, v_hoje); end if;
  return v_id;
end $$;

-- cancelar (não apaga, para a repetição não recriar). p_encerrar: para as próximas
create or replace function public.cancelar_despesa(p_despesa uuid, p_encerrar boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare d public.despesas;
begin
  select * into d from public.despesas where id = p_despesa;
  if d.id is null then raise exception 'Despesa não encontrada'; end if;
  perform public.exigir_papel(d.barbearia_id, array['dono','gerente']);
  if p_encerrar then
    update public.despesas set recorrente = false where id = coalesce(d.origem_id, d.id);
  end if;
  update public.despesas set cancelada_em = coalesce(cancelada_em, now()) where id = d.id;
end $$;

create or replace function public.pagar_despesa(p_despesa uuid)
returns void language plpgsql security definer set search_path = public as $$
declare d public.despesas;
begin
  select * into d from public.despesas where id = p_despesa for update;
  if d.id is null then raise exception 'Despesa não encontrada'; end if;
  perform public.exigir_papel(d.barbearia_id, array['dono','gerente']);
  if d.cancelada_em is not null then raise exception 'Esta despesa foi cancelada'; end if;
  update public.despesas set pago_em = coalesce(pago_em, now()) where id = d.id;
end $$;

-- ===== estoque =====
-- entrada, uso_interno e perda: quantidade positiva; ajuste: diferença com sinal
create or replace function public.movimentar_estoque(
  p_produto uuid, p_tipo text, p_qtd int, p_custo numeric default null,
  p_motivo text default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare x public.produtos; v_delta int; v_id uuid; v_custo numeric(12,2);
begin
  select * into x from public.produtos where id = p_produto;
  if x.id is null then raise exception 'Produto não encontrado'; end if;
  perform public.exigir_papel(x.barbearia_id, array['dono','gerente']);
  select * into x from public.produtos where id = p_produto for no key update;
  if p_id is not null and exists (select 1 from public.estoque_movimentos where id = p_id and produto_id = x.id) then
    return p_id;
  end if;
  if p_tipo is null or p_tipo not in ('entrada','uso_interno','ajuste','perda') then
    raise exception 'Tipo de movimento inválido';
  end if;
  if p_qtd is null or p_qtd = 0 or (p_tipo <> 'ajuste' and p_qtd < 0) then raise exception 'Quantidade inválida'; end if;
  if p_custo < 0 or p_custo <> round(p_custo, 2) then raise exception 'Custo inválido'; end if;
  v_delta := case when p_tipo in ('uso_interno','perda') then -p_qtd else p_qtd end;
  v_custo := x.custo;
  if p_tipo = 'entrada' and p_custo is not null then
    -- custo médio; estoque negativo não pesa
    v_custo := case when x.custo is null then p_custo else
      round((greatest(x.estoque_atual, 0) * x.custo + p_qtd * p_custo) / (greatest(x.estoque_atual, 0) + p_qtd), 2) end;
  end if;
  update public.produtos set estoque_atual = estoque_atual + v_delta, custo = v_custo where id = x.id;
  insert into public.estoque_movimentos (id, barbearia_id, produto_id, tipo, qtd, custo, motivo)
  values (coalesce(p_id, gen_random_uuid()), x.barbearia_id, x.id, p_tipo, v_delta,
          case when p_tipo = 'entrada' then coalesce(p_custo, x.custo) else x.custo end, p_motivo)
  returning id into v_id;
  return v_id;
end $$;

-- contagem de inventário: grava o ajuste da diferença; repetida não faz nada (devolve null)
create or replace function public.contar_estoque(p_produto uuid, p_contado int)
returns uuid language plpgsql security definer set search_path = public as $$
declare x public.produtos;
begin
  select * into x from public.produtos where id = p_produto;
  if x.id is null then raise exception 'Produto não encontrado'; end if;
  perform public.exigir_papel(x.barbearia_id, array['dono','gerente']);
  if p_contado is null or p_contado < 0 then raise exception 'Quantidade inválida'; end if;
  select * into x from public.produtos where id = p_produto for no key update;
  if p_contado = x.estoque_atual then return null; end if;
  return public.movimentar_estoque(x.id, 'ajuste', p_contado - x.estoque_atual, null, 'Contagem de estoque');
end $$;

-- ===== relatórios =====
-- ver_contratos_barbeiros: gestor vê todos, barbeiro só o dele
create or replace function public.ver_contratos_barbeiros(p_barbearia uuid)
returns table (barbeiro_id uuid, modelo text, aluguel_valor numeric, aluguel_periodo text, salario_valor numeric)
language sql stable security definer set search_path = public as $$
  select b.id, b.modelo, b.aluguel_valor, b.aluguel_periodo, b.salario_valor from public.barbeiros b
  where b.barbearia_id = p_barbearia
    and (public.eh_gestor(p_barbearia) or b.id = public.meu_barbeiro_id(p_barbearia));
$$;

create or replace function public.extrato_barbeiro(
  p_barbearia uuid, p_inicio date, p_fim date, p_barbeiro uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_papel text; v_b uuid := p_barbeiro; v_fuso text; v_de timestamptz; v_ate timestamptz;
begin
  v_papel := public.exigir_papel(p_barbearia, array['dono','gerente','barbeiro']);
  if v_papel = 'barbeiro' then
    v_b := coalesce(v_b, public.meu_barbeiro_id(p_barbearia));
    perform public.exigir_dono_do_registro(p_barbearia, v_papel, v_b);
  end if;
  if not exists (select 1 from public.barbeiros where id = v_b and barbearia_id = p_barbearia) then
    raise exception 'Barbeiro não encontrado';
  end if;
  if p_inicio is null or p_fim is null or p_fim < p_inicio then raise exception 'Período inválido'; end if;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  v_de := p_inicio::timestamp at time zone v_fuso;
  v_ate := (p_fim + 1)::timestamp at time zone v_fuso;
  return (
    with k as (select * from public.comissoes where barbeiro_id = v_b and competencia >= v_de and competencia < v_ate)
    select jsonb_build_object(
      'barbeiro_id', v_b,
      'comissao', (select coalesce(sum(valor), 0) from k where tipo <> 'gorjeta'),
      'gorjetas', (select coalesce(sum(valor), 0) from k where tipo = 'gorjeta'),
      'a_receber', (select coalesce(sum(valor), 0) from public.comissoes where barbeiro_id = v_b and fechamento_id is null)
                 - (select coalesce(sum(valor), 0) from public.vales
                    where barbeiro_id = v_b and fechamento_id is null and status = 'aprovado'),
      'itens', (select coalesce(jsonb_agg(jsonb_build_object('data', competencia, 'tipo', tipo,
                  'descricao', descricao, 'valor', valor, 'pago', fechamento_id is not null)
                  order by competencia, id), '[]') from k),
      'vales', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'data', data, 'valor', valor,
                  'motivo', motivo, 'status', status, 'descontado', fechamento_id is not null) order by data, id), '[]')
                from public.vales where barbeiro_id = v_b and data between p_inicio and p_fim),
      'fechamentos', (select coalesce(jsonb_agg(to_jsonb(f) - 'pago_por' order by f.fim, f.criado_em), '[]')
                      from public.fechamentos_comissao f
                      where f.barbeiro_id = v_b and f.fim between p_inicio and p_fim)));
end $$;

-- ===== permissões de execução =====
revoke all on function
  public.config_texto(uuid, text, text), public.hoje_na_barbearia(uuid), public.valor_da_meta(uuid),
  public.fixos_do_periodo(uuid, date, date), public.calcular_acerto(uuid, date, date),
  public.conferir_limite_vale(uuid, uuid, numeric), public.gerar_recorrentes(uuid, date),
  public.gerar_despesas_recorrentes()
  from public, anon, authenticated;
grant execute on function public.gerar_despesas_recorrentes() to service_role;

revoke all on function
  public.previa_comissao(uuid, date, date), public.fechar_comissao(uuid, date, date, uuid),
  public.lancar_vale(uuid, numeric, text, date, uuid), public.responder_vale(uuid, boolean),
  public.progresso_metas(uuid, date),
  public.lancar_despesa(uuid, text, numeric, date, text, boolean, uuid, uuid),
  public.cancelar_despesa(uuid, boolean), public.pagar_despesa(uuid),
  public.movimentar_estoque(uuid, text, int, numeric, text, uuid), public.contar_estoque(uuid, int),
  public.ver_contratos_barbeiros(uuid), public.extrato_barbeiro(uuid, date, date, uuid)
  from public, anon;
grant execute on function
  public.previa_comissao(uuid, date, date), public.fechar_comissao(uuid, date, date, uuid),
  public.lancar_vale(uuid, numeric, text, date, uuid), public.responder_vale(uuid, boolean),
  public.progresso_metas(uuid, date),
  public.lancar_despesa(uuid, text, numeric, date, text, boolean, uuid, uuid),
  public.cancelar_despesa(uuid, boolean), public.pagar_despesa(uuid),
  public.movimentar_estoque(uuid, text, int, numeric, text, uuid), public.contar_estoque(uuid, int),
  public.ver_contratos_barbeiros(uuid), public.extrato_barbeiro(uuid, date, date, uuid)
  to authenticated, service_role;
