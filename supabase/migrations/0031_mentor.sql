-- 0031: mentor (Etapa 6). Só acréscimo. Só dono e gerente veem os números.
-- "Dados insuficientes": indicador com amostra menor que 5 fica nulo, nunca zero.

-- catálogos globais: só leitura para quem está logado; quem grava é o servidor
create table if not exists public.mentor_referencias (
  id uuid primary key default gen_random_uuid(),
  indicador text not null,
  escopo text not null check (escopo in ('brasil','uf','cidade','grupo_fran','exterior')),
  local text not null,
  valor numeric(12,2),
  faixa_min numeric(12,2),
  faixa_max numeric(12,2),
  amostra int,
  fonte text not null check (btrim(fonte) <> ''),
  url text not null check (url ~ '^https?://'),
  coletado_em date not null,
  forca text not null check (forca in ('boa','media','fraca')),
  observacao text,
  conferido_em date,  -- tarefa 6.1: só aparece depois de a fonte ser aberta e conferida
  criado_em timestamptz not null default now(),
  unique (indicador, local, url)
);

create table if not exists public.precos_regiao (
  id uuid primary key default gen_random_uuid(),
  cidade text not null,
  uf text not null,
  bairro text,
  barbearia_nome text not null,
  servico_padrao text not null check (servico_padrao in ('corte','barba','corte_barba','sobrancelha','pezinho','pigmentacao')),
  preco numeric(12,2) not null check (preco > 0),
  fonte_url text not null check (fonte_url ~ '^https?://'),
  coletado_em date not null,
  criado_em timestamptz not null default now(),
  unique (cidade, uf, barbearia_nome, servico_padrao, coletado_em)
);

create table if not exists public.concorrentes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  bairro text,
  precos jsonb not null default '{}' check (jsonb_typeof(precos) = 'object'),  -- {"corte": 45.00}
  criado_em timestamptz not null default now(),
  unique (barbearia_id, nome)
);

create table if not exists public.mentor_indicadores (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  data date not null,
  janela int not null check (janela in (7, 30)),
  ticket_medio numeric(12,2),
  ticket_sobre_corte numeric(8,2),
  ocupacao numeric(8,2),          -- percentuais em 0 a 100
  produtos_por_100 numeric(8,2),
  bebidas_por_100 numeric(8,2),
  combos_pct numeric(8,2),
  retorno_pct numeric(8,2),
  saiu_agendado_pct numeric(8,2),
  faltas_pct numeric(8,2),
  preco_regiao_pct numeric(8,2),  -- preço do corte / preço do meio
  novos int,
  faturamento numeric(12,2),
  comandas int not null default 0,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, data, janela)
);

create table if not exists public.mentor_notas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  data date not null,
  nota int check (nota between 0 and 100),
  maior_furo text,
  perda_estimada numeric(12,2),
  detalhes jsonb not null default '{}',
  criado_em timestamptz not null default now(),
  unique (barbearia_id, data)
);

create table if not exists public.mentor_missoes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  semana date not null,  -- segunda-feira
  titulo text not null,
  indicador text not null,
  base numeric(12,2) not null,
  meta numeric(12,2) not null,
  resultado numeric(12,2),
  status text not null default 'aberta' check (status in ('aberta','concluida','nao_atingida','sem_dados')),
  criado_em timestamptz not null default now(),
  unique (barbearia_id, semana)
);

do $$
declare t text;
begin
  foreach t in array array['mentor_referencias','precos_regiao','concorrentes','mentor_indicadores','mentor_notas','mentor_missoes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists ler on public.%I', t);
  end loop;
  foreach t in array array['concorrentes','mentor_indicadores','mentor_notas','mentor_missoes'] loop
    execute format('create policy ler on public.%I for select to authenticated using (public.eh_gestor(barbearia_id))', t);
  end loop;
end $$;
create policy ler on public.mentor_referencias for select to authenticated using (conferido_em is not null);
create policy ler on public.precos_regiao for select to authenticated using (true);
grant insert, update, delete on public.concorrentes to authenticated;
drop policy if exists escrever on public.concorrentes;
create policy escrever on public.concorrentes for all to authenticated
  using (public.eh_gestor(barbearia_id)) with check (public.eh_gestor(barbearia_id));

