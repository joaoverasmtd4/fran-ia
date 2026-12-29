-- 0030: promoções (Etapa 5). Só acréscimo. O formato da regra está em docs/regra-promocao.json.
-- O progresso e os prêmios reagem por gatilho na mudança de status da comanda; nenhuma função anterior é trocada.

-- ===== tabelas =====

-- catálogo global: só leitura para quem está logado
create table if not exists public.promocao_modelos (
  id uuid primary key default gen_random_uuid(),
  numero int not null unique,
  nome text not null,
  descricao text not null,
  regra jsonb not null,
  disponivel boolean not null default true,
  motivo_indisponivel text,
  criado_em timestamptz not null default now()
);

create table if not exists public.promocoes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  texto_do_dono text,
  regra jsonb not null,
  status text not null default 'rascunho' check (status in ('rascunho','ativa','pausada','encerrada')),
  inicio date,
  fim date,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  check (fim is null or inicio is null or fim >= inicio)
);
create index if not exists promocoes_status_idx on public.promocoes (barbearia_id, status);

-- contador atual (mostrado na tela); a conta vem de promocao_progresso_eventos
create table if not exists public.promocao_progresso (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  promocao_id uuid not null,
  cliente_id uuid not null,
  contador numeric(12,2) not null default 0,
  criado_em timestamptz not null default now(),
  unique (promocao_id, cliente_id),
  foreign key (barbearia_id, promocao_id) references public.promocoes (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete cascade
);

-- o que cada comanda somou: reabrir apaga a linha, fechar de novo não conta em dobro
create table if not exists public.promocao_progresso_eventos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  promocao_id uuid not null,
  cliente_id uuid not null,
  comanda_id uuid not null,
  quantidade numeric(12,2) not null,
  criado_em timestamptz not null default now(),
  unique (promocao_id, comanda_id),
  foreign key (barbearia_id, promocao_id) references public.promocoes (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id) on delete cascade
);

create table if not exists public.promocao_premios (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  promocao_id uuid not null,
  cliente_id uuid not null,
  tipo text not null,
  valor numeric(12,2) not null default 0,     -- valor estimado; depois de usado, o desconto dado
  status text not null default 'disponivel' check (status in ('disponivel','usado','expirado','cancelado')),
  na_hora boolean not null default false,     -- desconto dado na própria comanda
  expira_em timestamptz,
  comanda_origem_id uuid,
  comanda_uso_id uuid,
  aplicacao jsonb,                            -- [{"item": uuid, "valor": 10.00}]
  usado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  foreign key (barbearia_id, promocao_id) references public.promocoes (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, comanda_origem_id) references public.comandas (barbearia_id, id),
  foreign key (barbearia_id, comanda_uso_id) references public.comandas (barbearia_id, id)
);
create index if not exists promocao_premios_cliente_idx on public.promocao_premios (cliente_id, status);
create index if not exists promocao_premios_promo_idx on public.promocao_premios (promocao_id, cliente_id);
create index if not exists promocao_premios_uso_idx on public.promocao_premios (comanda_uso_id);

-- ganho: um lote com saldo (restante). uso: diz de quais lotes saiu.
create table if not exists public.cashback_movimentos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  cliente_id uuid not null,
  tipo text not null check (tipo in ('ganho','uso','expirado')),
  valor numeric(12,2) not null check (valor > 0),
  restante numeric(12,2) not null default 0 check (restante >= 0),
  comanda_id uuid,
  promocao_id uuid,
  pagamento_id uuid,
  lotes jsonb,
  cancelado boolean not null default false,
  expira_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id),
  foreign key (barbearia_id, promocao_id) references public.promocoes (barbearia_id, id) on delete cascade
);
create index if not exists cashback_cliente_idx on public.cashback_movimentos (cliente_id, tipo);
create unique index if not exists cashback_um_por_comanda on public.cashback_movimentos (promocao_id, comanda_id, cliente_id)
  where tipo = 'ganho' and not cancelado;

create table if not exists public.indicacoes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  indicador_id uuid not null,
  indicado_id uuid not null,
  status text not null default 'pendente' check (status in ('pendente','concluida')),
  comanda_id uuid,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, indicado_id),
  check (indicador_id <> indicado_id),
  foreign key (barbearia_id, indicador_id) references public.clientes (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, indicado_id) references public.clientes (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id)
);

create table if not exists public.promo_pecas_pedidas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  texto_do_dono text not null,
  peca_sugerida text,
  resolvido boolean not null default false,
  criado_em timestamptz not null default now()
);

-- código de indicação de cada cliente
alter table public.clientes add column if not exists codigo_indicacao text
  default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
create unique index if not exists clientes_codigo_indicacao_idx on public.clientes (barbearia_id, codigo_indicacao);

do $$
declare t text;
begin
  foreach t in array array['promocao_modelos','promocoes','promocao_progresso','promocao_progresso_eventos',
      'promocao_premios','cashback_movimentos','indicacoes','promo_pecas_pedidas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists ler on public.%I', t);
  end loop;
  foreach t in array array['promocoes','promocao_progresso','promocao_progresso_eventos',
      'promocao_premios','cashback_movimentos','indicacoes'] loop
    execute format('create policy ler on public.%I for select to authenticated using (public.eh_membro(barbearia_id))', t);
  end loop;
end $$;
create policy ler on public.promocao_modelos for select to authenticated using (true);
create policy ler on public.promo_pecas_pedidas for select to authenticated using (public.eh_gestor(barbearia_id));

-- ===== validação da regra =====