-- Só o que o plano traz com fonte, endereço e data. Datas: a que o plano informa; quando não
-- informa, a do levantamento do plano (28/12/2026). Todas entram sem conferência (conferido_em nulo).
-- Ficaram de fora: preço de Itajaí (sem endereço) e bebidas (sem dado confiável).
insert into public.mentor_referencias (indicador, escopo, local, valor, faixa_min, faixa_max, amostra, fonte, url, coletado_em, forca, observacao) values
  ('preco_corte','brasil','capitais', 40, null, null, 64, 'Irrivio', 'https://irrivio.com/blog/tabela-de-precos-barbearia-brasil', '2026-09-01', 'media', 'R$ 40 no meio, de 64 barbearias em 6 capitais (set/2026)'),
  ('ticket_medio','brasil','brasil', null, 45, 90, null, 'Faculdade do Empreendedor', 'https://faculdadedoempreendedor.com.br/blog/vale-a-pena-abrir-barbearia/', '2026-12-28', 'fraca', 'R$ 45 a R$ 90'),
  ('ocupacao','exterior','Estados Unidos', 62, null, null, null, 'SQUIRE e Zenoti', 'https://getsquire.com/barbershop-trends-insights-report', '2026-12-28', 'boa', '62% na média dos EUA; mediana de 56%, com as melhores perto de 75%. Zenoti: https://www.zenoti.com/thecheckin/salon-and-barbershop-metrics-guide'),
  ('saiu_agendado_pct','exterior','Estados Unidos', null, 50, null, null, 'SQUIRE', 'https://getsquire.com/business-edge/mid-year-financial-review', '2026-12-28', 'media', 'Abaixo de 50% é sinal de alerta'),
  ('faltas_pct','exterior','América do Norte', 4, null, null, null, 'Zenoti', 'https://www.zenoti.com/thecheckin/barbershop/barbershop-trends-2026', '2026-12-28', 'boa', '4% de faltas e 4% de cancelamentos'),
  ('intervalo_visitas_dias','exterior','Estados Unidos', 48.5, null, null, null, 'SQUIRE', 'https://getsquire.com/barbershop-trends-insights-report', '2026-12-28', 'boa', '48,5 dias'),
  ('produtos_por_100','brasil','sem local informado', null, 8, 12, null, 'PulseRevOps', 'https://pulserevops.com/industry-kpis/ik0408', '2026-12-28', 'fraca', '8 a 12 em cada 100 clientes'),
  ('margem_liquida_pct','brasil','brasil', null, 20, 35, null, 'Faculdade do Empreendedor', 'https://faculdadedoempreendedor.com.br/blog/vale-a-pena-abrir-barbearia/', '2026-12-28', 'fraca', '20% a 35%')
on conflict (indicador, local, url) do nothing;

-- ===== auxiliares internas =====