create or replace function public.promo_e_numero(j jsonb, p_min numeric, p_inteiro boolean default false)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(case when jsonb_typeof(j) = 'number' then
    (j #>> '{}')::numeric >= p_min and (j #>> '{}')::numeric <= 1000000
    and (not p_inteiro or (j #>> '{}')::numeric = trunc((j #>> '{}')::numeric)) end, false);
$$;

create or replace function public.promo_lista_ok(j jsonb, p_padrao text)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(case when jsonb_typeof(j) = 'array' then
    jsonb_array_length(j) > 0 and not exists
      (select 1 from jsonb_array_elements(j) e where (e #>> '{}') is null or (e #>> '{}') !~ p_padrao) end, false);
$$;

-- devolve {"valida": bool, "erros": [..], "pecas_desconhecidas": [..]}
create or replace function public.validar_regra_promocao(p_regra jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare
  erros text[] := '{}'; novas text[] := '{}';
  g jsonb; c jsonb; p jsonb; a jsonb; l jsonb; k text; e jsonb; tg text; tp text; permitidas text[];
  re_uuid constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  re_hora constant text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
  re_dia constant text := '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$';
  re_data constant text := '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$';
begin
  if p_regra is null or jsonb_typeof(p_regra) <> 'object' then
    return jsonb_build_object('valida', false, 'erros', jsonb_build_array('A regra precisa ser um objeto JSON'),
      'pecas_desconhecidas', '[]'::jsonb);
  end if;
  if p_regra::text ~* 'sorteio|sortear|rifa' then
    erros := erros || 'Sorteio não é permitido: exige autorização do governo'::text;
  end if;
  if p_regra::text ~* 'avalia[cç][aã]o|review|google|estrelas' then
    erros := erros || 'Brinde em troca de avaliação no Google não é permitido pelo Google'::text;
  end if;
  for k in select jsonb_object_keys(p_regra) loop
    if k not in ('gatilho','condicoes','premio','aviso','limite') then
      novas := novas || k; erros := erros || format('Peça desconhecida na regra: %s', k);
    end if;
  end loop;
  g := p_regra->'gatilho'; p := p_regra->'premio';
  c := coalesce(p_regra->'condicoes', '{}'); a := coalesce(p_regra->'aviso', '{}'); l := coalesce(p_regra->'limite', '{}');
  if g is null or jsonb_typeof(g) <> 'object' or p is null or jsonb_typeof(p) <> 'object'
     or jsonb_typeof(c) <> 'object' or jsonb_typeof(a) <> 'object' or jsonb_typeof(l) <> 'object' then
    erros := erros || 'A regra precisa de gatilho e premio; condicoes, aviso e limite são objetos'::text;
    return jsonb_build_object('valida', false, 'erros', to_jsonb(erros), 'pecas_desconhecidas', to_jsonb(novas));
  end if;

  -- gatilho
  tg := g->>'tipo';
  permitidas := case tg
    when 'a_cada_n_servicos' then array['n','servicos'] when 'valor_gasto' then array['valor']
    when 'indicacao' then '{}'::text[] when 'aniversario' then array['periodo']
    when 'dia_semana' then array['dias'] when 'faixa_horario' then array['inicio','fim']
    when 'primeira_visita' then '{}'::text[] when 'voltou_em_dias' then array['dias']
    when 'sem_vir_dias' then array['dias'] when 'compra_produto' then array['produtos','categoria','quantidade']
    when 'servicos_juntos' then array['servicos','quantidade'] when 'assinante_clube' then '{}'::text[]
    when 'data_especial' then array['de','ate'] when 'horario_vago' then array['horas'] end;
  if permitidas is null then
    novas := novas || ('gatilho:' || coalesce(tg, '(vazio)'));
    erros := erros || format('Gatilho desconhecido: %s', coalesce(tg, '(vazio)'));
  else
    for k in select jsonb_object_keys(g) loop
      if k <> 'tipo' and not k = any (permitidas) then
        novas := novas || ('gatilho.' || k); erros := erros || format('Campo desconhecido no gatilho: %s', k);
      end if;
    end loop;
    if tg = 'a_cada_n_servicos' and not public.promo_e_numero(g->'n', 1, true) then erros := erros || 'Informe n (inteiro a partir de 1)'::text; end if;
    if tg = 'valor_gasto' and not public.promo_e_numero(g->'valor', 0.01) then erros := erros || 'Informe o valor gasto'::text; end if;
    if tg = 'aniversario' and coalesce(g->>'periodo', 'mes') not in ('dia','semana','mes') then erros := erros || 'periodo deve ser dia, semana ou mes'::text; end if;
    if tg = 'dia_semana' and not public.promo_lista_ok(g->'dias', '^[0-6]$') then erros := erros || 'Informe os dias da semana (0 = domingo a 6 = sábado)'::text; end if;
    if tg = 'faixa_horario' and not (coalesce(g->>'inicio', '') ~ re_hora and coalesce(g->>'fim', '') ~ re_hora and g->>'fim' > g->>'inicio') then
      erros := erros || 'Informe inicio e fim no formato HH:MM'::text; end if;
    if tg in ('voltou_em_dias','sem_vir_dias') and not public.promo_e_numero(g->'dias', 1, true) then erros := erros || 'Informe a quantidade de dias'::text; end if;
    if tg = 'compra_produto' then
      if g ? 'produtos' and not public.promo_lista_ok(g->'produtos', re_uuid) then erros := erros || 'Lista de produtos inválida'::text; end if;
      if g ? 'categoria' and coalesce(g->>'categoria', '') not in ('cosmetico','bebida','outro') then erros := erros || 'Categoria de produto inválida'::text; end if;
      if g ? 'quantidade' and not public.promo_e_numero(g->'quantidade', 1, true) then erros := erros || 'Quantidade inválida'::text; end if;
    end if;
    if tg = 'servicos_juntos' then
      if g ? 'servicos' then
        if not public.promo_lista_ok(g->'servicos', re_uuid) or jsonb_array_length(g->'servicos') < 2 then erros := erros || 'Informe pelo menos 2 serviços'::text; end if;
      elsif not public.promo_e_numero(g->'quantidade', 2, true) then erros := erros || 'Informe 2 ou mais serviços juntos'::text; end if;
    end if;
    if tg = 'data_especial' and not (coalesce(g->>'de', '') ~ re_dia and coalesce(g->>'ate', '') ~ re_dia) then erros := erros || 'Informe de e ate no formato MM-DD'::text; end if;
    if tg = 'horario_vago' and g ? 'horas' and not public.promo_e_numero(g->'horas', 1, true) then erros := erros || 'horas inválidas'::text; end if;
    if tg = 'a_cada_n_servicos' and g ? 'servicos' and not public.promo_lista_ok(g->'servicos', re_uuid) then erros := erros || 'Lista de serviços inválida'::text; end if;
  end if;

  -- condições
  for k in select jsonb_object_keys(c) loop
    if k in ('servicos','barbeiros','unidades') then
      if not public.promo_lista_ok(c->k, re_uuid) then erros := erros || format('Lista inválida em %s', k); end if;
    elsif k = 'dias_semana' then
      if not public.promo_lista_ok(c->k, '^[0-6]$') then erros := erros || 'dias_semana inválido'::text; end if;
    elsif k = 'horario' then
      if not (jsonb_typeof(c->k) = 'object' and coalesce(c->k->>'inicio', '') ~ re_hora and coalesce(c->k->>'fim', '') ~ re_hora and c->k->>'fim' > c->k->>'inicio') then
        erros := erros || 'horario precisa de inicio e fim (HH:MM)'::text; end if;
    elsif k = 'valor_minimo' then
      if not public.promo_e_numero(c->k, 0.01) then erros := erros || 'valor_minimo inválido'::text; end if;
    elsif k = 'formas_pagamento' then
      if not public.promo_lista_ok(c->k, '^(dinheiro|pix|credito|debito)$') then erros := erros || 'formas_pagamento inválidas'::text; end if;
    elsif k = 'tipo_cliente' then
      if coalesce(c->>k, '') not in ('novo','recorrente','assinante') then erros := erros || 'tipo_cliente deve ser novo, recorrente ou assinante'::text; end if;
    else
      novas := novas || ('condicoes.' || k); erros := erros || format('Condição desconhecida: %s', k);
    end if;
  end loop;

  -- prêmio
  tp := p->>'tipo';
  permitidas := case tp
    when 'servico_gratis' then array['servico_id'] when 'servico_extra' then array['servico_id']
    when 'desconto_pct' then array['pct','alvo','escala'] when 'desconto_valor' then array['valor','alvo']
    when 'cashback' then array['pct','valor'] when 'brinde' then array['categoria','produto_id','qtd']
    when 'pontos' then array['pontos'] end;
  if permitidas is null then
    novas := novas || ('premio:' || coalesce(tp, '(vazio)'));
    erros := erros || format('Prêmio desconhecido: %s', coalesce(tp, '(vazio)'));
  else
    for k in select jsonb_object_keys(p) loop
      if k not in ('tipo','para','quando') and not k = any (permitidas) then
        novas := novas || ('premio.' || k); erros := erros || format('Campo desconhecido no prêmio: %s', k);
      end if;
    end loop;
    for k in select unnest(array['servico_id','produto_id']) loop
      if p ? k and coalesce(p->>k, '') !~ re_uuid then erros := erros || format('%s inválido', k); end if;
    end loop;
    if p ? 'alvo' and coalesce(p->>'alvo', '') not in ('comanda','servico','produto') then erros := erros || 'alvo deve ser comanda, servico ou produto'::text; end if;
    if tp = 'desconto_pct' then
      if p ? 'escala' then
        if jsonb_typeof(p->'escala') <> 'array' or jsonb_array_length(p->'escala') = 0 then erros := erros || 'escala inválida'::text;
        else
          for e in select * from jsonb_array_elements(p->'escala') loop
            if not (public.promo_e_numero(e->'servicos', 1, true) and public.promo_e_numero(e->'pct', 0.01) and (e->>'pct')::numeric <= 100) then
              erros := erros || 'Cada degrau da escala precisa de servicos e pct até 100'::text; end if;
          end loop;
        end if;
      elsif not public.promo_e_numero(p->'pct', 0.01) or (p->>'pct')::numeric > 100 then erros := erros || 'Informe o percentual (até 100)'::text; end if;
    end if;
    if tp = 'desconto_valor' and not public.promo_e_numero(p->'valor', 0.01) then erros := erros || 'Informe o valor do desconto'::text; end if;
    if tp = 'cashback' then
      if (p ? 'pct') = (p ? 'valor') then erros := erros || 'Cashback precisa de pct ou valor (só um)'::text;
      elsif p ? 'pct' and (not public.promo_e_numero(p->'pct', 0.01) or (p->>'pct')::numeric > 100) then erros := erros || 'Percentual de cashback inválido'::text;
      elsif p ? 'valor' and not public.promo_e_numero(p->'valor', 0.01) then erros := erros || 'Valor de cashback inválido'::text; end if;
    end if;
    if tp = 'brinde' then
      if coalesce(p->>'categoria', '') not in ('produto','bebida') then erros := erros || 'Brinde precisa de categoria produto ou bebida'::text; end if;
      if p ? 'qtd' and not public.promo_e_numero(p->'qtd', 1, true) then erros := erros || 'qtd inválida'::text; end if;
    end if;
    if tp = 'pontos' and not public.promo_e_numero(p->'pontos', 1, true) then erros := erros || 'Informe os pontos'::text; end if;
    if p ? 'para' and (coalesce(p->>'para', '') not in ('indicador','indicado','os_dois') or tg is distinct from 'indicacao') then
      erros := erros || 'para (indicador, indicado, os_dois) só vale em indicação'::text; end if;
    if p ? 'quando' then
      if coalesce(p->>'quando', '') not in ('na_hora','proxima') then erros := erros || 'quando deve ser na_hora ou proxima'::text;
      elsif p->>'quando' = 'na_hora' and (tg in ('valor_gasto','indicacao') or (tg = 'a_cada_n_servicos' and g->'n' is distinct from '1'::jsonb)) then
        erros := erros || 'Este gatilho só dá prêmio para a próxima visita'::text; end if;
    end if;
  end if;

  -- aviso e limite
  for k in select jsonb_object_keys(a) loop
    if k in ('na_tela','ganhou','falta_1') then
      if jsonb_typeof(a->k) <> 'boolean' then erros := erros || format('aviso.%s deve ser verdadeiro ou falso', k); end if;
    elsif k = 'antes_de_expirar_dias' then
      if not public.promo_e_numero(a->k, 1, true) then erros := erros || 'antes_de_expirar_dias inválido'::text; end if;
    else
      novas := novas || ('aviso.' || k); erros := erros || format('Aviso desconhecido: %s', k);
    end if;
  end loop;
  for k in select jsonb_object_keys(l) loop
    if k in ('por_cliente','total','validade_dias') then
      if not public.promo_e_numero(l->k, 1, true) then erros := erros || format('limite.%s deve ser inteiro a partir de 1', k); end if;
    elsif k = 'acumula' then
      if jsonb_typeof(l->k) <> 'boolean' then erros := erros || 'limite.acumula deve ser verdadeiro ou falso'::text; end if;
    elsif k in ('inicio','fim') then
      if coalesce(l->>k, '') !~ re_data then erros := erros || format('limite.%s deve ser uma data AAAA-MM-DD', k); end if;
    else
      novas := novas || ('limite.' || k); erros := erros || format('Limite desconhecido: %s', k);
    end if;
  end loop;

  if l->>'fim' < l->>'inicio' then erros := erros || 'limite.fim não pode ser antes do início'::text; end if;

  return jsonb_build_object('valida', cardinality(erros) = 0, 'erros', to_jsonb(erros), 'pecas_desconhecidas', to_jsonb(novas));
end $$;

-- recusa a regra inválida ou que aponta para cadastro de outra barbearia
create or replace function public.promo_exigir_regra(p_barbearia uuid, p_regra jsonb)
returns void language plpgsql stable security definer set search_path = public as $$
declare v jsonb; x text;
begin
  v := public.validar_regra_promocao(p_regra);
  if not (v->>'valida')::boolean then
    select string_agg(t, '; ') into x from jsonb_array_elements_text(v->'erros') t;
    raise exception 'Regra inválida: %', x;
  end if;
  for x in select jsonb_array_elements_text(coalesce(p_regra->'gatilho'->'servicos', '[]') || coalesce(p_regra->'condicoes'->'servicos', '[]')
             || case when p_regra->'premio' ? 'servico_id' then jsonb_build_array(p_regra->'premio'->'servico_id') else '[]' end) loop
    if not exists (select 1 from public.servicos where id = x::uuid and barbearia_id = p_barbearia) then
      raise exception 'Regra inválida: serviço não encontrado'; end if;
  end loop;
  for x in select jsonb_array_elements_text(coalesce(p_regra->'gatilho'->'produtos', '[]')
             || case when p_regra->'premio' ? 'produto_id' then jsonb_build_array(p_regra->'premio'->'produto_id') else '[]' end) loop
    if not exists (select 1 from public.produtos where id = x::uuid and barbearia_id = p_barbearia) then
      raise exception 'Regra inválida: produto não encontrado'; end if;
  end loop;
  for x in select jsonb_array_elements_text(coalesce(p_regra->'condicoes'->'barbeiros', '[]')) loop
    if not exists (select 1 from public.barbeiros where id = x::uuid and barbearia_id = p_barbearia) then
      raise exception 'Regra inválida: barbeiro não encontrado'; end if;
  end loop;
  for x in select jsonb_array_elements_text(coalesce(p_regra->'condicoes'->'unidades', '[]')) loop
    if not exists (select 1 from public.unidades where id = x::uuid and barbearia_id = p_barbearia) then
      raise exception 'Regra inválida: unidade não encontrada'; end if;
  end loop;
end $$;

-- ===== auxiliares do motor (internas) =====

create or replace function public.promo_quando(p_regra jsonb)
returns text language sql immutable set search_path = public as $$
  select case when p_regra->'premio'->>'tipo' in ('cashback','pontos') then 'fechamento'
    else coalesce(p_regra->'premio'->>'quando',
      case when p_regra->'gatilho'->>'tipo' in ('a_cada_n_servicos','valor_gasto','indicacao') then 'proxima' else 'na_hora' end) end;
$$;

create or replace function public.promo_hoje(p_barbearia uuid)
returns date language sql stable security definer set search_path = public as $$
  select (now() at time zone b.fuso)::date from public.barbearias b where b.id = p_barbearia;
$$;

-- a regra (gatilho e condições) vale para esta comanda? p_formas nulo = ainda não se sabe
create or replace function public.promo_qualifica(p_regra jsonb, p_comanda uuid, p_formas text[] default null)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  c public.comandas; g jsonb := p_regra->'gatilho'; x jsonb := coalesce(p_regra->'condicoes', '{}');
  v_fuso text; v_ag public.agendamentos; v_ref timestamp; v_antes timestamptz; v_nasc date; v_n numeric; v_dias int;
  v_md text; v_aniv date;
begin
  select * into c from public.comandas where id = p_comanda;
  select fuso into v_fuso from public.barbearias where id = c.barbearia_id;
  select * into v_ag from public.agendamentos where id = c.agendamento_id;
  v_ref := coalesce(v_ag.inicio, c.primeira_fechada_em, c.criado_em) at time zone v_fuso;

  -- última visita antes desta comanda
  select max(o.primeira_fechada_em) into v_antes from public.comandas o
  where o.cliente_id = c.cliente_id and o.id <> c.id and o.status = 'fechada'
    and (o.primeira_fechada_em, o.numero) < (coalesce(c.primeira_fechada_em, now()),
         case when c.primeira_fechada_em is null then 2147483647 else c.numero end)
    and exists (select 1 from public.comanda_itens i where i.comanda_id = o.id and i.tipo = 'servico');
  if v_antes is null and c.status = 'aberta' then
    select ultimo_atendimento_em into v_antes from public.clientes where id = c.cliente_id;
  end if;
  v_antes := coalesce(v_antes, c.cliente_ultimo_anterior);

  if x ? 'servicos' and not exists (select 1 from public.comanda_itens i where i.comanda_id = c.id
       and i.tipo = 'servico' and x->'servicos' ? i.ref_id::text) then return false; end if;
  if x ? 'barbeiros' and not (coalesce(x->'barbeiros' ? c.barbeiro_id::text, false) or exists
       (select 1 from public.comanda_itens i where i.comanda_id = c.id and x->'barbeiros' ? i.barbeiro_id::text)) then return false; end if;
  if x ? 'unidades' and not x->'unidades' ? c.unidade_id::text then return false; end if;
  if x ? 'dias_semana' and not exists (select 1 from jsonb_array_elements_text(x->'dias_semana') d
       where d::int = extract(dow from v_ref)) then return false; end if;
  if x ? 'horario' and not (v_ref::time >= (x->'horario'->>'inicio')::time and v_ref::time < (x->'horario'->>'fim')::time) then return false; end if;
  -- valor cheio: o desconto da própria promoção não pode derrubar o mínimo
  if x ? 'valor_minimo' and (select coalesce(sum(qtd * preco_unit), 0) from public.comanda_itens where comanda_id = c.id)
     < (x->>'valor_minimo')::numeric then return false; end if;
  if x ? 'formas_pagamento' and p_formas is not null and
     (cardinality(p_formas) = 0 or exists (select 1 from unnest(p_formas) f where not x->'formas_pagamento' ? f)) then return false; end if;
  if x->>'tipo_cliente' = 'novo' and (c.cliente_id is null or v_antes is not null) then return false; end if;
  if x->>'tipo_cliente' = 'recorrente' and v_antes is null then return false; end if;
  if x->>'tipo_cliente' = 'assinante' then return false; end if;  -- clube só na Etapa 7

  v_dias := case when v_antes is null then null else v_ref::date - (v_antes at time zone v_fuso)::date end;
  case g->>'tipo'
    when 'a_cada_n_servicos' then
      return exists (select 1 from public.comanda_itens i where i.comanda_id = c.id and i.tipo = 'servico'
        and (not g ? 'servicos' or g->'servicos' ? i.ref_id::text));
    when 'valor_gasto' then return true;
    when 'aniversario' then
      select nascimento into v_nasc from public.clientes where id = c.cliente_id;
      if v_nasc is null then return false; end if;
      if coalesce(g->>'periodo', 'mes') = 'mes' then return extract(month from v_nasc) = extract(month from v_ref); end if;
      -- interval de anos cuida de 29/02
      v_aniv := (v_nasc + make_interval(years => (extract(year from v_ref) - extract(year from v_nasc))::int))::date;
      if g->>'periodo' = 'dia' then return v_aniv = v_ref::date; end if;
      return abs(v_aniv - v_ref::date) <= 3 or abs((v_aniv + interval '1 year')::date - v_ref::date) <= 3
          or abs((v_aniv - interval '1 year')::date - v_ref::date) <= 3;
    when 'dia_semana' then
      return exists (select 1 from jsonb_array_elements_text(g->'dias') d where d::int = extract(dow from v_ref));
    when 'faixa_horario' then
      return v_ref::time >= (g->>'inicio')::time and v_ref::time < (g->>'fim')::time;
    when 'primeira_visita' then return c.cliente_id is not null and v_antes is null;
    when 'voltou_em_dias' then return coalesce(v_dias <= (g->>'dias')::int, false);
    when 'sem_vir_dias' then return coalesce(v_dias >= (g->>'dias')::int, false);
    when 'compra_produto' then
      select coalesce(sum(i.qtd), 0) into v_n from public.comanda_itens i
      left join public.produtos pr on pr.id = i.ref_id
      where i.comanda_id = c.id and i.tipo in ('produto','bebida')
        and (not g ? 'produtos' or g->'produtos' ? i.ref_id::text)
        and (not g ? 'categoria' or pr.categoria = g->>'categoria');
      return v_n >= coalesce((g->>'quantidade')::int, 1);
    when 'servicos_juntos' then
      if g ? 'servicos' then
        return not exists (select 1 from jsonb_array_elements_text(g->'servicos') s where not exists
          (select 1 from public.comanda_itens i where i.comanda_id = c.id and i.tipo = 'servico' and i.ref_id = s::uuid));
      end if;
      select coalesce(sum(i.qtd * case when s.tipo = 'combo' then 2 else 1 end), 0) into v_n
      from public.comanda_itens i join public.servicos s on s.id = i.ref_id
      where i.comanda_id = c.id and i.tipo = 'servico';
      return v_n >= (g->>'quantidade')::int;
    when 'data_especial' then
      v_md := to_char(v_ref, 'MM-DD');
      if g->>'de' <= g->>'ate' then return v_md between g->>'de' and g->>'ate'; end if;
      return v_md >= g->>'de' or v_md <= g->>'ate';
    when 'horario_vago' then
      return v_ag.id is not null and (v_ag.origem = 'tapa_furo'
        or v_ag.inicio - v_ag.criado_em between interval '0' and make_interval(hours => coalesce((g->>'horas')::int, 2)));
    else return false;  -- indicação é tratada à parte; assinante depende da Etapa 7
  end case;
end $$;

-- quais itens recebem desconto e quanto: [{"item","valor"}]. Só itens ainda sem promoção.
create or replace function public.promo_calcular_desconto(p_comanda uuid, p_regra jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p jsonb := p_regra->'premio'; g jsonb := p_regra->'gatilho'; x jsonb := coalesce(p_regra->'condicoes', '{}');
  tp text := p_regra->'premio'->>'tipo'; r record; v jsonb := '[]'; v_resta numeric(12,2); v_d numeric(12,2);
  v_unid int; v_pct numeric; v_servs numeric; v_filtro jsonb; v_alvo text := coalesce(p_regra->'premio'->>'alvo', 'comanda');
begin
  if tp in ('servico_gratis','servico_extra') then
    v_filtro := case when p ? 'servico_id' then jsonb_build_array(p->'servico_id')
                     else coalesce(g->'servicos', x->'servicos') end;
    select i.id, least(i.preco_unit, i.total) as d into r from public.comanda_itens i
    where i.comanda_id = p_comanda and i.tipo = 'servico' and i.promocao_id is null and i.total > 0
      and (v_filtro is null or v_filtro ? i.ref_id::text)
    order by case when tp = 'servico_extra' then i.preco_unit else -i.preco_unit end, i.id limit 1;
    if r.id is not null then v := jsonb_build_array(jsonb_build_object('item', r.id, 'valor', r.d)); end if;
  elsif tp = 'brinde' then
    v_unid := coalesce((p->>'qtd')::int, 1);
    v_filtro := case when p ? 'produto_id' then jsonb_build_array(p->'produto_id') else g->'produtos' end;
    for r in select i.id, i.qtd, i.preco_unit, i.total from public.comanda_itens i
             where i.comanda_id = p_comanda and i.tipo = (case p->>'categoria' when 'bebida' then 'bebida' else 'produto' end)
               and i.promocao_id is null and i.total > 0 and (v_filtro is null or v_filtro ? i.ref_id::text)
             order by i.preco_unit, i.id loop
      exit when v_unid <= 0;
      v_d := least(r.preco_unit * least(r.qtd, v_unid), r.total);
      v_unid := v_unid - least(r.qtd, v_unid);
      v := v || jsonb_build_object('item', r.id, 'valor', v_d);
    end loop;
  elsif tp in ('desconto_pct','desconto_valor') then
    if tp = 'desconto_pct' then
      if p ? 'escala' then
        select coalesce(sum(i.qtd), 0) into v_servs from public.comanda_itens i where i.comanda_id = p_comanda and i.tipo = 'servico';
        select max((e->>'pct')::numeric) into v_pct from jsonb_array_elements(p->'escala') e where (e->>'servicos')::int <= v_servs;
      else v_pct := (p->>'pct')::numeric; end if;
      if v_pct is null then return v; end if;
    else v_resta := (p->>'valor')::numeric; end if;
    for r in select i.id, i.total from public.comanda_itens i
             where i.comanda_id = p_comanda and i.promocao_id is null and i.total > 0
               and (v_alvo = 'comanda' or (v_alvo = 'servico' and i.tipo = 'servico') or (v_alvo = 'produto' and i.tipo in ('produto','bebida')))
               and (i.tipo <> 'servico' or not x ? 'servicos' or x->'servicos' ? i.ref_id::text)
             order by i.total desc, i.id loop
      if tp = 'desconto_pct' then v_d := round(r.total * v_pct / 100, 2);
      else v_d := least(r.total, v_resta); v_resta := v_resta - v_d; end if;
      if v_d > 0 then v := v || jsonb_build_object('item', r.id, 'valor', v_d); end if;
    end loop;
  end if;
  return v;
end $$;

create or replace function public.promo_soma(p_aplicacao jsonb)
returns numeric language sql immutable set search_path = public as $$
  select coalesce(sum((e->>'valor')::numeric), 0)::numeric(12,2) from jsonb_array_elements(coalesce(p_aplicacao, '[]')) e;
$$;

-- quanto o prêmio vale tomando esta comanda como modelo
create or replace function public.promo_estimar(p_comanda uuid, p_regra jsonb)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare p jsonb := p_regra->'premio'; tp text := p_regra->'premio'->>'tipo'; c public.comandas; v numeric(12,2);
begin
  select * into c from public.comandas where id = p_comanda;
  if tp = 'pontos' then return 0; end if;
  if tp = 'cashback' then
    if p ? 'valor' then return (p->>'valor')::numeric; end if;
    -- não ganha cashback sobre o que foi pago com cashback
    select greatest(c.subtotal - c.desconto - coalesce(sum(valor), 0), 0) into v
    from public.pagamentos where comanda_id = c.id and forma = 'cashback';
    if p_regra->'condicoes' ? 'servicos' and c.subtotal > 0 then
      select round(v * coalesce(sum(total), 0) / c.subtotal, 2) into v from public.comanda_itens
      where comanda_id = c.id and tipo = 'servico' and p_regra->'condicoes'->'servicos' ? ref_id::text;
    end if;
    return round(v * (p->>'pct')::numeric / 100, 2);
  end if;
  v := public.promo_soma(public.promo_calcular_desconto(p_comanda, p_regra));
  if v = 0 then
    if p ? 'servico_id' then select preco into v from public.servicos where id = (p->>'servico_id')::uuid and barbearia_id = c.barbearia_id;
    elsif p ? 'produto_id' then select preco into v from public.produtos where id = (p->>'produto_id')::uuid and barbearia_id = c.barbearia_id;
    elsif tp = 'desconto_valor' then v := (p->>'valor')::numeric;
    end if;
  end if;
  return coalesce(v, 0);
end $$;

-- unidades que contam para o progresso (o item que saiu grátis não conta)
create or replace function public.promo_quantidade(p_comanda uuid, p_regra jsonb)
returns numeric language sql stable security definer set search_path = public as $$
  select case p_regra->'gatilho'->>'tipo'
    when 'valor_gasto' then
      (select greatest(c.subtotal - c.desconto, 0) from public.comandas c where c.id = p_comanda)
    else
      (select coalesce(sum(i.qtd - case when i.promocao_id is not null and i.desconto >= i.preco_unit then 1 else 0 end), 0)
       from public.comanda_itens i where i.comanda_id = p_comanda and i.tipo = 'servico'
         and (not p_regra->'gatilho' ? 'servicos' or p_regra->'gatilho'->'servicos' ? i.ref_id::text))
    end;
$$;

create or replace function public.atualizar_saldo_cashback(p_cliente uuid)
returns void language sql security definer set search_path = public as $$
  update public.clientes set saldo_cashback = (select coalesce(sum(restante), 0) from public.cashback_movimentos
    where cliente_id = p_cliente and tipo = 'ganho' and not cancelado and (expira_em is null or expira_em > now()))
  where id = p_cliente;
$$;

-- entrega um prêmio respeitando os limites; o chamador já travou a promoção
create or replace function public.promo_entregar(p_promocao uuid, p_cliente uuid, p_comanda uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare pr public.promocoes; l jsonb; v_tipo text; v_valor numeric(12,2); v_exp timestamptz; v_total int; v_cli int;
begin
  select * into pr from public.promocoes where id = p_promocao;
  l := coalesce(pr.regra->'limite', '{}');
  v_tipo := pr.regra->'premio'->>'tipo';
  select count(*), count(*) filter (where cliente_id = p_cliente) into v_total, v_cli from (
    select cliente_id from public.promocao_premios where promocao_id = pr.id and status <> 'cancelado'
    union all
    select cliente_id from public.cashback_movimentos where promocao_id = pr.id and tipo = 'ganho' and not cancelado) x;
  if (l ? 'total' and v_total >= (l->>'total')::int) or (l ? 'por_cliente' and v_cli >= (l->>'por_cliente')::int) then
    return false;
  end if;
  v_valor := public.promo_estimar(p_comanda, pr.regra);
  if l ? 'validade_dias' then v_exp := now() + make_interval(days => (l->>'validade_dias')::int); end if;
  if v_tipo = 'cashback' then
    if v_valor <= 0 then return false; end if;
    insert into public.cashback_movimentos (barbearia_id, cliente_id, tipo, valor, restante, comanda_id, promocao_id, expira_em)
    values (pr.barbearia_id, p_cliente, 'ganho', v_valor, v_valor, p_comanda, pr.id, v_exp);
    perform public.atualizar_saldo_cashback(p_cliente);
  else
    if v_tipo = 'pontos' then v_valor := (pr.regra->'premio'->>'pontos')::numeric; end if;
    insert into public.promocao_premios (barbearia_id, promocao_id, cliente_id, tipo, valor, expira_em, comanda_origem_id)
    values (pr.barbearia_id, pr.id, p_cliente, v_tipo, v_valor, v_exp, p_comanda);
  end if;
  return true;
end $$;

create or replace function public.promo_atualizar_progresso(p_promocao uuid, p_cliente uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare pr public.promocoes; v_meta numeric; v numeric;
begin
  select * into pr from public.promocoes where id = p_promocao;
  v_meta := coalesce((pr.regra->'gatilho'->>'n')::numeric, (pr.regra->'gatilho'->>'valor')::numeric);
  select coalesce(sum(quantidade), 0) - v_meta * (
      (select count(*) from public.promocao_premios where promocao_id = pr.id and cliente_id = p_cliente and status <> 'cancelado')
    + (select count(*) from public.cashback_movimentos where promocao_id = pr.id and cliente_id = p_cliente and tipo = 'ganho' and not cancelado))
    into v from public.promocao_progresso_eventos where promocao_id = pr.id and cliente_id = p_cliente;
  insert into public.promocao_progresso (barbearia_id, promocao_id, cliente_id, contador)
  values (pr.barbearia_id, pr.id, p_cliente, greatest(v, 0))
  on conflict (promocao_id, cliente_id) do update set contador = excluded.contador;
  return v;
end $$;

-- devolve o prêmio (ou apaga o desconto dado na hora) e tira o desconto dos itens
create or replace function public.promo_desfazer_uso(p_premio uuid)
returns void language plpgsql security definer set search_path = public as $$
declare x public.promocao_premios; e jsonb;
begin
  select * into x from public.promocao_premios where id = p_premio for update;
  if x.id is null or x.status <> 'usado' then return; end if;
  for e in select * from jsonb_array_elements(coalesce(x.aplicacao, '[]')) loop
    update public.comanda_itens set
      desconto = greatest(desconto - (e->>'valor')::numeric, 0),
      total = qtd * preco_unit - greatest(desconto - (e->>'valor')::numeric, 0),
      promocao_id = null
    where id = (e->>'item')::uuid;
  end loop;
  if x.na_hora then
    delete from public.promocao_premios where id = x.id;
  else
    update public.promocao_premios set status = 'disponivel', comanda_uso_id = null, aplicacao = null, usado_em = null
    where id = x.id;
  end if;
end $$;

-- ===== gatilhos na comanda =====

create or replace function public.promo_ao_fechar(c public.comandas)
returns void language plpgsql security definer set search_path = public as $$
declare
  pr public.promocoes; x public.promocao_premios; ind public.indicacoes; v_formas text[]; v_hoje date;
  v_quando text; v_tg text; v_meta numeric; v_q numeric; v_primeira boolean; v_bloqueia boolean;
  v_melhor uuid; v_melhor_v numeric := 0; v_v numeric; v_para text; v_indicador uuid;
begin
  v_hoje := public.promo_hoje(c.barbearia_id);
  select coalesce(array_agg(distinct forma) filter (where forma <> 'cashback'), '{}') into v_formas
  from public.pagamentos where comanda_id = c.id;

  -- desconto dado na hora precisa continuar valendo no fechamento
  for x in select * from public.promocao_premios where comanda_uso_id = c.id and na_hora and status = 'usado' loop
    select * into pr from public.promocoes where id = x.promocao_id;
    if not public.promo_qualifica(pr.regra, c.id, v_formas) then
      raise exception 'A promoção "%" não vale para esta comanda (confira itens e forma de pagamento). Retire a promoção antes de fechar', pr.nome;
    end if;
  end loop;
  if c.cliente_id is null then return; end if;

  v_bloqueia := exists (select 1 from public.promocao_premios u join public.promocoes q on q.id = u.promocao_id
    where u.comanda_uso_id = c.id and u.status = 'usado' and not coalesce((q.regra->'limite'->>'acumula')::boolean, false));
  v_primeira := not exists (select 1 from public.comandas o where o.cliente_id = c.cliente_id and o.id <> c.id and o.status = 'fechada'
      and exists (select 1 from public.comanda_itens i where i.comanda_id = o.id and i.tipo = 'servico'))
    and exists (select 1 from public.comanda_itens i where i.comanda_id = c.id and i.tipo = 'servico');

  -- indicação conclui no primeiro atendimento do indicado
  if v_primeira then
    select k.indicado_por_id into v_indicador from public.clientes k where k.id = c.cliente_id;
    if v_indicador is not null and v_indicador <> c.cliente_id then
      insert into public.indicacoes (barbearia_id, indicador_id, indicado_id)
      values (c.barbearia_id, v_indicador, c.cliente_id) on conflict (barbearia_id, indicado_id) do nothing;
    end if;
    update public.indicacoes set status = 'concluida', comanda_id = c.id
    where barbearia_id = c.barbearia_id and indicado_id = c.cliente_id and status = 'pendente';
  end if;
  select * into ind from public.indicacoes where comanda_id = c.id and indicado_id = c.cliente_id;

  for pr in select * from public.promocoes where barbearia_id = c.barbearia_id and status = 'ativa'
              and (inicio is null or inicio <= v_hoje) and (fim is null or fim >= v_hoje)
            order by id for no key update loop
    v_tg := pr.regra->'gatilho'->>'tipo';
    v_quando := public.promo_quando(pr.regra);

    if v_tg = 'indicacao' then
      if ind.id is null then continue; end if;
      v_para := coalesce(pr.regra->'premio'->>'para', 'os_dois');
      if v_para in ('indicador','os_dois') and not exists (
          select 1 from public.promocao_premios where promocao_id = pr.id and comanda_origem_id = c.id and cliente_id = ind.indicador_id and status <> 'cancelado')
         and not exists (select 1 from public.cashback_movimentos where promocao_id = pr.id and comanda_id = c.id and cliente_id = ind.indicador_id and not cancelado) then
        perform public.promo_entregar(pr.id, ind.indicador_id, c.id);
      end if;
      if v_para in ('indicado','os_dois') and not exists (
          select 1 from public.promocao_premios where promocao_id = pr.id and comanda_origem_id = c.id and cliente_id = c.cliente_id and status <> 'cancelado')
         and not exists (select 1 from public.cashback_movimentos where promocao_id = pr.id and comanda_id = c.id and cliente_id = c.cliente_id and not cancelado) then
        perform public.promo_entregar(pr.id, c.cliente_id, c.id);
      end if;
      continue;
    end if;

    if v_quando = 'na_hora' or not public.promo_qualifica(pr.regra, c.id, v_formas) then continue; end if;

    if v_tg in ('a_cada_n_servicos','valor_gasto') then
      v_q := public.promo_quantidade(c.id, pr.regra);
      if v_q <= 0 then continue; end if;
      v_meta := coalesce((pr.regra->'gatilho'->>'n')::numeric, (pr.regra->'gatilho'->>'valor')::numeric);
      insert into public.promocao_progresso_eventos (barbearia_id, promocao_id, cliente_id, comanda_id, quantidade)
      values (c.barbearia_id, pr.id, c.cliente_id, c.id, v_q) on conflict (promocao_id, comanda_id) do nothing;
      -- cashback "em todo corte": um lote por comanda, sem contador
      if pr.regra->'premio'->>'tipo' = 'cashback' and v_tg = 'a_cada_n_servicos' and v_meta = 1 then
        perform public.promo_atualizar_progresso(pr.id, c.cliente_id);
      else
        while public.promo_atualizar_progresso(pr.id, c.cliente_id) >= v_meta loop
          exit when not public.promo_entregar(pr.id, c.cliente_id, c.id);
          exit when pr.regra->'premio'->>'tipo' = 'cashback';  -- um lote por comanda
        end loop;
        continue;
      end if;
    end if;

    if exists (select 1 from public.promocao_premios where promocao_id = pr.id and comanda_origem_id = c.id and status <> 'cancelado')
       or exists (select 1 from public.cashback_movimentos where promocao_id = pr.id and comanda_id = c.id and tipo = 'ganho' and not cancelado) then
      continue;
    end if;
    -- cashback que não acumula: entra só o melhor, e nenhum se já houve desconto que não acumula
    if pr.regra->'premio'->>'tipo' = 'cashback' and not coalesce((pr.regra->'limite'->>'acumula')::boolean, false) then
      v_v := public.promo_estimar(c.id, pr.regra);
      if not v_bloqueia and v_v > v_melhor_v then v_melhor := pr.id; v_melhor_v := v_v; end if;
      continue;
    end if;
    perform public.promo_entregar(pr.id, c.cliente_id, c.id);
  end loop;
  if v_melhor is not null then perform public.promo_entregar(v_melhor, c.cliente_id, c.id); end if;
end $$;

-- reabrir: tira o que a comanda somou. Prêmio já usado em outro lugar fica (e não é dado de novo).
create or replace function public.promo_ao_reabrir(c public.comandas)
returns void language plpgsql security definer set search_path = public as $$
declare r record; v_clientes uuid[] := '{}'; k uuid;
begin
  for r in delete from public.promocao_progresso_eventos where comanda_id = c.id returning promocao_id, cliente_id loop
    v_clientes := v_clientes || r.cliente_id;
  end loop;
  update public.promocao_premios set status = 'cancelado'
  where comanda_origem_id = c.id and not na_hora and status in ('disponivel','expirado');
  for r in update public.cashback_movimentos set cancelado = true, restante = 0
           where comanda_id = c.id and tipo = 'ganho' and not cancelado and restante = valor returning cliente_id loop
    perform public.atualizar_saldo_cashback(r.cliente_id);
  end loop;
  update public.indicacoes set status = 'pendente', comanda_id = null where comanda_id = c.id;
  for r in select promocao_id, cliente_id from public.promocao_progresso
           where barbearia_id = c.barbearia_id and cliente_id = any (v_clientes || c.cliente_id) loop
    perform public.promo_atualizar_progresso(r.promocao_id, r.cliente_id);
  end loop;
end $$;

create or replace function public.promo_comanda_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if old.status = 'aberta' and new.status = 'fechada' then
    perform public.promo_ao_fechar(new);
  elsif old.status = 'fechada' and new.status = 'aberta' then
    perform public.promo_ao_reabrir(new);
  elsif new.status = 'cancelada' then
    for r in select id from public.promocao_premios where comanda_uso_id = new.id and status = 'usado' loop
      perform public.promo_desfazer_uso(r.id);
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists promocoes_status on public.comandas;
create trigger promocoes_status after update of status on public.comandas
  for each row when (old.status is distinct from new.status) execute function public.promo_comanda_status();

-- item removido: o prêmio usado nele volta
create or replace function public.promo_item_removido()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id from public.promocao_premios where comanda_uso_id = old.comanda_id and status = 'usado'
             and aplicacao @> jsonb_build_array(jsonb_build_object('item', old.id)) loop
    perform public.promo_desfazer_uso(r.id);
  end loop;
  return null;
end $$;
drop trigger if exists promocoes_item on public.comanda_itens;
create trigger promocoes_item after delete on public.comanda_itens
  for each row execute function public.promo_item_removido();

-- cashback como forma de pagamento: debita os lotes que vencem antes; apagar o pagamento devolve
create or replace function public.promo_pagamento_cashback()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_cliente uuid; r record; e jsonb; v_resta numeric(12,2); v_d numeric(12,2); v_lotes jsonb := '[]';
  m public.cashback_movimentos;
begin
  if tg_op = 'INSERT' then
    select cliente_id into v_cliente from public.comandas where id = new.comanda_id;
    if v_cliente is null then raise exception 'Cashback exige cliente na comanda'; end if;
    perform 1 from public.clientes where id = v_cliente for no key update;
    v_resta := new.valor;
    for r in select id, restante from public.cashback_movimentos where cliente_id = v_cliente and tipo = 'ganho'
               and not cancelado and restante > 0 and (expira_em is null or expira_em > now())
             order by expira_em nulls last, criado_em, id for update loop
      exit when v_resta <= 0;
      v_d := least(r.restante, v_resta);
      update public.cashback_movimentos set restante = restante - v_d where id = r.id;
      v_lotes := v_lotes || jsonb_build_object('id', r.id, 'valor', v_d);
      v_resta := v_resta - v_d;
    end loop;
    if v_resta > 0 then raise exception 'Saldo de cashback insuficiente'; end if;
    insert into public.cashback_movimentos (barbearia_id, cliente_id, tipo, valor, comanda_id, pagamento_id, lotes)
    values (new.barbearia_id, v_cliente, 'uso', new.valor, new.comanda_id, new.id, v_lotes);
    perform public.atualizar_saldo_cashback(v_cliente);
  else
    for m in update public.cashback_movimentos set cancelado = true
             where pagamento_id = old.id and tipo = 'uso' and not cancelado returning * loop
      for e in select * from jsonb_array_elements(m.lotes) loop
        update public.cashback_movimentos set restante = restante + (e->>'valor')::numeric where id = (e->>'id')::uuid;
      end loop;
      perform public.atualizar_saldo_cashback(m.cliente_id);
    end loop;
  end if;
  return null;
end $$;
drop trigger if exists promocoes_cashback_usar on public.pagamentos;
create trigger promocoes_cashback_usar after insert on public.pagamentos
  for each row when (new.forma = 'cashback') execute function public.promo_pagamento_cashback();
drop trigger if exists promocoes_cashback_devolver on public.pagamentos;
create trigger promocoes_cashback_devolver after delete on public.pagamentos
  for each row when (old.forma = 'cashback') execute function public.promo_pagamento_cashback();

-- ===== funções públicas =====

-- p_id opcional: o toque repetido não cria duas
create or replace function public.criar_promocao(
  p_barbearia uuid, p_nome text, p_regra jsonb, p_texto text default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  if p_id is not null and exists (select 1 from public.promocoes where id = p_id and barbearia_id = p_barbearia) then
    return p_id;
  end if;
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Informe o nome da promoção'; end if;
  perform public.promo_exigir_regra(p_barbearia, p_regra);
  insert into public.promocoes (id, barbearia_id, nome, texto_do_dono, regra, inicio, fim)
  values (coalesce(p_id, gen_random_uuid()), p_barbearia, btrim(p_nome), p_texto, p_regra,
    (p_regra->'limite'->>'inicio')::date, (p_regra->'limite'->>'fim')::date)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.promo_mudar_status(p_promocao uuid, p_novo text)
returns text language plpgsql security definer set search_path = public as $$
declare pr public.promocoes;
begin
  select * into pr from public.promocoes where id = p_promocao;
  if pr.id is null then raise exception 'Promoção não encontrada'; end if;
  perform public.exigir_papel(pr.barbearia_id, array['dono','gerente']);
  select * into pr from public.promocoes where id = p_promocao for update;
  if pr.status = p_novo then return pr.status; end if;
  if pr.status = 'encerrada' then raise exception 'Promoção encerrada não volta. Crie outra'; end if;
  if p_novo = 'pausada' and pr.status <> 'ativa' then raise exception 'Só dá para pausar promoção ativa'; end if;
  if p_novo = 'ativa' then
    perform public.promo_exigir_regra(pr.barbearia_id, pr.regra);
    if pr.regra->'gatilho'->>'tipo' = 'assinante_clube' or pr.regra->'condicoes'->>'tipo_cliente' = 'assinante' then
      raise exception 'Esta promoção depende do clube de assinatura, que ainda não está disponível';
    end if;
    if pr.fim < public.promo_hoje(pr.barbearia_id) then raise exception 'A data final já passou'; end if;
  end if;
  update public.promocoes set status = p_novo where id = pr.id;
  return p_novo;
end $$;

create or replace function public.ativar_promocao(p_promocao uuid) returns text
language sql security definer set search_path = public as $$ select public.promo_mudar_status(p_promocao, 'ativa') $$;
create or replace function public.pausar_promocao(p_promocao uuid) returns text
language sql security definer set search_path = public as $$ select public.promo_mudar_status(p_promocao, 'pausada') $$;
create or replace function public.encerrar_promocao(p_promocao uuid) returns text
language sql security definer set search_path = public as $$ select public.promo_mudar_status(p_promocao, 'encerrada') $$;

create or replace function public.registrar_peca_pedida(p_barbearia uuid, p_texto text, p_peca text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  if btrim(coalesce(p_texto, '')) = '' then raise exception 'Informe o que o dono pediu'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_barbearia::text || 'peca', 1));
  select id into v_id from public.promo_pecas_pedidas
  where barbearia_id = p_barbearia and texto_do_dono = btrim(p_texto) and not resolvido limit 1;
  if v_id is null then
    insert into public.promo_pecas_pedidas (barbearia_id, texto_do_dono, peca_sugerida)
    values (p_barbearia, btrim(p_texto), p_peca) returning id into v_id;
  end if;
  return v_id;
end $$;

-- roda a regra sobre as comandas fechadas do período. stable: não grava nada.
create or replace function public.simular_promocao(p_barbearia uuid, p_regra jsonb, p_dias int default 90)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  r record; v_tg text; l jsonb; v_meta numeric; v_cont jsonb := '{}'; v_ganhos jsonb := '{}'; v_n int := 0;
  v_premios int := 0; v_custo numeric(12,2) := 0; v_q numeric; v_vezes int; v_cli text; v_ind uuid;
  v_quase int := 0; v_exemplos jsonb; v_clientes int;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  perform public.promo_exigir_regra(p_barbearia, p_regra);
  if p_dias is null or p_dias < 1 or p_dias > 366 then raise exception 'Período inválido (1 a 366 dias)'; end if;
  v_tg := p_regra->'gatilho'->>'tipo';
  l := coalesce(p_regra->'limite', '{}');
  v_meta := coalesce((p_regra->'gatilho'->>'n')::numeric, (p_regra->'gatilho'->>'valor')::numeric);

  for r in select c.id, c.cliente_id from public.comandas c
           where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.cliente_id is not null
             and c.primeira_fechada_em >= now() - make_interval(days => p_dias)
           order by c.primeira_fechada_em, c.numero loop
    v_n := v_n + 1;
    v_cli := r.cliente_id::text;
    v_vezes := 0;
    if v_tg = 'indicacao' then
      select k.indicado_por_id into v_ind from public.clientes k where k.id = r.cliente_id;
      if v_ind is null or exists (select 1 from public.comandas o, public.comandas a
           where a.id = r.id and o.cliente_id = r.cliente_id and o.id <> r.id and o.status = 'fechada'
             and (o.primeira_fechada_em, o.numero) < (a.primeira_fechada_em, a.numero)) then continue; end if;
      v_vezes := case when coalesce(p_regra->'premio'->>'para', 'os_dois') = 'os_dois' then 2 else 1 end;
      if p_regra->'premio'->>'para' = 'indicador' then v_cli := v_ind::text; end if;
    else
      if not public.promo_qualifica(p_regra, r.id, (select coalesce(array_agg(distinct forma) filter (where forma <> 'cashback'), '{}')
           from public.pagamentos where comanda_id = r.id)) then continue; end if;
      if v_tg in ('a_cada_n_servicos','valor_gasto') and not (p_regra->'premio'->>'tipo' = 'cashback' and v_meta = 1) then
        v_q := coalesce((v_cont->>v_cli)::numeric, 0) + public.promo_quantidade(r.id, p_regra);
        v_vezes := floor(v_q / v_meta);
        v_cont := v_cont || jsonb_build_object(v_cli, v_q - v_vezes * v_meta);
      else
        v_vezes := 1;
      end if;
    end if;
    while v_vezes > 0 loop
      v_vezes := v_vezes - 1;
      exit when l ? 'total' and v_premios >= (l->>'total')::int;
      exit when l ? 'por_cliente' and coalesce((v_ganhos->>v_cli)::int, 0) >= (l->>'por_cliente')::int;
      v_premios := v_premios + 1;
      v_custo := v_custo + public.promo_estimar(r.id, p_regra);
      v_ganhos := v_ganhos || jsonb_build_object(v_cli, coalesce((v_ganhos->>v_cli)::int, 0) + 1);
    end loop;
  end loop;

  if v_n = 0 then
    return jsonb_build_object('situacao', 'dados insuficientes', 'periodo_dias', p_dias, 'comandas_analisadas', 0);
  end if;
  if v_meta is not null and v_meta > 1 then
    select count(*) into v_quase from jsonb_each_text(v_cont) e where e.value::numeric >= v_meta - 1 and v_tg = 'a_cada_n_servicos';
  end if;
  select count(*) into v_clientes from jsonb_object_keys(v_ganhos);
  select coalesce(jsonb_agg(jsonb_build_object('cliente_id', k.id, 'nome', k.nome, 'premios', e.value::int) order by e.value::int desc, k.nome), '[]')
    into v_exemplos
  from (select key, value from jsonb_each_text(v_ganhos) order by value::int desc, key limit 3) e
  join public.clientes k on k.id = e.key::uuid;
  return jsonb_build_object('situacao', 'ok', 'periodo_dias', p_dias, 'comandas_analisadas', v_n,
    'clientes_que_ganhariam', v_clientes, 'premios', v_premios, 'custo_estimado', v_custo,
    'clientes_a_1_do_premio', v_quase, 'exemplos', v_exemplos);
end $$;

-- confere acesso à comanda, sem travar
create or replace function public.promo_ver_comanda(p_comanda uuid)
returns public.comandas language plpgsql stable security definer set search_path = public as $$
declare c public.comandas; v_papel text;
begin
  select * into c from public.comandas where id = p_comanda;
  if c.id is null then raise exception 'Comanda não encontrada'; end if;
  v_papel := public.exigir_papel(c.barbearia_id, array['dono','gerente','recepcao','barbeiro']);
  perform public.exigir_dono_do_registro(c.barbearia_id, v_papel, c.barbeiro_id);
  return c;
end $$;

create or replace function public.avaliar_promocoes_comanda(p_comanda uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c public.comandas; pr public.promocoes; v_hoje date; v jsonb := '[]'; v_prog jsonb := '[]'; v_premios jsonb;
  v_v numeric; v_saldo numeric(12,2); v_cont numeric; v_meta numeric;
begin
  c := public.promo_ver_comanda(p_comanda);
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  v_hoje := public.promo_hoje(c.barbearia_id);
  for pr in select * from public.promocoes where barbearia_id = c.barbearia_id and status = 'ativa'
              and (inicio is null or inicio <= v_hoje) and (fim is null or fim >= v_hoje) order by criado_em, id loop
    v_meta := coalesce((pr.regra->'gatilho'->>'n')::numeric, (pr.regra->'gatilho'->>'valor')::numeric);
    if c.cliente_id is not null and v_meta is not null and public.promo_quando(pr.regra) = 'proxima' then
      select coalesce(max(contador), 0) into v_cont from public.promocao_progresso where promocao_id = pr.id and cliente_id = c.cliente_id;
      v_prog := v_prog || jsonb_build_object('promocao_id', pr.id, 'nome', pr.nome, 'contador', v_cont,
        'meta', v_meta, 'falta', greatest(v_meta - v_cont, 0));
    end if;
    if public.promo_quando(pr.regra) = 'proxima' or pr.regra->'gatilho'->>'tipo' = 'indicacao'
       or not public.promo_qualifica(pr.regra, c.id) then continue; end if;
    -- já aplicada: mostra o desconto que de fato deu
    v_v := coalesce((select u.valor from public.promocao_premios u where u.promocao_id = pr.id and u.comanda_uso_id = c.id
                     and u.na_hora and u.status = 'usado'), public.promo_estimar(c.id, pr.regra));
    v := v || jsonb_build_object('promocao_id', pr.id, 'nome', pr.nome, 'tipo', pr.regra->'premio'->>'tipo',
      'quando', public.promo_quando(pr.regra), 'valor_estimado', v_v,
      'acumula', coalesce((pr.regra->'limite'->>'acumula')::boolean, false),
      'formas_pagamento', pr.regra->'condicoes'->'formas_pagamento',
      'aplicada', exists (select 1 from public.promocao_premios u where u.promocao_id = pr.id and u.comanda_uso_id = c.id and u.status = 'usado'));
  end loop;
  select coalesce(jsonb_agg(e || jsonb_build_object('melhor', e->>'promocao_id' =
           (select y->>'promocao_id' from jsonb_array_elements(v) y order by (y->>'valor_estimado')::numeric desc, y->>'promocao_id' limit 1))
           order by (e->>'valor_estimado')::numeric desc, e->>'promocao_id'), '[]')
    into v from jsonb_array_elements(v) e;
  select coalesce(jsonb_agg(jsonb_build_object('premio_id', p.id, 'promocao_id', p.promocao_id, 'nome', q.nome, 'tipo', p.tipo,
           'valor', p.valor, 'expira_em', p.expira_em) order by p.expira_em nulls last, p.criado_em, p.id), '[]')
    into v_premios from public.promocao_premios p join public.promocoes q on q.id = p.promocao_id
  where p.cliente_id = c.cliente_id and p.status = 'disponivel' and p.tipo <> 'pontos' and (p.expira_em is null or p.expira_em > now());
  select coalesce(sum(restante), 0) into v_saldo from public.cashback_movimentos
  where cliente_id = c.cliente_id and tipo = 'ganho' and not cancelado and (expira_em is null or expira_em > now());
  return jsonb_build_object('premios_disponiveis', v_premios, 'promocoes', v, 'progresso', v_prog, 'saldo_cashback', v_saldo);
end $$;

-- tira os descontos que não acumulam com a promoção nova e devolve quanto valiam.
-- Se a nova não for melhor, quem chama dá erro e a transação desfaz a retirada.
create or replace function public.promo_retirar_conflitos(p_comanda uuid, p_promocao uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare v_acumula boolean; r record; v_outras numeric := 0;
begin
  select coalesce((regra->'limite'->>'acumula')::boolean, false) into v_acumula from public.promocoes where id = p_promocao;
  for r in select u.id, public.promo_soma(u.aplicacao) as v from public.promocao_premios u join public.promocoes q on q.id = u.promocao_id
           where u.comanda_uso_id = p_comanda and u.status = 'usado'
             and (not v_acumula or not coalesce((q.regra->'limite'->>'acumula')::boolean, false)) order by u.id loop
    v_outras := v_outras + r.v;
    perform public.promo_desfazer_uso(r.id);
  end loop;
  return v_outras;
end $$;

create or replace function public.promo_gravar_desconto(p_comanda uuid, p_promocao uuid, p_aplicacao jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare e jsonb;
begin
  for e in select * from jsonb_array_elements(p_aplicacao) loop
    update public.comanda_itens set desconto = desconto + (e->>'valor')::numeric,
      total = total - (e->>'valor')::numeric, promocao_id = p_promocao
    where id = (e->>'item')::uuid and comanda_id = p_comanda;
  end loop;
  perform public.recalcular_comanda(p_comanda);
end $$;

-- desconto de promoção "na hora" na comanda aberta
create or replace function public.aplicar_promocao(p_comanda uuid, p_promocao uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare c public.comandas; pr public.promocoes; u public.promocao_premios; v_ap jsonb; v_v numeric(12,2); l jsonb; v_total int; v_cli int; v_hoje date; v_antigo numeric;
begin
  c := public.pegar_comanda(p_comanda);
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  select * into pr from public.promocoes where id = p_promocao and barbearia_id = c.barbearia_id for no key update;
  if pr.id is null then raise exception 'Promoção não encontrada'; end if;
  select * into u from public.promocao_premios where promocao_id = pr.id and comanda_uso_id = c.id and na_hora and status = 'usado';
  if u.id is not null then return u.valor; end if;
  v_hoje := public.promo_hoje(c.barbearia_id);
  if pr.status <> 'ativa' or pr.inicio > v_hoje or pr.fim < v_hoje then raise exception 'Esta promoção não está ativa'; end if;
  if public.promo_quando(pr.regra) <> 'na_hora' or pr.regra->'gatilho'->>'tipo' = 'indicacao' then
    raise exception 'Esta promoção gera prêmio ou crédito no fechamento, não desconto na hora';
  end if;
  if c.cliente_id is null then raise exception 'Coloque o cliente na comanda para usar promoção'; end if;
  if not public.promo_qualifica(pr.regra, c.id) then raise exception 'Esta comanda não atende as condições da promoção'; end if;
  l := coalesce(pr.regra->'limite', '{}');
  select count(*), count(*) filter (where cliente_id = c.cliente_id) into v_total, v_cli
  from public.promocao_premios where promocao_id = pr.id and status <> 'cancelado';
  if (l ? 'total' and v_total >= (l->>'total')::int) or (l ? 'por_cliente' and v_cli >= (l->>'por_cliente')::int) then
    raise exception 'O limite desta promoção já foi atingido';
  end if;
  v_antigo := public.promo_retirar_conflitos(c.id, pr.id);
  v_ap := public.promo_calcular_desconto(c.id, pr.regra);
  v_v := public.promo_soma(v_ap);
  if v_antigo > 0 and v_v <= v_antigo then raise exception 'A comanda já tem uma promoção melhor, e elas não acumulam'; end if;
  if v_v <= 0 then raise exception 'Não há item na comanda que receba este desconto'; end if;
  perform public.promo_gravar_desconto(c.id, pr.id, v_ap);
  insert into public.promocao_premios (barbearia_id, promocao_id, cliente_id, tipo, valor, status, na_hora,
    comanda_origem_id, comanda_uso_id, aplicacao, usado_em)
  values (c.barbearia_id, pr.id, c.cliente_id, pr.regra->'premio'->>'tipo', v_v, 'usado', true, c.id, c.id, v_ap, now());
  return v_v;
end $$;

-- usa um prêmio ganho; uma vez só. Repetir na mesma comanda devolve o mesmo valor.
create or replace function public.usar_premio(p_premio uuid, p_comanda uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare c public.comandas; x public.promocao_premios; pr public.promocoes; v_ap jsonb; v_v numeric(12,2); v_antigo numeric;
begin
  c := public.pegar_comanda(p_comanda);
  select * into x from public.promocao_premios where id = p_premio and barbearia_id = c.barbearia_id for update;
  if x.id is null then raise exception 'Prêmio não encontrado'; end if;
  if x.status = 'usado' and x.comanda_uso_id = c.id then return public.promo_soma(x.aplicacao); end if;
  if x.status = 'usado' then raise exception 'Este prêmio já foi usado'; end if;
  if x.status <> 'disponivel' or x.expira_em <= now() then raise exception 'Este prêmio expirou ou foi cancelado'; end if;
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  if c.cliente_id is distinct from x.cliente_id then raise exception 'Este prêmio é de outro cliente'; end if;
  if x.tipo = 'pontos' then raise exception 'Pontos ainda não têm troca na comanda'; end if;
  select * into pr from public.promocoes where id = x.promocao_id;
  v_antigo := public.promo_retirar_conflitos(c.id, pr.id);
  v_ap := public.promo_calcular_desconto(c.id, pr.regra);
  v_v := public.promo_soma(v_ap);
  if v_antigo > 0 and v_v <= v_antigo then raise exception 'A comanda já tem uma promoção melhor, e elas não acumulam'; end if;
  if v_v <= 0 then raise exception 'Adicione na comanda o item do prêmio antes de usar'; end if;
  perform public.promo_gravar_desconto(c.id, pr.id, v_ap);
  update public.promocao_premios set status = 'usado', comanda_uso_id = c.id, aplicacao = v_ap, usado_em = now() where id = x.id;
  return v_v;
end $$;

-- tira da comanda aberta um prêmio ou desconto aplicado
create or replace function public.retirar_promocao(p_comanda uuid, p_promocao uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.comandas; r record;
begin
  c := public.pegar_comanda(p_comanda);
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  for r in select id from public.promocao_premios where comanda_uso_id = c.id and promocao_id = p_promocao and status = 'usado' loop
    perform public.promo_desfazer_uso(r.id);
  end loop;
  perform public.recalcular_comanda(c.id);
end $$;

create or replace function public.saldo_cashback(p_cliente uuid)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare v_barbearia uuid; v numeric(12,2);
begin
  select barbearia_id into v_barbearia from public.clientes where id = p_cliente;
  if v_barbearia is null then raise exception 'Cliente não encontrado'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  select coalesce(sum(restante), 0) into v from public.cashback_movimentos
  where cliente_id = p_cliente and tipo = 'ganho' and not cancelado and (expira_em is null or expira_em > now());
  return v;
end $$;

-- valor com sinal: ganho soma, uso e expirado subtraem
create or replace function public.extrato_cashback(p_cliente uuid)
returns table (data timestamptz, tipo text, valor numeric, comanda_id uuid, expira_em timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_barbearia uuid;
begin
  select barbearia_id into v_barbearia from public.clientes where id = p_cliente;
  if v_barbearia is null then raise exception 'Cliente não encontrado'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  return query select m.criado_em, m.tipo, case when m.tipo = 'ganho' then m.valor else -m.valor end, m.comanda_id, m.expira_em
    from public.cashback_movimentos m where m.cliente_id = p_cliente and not m.cancelado order by m.criado_em, m.tipo, m.id;
end $$;

-- quem indicou o cliente novo: por id ou pelo código do indicador
create or replace function public.registrar_indicacao(p_indicado uuid, p_indicador uuid default null, p_codigo text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare k public.clientes; v_ind uuid; x public.indicacoes;
begin
  select * into k from public.clientes where id = p_indicado;
  if k.id is null then raise exception 'Cliente não encontrado'; end if;
  perform public.exigir_papel(k.barbearia_id, array['dono','gerente','recepcao','barbeiro']);
  select * into k from public.clientes where id = p_indicado for no key update;
  select id into v_ind from public.clientes where barbearia_id = k.barbearia_id
    and (id = p_indicador or (p_indicador is null and codigo_indicacao = upper(btrim(p_codigo))));
  if v_ind is null then raise exception 'Quem indicou não foi encontrado'; end if;
  if v_ind = k.id then raise exception 'O cliente não pode indicar a si mesmo'; end if;
  select * into x from public.indicacoes where barbearia_id = k.barbearia_id and indicado_id = k.id;
  if x.id is not null then
    if x.indicador_id = v_ind then return x.id; end if;
    raise exception 'Este cliente já tem indicação';
  end if;
  if k.total_atendimentos > 0 then raise exception 'Indicação só vale para cliente que ainda não foi atendido'; end if;
  update public.clientes set indicado_por_id = v_ind where id = k.id;
  insert into public.indicacoes (barbearia_id, indicador_id, indicado_id) values (k.barbearia_id, v_ind, k.id)
  returning * into x;
  return x.id;
end $$;

-- rotina diária: vence prêmios e cashback. Dono, gerente ou o servidor (sem usuário).
create or replace function public.promocoes_rotina(p_barbearia uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_premios int; r record; v_cash int := 0;
begin
  if auth.uid() is not null then perform public.exigir_papel(p_barbearia, array['dono','gerente']); end if;
  update public.promocao_premios set status = 'expirado'
  where barbearia_id = p_barbearia and status = 'disponivel' and expira_em <= now();
  get diagnostics v_premios = row_count;
  for r in select id, cliente_id, restante, promocao_id from public.cashback_movimentos
           where barbearia_id = p_barbearia and tipo = 'ganho' and not cancelado and restante > 0 and expira_em <= now() for update loop
    insert into public.cashback_movimentos (barbearia_id, cliente_id, tipo, valor, promocao_id, lotes)
    values (p_barbearia, r.cliente_id, 'expirado', r.restante, r.promocao_id, jsonb_build_array(jsonb_build_object('id', r.id, 'valor', r.restante)));
    update public.cashback_movimentos set restante = 0 where id = r.id;
    perform public.atualizar_saldo_cashback(r.cliente_id);
    v_cash := v_cash + 1;
  end loop;
  update public.promocoes set status = 'encerrada'
  where barbearia_id = p_barbearia and status in ('ativa','pausada') and fim < public.promo_hoje(p_barbearia);
  return jsonb_build_object('premios_expirados', v_premios, 'cashback_expirado', v_cash);
end $$;

-- ===== permissões de execução =====
revoke all on function
  public.promo_e_numero(jsonb, numeric, boolean), public.promo_lista_ok(jsonb, text), public.promo_exigir_regra(uuid, jsonb),
  public.promo_quando(jsonb), public.promo_hoje(uuid), public.promo_qualifica(jsonb, uuid, text[]),
  public.promo_calcular_desconto(uuid, jsonb), public.promo_soma(jsonb), public.promo_estimar(uuid, jsonb),
  public.promo_quantidade(uuid, jsonb), public.atualizar_saldo_cashback(uuid), public.promo_entregar(uuid, uuid, uuid),
  public.promo_atualizar_progresso(uuid, uuid), public.promo_desfazer_uso(uuid), public.promo_ao_fechar(public.comandas),
  public.promo_ao_reabrir(public.comandas), public.promo_comanda_status(), public.promo_item_removido(),
  public.promo_pagamento_cashback(), public.promo_mudar_status(uuid, text), public.promo_ver_comanda(uuid),
  public.promo_retirar_conflitos(uuid, uuid), public.promo_gravar_desconto(uuid, uuid, jsonb)
  from public, anon, authenticated;
-- validar não lê tabela: as funções internas que ela usa precisam ser executáveis por quem a chama
grant execute on function public.promo_e_numero(jsonb, numeric, boolean), public.promo_lista_ok(jsonb, text) to authenticated, service_role;

revoke all on function
  public.validar_regra_promocao(jsonb), public.criar_promocao(uuid, text, jsonb, text, uuid),
  public.ativar_promocao(uuid), public.pausar_promocao(uuid), public.encerrar_promocao(uuid),
  public.registrar_peca_pedida(uuid, text, text), public.simular_promocao(uuid, jsonb, int),
  public.avaliar_promocoes_comanda(uuid), public.aplicar_promocao(uuid, uuid), public.usar_premio(uuid, uuid),
  public.retirar_promocao(uuid, uuid), public.saldo_cashback(uuid), public.extrato_cashback(uuid),
  public.registrar_indicacao(uuid, uuid, text), public.promocoes_rotina(uuid)
  from public, anon;
grant execute on function
  public.validar_regra_promocao(jsonb), public.criar_promocao(uuid, text, jsonb, text, uuid),
  public.ativar_promocao(uuid), public.pausar_promocao(uuid), public.encerrar_promocao(uuid),
  public.registrar_peca_pedida(uuid, text, text), public.simular_promocao(uuid, jsonb, int),
  public.avaliar_promocoes_comanda(uuid), public.aplicar_promocao(uuid, uuid), public.usar_premio(uuid, uuid),
  public.retirar_promocao(uuid, uuid), public.saldo_cashback(uuid), public.extrato_cashback(uuid),
  public.registrar_indicacao(uuid, uuid, text), public.promocoes_rotina(uuid)
  to authenticated, service_role;

-- ===== os 30 modelos =====
-- os números são sugestão de partida: o dono ajusta antes de ativar
insert into public.promocao_modelos (numero, nome, descricao, regra, disponivel, motivo_indisponivel)
select m.numero, m.nome, m.descricao, m.regra::jsonb, m.motivo is null, m.motivo from (values
 (1, 'Fidelidade: a cada 5, ganha 1', 'A cada 5 serviços, o próximo sai grátis', '{"gatilho":{"tipo":"a_cada_n_servicos","n":5},"premio":{"tipo":"servico_gratis"},"aviso":{"na_tela":true,"falta_1":true}}', null),
 (2, 'Fidelidade: a cada 10, ganha 1', 'A cada 10 serviços, o próximo sai grátis', '{"gatilho":{"tipo":"a_cada_n_servicos","n":10},"premio":{"tipo":"servico_gratis"},"aviso":{"na_tela":true,"falta_1":true}}', null),
 (3, 'Cashback em todo corte', 'Parte do valor volta como saldo', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"premio":{"tipo":"cashback","pct":10},"limite":{"validade_dias":90}}', null),
 (4, 'Indique e ganhe', 'Os dois ganham no primeiro atendimento do indicado', '{"gatilho":{"tipo":"indicacao"},"premio":{"tipo":"desconto_valor","valor":10,"para":"os_dois"},"limite":{"validade_dias":90}}', null),
 (5, 'Aniversariante do mês', 'Desconto no mês do aniversário', '{"gatilho":{"tipo":"aniversario","periodo":"mes"},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', null),
 (6, 'Primeira visita', 'Desconto para quem vem pela primeira vez', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"},"limite":{"por_cliente":1}}', null),
 (7, 'Pai e filho', 'Desconto quando dois serviços são feitos juntos', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', null),
 (8, 'Combo corte e barba', 'Desconto no corte com barba', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2},"premio":{"tipo":"desconto_valor","valor":10,"alvo":"servico"}}', null),
 (9, 'Dia fraco', 'Desconto na terça e na quarta', '{"gatilho":{"tipo":"dia_semana","dias":[2,3]},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', null),
 (10, 'Horário vago', 'Desconto para horário marcado em cima da hora', '{"gatilho":{"tipo":"horario_vago","horas":2},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', null),
 (11, 'Traga um amigo', 'Quem indica ganha quando o amigo é atendido', '{"gatilho":{"tipo":"indicacao"},"premio":{"tipo":"servico_gratis","para":"indicador"},"limite":{"validade_dias":60}}', null),
 (12, 'Voltou em até 20 dias', 'Desconto para quem volta rápido', '{"gatilho":{"tipo":"voltou_em_dias","dias":20},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', null),
 (13, 'Sumido volta', 'Desconto para quem ficou 60 dias sem vir', '{"gatilho":{"tipo":"sem_vir_dias","dias":60},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', null),
 (14, 'Pacote de 4 cortes', 'Pacote pago adiantado', '{"gatilho":{"tipo":"a_cada_n_servicos","n":4},"premio":{"tipo":"servico_gratis"}}', 'Depende dos pacotes (Etapa 7)'),
 (15, 'Cerveja no combo', 'Bebida de brinde com dois serviços', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2},"premio":{"tipo":"brinde","categoria":"bebida","qtd":1}}', null),
 (16, 'Produto com desconto no dia do corte', 'Desconto em produto para quem faz serviço', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"produto","quando":"na_hora"}}', null),
 (17, 'Desconto progressivo por serviço', 'Quanto mais serviços, maior o desconto', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2},"premio":{"tipo":"desconto_pct","alvo":"servico","escala":[{"servicos":2,"pct":5},{"servicos":3,"pct":10}]}}', null),
 (18, 'Cartela de pontos', 'Cada serviço vale pontos', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"premio":{"tipo":"pontos","pontos":1}}', 'A troca de pontos ainda não existe'),
 (19, 'Estudante', 'Desconto para estudante', '{"gatilho":{"tipo":"dia_semana","dias":[1,2,3,4]},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Falta a peça que identifica o cliente estudante'),
 (20, 'Convênio com empresa', 'Desconto para funcionários de empresa parceira', '{"gatilho":{"tipo":"dia_semana","dias":[1,2,3,4,5,6]},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Falta a peça que identifica o cliente do convênio'),
 (21, 'Dia dos Pais', 'Desconto na quinzena do Dia dos Pais', '{"gatilho":{"tipo":"data_especial","de":"08-01","ate":"08-15"},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', null),
 (22, 'Black Friday', 'Desconto no fim de novembro', '{"gatilho":{"tipo":"data_especial","de":"11-20","ate":"11-30"},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', null),
 (23, 'Natal e fim de ano', 'Brinde de fim de ano', '{"gatilho":{"tipo":"data_especial","de":"12-15","ate":"12-31"},"premio":{"tipo":"brinde","categoria":"bebida","qtd":1}}', null),
 (24, 'Dia do noivo', 'Desconto no atendimento completo', '{"gatilho":{"tipo":"servicos_juntos","quantidade":3},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', null),
 (25, 'Assinante paga menos em produto', 'Desconto em produto para assinante do clube', '{"gatilho":{"tipo":"assinante_clube"},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"produto"}}', 'Depende do clube de assinatura (Etapa 7)'),
 (26, 'Sobrancelha grátis no terceiro corte', 'Depois de 2 serviços, o extra sai grátis na próxima', '{"gatilho":{"tipo":"a_cada_n_servicos","n":2},"premio":{"tipo":"servico_extra"}}', null),
 (27, 'Desconto no Pix', 'Desconto pagando com Pix', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"condicoes":{"formas_pagamento":["pix"]},"premio":{"tipo":"desconto_pct","pct":5,"quando":"na_hora"}}', null),
 (28, 'Leve 3, pague 2 em produtos', 'O produto mais barato sai grátis', '{"gatilho":{"tipo":"compra_produto","quantidade":3},"premio":{"tipo":"brinde","categoria":"produto","qtd":1}}', null),
 (29, 'Vale-presente com bônus', 'Bônus em crédito na compra de vale', '{"gatilho":{"tipo":"valor_gasto","valor":100},"premio":{"tipo":"cashback","valor":10}}', 'Depende do vale-presente (Etapa 7)'),
 (30, 'Pontualidade: chegou no horário 5 vezes', 'Prêmio para quem chega no horário', '{"gatilho":{"tipo":"a_cada_n_servicos","n":5},"premio":{"tipo":"servico_extra"}}', 'Depende do registro de chegada (Etapa 8)')
) as m(numero, nome, descricao, regra, motivo)
on conflict (numero) do nothing;