-- dono, gerente ou o servidor (rotina sem usuário; anon não tem execução)
create or replace function public.mentor_exigir(p_barbearia uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is not null then perform public.exigir_papel(p_barbearia, array['dono','gerente']); end if;
  if not exists (select 1 from public.barbearias where id = p_barbearia) then raise exception 'Barbearia não encontrada'; end if;
end $$;

create or replace function public.servico_padrao(p_nome text)
returns text language sql immutable set search_path = public as $$
  select case
    when n ~ 'infantil|crianca|maquina|kids' then null
    when n ~ 'corte|cabelo' and n ~ 'barba' then 'corte_barba'
    when n ~ 'sobrancelha' and n !~ 'corte|cabelo|barba' then 'sobrancelha'
    when n ~ 'pezinho' and n !~ 'corte|cabelo|barba' then 'pezinho'
    when n ~ 'pigmenta' and n !~ 'corte|cabelo' then 'pigmentacao'
    when n ~ 'barba' then 'barba'
    when n ~ 'corte|cabelo' then 'corte'
  end from (select public.texto_busca(p_nome) as n) x;
$$;

-- preço do serviço principal de um tipo (config mentor_<tipo>_servico_id tem preferência)
create or replace function public.mentor_preco_servico(p_barbearia uuid, p_tipo text)
returns numeric language sql stable security definer set search_path = public as $$
  select s.preco from public.servicos s
  where s.barbearia_id = p_barbearia and s.ativo
    and (public.servico_padrao(s.nome) = p_tipo or s.id::text =
         (select valor #>> '{}' from public.config where barbearia_id = p_barbearia and chave = 'mentor_' || p_tipo || '_servico_id'))
  order by coalesce(s.id::text = (select valor #>> '{}' from public.config
             where barbearia_id = p_barbearia and chave = 'mentor_' || p_tipo || '_servico_id'), false) desc,
           (public.texto_busca(s.nome) = p_tipo) desc, s.ordem, s.preco, s.id
  limit 1;
$$;

-- ===== preço contra a região =====
-- uma linha por barbearia (a mais recente) + concorrentes do dono. Menos de 5: "amostra insuficiente".
create or replace function public.comparar_preco(p_barbearia uuid, p_servico text default 'corte', p_vizinhas text[] default '{}')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b public.barbearias; v_meu numeric; r record; br record; v_vendidos int; v_res jsonb;
begin
  perform public.mentor_exigir(p_barbearia);
  if p_servico is null or p_servico not in ('corte','barba','corte_barba','sobrancelha','pezinho','pigmentacao') then
    raise exception 'Serviço padrão inválido';
  end if;
  select * into b from public.barbearias where id = p_barbearia;
  v_meu := public.mentor_preco_servico(p_barbearia, p_servico);

  with regiao as (
    select distinct on (public.texto_busca(p.barbearia_nome), public.texto_busca(p.cidade))
      p.barbearia_nome as nome, p.bairro, p.cidade, p.preco, p.coletado_em, p.fonte_url
    from public.precos_regiao p
    where p.servico_padrao = p_servico and upper(p.uf) = upper(b.uf)
      and public.texto_busca(p.cidade) in (select public.texto_busca(x) from unnest(array[b.cidade] || coalesce(p_vizinhas, '{}')) x)
    order by public.texto_busca(p.barbearia_nome), public.texto_busca(p.cidade), p.coletado_em desc, p.id
  ), todas as (
    select nome, bairro, cidade, preco, coletado_em, fonte_url from regiao
    union all
    select c.nome, c.bairro, b.cidade, (c.precos->>p_servico)::numeric, null::date, null::text from public.concorrentes c
    where c.barbearia_id = p_barbearia and jsonb_typeof(c.precos->p_servico) = 'number' and (c.precos->>p_servico)::numeric > 0
      and public.texto_busca(c.nome) not in (select public.texto_busca(nome) from regiao)
  )
  select count(*) as n,
    round(percentile_cont(0.5) within group (order by preco)::numeric, 2) as meio,
    round(percentile_cont(0.25) within group (order by preco)::numeric, 2) as q1,
    round(percentile_cont(0.75) within group (order by preco)::numeric, 2) as q3,
    count(*) filter (where coletado_em is null) as do_dono,
    min(coletado_em) as de, max(coletado_em) as ate,
    coalesce(jsonb_agg(distinct cidade), '[]') as cidades,
    coalesce(jsonb_agg(distinct fonte_url) filter (where fonte_url is not null), '[]') as fontes,
    count(*) filter (where public.texto_busca(bairro) = public.texto_busca(b.bairro)) as n_bairro,
    round((percentile_cont(0.5) within group (order by preco)
      filter (where public.texto_busca(bairro) = public.texto_busca(b.bairro)))::numeric, 2) as meio_bairro
  into r from todas;

  if r.n < 5 then
    return jsonb_build_object('situacao', 'amostra insuficiente', 'amostra', r.n, 'minimo', 5, 'meu_preco', v_meu);
  end if;
  v_res := jsonb_build_object('situacao', 'ok', 'amostra', r.n, 'preco_do_meio', r.meio, 'faixa_min', r.q1, 'faixa_max', r.q3,
    'cidades', r.cidades, 'coletado_de', r.de, 'coletado_ate', r.ate, 'informados_pelo_dono', r.do_dono,
    'fontes', r.fontes, 'meu_preco', v_meu);
  if r.n_bairro >= 5 then
    v_res := v_res || jsonb_build_object('bairro', jsonb_build_object('nome', b.bairro, 'amostra', r.n_bairro, 'preco_do_meio', r.meio_bairro));
  end if;
  if v_meu is not null then
    select coalesce(sum(i.qtd), 0) into v_vendidos from public.comanda_itens i join public.comandas c on c.id = i.comanda_id
    where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.primeira_fechada_em >= now() - interval '30 days'
      and i.tipo = 'servico' and public.servico_padrao(i.nome) = p_servico;
    v_res := v_res || jsonb_build_object('relacao_pct', round(v_meu / r.meio * 100, 2),
      'diferenca_pct', round((v_meu / r.meio - 1) * 100, 2),
      'estimativa_mais_5_reais_mes', v_vendidos * 5);
  end if;
  return v_res;
end $$;

-- ===== indicadores e nota =====

create or replace function public.mentor_pontos(p_valor numeric, p_piso numeric, p_alvo numeric)
returns numeric language sql immutable set search_path = public as $$
  select case when p_valor is null then null else least(greatest((p_valor - p_piso) / (p_alvo - p_piso), 0), 1) end;
$$;

create or replace function public.calcular_indicadores(p_barbearia uuid, p_data date default null, p_janela int default 30)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c_min constant int := 5;
  v_fuso text; v_data date; v_ini date; t0 timestamptz; t1 timestamptz;
  v_com int; v_fat numeric(12,2); v_ticket numeric; v_corte numeric; v_tsc numeric;
  v_prod numeric; v_beb numeric; v_prod100 numeric; v_beb100 numeric; v_combos numeric; v_saiu numeric;
  v_jornada numeric; v_atendido numeric; v_ocup numeric; v_horarios int; v_faltas int; v_falt_pct numeric;
  v_eleg int; v_voltou int; v_ret numeric; v_novos int; v_preco jsonb; v_preco_pct numeric;
  v_res jsonb; v_det jsonb := '{}'; v_peso numeric := 0; v_soma numeric := 0; v_nota int;
  r record; v_furo text; v_perda numeric(12,2); v_fator numeric; v_preco_prod numeric; v_cortes numeric;
  v_min_atend numeric; v_p numeric;
begin
  perform public.mentor_exigir(p_barbearia);
  if p_janela is null or p_janela not in (7, 30) then raise exception 'Janela inválida: use 7 ou 30 dias'; end if;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  v_data := coalesce(p_data, (now() at time zone v_fuso)::date);
  if v_data > (now() at time zone v_fuso)::date then raise exception 'A data não pode ser no futuro'; end if;
  v_ini := v_data - p_janela + 1;
  t0 := v_ini::timestamp at time zone v_fuso;
  t1 := (v_data + 1)::timestamp at time zone v_fuso;
  -- duas chamadas iguais ao mesmo tempo esperam uma pela outra
  perform pg_advisory_xact_lock(hashtextextended(p_barbearia::text || 'mentor', 1));

  with co as (
    select id, cliente_id, agendamento_id, subtotal - desconto as liquido, primeira_fechada_em as quando, criado_em
    from public.comandas where barbearia_id = p_barbearia and status = 'fechada'
      and primeira_fechada_em >= t0 and primeira_fechada_em < t1
  ), it as (
    select co.id,
      coalesce(sum(i.qtd) filter (where i.tipo = 'produto' and p.categoria = 'cosmetico'), 0) as prod,
      coalesce(sum(i.qtd) filter (where i.tipo = 'bebida'), 0) as beb,
      coalesce(sum(i.qtd * case when s.tipo = 'combo' then 2 else 1 end) filter (where i.tipo = 'servico'), 0) as serv
    from co left join public.comanda_itens i on i.comanda_id = co.id
    left join public.produtos p on i.tipo in ('produto','bebida') and p.id = i.ref_id
    left join public.servicos s on i.tipo = 'servico' and s.id = i.ref_id
    group by co.id
  )
  select count(*), coalesce(sum(co.liquido), 0), coalesce(sum(it.prod), 0), coalesce(sum(it.beb), 0),
    round(100.0 * count(*) filter (where it.serv >= 2) / nullif(count(*), 0), 2),
    round(100.0 * count(*) filter (where it.serv >= 1 and co.cliente_id is not null and exists (
        select 1 from public.agendamentos a where a.cliente_id = co.cliente_id and a.status <> 'cancelado'
          and a.id is distinct from co.agendamento_id and a.inicio > co.quando
          and a.criado_em >= least(co.criado_em, co.quando) and a.criado_em <= co.quando + interval '24 hours'))
      / nullif(count(*) filter (where it.serv >= 1), 0), 2)
  into v_com, v_fat, v_prod, v_beb, v_combos, v_saiu
  from co join it on it.id = co.id;

  -- jornada em minutos: horários de trabalho sem pausa e sem bloqueios
  with seg as (
    select h.barbeiro_id, h.unidade_id, tstzrange((d::date + f.a) at time zone v_fuso, (d::date + f.b) at time zone v_fuso) as r
    from generate_series(v_ini::timestamp, v_data::timestamp, interval '1 day') d
    join public.horarios_trabalho h on h.barbearia_id = p_barbearia and h.dia_semana = extract(dow from d)
    join public.barbeiros b on b.id = h.barbeiro_id and b.ativo
    cross join lateral (values (h.inicio, coalesce(h.pausa_inicio, h.fim)), (h.pausa_fim, h.fim)) f(a, b)
    where f.a is not null and f.b > f.a
  ), livre as (
    select tstzmultirange(seg.r) - coalesce((select range_agg(tstzrange(q.inicio, q.fim)) from public.bloqueios q
        where q.barbeiro_id = seg.barbeiro_id and (q.unidade_id is null or q.unidade_id = seg.unidade_id)
          and tstzrange(q.inicio, q.fim) && seg.r), '{}'::tstzmultirange) as m
    from seg
  )
  select coalesce(sum(extract(epoch from upper(x) - lower(x)) / 60), 0) into v_jornada
  from livre, lateral unnest(livre.m) x;

  -- minutos atendidos: horários concluídos + serviços de quem chegou sem hora marcada
  select coalesce((select sum(extract(epoch from a.fim - a.inicio) / 60) from public.agendamentos a
           where a.barbearia_id = p_barbearia and a.status = 'concluido' and a.inicio >= t0 and a.inicio < t1), 0)
       + coalesce((select sum(i.qtd * coalesce(sb.duracao_min, s.duracao_min))
           from public.comandas c join public.comanda_itens i on i.comanda_id = c.id and i.tipo = 'servico'
           join public.servicos s on s.id = i.ref_id
           left join public.servico_barbeiro sb on sb.servico_id = s.id and sb.barbeiro_id = i.barbeiro_id
           where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.agendamento_id is null
             and c.primeira_fechada_em >= t0 and c.primeira_fechada_em < t1), 0)
    into v_atendido;

  select count(*), count(*) filter (where status = 'faltou') into v_horarios, v_faltas from public.agendamentos
  where barbearia_id = p_barbearia and status <> 'cancelado' and inicio >= t0 and inicio < least(t1, now());

  -- retorno: atendidos entre 31 e 60 dias atrás; ciclo do cliente, senão a mediana dele, senão a da barbearia
  with vis as (
    select distinct c.cliente_id, (c.primeira_fechada_em at time zone v_fuso)::date as dia from public.comandas c
    where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.cliente_id is not null and c.primeira_fechada_em < t1
      and exists (select 1 from public.comanda_itens i where i.comanda_id = c.id and i.tipo = 'servico')
  ), inter as (
    select cliente_id, dia, dia - lag(dia) over (partition by cliente_id order by dia) as d,
           lead(dia) over (partition by cliente_id order by dia) as prox from vis
  ), geral as (
    select percentile_cont(0.5) within group (order by d) as m from inter where d is not null
  ), base as (
    select distinct on (cliente_id) cliente_id, dia, prox from inter
    where dia between v_data - 60 and v_data - 31 order by cliente_id, dia
  ), ciclo as (
    select b.*, coalesce(k.ciclo_dias::float8,
      (select percentile_cont(0.5) within group (order by i.d) from inter i where i.cliente_id = b.cliente_id and i.d is not null and i.dia <= b.dia),
      (select m from geral)) as ciclo
    from base b join public.clientes k on k.id = b.cliente_id
  )
  select count(*), count(*) filter (where prox - dia <= ciclo * 1.5) into v_eleg, v_voltou from ciclo
  where ciclo is not null and (prox - dia <= ciclo * 1.5 or v_data - dia > ciclo * 1.5);  -- prazo ainda aberto não conta

  select count(*) into v_novos from (
    select cliente_id from public.comandas where barbearia_id = p_barbearia and status = 'fechada' and cliente_id is not null
    group by cliente_id having min(primeira_fechada_em) >= t0 and min(primeira_fechada_em) < t1) n;

  v_corte := public.mentor_preco_servico(p_barbearia, 'corte');
  if v_com >= c_min then
    v_ticket := round(v_fat / v_com, 2);
    v_tsc := round(v_ticket / nullif(v_corte, 0), 2);
    v_prod100 := round(100.0 * v_prod / v_com, 2);
    v_beb100 := round(100.0 * v_beb / v_com, 2);
    v_ocup := round(least(100.0 * v_atendido / nullif(v_jornada, 0), 100), 2);
  else
    v_combos := null; v_saiu := null;
  end if;
  if v_horarios >= c_min then v_falt_pct := round(100.0 * v_faltas / v_horarios, 2); end if;
  if v_eleg >= c_min then v_ret := round(100.0 * v_voltou / v_eleg, 2); end if;
  v_preco := public.comparar_preco(p_barbearia, 'corte');
  v_preco_pct := (v_preco->>'relacao_pct')::numeric;

  insert into public.mentor_indicadores (barbearia_id, data, janela, ticket_medio, ticket_sobre_corte, ocupacao,
    produtos_por_100, bebidas_por_100, combos_pct, retorno_pct, saiu_agendado_pct, faltas_pct, preco_regiao_pct,
    novos, faturamento, comandas)
  values (p_barbearia, v_data, p_janela, v_ticket, v_tsc, v_ocup, v_prod100, v_beb100, v_combos, v_ret, v_saiu,
    v_falt_pct, v_preco_pct, v_novos, v_fat, v_com)
  on conflict (barbearia_id, data, janela) do update set
    ticket_medio = excluded.ticket_medio, ticket_sobre_corte = excluded.ticket_sobre_corte, ocupacao = excluded.ocupacao,
    produtos_por_100 = excluded.produtos_por_100, bebidas_por_100 = excluded.bebidas_por_100, combos_pct = excluded.combos_pct,
    retorno_pct = excluded.retorno_pct, saiu_agendado_pct = excluded.saiu_agendado_pct, faltas_pct = excluded.faltas_pct,
    preco_regiao_pct = excluded.preco_regiao_pct, novos = excluded.novos, faturamento = excluded.faturamento,
    comandas = excluded.comandas;

  v_res := jsonb_build_object('data', v_data, 'janela', p_janela, 'comandas', v_com, 'faturamento', v_fat,
    'ticket_medio', coalesce(to_jsonb(v_ticket), '"dados insuficientes"'),
    'ticket_sobre_corte', coalesce(to_jsonb(v_tsc), '"dados insuficientes"'),
    'ocupacao', coalesce(to_jsonb(v_ocup), '"dados insuficientes"'),
    'produtos_por_100', coalesce(to_jsonb(v_prod100), '"dados insuficientes"'),
    'bebidas_por_100', coalesce(to_jsonb(v_beb100), '"dados insuficientes"'),
    'combos_pct', coalesce(to_jsonb(v_combos), '"dados insuficientes"'),
    'retorno_pct', coalesce(to_jsonb(v_ret), '"dados insuficientes"'),
    'saiu_agendado_pct', coalesce(to_jsonb(v_saiu), '"dados insuficientes"'),
    'faltas_pct', coalesce(to_jsonb(v_falt_pct), '"dados insuficientes"'),
    'preco', v_preco, 'novos', v_novos);
  -- a nota é o diagnóstico de 30 dias
  if p_janela <> 30 then return v_res; end if;

  -- nota: pesos do plano, só sobre o que tem dado (mínimo de metade do peso)
  v_fator := 30.0 / p_janela;
  select coalesce(sum(i.qtd * i.preco_unit - i.desconto) / nullif(sum(i.qtd), 0),
                  (select avg(preco) from public.produtos where barbearia_id = p_barbearia and ativo and categoria = 'cosmetico'))
    into v_preco_prod
  from public.comanda_itens i join public.comandas c on c.id = i.comanda_id join public.produtos p on p.id = i.ref_id
  where c.barbearia_id = p_barbearia and c.status = 'fechada' and i.tipo = 'produto' and p.categoria = 'cosmetico'
    and c.primeira_fechada_em >= t0 and c.primeira_fechada_em < t1;
  select coalesce(sum(i.qtd), 0) into v_cortes from public.comanda_itens i join public.comandas c on c.id = i.comanda_id
  where c.barbearia_id = p_barbearia and c.status = 'fechada' and i.tipo = 'servico' and public.servico_padrao(i.nome) = 'corte'
    and c.primeira_fechada_em >= t0 and c.primeira_fechada_em < t1;
  v_min_atend := v_atendido / nullif(v_com, 0);

  for r in select * from (values
      ('ocupacao', 25, v_ocup, 40, 75), ('ticket_sobre_corte', 20, v_tsc, 1.0, 1.5), ('retorno_pct', 20, v_ret, 40, 70),
      ('saiu_agendado_pct', 10, v_saiu, 20, 60), ('produtos_por_100', 10, v_prod100, 3, 20),
      ('faltas_pct', 10, v_falt_pct, 12, 4), ('preco_regiao_pct', 5, v_preco_pct, 70, 100)
    ) x(indicador, peso, valor, piso, alvo) loop
    v_p := public.mentor_pontos(r.valor, r.piso, r.alvo);
    v_perda := null;
    if v_p is not null then
      v_peso := v_peso + r.peso; v_soma := v_soma + r.peso * v_p;
      if v_p < 1 then
        v_perda := round(case r.indicador
          when 'ocupacao' then (r.alvo - r.valor) / 100 * v_jornada / nullif(v_min_atend, 0) * v_ticket * v_fator
          when 'ticket_sobre_corte' then (r.alvo * v_corte - v_ticket) * v_com * v_fator
          when 'retorno_pct' then (r.alvo - r.valor) / 100 * v_eleg * v_ticket
          when 'produtos_por_100' then (r.alvo - r.valor) / 100 * v_com * v_preco_prod * v_fator
          when 'faltas_pct' then (r.valor - r.alvo) / 100 * v_horarios * v_ticket * v_fator
          when 'preco_regiao_pct' then ((v_preco->>'preco_do_meio')::numeric - v_corte) * v_cortes * v_fator
          -- saiu com horário marcado: não há conta em reais sem inventar premissa
        end, 2);
      end if;
    end if;
    v_det := v_det || jsonb_build_object(r.indicador, jsonb_build_object('valor', r.valor, 'peso', r.peso,
      'piso', r.piso, 'alvo', r.alvo, 'pontos', round(v_p * r.peso, 2), 'perda_estimada', v_perda));
  end loop;
  if v_peso >= 50 then v_nota := round(100 * v_soma / v_peso); end if;
  select e.key, (e.value->>'perda_estimada')::numeric into v_furo, v_perda from jsonb_each(v_det) e
  where (e.value->>'perda_estimada')::numeric > 0
  order by (e.value->>'perda_estimada')::numeric desc, (e.value->>'peso')::int desc, e.key limit 1;
  if v_nota is null then v_furo := null; end if;
  if v_furo is null then v_perda := null; end if;

  insert into public.mentor_notas (barbearia_id, data, nota, maior_furo, perda_estimada, detalhes)
  values (p_barbearia, v_data, v_nota, v_furo, v_perda, jsonb_build_object('indicadores', v_det, 'peso_com_dados', v_peso))
  on conflict (barbearia_id, data) do update set nota = excluded.nota, maior_furo = excluded.maior_furo,
    perda_estimada = excluded.perda_estimada, detalhes = excluded.detalhes;

  return v_res || jsonb_build_object('nota', coalesce(to_jsonb(v_nota), '"dados insuficientes"'),
    'maior_furo', v_furo, 'perda_estimada', v_perda, 'e_estimativa', true, 'detalhes', v_det);
end $$;

-- ===== missão da semana =====
-- fecha as semanas passadas com o resultado medido e cria a da semana, pelo maior furo
create or replace function public.missao_semana(p_barbearia uuid, p_data date default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_fuso text; v_data date; v_semana date; m public.mentor_missoes; n public.mentor_notas; v_res numeric;
  v_base numeric; v_alvo numeric; v_meta numeric; v_titulos text[]; v_vez int; v_menor boolean;
begin
  perform public.mentor_exigir(p_barbearia);
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  v_data := coalesce(p_data, (now() at time zone v_fuso)::date);
  if v_data > (now() at time zone v_fuso)::date then raise exception 'A data não pode ser no futuro'; end if;
  v_semana := date_trunc('week', v_data)::date;
  perform pg_advisory_xact_lock(hashtextextended(p_barbearia::text || 'mentor', 1));

  for m in select * from public.mentor_missoes where barbearia_id = p_barbearia and status = 'aberta' and semana < v_semana loop
    perform public.calcular_indicadores(p_barbearia, m.semana + 6, 7);
    select (to_jsonb(i) ->> m.indicador)::numeric into v_res from public.mentor_indicadores i
    where i.barbearia_id = p_barbearia and i.data = m.semana + 6 and i.janela = 7;
    update public.mentor_missoes set resultado = v_res,
      status = case when v_res is null then 'sem_dados'
        when (meta < base and v_res <= meta) or (meta >= base and v_res >= meta) then 'concluida' else 'nao_atingida' end
    where id = m.id;
  end loop;

  select * into m from public.mentor_missoes where barbearia_id = p_barbearia and semana = v_semana;
  if m.id is not null then return to_jsonb(m) || jsonb_build_object('situacao', 'ok'); end if;

  select * into n from public.mentor_notas where barbearia_id = p_barbearia and data <= v_data order by data desc limit 1;
  if n.maior_furo is null then
    return jsonb_build_object('situacao', case when n.nota is null then 'dados insuficientes' else 'sem furo para corrigir' end);
  end if;
  v_base := (n.detalhes->'indicadores'->n.maior_furo->>'valor')::numeric;
  v_alvo := (n.detalhes->'indicadores'->n.maior_furo->>'alvo')::numeric;
  v_menor := n.maior_furo = 'faltas_pct';
  v_meta := round(v_base + (v_alvo - v_base) / 4, 2);  -- um quarto do caminho por semana
  v_titulos := case n.maior_furo
    when 'ocupacao' then array['Chame 10 clientes que passaram do prazo de voltar','Ofereça horário vago do dia para quem costuma vir nesse horário',
      'Divulgue os horários livres de amanhã no status','Crie uma promoção para o seu dia mais fraco','Peça a cada cliente que marque o próximo horário']
    when 'ticket_sobre_corte' then array['Ofereça sobrancelha em todo corte','Ofereça barba a todo cliente de corte','Crie o combo de corte e barba e apresente antes de começar',
      'Ofereça uma bebida em cada atendimento','Mostre o produto usado ao finalizar o corte']
    when 'retorno_pct' then array['Envie mensagem a quem passou do próprio ciclo','Diga ao cliente quando ele deve voltar','Ligue um cartão fidelidade',
      'Anote a preferência de cada cliente na ficha','Pergunte o que faltou a quem não voltou']
    when 'produtos_por_100' then array['Ofereça pomada a todo cliente de corte','Deixe os produtos à vista na bancada','Explique como usar o produto aplicado no cliente',
      'Defina uma meta de produtos por barbeiro','Monte um kit de produto para quem faz barba']
    when 'faltas_pct' then array['Confirme os horários na véspera','Ligue para quem não confirmou','Avise a regra de cancelamento ao marcar',
      'Chame a lista de espera quando alguém cancelar','Peça confirmação dos clientes que já faltaram']
    when 'preco_regiao_pct' then array['Revise o preço do corte comparando com a região','Planeje um reajuste pequeno e avise os clientes','Inclua um cuidado extra antes de reajustar',
      'Atualize a tabela de preços visível','Cadastre os preços dos concorrentes que você conhece']
  end;
  if v_titulos is null then return jsonb_build_object('situacao', 'sem furo para corrigir'); end if;
  select count(*) into v_vez from public.mentor_missoes where barbearia_id = p_barbearia and indicador = n.maior_furo;
  insert into public.mentor_missoes (barbearia_id, semana, titulo, indicador, base, meta)
  values (p_barbearia, v_semana, v_titulos[v_vez % 5 + 1], n.maior_furo, v_base, v_meta) returning * into m;
  return to_jsonb(m) || jsonb_build_object('situacao', 'ok', 'menor_e_melhor', v_menor);
end $$;

revoke all on function public.mentor_exigir(uuid), public.mentor_preco_servico(uuid, text), public.mentor_pontos(numeric, numeric, numeric)
  from public, anon, authenticated;
revoke all on function public.servico_padrao(text), public.comparar_preco(uuid, text, text[]),
  public.calcular_indicadores(uuid, date, int), public.missao_semana(uuid, date) from public, anon;
grant execute on function public.servico_padrao(text), public.comparar_preco(uuid, text, text[]),
  public.calcular_indicadores(uuid, date, int), public.missao_semana(uuid, date) to authenticated, service_role;
