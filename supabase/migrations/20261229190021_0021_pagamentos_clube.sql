-- 0021: pagamentos, clube, pacotes e vale-presente (Etapa 7). Só acréscimo.
-- Substitui adicionar_item, fechar_comanda, reabrir_comanda e fechar_caixa (mesma assinatura).
-- Nenhuma função chama o provedor: quem chama a API é o servidor.

-- ===== colunas novas =====
alter table public.agendamentos add column if not exists sinal_expira_em timestamptz;  -- "aguardando sinal"
alter table public.pagamentos add column if not exists ref_id uuid;      -- assinatura, pacote do cliente ou vale
alter table public.pagamentos add column if not exists unidades int;     -- usos de pacote/assinatura
create unique index if not exists pagamentos_cobranca_unica on public.pagamentos (cobranca_id) where cobranca_id is not null;

-- ===== tabelas =====
-- tokens cifrados pelo servidor; authenticated nunca tem grant de leitura nas colunas de token
create table if not exists public.pag_conexoes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  provedor text not null,
  conta text,
  token_cifrado text,
  refresh_cifrado text,
  expira_em timestamptz,
  status text not null default 'conectada' check (status in ('conectada','desconectada','erro')),
  criado_em timestamptz not null default now(),
  unique (barbearia_id, provedor)
);

create table if not exists public.politicas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null unique references public.barbearias(id) on delete cascade,
  exigir_sinal_quando text not null default 'nunca'
    check (exigir_sinal_quando in ('sempre','novo','lista_negra','pico','nunca')),
  sinal_pct numeric(5,2) not null default 0 check (sinal_pct between 0 and 100),
  sinal_valor numeric(12,2) check (sinal_valor > 0),        -- se preenchido, vale no lugar do percentual
  taxa_falta numeric(12,2) not null default 0 check (taxa_falta >= 0),
  antecedencia_cancelamento_h int not null default 12 check (antecedencia_cancelamento_h >= 0),
  sinal_no_prazo text not null default 'devolver' check (sinal_no_prazo in ('devolver','credito')),
  picos jsonb not null default '[]' check (jsonb_typeof(picos) = 'array'),  -- [{"dia":6,"inicio":"09:00","fim":"13:00"}]
  isentos uuid[] not null default '{}',
  criado_em timestamptz not null default now()
);

create table if not exists public.planos_clube (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  preco numeric(12,2) not null check (preco > 0),
  periodicidade text not null default 'mensal' check (periodicidade in ('semanal','mensal')),
  -- {"servicos":[uuid], "limite":4|null, "periodo":"semana"|"mes", "dias":[0..6], "inicio":"09:00", "fim":"18:00"}
  beneficios jsonb not null check (jsonb_typeof(beneficios) = 'object' and coalesce(jsonb_typeof(beneficios->'servicos'), '') = 'array'),
  -- {"modelo":"fixo","valor":20} ou {"modelo":"pote","pct":40}
  repasse_barbeiro jsonb not null default '{"modelo":"fixo","valor":0}' check (jsonb_typeof(repasse_barbeiro) = 'object'),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id)
);

create table if not exists public.assinaturas_clube (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  cliente_id uuid not null,
  plano_id uuid not null,
  status text not null default 'pendente'
    check (status in ('pendente','ativa','atrasada','suspensa','pausada','cancelada')),
  valido_ate date,          -- pago até
  proxima_cobranca date,
  usos_no_ciclo int not null default 0,
  falhas int not null default 0,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id),
  foreign key (barbearia_id, plano_id) references public.planos_clube (barbearia_id, id)
);
create unique index if not exists assinaturas_uma_por_plano on public.assinaturas_clube (cliente_id, plano_id)
  where status <> 'cancelada';

create table if not exists public.assinatura_usos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  assinatura_id uuid not null,
  agendamento_id uuid,
  comanda_id uuid not null,
  comanda_item_id uuid not null,
  barbeiro_id uuid,
  qtd int not null check (qtd > 0),
  data_uso date not null,
  estornado_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, assinatura_id) references public.assinaturas_clube (barbearia_id, id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id),
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);
create index if not exists assinatura_usos_idx on public.assinatura_usos (assinatura_id, data_uso);

create table if not exists public.pacotes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  nome text not null,
  servicos uuid[] not null check (cardinality(servicos) > 0),
  qtd int not null check (qtd > 0),
  preco numeric(12,2) not null check (preco > 0),
  validade_dias int not null default 180 check (validade_dias > 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id)
);

create table if not exists public.pacotes_cliente (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  pacote_id uuid not null,
  cliente_id uuid not null,
  servicos uuid[] not null,
  valor_unit numeric(12,2) not null,
  saldo int not null check (saldo >= 0),
  expira_em date not null,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  foreign key (barbearia_id, pacote_id) references public.pacotes (barbearia_id, id),
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id)
);
create index if not exists pacotes_cliente_idx on public.pacotes_cliente (cliente_id);

create table if not exists public.vales_presente (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  codigo text not null,
  valor numeric(12,2) not null check (valor > 0),
  saldo numeric(12,2) not null default 0 check (saldo >= 0),
  comprador text,
  presenteado text,
  validade_dias int not null default 180 check (validade_dias > 0),
  expira_em date,
  status text not null default 'pendente' check (status in ('pendente','ativo','cancelado')),
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  unique (barbearia_id, codigo)
);

create table if not exists public.cobrancas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  tipo text not null check (tipo in ('sinal','assinatura','pacote','vale_presente','comanda','gorjeta','taxa_falta')),
  valor numeric(12,2) not null check (valor > 0),
  status text not null default 'pendente'
    check (status in ('pendente','pago','cancelado','expirado','estorno_pendente','estornado')),
  provedor text not null default 'manual',
  provedor_id text,
  pix_copia_cola text,
  link text,
  cliente_id uuid,
  agendamento_id uuid,
  comanda_id uuid,
  assinatura_id uuid,
  pacote_id uuid,
  vale_id uuid,
  barbeiro_id uuid,
  destino text check (destino in ('taxa','devolver','credito')),   -- sinal de horário cancelado ou falta
  destinado_em timestamptz,
  falhou_em timestamptz,
  expira_em timestamptz,
  pago_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id),
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id),
  foreign key (barbearia_id, assinatura_id) references public.assinaturas_clube (barbearia_id, id),
  foreign key (barbearia_id, pacote_id) references public.pacotes (barbearia_id, id),
  foreign key (barbearia_id, vale_id) references public.vales_presente (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);
create unique index if not exists cobrancas_provedor_unico on public.cobrancas (provedor, provedor_id) where provedor_id is not null;
create unique index if not exists cobrancas_agendamento_unica on public.cobrancas (agendamento_id, tipo)
  where agendamento_id is not null and status in ('pendente','pago');
create index if not exists cobrancas_barbearia_idx on public.cobrancas (barbearia_id, status, pago_em);

-- ===== RLS =====
do $$
declare t text;
begin
  foreach t in array array['pag_conexoes','politicas','planos_clube','assinaturas_clube','assinatura_usos',
                           'pacotes','pacotes_cliente','vales_presente','cobrancas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists ler on public.%I', t);
    execute format('drop policy if exists escrever on public.%I', t);
  end loop;
  -- cadastro: membro lê, dono e gerente escrevem
  foreach t in array array['politicas','planos_clube','pacotes'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy ler on public.%I for select to authenticated using (public.eh_membro(barbearia_id))', t);
    execute format('create policy escrever on public.%I for all to authenticated using (public.eh_gestor(barbearia_id)) with check (public.eh_gestor(barbearia_id))', t);
  end loop;
  -- movimento: balcão e gestão; escrita só pelas funções
  foreach t in array array['assinaturas_clube','assinatura_usos','pacotes_cliente','vales_presente','cobrancas'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy ler on public.%I for select to authenticated using (public.papel_atual(barbearia_id) in (''dono'',''gerente'',''recepcao''))', t);
  end loop;
end $$;
grant select (id, barbearia_id, provedor, conta, status, expira_em, criado_em) on public.pag_conexoes to authenticated;
create policy ler on public.pag_conexoes for select to authenticated using (public.eh_gestor(barbearia_id));

-- ===== auxiliares internas =====
-- chamada do servidor (service_role ou rotina do banco), não de usuário
create or replace function public.eh_servidor()
returns boolean language sql stable set search_path = public as $$
  select coalesce(current_setting('role', true), 'none') not in ('anon','authenticated');
$$;

create or replace function public.exigir_equipe_ou_servidor(p_barbearia uuid, p_papeis text[])
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.eh_servidor() then perform public.exigir_papel(p_barbearia, p_papeis); end if;
end $$;

create or replace function public.sinal_devido(p_agendamento uuid)
returns numeric language plpgsql stable security definer set search_path = public as $$
declare a public.agendamentos; p public.politicas; v_fuso text; k record; v_local timestamp; v_sim boolean;
begin
  select * into a from public.agendamentos where id = p_agendamento;
  select * into p from public.politicas where barbearia_id = a.barbearia_id;
  if p.id is null or a.cliente_id = any (p.isentos) then return 0; end if;
  select total_atendimentos, lista_negra into k from public.clientes where id = a.cliente_id;
  select fuso into v_fuso from public.barbearias where id = a.barbearia_id;
  v_local := a.inicio at time zone v_fuso;
  v_sim := case p.exigir_sinal_quando
    when 'sempre' then true
    when 'novo' then coalesce(k.total_atendimentos, 0) = 0
    when 'lista_negra' then coalesce(k.lista_negra, false)
    when 'pico' then exists (select 1 from jsonb_array_elements(p.picos) x
         where (x->>'dia')::int = extract(dow from v_local)
           and v_local::time >= (x->>'inicio')::time and v_local::time < (x->>'fim')::time)
    else false end;
  if not v_sim then return 0; end if;
  return least(coalesce(p.sinal_valor, round(a.valor_previsto * p.sinal_pct / 100, 2)), a.valor_previsto);
end $$;

-- ===== cobranças =====
-- p_ref: agendamento (sinal, taxa_falta), comanda (comanda, gorjeta), assinatura, pacote ou vale.
-- Repetida devolve a mesma cobrança. O valor vem do banco, menos em gorjeta.
create or replace function public.criar_cobranca(
  p_barbearia uuid, p_tipo text, p_ref uuid, p_valor numeric default null,
  p_cliente uuid default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_valor numeric(12,2); v_cli uuid := p_cliente; v_id uuid; v_ag uuid; v_com uuid; v_ass uuid;
  v_pac uuid; v_vale uuid; v_barb uuid; v_expira timestamptz; a public.agendamentos; c public.comandas;
begin
  perform public.exigir_equipe_ou_servidor(p_barbearia, array['dono','gerente','recepcao']);
  perform pg_advisory_xact_lock(hashtextextended(coalesce(p_ref, p_barbearia)::text, 21));
  if p_id is not null and exists (select 1 from public.cobrancas where id = p_id and barbearia_id = p_barbearia) then
    return p_id;
  end if;
  if v_cli is not null and not exists
     (select 1 from public.clientes where id = v_cli and barbearia_id = p_barbearia) then
    raise exception 'Cliente não encontrado';
  end if;

  if p_tipo in ('sinal','taxa_falta') then
    select * into a from public.agendamentos where id = p_ref and barbearia_id = p_barbearia for update;
    if a.id is null then raise exception 'Agendamento não encontrado'; end if;
    v_ag := a.id; v_cli := a.cliente_id;
    select id into v_id from public.cobrancas where agendamento_id = a.id and tipo = p_tipo
      and status in ('pendente','pago');
    if v_id is not null then return v_id; end if;
    if p_tipo = 'sinal' then
      if a.status not in ('agendado','confirmado') then raise exception 'Este horário não aceita sinal'; end if;
      v_valor := public.sinal_devido(a.id);
      if v_valor <= 0 then raise exception 'Este horário não precisa de sinal'; end if;
      v_expira := now() + interval '15 minutes';
      update public.agendamentos set sinal_expira_em = v_expira where id = a.id;
    else
      if a.status <> 'faltou' then raise exception 'A taxa de falta só vale para horário marcado como falta'; end if;
      -- o sinal pago já conta como parte da taxa
      select coalesce((select taxa_falta from public.politicas where barbearia_id = p_barbearia), 0)
             - coalesce((select sum(valor) from public.cobrancas
                         where agendamento_id = a.id and tipo = 'sinal' and status = 'pago'), 0)
        into v_valor;
      if v_valor <= 0 then raise exception 'Não há taxa de falta a cobrar'; end if;
    end if;
  elsif p_tipo in ('comanda','gorjeta') then
    select * into c from public.comandas where id = p_ref and barbearia_id = p_barbearia for update;
    if c.id is null then raise exception 'Comanda não encontrada'; end if;
    v_com := c.id; v_cli := c.cliente_id;
    select id into v_id from public.cobrancas where comanda_id = c.id and tipo = p_tipo and status = 'pendente';
    if v_id is not null then return v_id; end if;
    if p_tipo = 'comanda' then
      if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
      v_valor := c.total - coalesce((select sum(valor) from public.cobrancas
        where agendamento_id = c.agendamento_id and tipo = 'sinal' and status = 'pago' and destino is null), 0);
      v_valor := coalesce(p_valor, v_valor);
      if v_valor <= 0 or v_valor > c.total then raise exception 'Valor inválido'; end if;
    else
      v_barb := c.barbeiro_id;
      if v_barb is null then raise exception 'Comanda sem barbeiro: não dá para cobrar gorjeta'; end if;
      v_valor := p_valor;
    end if;
  elsif p_tipo = 'assinatura' then
    select s.id, s.cliente_id, p.preco into v_ass, v_cli, v_valor
    from public.assinaturas_clube s join public.planos_clube p on p.id = s.plano_id
    where s.id = p_ref and s.barbearia_id = p_barbearia and s.status <> 'cancelada';
    if v_ass is null then raise exception 'Assinatura não encontrada'; end if;
    select id into v_id from public.cobrancas where assinatura_id = v_ass and status = 'pendente';
    if v_id is not null then return v_id; end if;
  elsif p_tipo = 'pacote' then
    select id, preco into v_pac, v_valor from public.pacotes where id = p_ref and barbearia_id = p_barbearia and ativo;
    if v_pac is null then raise exception 'Pacote não encontrado ou inativo'; end if;
    if v_cli is null then raise exception 'Informe o cliente do pacote'; end if;
    select id into v_id from public.cobrancas where pacote_id = v_pac and cliente_id = v_cli and status = 'pendente';
    if v_id is not null then return v_id; end if;
  elsif p_tipo = 'vale_presente' then
    select id, valor into v_vale, v_valor from public.vales_presente
    where id = p_ref and barbearia_id = p_barbearia and status = 'pendente';
    if v_vale is null then raise exception 'Vale-presente não encontrado'; end if;
    select id into v_id from public.cobrancas where vale_id = v_vale and status = 'pendente';
    if v_id is not null then return v_id; end if;
  else
    raise exception 'Tipo de cobrança inválido';
  end if;
  if v_valor is null or v_valor <= 0 or v_valor <> round(v_valor, 2) then raise exception 'Valor inválido'; end if;

  insert into public.cobrancas (id, barbearia_id, tipo, valor, cliente_id, agendamento_id, comanda_id,
                                assinatura_id, pacote_id, vale_id, barbeiro_id, expira_em)
  values (coalesce(p_id, gen_random_uuid()), p_barbearia, p_tipo, v_valor, v_cli, v_ag, v_com,
          v_ass, v_pac, v_vale, v_barb, v_expira)
  returning id into v_id;
  return v_id;
end $$;

-- o servidor grava o que o provedor devolveu (só service_role)
create or replace function public.registrar_cobranca_provedor(
  p_cobranca uuid, p_provedor text, p_provedor_id text, p_pix text default null, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
declare c public.cobrancas;
begin
  select * into c from public.cobrancas where id = p_cobranca for update;
  if c.id is null then raise exception 'Cobrança não encontrada'; end if;
  if btrim(coalesce(p_provedor, '')) = '' or btrim(coalesce(p_provedor_id, '')) = '' then
    raise exception 'Informe o provedor e o identificador';
  end if;
  if c.provedor_id is not null and (c.provedor, c.provedor_id) is distinct from (p_provedor, p_provedor_id) then
    raise exception 'Esta cobrança já está registrada no provedor';
  end if;
  update public.cobrancas set provedor = p_provedor, provedor_id = p_provedor_id,
    pix_copia_cola = coalesce(p_pix, pix_copia_cola), link = coalesce(p_link, link)
  where id = c.id;
end $$;

-- aviso do provedor (só service_role). Repetido não faz nada.
create or replace function public.confirmar_pagamento(p_cobranca uuid, p_valor numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.cobrancas; a public.agendamentos; k public.comandas; v_fuso text; v_hoje date;
  v_base date; v_res jsonb; v_status text := 'pago'; v_avisos jsonb := '[]'; v_sinal numeric;
begin
  select * into c from public.cobrancas where id = p_cobranca;
  if c.id is null then raise exception 'Cobrança não encontrada'; end if;
  -- mesma ordem de trava das demais: agendamento, comanda, cobrança
  if c.agendamento_id is not null then
    select * into a from public.agendamentos where id = c.agendamento_id for update;
  end if;
  if c.comanda_id is not null then
    perform 1 from public.agendamentos g join public.comandas x on x.agendamento_id = g.id
    where x.id = c.comanda_id for update of g;
    select * into k from public.comandas where id = c.comanda_id for update;
  end if;
  select * into c from public.cobrancas where id = p_cobranca for update;
  if c.pago_em is not null then
    return jsonb_build_object('cobranca_id', c.id, 'status', c.status, 'repetido', true);
  end if;
  if p_valor is null or p_valor <> c.valor then raise exception 'Valor pago diferente do valor da cobrança'; end if;

  select fuso into v_fuso from public.barbearias where id = c.barbearia_id;
  v_hoje := (now() at time zone v_fuso)::date;
  update public.cobrancas set status = 'pago', pago_em = now() where id = c.id;
  -- cobrança cancelada que foi paga mesmo assim: nada é liberado, o dinheiro volta
  if c.status = 'cancelado' and c.tipo <> 'sinal' then
    update public.cobrancas set status = 'estorno_pendente' where id = c.id;
    return jsonb_build_object('cobranca_id', c.id, 'status', 'estorno_pendente', 'repetido', false,
      'avisos', jsonb_build_array('Cobrança cancelada: devolver o pagamento'));
  end if;

  if c.tipo = 'sinal' then
    if a.status in ('cancelado','faltou') then
      v_status := 'estorno_pendente';
      update public.cobrancas set status = v_status where id = c.id;
      v_avisos := v_avisos || jsonb_build_array('O horário já tinha sido liberado: devolver o sinal');
    else
      update public.agendamentos set sinal_pago = sinal_pago + c.valor, sinal_expira_em = null,
        status = case when status = 'agendado' then 'confirmado' else status end
      where id = a.id;
    end if;
  elsif c.tipo = 'assinatura' then
    select greatest(coalesce(s.valido_ate, v_hoje), v_hoje) into v_base
    from public.assinaturas_clube s where s.id = c.assinatura_id for update;
    update public.assinaturas_clube s set
      status = case when s.status in ('cancelada','pausada') then s.status else 'ativa' end,
      falhas = 0,
      valido_ate = (v_base + case when p.periodicidade = 'semanal' then interval '7 days' else interval '1 month' end)::date,
      proxima_cobranca = (v_base + case when p.periodicidade = 'semanal' then interval '7 days' else interval '1 month' end)::date
    from public.planos_clube p where s.id = c.assinatura_id and p.id = s.plano_id;
  elsif c.tipo = 'pacote' then
    insert into public.pacotes_cliente (barbearia_id, pacote_id, cliente_id, servicos, valor_unit, saldo, expira_em)
    select c.barbearia_id, p.id, c.cliente_id, p.servicos, round(c.valor / p.qtd, 2), p.qtd, v_hoje + p.validade_dias
    from public.pacotes p where p.id = c.pacote_id;
  elsif c.tipo = 'vale_presente' then
    update public.vales_presente set status = 'ativo', saldo = valor, expira_em = v_hoje + validade_dias
    where id = c.vale_id and status = 'pendente';
  elsif c.tipo = 'gorjeta' then
    insert into public.comissoes (barbearia_id, barbeiro_id, tipo, comanda_id, cobranca_id, descricao, valor)
    values (c.barbearia_id, c.barbeiro_id, 'gorjeta', c.comanda_id, c.id, 'Gorjeta', c.valor);
  elsif c.tipo = 'comanda' and k.status <> 'aberta' then
    -- já fechada com outro pagamento, ou cancelada: cobrou a mais
    v_status := 'estorno_pendente';
    update public.cobrancas set status = v_status where id = c.id;
    v_avisos := v_avisos || jsonb_build_array('A comanda não estava aberta: devolver o pagamento');
  elsif c.tipo = 'comanda' then
    -- "a comanda fecha sozinha quando o pagamento cai": só se o valor cobre o que falta
    select coalesce(sum(valor), 0) into v_sinal from public.cobrancas
    where agendamento_id = k.agendamento_id and tipo = 'sinal' and status = 'pago' and destino is null;
    if c.valor = k.total - least(v_sinal, k.total)
       and exists (select 1 from public.comanda_itens where comanda_id = k.id) then
      v_res := public.comanda_fechar_interna(k.id,
        jsonb_build_array(jsonb_build_object('forma', 'pix', 'valor', c.valor, 'cobranca_id', c.id)));
      v_avisos := v_avisos || (v_res->'avisos');
    else
      v_avisos := v_avisos || jsonb_build_array('Pagamento recebido; feche a comanda no balcão');
    end if;
  end if;
  return jsonb_build_object('cobranca_id', c.id, 'status', v_status, 'repetido', false, 'avisos', v_avisos);
end $$;

-- 3 tentativas falhas suspendem o benefício
create or replace function public.registrar_falha_cobranca(p_cobranca uuid)
returns text language plpgsql security definer set search_path = public as $$
declare c public.cobrancas; v_status text; v_falhas int;
begin
  select * into c from public.cobrancas where id = p_cobranca for update;
  if c.id is null or c.tipo <> 'assinatura' then raise exception 'Cobrança de assinatura não encontrada'; end if;
  if c.pago_em is not null then raise exception 'Esta cobrança já foi paga'; end if;
  select status, falhas into v_status, v_falhas from public.assinaturas_clube where id = c.assinatura_id for update;
  -- aviso repetido no mesmo dia conta uma vez
  if c.falhou_em is not null and c.falhou_em > now() - interval '20 hours' then return v_status; end if;
  update public.cobrancas set falhou_em = now() where id = c.id;
  update public.assinaturas_clube set falhas = falhas + 1,
    status = case when status in ('cancelada','pausada','pendente') then status
                  when falhas + 1 >= 3 then 'suspensa' else 'atrasada' end
  where id = c.assinatura_id returning status into v_status;
  return v_status;
end $$;

-- rotina (service_role): quem não pagou o sinal em 15 minutos perde a vaga
create or replace function public.liberar_sinais_vencidos(p_agora timestamptz default now())
returns setof uuid language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id from public.agendamentos
           where sinal_expira_em < p_agora and sinal_pago = 0 and status = 'agendado' and comanda_id is null
           order by id for update skip locked loop
    update public.agendamentos set status = 'cancelado', sinal_expira_em = null,
      motivo_cancelamento = 'Sinal não pago', cancelado_em = now() where id = r.id;
    update public.cobrancas set status = 'expirado' where agendamento_id = r.id and tipo = 'sinal' and status = 'pendente';
    return next r.id;
  end loop;
end $$;

-- horário cancelado ou falta: o sinal fica como taxa, volta ou vira crédito. Repetida devolve igual.
create or replace function public.resolver_sinal(p_agendamento uuid, p_devolver boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; c public.cobrancas; p public.politicas; v_destino text; v_vale uuid;
begin
  select * into a from public.agendamentos where id = p_agendamento;
  if a.id is null then raise exception 'Agendamento não encontrado'; end if;
  perform public.exigir_equipe_ou_servidor(a.barbearia_id,
    case when p_devolver then array['dono','gerente'] else array['dono','gerente','recepcao'] end);
  select * into a from public.agendamentos where id = p_agendamento for update;
  if a.status not in ('cancelado','faltou') then raise exception 'O horário não foi cancelado nem marcado como falta'; end if;
  select * into c from public.cobrancas where agendamento_id = a.id and tipo = 'sinal' and pago_em is not null for update;
  if c.id is null then return jsonb_build_object('destino', null, 'valor', 0); end if;
  if c.destino is not null then return jsonb_build_object('destino', c.destino, 'valor', c.valor); end if;
  select * into p from public.politicas where barbearia_id = a.barbearia_id;
  if p_devolver then v_destino := 'devolver';
  elsif a.status = 'faltou' or a.cancelado_em > a.inicio - make_interval(hours => coalesce(p.antecedencia_cancelamento_h, 12)) then
    v_destino := 'taxa';
  else v_destino := coalesce(p.sinal_no_prazo, 'devolver');
  end if;
  if v_destino = 'credito' then
    insert into public.vales_presente (barbearia_id, codigo, valor, saldo, presenteado, expira_em, status)
    values (a.barbearia_id, upper(encode(extensions.gen_random_bytes(5), 'hex')), c.valor, c.valor,
            (select nome from public.clientes where id = a.cliente_id),
            public.hoje_na_barbearia(a.barbearia_id) + 180, 'ativo')
    returning id into v_vale;
  end if;
  update public.cobrancas set destino = v_destino, destinado_em = now(), vale_id = v_vale,
    status = case when v_destino = 'devolver' then 'estorno_pendente' else status end
  where id = c.id;
  return jsonb_build_object('destino', v_destino, 'valor', c.valor, 'vale_id', v_vale);
end $$;

-- ===== clube, vale e benefícios =====
create or replace function public.criar_assinatura(p_cliente uuid, p_plano uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_id uuid;
begin
  select barbearia_id into v_barbearia from public.planos_clube where id = p_plano and ativo;
  if v_barbearia is null then raise exception 'Plano não encontrado ou inativo'; end if;
  perform public.exigir_equipe_ou_servidor(v_barbearia, array['dono','gerente','recepcao']);
  if not exists (select 1 from public.clientes where id = p_cliente and barbearia_id = v_barbearia) then
    raise exception 'Cliente não encontrado';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_cliente::text, 22));
  select id into v_id from public.assinaturas_clube
  where cliente_id = p_cliente and plano_id = p_plano and status <> 'cancelada';
  if v_id is not null then return v_id; end if;
  insert into public.assinaturas_clube (barbearia_id, cliente_id, plano_id)
  values (v_barbearia, p_cliente, p_plano) returning id into v_id;
  return v_id;
end $$;

-- pausar, reativar ou cancelar
create or replace function public.alterar_assinatura(p_assinatura uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare s public.assinaturas_clube;
begin
  select * into s from public.assinaturas_clube where id = p_assinatura;
  if s.id is null then raise exception 'Assinatura não encontrada'; end if;
  perform public.exigir_papel(s.barbearia_id, array['dono','gerente']);
  select * into s from public.assinaturas_clube where id = p_assinatura for update;
  if p_status is null or p_status not in ('pausada','ativa','cancelada') then raise exception 'Situação inválida'; end if;
  if s.status = p_status then return; end if;
  if s.status = 'cancelada' then raise exception 'Esta assinatura foi cancelada'; end if;
  if p_status = 'ativa' and s.status <> 'pausada' then raise exception 'Só dá para reativar assinatura pausada'; end if;
  update public.assinaturas_clube set status = p_status where id = s.id;
  if p_status = 'cancelada' then
    update public.cobrancas set status = 'cancelado' where assinatura_id = s.id and status = 'pendente';
  end if;
end $$;

-- cria o vale pendente e a cobrança; o código só vale depois do pagamento
create or replace function public.criar_vale_presente(
  p_barbearia uuid, p_valor numeric, p_comprador text default null, p_presenteado text default null,
  p_validade_dias int default 180, p_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v public.vales_presente; v_cob uuid;
begin
  perform public.exigir_equipe_ou_servidor(p_barbearia, array['dono','gerente','recepcao']);
  if p_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_id::text, 23));
    select * into v from public.vales_presente where id = p_id and barbearia_id = p_barbearia;
  end if;
  if v.id is null then
    if p_valor is null or p_valor <= 0 or p_valor <> round(p_valor, 2) then raise exception 'Valor inválido'; end if;
    if p_validade_dias is null or p_validade_dias < 1 then raise exception 'Validade inválida'; end if;
    insert into public.vales_presente (id, barbearia_id, codigo, valor, comprador, presenteado, validade_dias)
    values (coalesce(p_id, gen_random_uuid()), p_barbearia, upper(encode(extensions.gen_random_bytes(5), 'hex')),
            p_valor, p_comprador, p_presenteado, p_validade_dias)
    returning * into v;
    v_cob := public.criar_cobranca(p_barbearia, 'vale_presente', v.id);
  else
    select id into v_cob from public.cobrancas where vale_id = v.id and tipo = 'vale_presente' limit 1;
  end if;
  return jsonb_build_object('vale_id', v.id, 'cobranca_id', v_cob, 'codigo', v.codigo);
end $$;

-- para a agenda, a atendente e a comanda saberem o que o cliente já tem
create or replace function public.beneficios_do_cliente(p_cliente uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_barbearia uuid; v_hoje date;
begin
  select barbearia_id into v_barbearia from public.clientes where id = p_cliente;
  if v_barbearia is null then raise exception 'Cliente não encontrado'; end if;
  perform public.exigir_equipe_ou_servidor(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  v_hoje := public.hoje_na_barbearia(v_barbearia);
  return jsonb_build_object(
    'assinaturas', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'plano', p.nome, 'status', s.status,
        'valido_ate', s.valido_ate, 'servicos', p.beneficios->'servicos') order by s.criado_em), '[]')
      from public.assinaturas_clube s join public.planos_clube p on p.id = s.plano_id
      where s.cliente_id = p_cliente and s.status in ('ativa','atrasada') and v_hoje <= s.valido_ate + 7),
    'pacotes', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'nome', p.nome, 'saldo', k.saldo,
        'expira_em', k.expira_em, 'servicos', k.servicos) order by k.expira_em), '[]')
      from public.pacotes_cliente k join public.pacotes p on p.id = k.pacote_id
      where k.cliente_id = p_cliente and k.saldo > 0 and k.expira_em >= v_hoje));
end $$;

-- repasse "pote": divide o percentual da receita do plano no mês pelos atendimentos de assinante
create or replace function public.apurar_pote_clube(p_barbearia uuid, p_mes date)
returns int language plpgsql security definer set search_path = public as $$
declare v_fuso text; v_ini date := date_trunc('month', p_mes)::date; v_fim date; r record; v_n int := 0; v_valor numeric(12,2);
begin
  perform public.exigir_equipe_ou_servidor(p_barbearia, array['dono','gerente']);
  if p_mes is null then raise exception 'Informe o mês'; end if;
  v_fim := (v_ini + interval '1 month')::date;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  if public.hoje_na_barbearia(p_barbearia) < v_fim then raise exception 'O mês ainda não terminou'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_barbearia::text, 24));
  for r in
    with at as (
      select s.plano_id, u.comanda_id, u.barbeiro_id, min(u.id::text)::uuid as uso_id
      from public.assinatura_usos u join public.assinaturas_clube s on s.id = u.assinatura_id
      where u.barbearia_id = p_barbearia and u.estornado_em is null and u.barbeiro_id is not null
        and u.data_uso >= v_ini and u.data_uso < v_fim
      group by s.plano_id, u.comanda_id, u.barbeiro_id
    )
    select at.*, p.repasse_barbeiro, p.nome, count(*) over (partition by at.plano_id) as total
    from at join public.planos_clube p on p.id = at.plano_id
    where p.repasse_barbeiro->>'modelo' = 'pote'
  loop
    continue when exists (select 1 from public.comissoes k where k.tipo = 'clube' and k.estornado_em is null
                            and k.comanda_id = r.comanda_id and k.barbeiro_id = r.barbeiro_id);
    select round(coalesce(sum(c.valor), 0) * coalesce((r.repasse_barbeiro->>'pct')::numeric, 0) / 100 / r.total, 2)
      into v_valor
    from public.cobrancas c join public.assinaturas_clube s on s.id = c.assinatura_id
    where c.barbearia_id = p_barbearia and c.tipo = 'assinatura' and c.status = 'pago' and s.plano_id = r.plano_id
      and c.pago_em >= v_ini::timestamp at time zone v_fuso and c.pago_em < v_fim::timestamp at time zone v_fuso;
    insert into public.comissoes (barbearia_id, barbeiro_id, tipo, comanda_id, assinatura_uso_id, descricao, valor, competencia)
    values (p_barbearia, r.barbeiro_id, 'clube', r.comanda_id, r.uso_id, 'Pote do clube: ' || r.nome, v_valor,
            (v_fim::timestamp at time zone v_fuso) - interval '1 second');
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- ===== comanda (funções substituídas) =====

-- igual à 0005; o desconto, o estoque e a comissão não mudam aqui
create or replace function public.adicionar_item(
  p_comanda uuid, p_tipo text, p_ref uuid, p_qtd int default 1, p_barbeiro uuid default null,
  p_desconto numeric default 0, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare c public.comandas; v_barbeiro uuid; v_nome text; v_preco numeric(12,2); v_id uuid; v_desc numeric(12,2);
begin
  c := public.pegar_comanda(p_comanda);
  if p_id is not null and exists (select 1 from public.comanda_itens where id = p_id and comanda_id = c.id) then
    return p_id;
  end if;
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  if p_qtd is null or p_qtd < 1 then raise exception 'Quantidade inválida'; end if;
  v_barbeiro := coalesce(p_barbeiro, c.barbeiro_id);
  if v_barbeiro is not null and not exists
     (select 1 from public.barbeiros where id = v_barbeiro and barbearia_id = c.barbearia_id and ativo) then
    raise exception 'Barbeiro não encontrado ou inativo';
  end if;

  if p_tipo = 'servico' then
    if v_barbeiro is null then raise exception 'Escolha o barbeiro do serviço'; end if;
    select s.nome, coalesce(sb.preco, s.preco) into v_nome, v_preco
    from public.servicos s
    left join public.servico_barbeiro sb on sb.servico_id = s.id and sb.barbeiro_id = v_barbeiro
    where s.id = p_ref and s.barbearia_id = c.barbearia_id and s.ativo;
  elsif p_tipo in ('produto','bebida') then
    select nome, preco into v_nome, v_preco from public.produtos
    where id = p_ref and barbearia_id = c.barbearia_id and ativo and (categoria = 'bebida') = (p_tipo = 'bebida');
  else
    raise exception 'Tipo de item inválido';
  end if;
  if v_nome is null then raise exception 'Item não encontrado ou inativo'; end if;

  v_desc := coalesce(p_desconto, 0);
  if v_desc < 0 or v_desc > v_preco * p_qtd then raise exception 'Desconto inválido'; end if;

  insert into public.comanda_itens (id, barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome,
                                    barbeiro_id, qtd, preco_unit, desconto, total)
  values (coalesce(p_id, gen_random_uuid()), c.barbearia_id, c.unidade_id, c.id, p_tipo, p_ref, v_nome,
          v_barbeiro, p_qtd, v_preco, v_desc, v_preco * p_qtd - v_desc)
  returning id into v_id;
  perform public.recalcular_comanda(c.id);
  if v_desc > 0 then perform public.conferir_desconto(c.id); end if;
  return v_id;
end $$;

-- corpo do fechamento, sem conferir acesso: quem chama já travou a comanda
create or replace function public.comanda_fechar_interna(p_comanda_id uuid, p_pagamentos jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c public.comandas; p jsonb; r record; i record; v_soma numeric(12,2) := 0; v_valor numeric; v_forma text;
  v_caixa uuid; v_estoque int; v_avisos jsonb := '[]'; v_liquido numeric(12,2); v_servico boolean;
  v_anterior timestamptz; v_primeira timestamptz; v_fuso text; v_ref timestamp; v_hoje date;
  v_sinal public.cobrancas; v_sinal_valor numeric(12,2) := 0; v_cob public.cobrancas;
  v_cobertos uuid[] := '{}'; v_cob_itens jsonb := '{}'; v_pags jsonb := '[]';
  s public.assinaturas_clube; pl public.planos_clube; pc public.pacotes_cliente; v public.vales_presente;
  v_id uuid; v_acum numeric; v_un int; v_itens uuid[]; v_servicos uuid[]; v_limite int; v_usados int;
  v_repasse_pago uuid[]; v_vr numeric; v_base_cfg text; v_cortesia text; v_taxa_total numeric(12,2);
  v_gorjeta_barb uuid;
begin
  select * into c from public.comandas where id = p_comanda_id;
  select fuso into v_fuso from public.barbearias where id = c.barbearia_id;
  v_hoje := (now() at time zone v_fuso)::date;
  v_ref := coalesce((select inicio from public.agendamentos where id = c.agendamento_id), now()) at time zone v_fuso;
  v_liquido := c.subtotal - c.desconto;

  -- sinal pago abate na comanda
  if c.agendamento_id is not null then
    select * into v_sinal from public.cobrancas where agendamento_id = c.agendamento_id and tipo = 'sinal'
      and status = 'pago' and destino is null for update;
    if v_sinal.id is not null then
      v_sinal_valor := least(v_sinal.valor, c.total);
      if v_sinal.valor > c.total then
        v_avisos := v_avisos || jsonb_build_array(format('O sinal (R$ %s) é maior que o total: devolver a diferença', v_sinal.valor));
      end if;
    end if;
  end if;

  -- formato e soma primeiro
  for p in select * from jsonb_array_elements(p_pagamentos) loop
    v_forma := p->>'forma';
    v_valor := case when jsonb_typeof(p->'valor') = 'number' then (p->>'valor')::numeric end;
    if v_forma is null or v_forma not in ('dinheiro','pix','credito','debito','cashback','assinatura','pacote','vale_presente') then
      raise exception 'Forma de pagamento inválida ou ainda não disponível: %', coalesce(v_forma, '(vazia)');
    end if;
    if v_valor is null or v_valor <= 0 or v_valor <> round(v_valor, 2) then
      raise exception 'Valor de pagamento inválido';
    end if;
    v_soma := v_soma + v_valor;
  end loop;
  if v_soma <> c.total - v_sinal_valor then
    raise exception 'A soma dos pagamentos (%) é diferente do total (%)', v_soma, c.total - v_sinal_valor;
  end if;

  -- assinatura, pacote, vale e cobrança online; ordem fixa para duas vendas não se travarem
  for p in select x from jsonb_array_elements(p_pagamentos) x
           order by x->>'forma', coalesce(x->>'ref', upper(x->>'codigo')), x::text loop
    v_forma := p->>'forma';
    v_valor := (p->>'valor')::numeric;
    v_id := null; v_un := null;

    if v_forma in ('assinatura','pacote') then
      if coalesce(p->>'ref', '') !~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then
        raise exception 'Informe qual % está sendo usado', case v_forma when 'pacote' then 'pacote' else 'plano' end;
      end if;
      v_id := (p->>'ref')::uuid;
      if exists (select 1 from jsonb_array_elements(v_pags) y where y->>'ref_id' = v_id::text) then
        raise exception 'O mesmo pacote ou plano apareceu duas vezes';
      end if;
      if v_forma = 'assinatura' then
        select * into s from public.assinaturas_clube where id = v_id and barbearia_id = c.barbearia_id for update;
        if s.id is null or s.cliente_id is distinct from c.cliente_id then
          raise exception 'Assinatura não encontrada para este cliente';
        end if;
        if s.status not in ('ativa','atrasada') or s.valido_ate is null or v_hoje > s.valido_ate + 7 then
          raise exception 'Assinatura sem benefício: situação % ou pagamento vencido', s.status;
        end if;
        select * into pl from public.planos_clube where id = s.plano_id;
        if (pl.beneficios ? 'dias' and not (pl.beneficios->'dias') @> to_jsonb(extract(dow from v_ref)::int))
           or v_ref::time < coalesce((pl.beneficios->>'inicio')::time, '00:00')
           or v_ref::time > coalesce((pl.beneficios->>'fim')::time, '23:59:59.999') then
          raise exception 'O plano não vale neste dia ou horário';
        end if;
        select coalesce(array_agg(x::uuid), '{}') into v_servicos from jsonb_array_elements_text(pl.beneficios->'servicos') x;
        v_limite := (pl.beneficios->>'limite')::int;
        if v_limite is not null then
          select coalesce(sum(qtd), 0) into v_usados from public.assinatura_usos
          where assinatura_id = s.id and estornado_em is null
            and date_trunc(case when pl.beneficios->>'periodo' = 'semana' then 'week' else 'month' end, data_uso::timestamp)
              = date_trunc(case when pl.beneficios->>'periodo' = 'semana' then 'week' else 'month' end, v_ref);
          v_limite := v_limite - v_usados;
        end if;
      else
        select * into pc from public.pacotes_cliente where id = v_id and barbearia_id = c.barbearia_id for update;
        if pc.id is null or pc.cliente_id is distinct from c.cliente_id then
          raise exception 'Pacote não encontrado para este cliente';
        end if;
        if pc.expira_em < v_hoje then raise exception 'Este pacote venceu'; end if;
        v_servicos := pc.servicos;
        v_limite := pc.saldo;
      end if;

      -- itens cobertos, na ordem em que foram lançados (ou os indicados em "itens"), até fechar o valor
      v_acum := 0; v_un := 0; v_itens := '{}';
      for i in select * from public.comanda_itens x where x.comanda_id = c.id and x.tipo = 'servico'
                 and x.ref_id = any (v_servicos) and not (x.id = any (v_cobertos))
                 and (not (p ? 'itens') or (p->'itens') ? x.id::text)
               order by x.criado_em, x.id loop
        exit when round(v_acum, 2) >= v_valor;
        v_acum := v_acum + case when c.subtotal > 0 then i.total * v_liquido / c.subtotal else 0 end;
        v_un := v_un + i.qtd;
        v_itens := v_itens || i.id;
      end loop;
      if round(v_acum, 2) <> v_valor then
        raise exception 'O valor não corresponde aos serviços cobertos pelo %', case v_forma when 'pacote' then 'pacote' else 'plano' end;
      end if;
      if v_limite is not null and v_un > v_limite then
        raise exception '%', case v_forma when 'pacote' then 'Saldo do pacote insuficiente' else 'Limite do plano atingido' end;
      end if;
      v_cobertos := v_cobertos || v_itens;

      if v_forma = 'pacote' then
        update public.pacotes_cliente set saldo = saldo - v_un where id = pc.id and saldo >= v_un;
        if not found then raise exception 'Saldo do pacote insuficiente'; end if;
        select v_cob_itens || coalesce(jsonb_object_agg(x::text, jsonb_build_object('t', 'pacote', 'unit', pc.valor_unit)), '{}')
          into v_cob_itens from unnest(v_itens) x;
      else
        insert into public.assinatura_usos (barbearia_id, assinatura_id, agendamento_id, comanda_id,
                                            comanda_item_id, barbeiro_id, qtd, data_uso)
        select c.barbearia_id, s.id, c.agendamento_id, c.id, x.id, x.barbeiro_id, x.qtd, v_ref::date
        from public.comanda_itens x where x.id = any (v_itens);
        update public.assinaturas_clube set usos_no_ciclo = coalesce(v_usados, 0) + v_un where id = s.id;
        -- repasse fixo: uma vez por barbeiro no atendimento
        v_vr := case when pl.repasse_barbeiro->>'modelo' = 'fixo'
                     then coalesce((pl.repasse_barbeiro->>'valor')::numeric, 0) else 0 end;
        v_repasse_pago := '{}';
        for i in select * from public.comanda_itens x where x.id = any (v_itens) order by x.criado_em, x.id loop
          v_cob_itens := v_cob_itens || jsonb_build_object(i.id::text, jsonb_build_object('t', 'assinatura',
            'valor', case when i.barbeiro_id = any (v_repasse_pago) then 0 else v_vr end));
          v_repasse_pago := v_repasse_pago || i.barbeiro_id;
        end loop;
      end if;

    elsif v_forma = 'vale_presente' then
      select * into v from public.vales_presente
      where barbearia_id = c.barbearia_id and (codigo = upper(btrim(p->>'codigo')) or id::text = p->>'ref')
      for update;
      if v.id is null or v.status <> 'ativo' then raise exception 'Vale-presente não encontrado ou não pago'; end if;
      if v.expira_em < v_hoje then raise exception 'Este vale-presente venceu'; end if;
      update public.vales_presente set saldo = saldo - v_valor where id = v.id and saldo >= v_valor;
      if not found then raise exception 'Saldo do vale-presente insuficiente'; end if;
      v_id := v.id;

    elsif p ? 'cobranca_id' then
      select * into v_cob from public.cobrancas where id::text = p->>'cobranca_id' and barbearia_id = c.barbearia_id;
      if v_cob.id is null or v_cob.tipo <> 'comanda' or v_cob.comanda_id <> c.id or v_cob.status <> 'pago'
         or v_cob.valor <> v_valor then
        raise exception 'Cobrança não encontrada, não paga ou com valor diferente';
      end if;
    end if;

    v_pags := v_pags || jsonb_build_array(jsonb_build_object('forma', v_forma, 'valor', v_valor,
      'ref_id', v_id, 'unidades', v_un,
      'cobranca_id', case when v_forma in ('dinheiro','pix','credito','debito') then p->>'cobranca_id' end));
  end loop;

  select id into v_caixa from public.caixas where unidade_id = c.unidade_id and fechado_em is null for share;
  if v_caixa is null then v_avisos := v_avisos || jsonb_build_array('Não há caixa aberto: esta venda não entra em nenhum caixa'); end if;

  if v_sinal_valor > 0 then
    v_pags := v_pags || jsonb_build_array(jsonb_build_object('forma', 'pix', 'valor', v_sinal_valor,
      'ref_id', null, 'unidades', null, 'cobranca_id', v_sinal.id));
  end if;
  insert into public.pagamentos (barbearia_id, unidade_id, comanda_id, forma, valor, taxa, ref_id, unidades, cobranca_id)
  select c.barbearia_id, c.unidade_id, c.id, x->>'forma', (x->>'valor')::numeric,
         case when x->>'forma' in ('pix','credito','debito')
              then round((x->>'valor')::numeric * public.config_numero(c.barbearia_id, 'taxa_' || (x->>'forma') || '_pct', 0) / 100, 2)
              else 0 end,
         (x->>'ref_id')::uuid, (x->>'unidades')::int, (x->>'cobranca_id')::uuid
  from jsonb_array_elements(v_pags) x;
  select coalesce(sum(taxa), 0) into v_taxa_total from public.pagamentos where comanda_id = c.id;

  -- comissão: percentual do momento, sobre a base escolhida pelo dono
  v_base_cfg := public.config_texto(c.barbearia_id, 'comissao_base', 'liquido');
  v_cortesia := public.config_texto(c.barbearia_id, 'comissao_cortesia', 'cheio');
  update public.comanda_itens t set
    comissao_pct = case when k.modelo = 'aluguel' or k.cob->>'t' = 'assinatura' then null else k.pct end,
    comissao_valor = case
      when k.modelo = 'aluguel' then 0
      when k.cob->>'t' = 'assinatura' then (k.cob->>'valor')::numeric
      else round(case
             when k.promocao_id is not null and k.total = 0 and v_cortesia <> 'zero' then k.qtd * k.preco_unit
             when v_base_cfg = 'cheio' then k.qtd * k.preco_unit
             else (case
                     when k.cob->>'t' = 'pacote' then k.qtd * (k.cob->>'unit')::numeric
                     when c.subtotal > 0 then k.total * v_liquido / c.subtotal
                     else 0 end)
                  * (case when v_base_cfg = 'liquido_taxa' and c.total > 0 then 1 - v_taxa_total / c.total else 1 end)
           end * k.pct / 100, 2) end
  from (
    select x.id, x.qtd, x.preco_unit, x.total, x.promocao_id, b.modelo, v_cob_itens->(x.id::text) as cob, coalesce(
      case when x.tipo = 'servico'
           then coalesce(sb.comissao_pct, s2.comissao_pct, b.comissao_servico_pct)
           else coalesce(pr.comissao_pct, b.comissao_produto_pct) end, 0) as pct
    from public.comanda_itens x
    left join public.barbeiros b on b.id = x.barbeiro_id
    left join public.servicos s2 on x.tipo = 'servico' and s2.id = x.ref_id
    left join public.servico_barbeiro sb on sb.servico_id = s2.id and sb.barbeiro_id = x.barbeiro_id
    left join public.produtos pr on x.tipo in ('produto','bebida') and pr.id = x.ref_id
    where x.comanda_id = c.id
  ) k
  -- sem barbeiro não há comissão
  where t.id = k.id and t.barbeiro_id is not null;

  insert into public.comissoes (barbearia_id, barbeiro_id, tipo, comanda_id, comanda_item_id, descricao, valor)
  select x.barbearia_id, x.barbeiro_id, 'item', x.comanda_id, x.id, x.nome, x.comissao_valor
  from public.comanda_itens x where x.comanda_id = c.id and x.barbeiro_id is not null;

  -- gorjeta é toda do barbeiro, fora da comissão
  if c.gorjeta > 0 then
    v_gorjeta_barb := c.barbeiro_id;
    if v_gorjeta_barb is null then
      select min(barbeiro_id::text)::uuid into v_gorjeta_barb from public.comanda_itens
      where comanda_id = c.id having count(distinct barbeiro_id) = 1;
    end if;
    if v_gorjeta_barb is null then
      v_avisos := v_avisos || jsonb_build_array('Gorjeta sem barbeiro definido: não entra em nenhum acerto');
    else
      insert into public.comissoes (barbearia_id, barbeiro_id, tipo, comanda_id, descricao, valor)
      values (c.barbearia_id, v_gorjeta_barb, 'gorjeta', c.id, 'Gorjeta', c.gorjeta);
    end if;
  end if;

  -- estoque em ordem fixa para duas vendas não se travarem
  for r in select ref_id, sum(qtd)::int as qtd from public.comanda_itens
           where comanda_id = c.id and tipo in ('produto','bebida') group by ref_id order by ref_id loop
    update public.produtos set estoque_atual = estoque_atual - r.qtd
    where id = r.ref_id and barbearia_id = c.barbearia_id
    returning estoque_atual into v_estoque;
    if v_estoque < 0 then
      v_avisos := v_avisos || jsonb_build_array(format('Estoque negativo: %s (%s)',
        (select nome from public.produtos where id = r.ref_id), v_estoque));
    end if;
    insert into public.estoque_movimentos (barbearia_id, produto_id, tipo, qtd, custo, comanda_id)
    select c.barbearia_id, id, 'venda', -r.qtd, custo, c.id from public.produtos
    where id = r.ref_id and barbearia_id = c.barbearia_id;
  end loop;

  v_servico := exists (select 1 from public.comanda_itens where comanda_id = c.id and tipo = 'servico');
  v_primeira := coalesce(c.primeira_fechada_em, now());
  if c.cliente_id is not null then
    select ultimo_atendimento_em into v_anterior from public.clientes where id = c.cliente_id for no key update;
    update public.clientes set
      total_gasto = total_gasto + v_liquido,
      total_atendimentos = total_atendimentos + v_servico::int,
      ultimo_atendimento_em = case when v_servico then greatest(ultimo_atendimento_em, v_primeira)
                                   else ultimo_atendimento_em end
    where id = c.cliente_id;
  end if;

  update public.comandas set status = 'fechada', caixa_id = v_caixa, fechada_em = now(),
    primeira_fechada_em = v_primeira, cliente_ultimo_anterior = v_anterior
  where id = c.id;

  update public.agendamentos set status = 'concluido', comanda_id = c.id
  where id = c.agendamento_id and status in ('agendado','confirmado','em_atendimento','concluido');

  return jsonb_build_object('comanda_id', c.id, 'total', c.total, 'avisos', v_avisos);
end $$;

create or replace function public.fechar_comanda(p_comanda_id uuid, p_pagamentos jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.comandas;
begin
  -- agendamento antes da comanda, mesma ordem de iniciar_atendimento
  perform 1 from public.agendamentos a join public.comandas x on x.agendamento_id = a.id
  where x.id = p_comanda_id and public.eh_membro(x.barbearia_id) for update of a;
  c := public.pegar_comanda(p_comanda_id);
  if c.status = 'fechada' then raise exception 'Esta comanda já foi fechada'; end if;
  if c.status <> 'aberta' then raise exception 'A comanda está cancelada'; end if;
  if not exists (select 1 from public.comanda_itens where comanda_id = c.id) then
    raise exception 'A comanda não tem itens';
  end if;
  if p_pagamentos is null or jsonb_typeof(p_pagamentos) <> 'array' then
    raise exception 'Informe a lista de pagamentos';
  end if;
  return public.comanda_fechar_interna(c.id, p_pagamentos);
end $$;

create or replace function public.reabrir_comanda(p_comanda_id uuid, p_motivo text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.comandas; r record; v_antes jsonb; v_servico boolean; v_avisos jsonb := '[]';
begin
  select * into c from public.comandas where id = p_comanda_id;
  if c.id is null then raise exception 'Comanda não encontrada'; end if;
  perform public.exigir_papel(c.barbearia_id, array['dono']);
  select * into c from public.comandas where id = p_comanda_id for update;
  if c.status <> 'fechada' then raise exception 'Só dá para reabrir comanda fechada'; end if;

  v_antes := jsonb_build_object('comanda', to_jsonb(c),
    'itens', (select jsonb_agg(to_jsonb(i)) from public.comanda_itens i where i.comanda_id = c.id),
    'pagamentos', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from public.pagamentos p where p.comanda_id = c.id));

  if exists (select 1 from public.caixas where id = c.caixa_id and fechado_em is not null) then
    v_avisos := v_avisos || jsonb_build_array('O caixa desta venda já foi fechado; o resumo dele não muda');
  end if;

  -- devolve saldo de pacote e vale, e os usos do plano
  for r in select forma, ref_id, unidades, valor from public.pagamentos
           where comanda_id = c.id and forma in ('pacote','vale_presente') and ref_id is not null
           order by forma, ref_id loop
    if r.forma = 'pacote' then
      update public.pacotes_cliente set saldo = saldo + r.unidades where id = r.ref_id;
    else
      update public.vales_presente set saldo = saldo + r.valor where id = r.ref_id;
    end if;
  end loop;
  for r in select assinatura_id, sum(qtd)::int as qtd from public.assinatura_usos
           where comanda_id = c.id and estornado_em is null group by assinatura_id order by assinatura_id loop
    update public.assinaturas_clube set usos_no_ciclo = greatest(usos_no_ciclo - r.qtd, 0) where id = r.assinatura_id;
  end loop;
  update public.assinatura_usos set estornado_em = now() where comanda_id = c.id and estornado_em is null;

  -- comissão: o que não foi pago some; o que já foi pago vira desconto no próximo acerto
  delete from public.comissoes where comanda_id = c.id and fechamento_id is null and estornado_em is null
    and cobranca_id is null and tipo in ('item','gorjeta','clube');
  with pagas as (
    update public.comissoes set estornado_em = now()
    where comanda_id = c.id and fechamento_id is not null and estornado_em is null
      and cobranca_id is null and tipo in ('item','gorjeta','clube')
    returning barbearia_id, barbeiro_id, tipo, comanda_id, descricao, valor
  ), estorno as (
    insert into public.comissoes (barbearia_id, barbeiro_id, tipo, comanda_id, descricao, valor)
    select barbearia_id, barbeiro_id, 'estorno', comanda_id,
           case when tipo = 'gorjeta' then 'Estorno de gorjeta' else 'Estorno: ' || coalesce(descricao, '') end, -valor
    from pagas where valor <> 0
    returning 1
  )
  select case when count(*) > 0 then v_avisos || jsonb_build_array('A comissão desta venda já foi paga: o valor será descontado no próximo acerto')
              else v_avisos end into v_avisos from estorno;

  for r in select ref_id, sum(qtd)::int as qtd from public.comanda_itens
           where comanda_id = c.id and tipo in ('produto','bebida') group by ref_id order by ref_id loop
    update public.produtos set estoque_atual = estoque_atual + r.qtd where id = r.ref_id;
    insert into public.estoque_movimentos (barbearia_id, produto_id, tipo, qtd, custo, comanda_id, motivo)
    select c.barbearia_id, id, 'venda', r.qtd, custo, c.id, 'Comanda reaberta' from public.produtos where id = r.ref_id;
  end loop;

  if c.cliente_id is not null then
    v_servico := exists (select 1 from public.comanda_itens where comanda_id = c.id and tipo = 'servico');
    update public.clientes k set
      total_gasto = k.total_gasto - (c.subtotal - c.desconto),
      total_atendimentos = k.total_atendimentos - v_servico::int,
      ultimo_atendimento_em = case when not v_servico then k.ultimo_atendimento_em else
        greatest(c.cliente_ultimo_anterior,
          (select max(o.primeira_fechada_em) from public.comandas o
           where o.cliente_id = c.cliente_id and o.id <> c.id and o.status = 'fechada'
             and exists (select 1 from public.comanda_itens i where i.comanda_id = o.id and i.tipo = 'servico'))) end
    where k.id = c.cliente_id;
  end if;

  delete from public.pagamentos where comanda_id = c.id;
  update public.comanda_itens set comissao_pct = null, comissao_valor = null where comanda_id = c.id;
  update public.comandas set status = 'aberta', caixa_id = null, fechada_em = null where id = c.id;

  insert into public.auditoria (barbearia_id, user_id, acao, tabela, registro_id, antes, depois)
  values (c.barbearia_id, auth.uid(), 'reabrir_comanda', 'comandas', c.id, v_antes,
          jsonb_build_object('status', 'aberta', 'motivo', p_motivo));
  return jsonb_build_object('comanda_id', c.id, 'avisos', v_avisos);
end $$;

-- igual à 0005; o sinal pago antes, online, aparece separado em formas.sinal
create or replace function public.fechar_caixa(p_caixa uuid, p_valor_contado numeric)
returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.caixas; v_formas jsonb; v_sup numeric(12,2); v_san numeric(12,2);
  v_esperado numeric(12,2); v_resumo jsonb;
begin
  select * into x from public.caixas where id = p_caixa;
  if x.id is null then raise exception 'Caixa não encontrado'; end if;
  perform public.exigir_papel(x.barbearia_id, array['dono','gerente','recepcao']);
  select * into x from public.caixas where id = p_caixa for update;
  if x.fechado_em is not null then raise exception 'Este caixa já foi fechado'; end if;
  if p_valor_contado is null or p_valor_contado < 0 then raise exception 'Informe o dinheiro contado'; end if;

  select jsonb_build_object('dinheiro', 0, 'pix', 0, 'credito', 0, 'debito', 0)
         || coalesce(jsonb_object_agg(t.forma, t.v), '{}') into v_formas
  from (select case when k.tipo = 'sinal' then 'sinal' else p.forma end as forma, sum(p.valor) v
        from public.pagamentos p
        join public.comandas c on c.id = p.comanda_id
        left join public.cobrancas k on k.id = p.cobranca_id
        where c.caixa_id = x.id and c.status = 'fechada' group by 1) t;
  select coalesce(sum(valor) filter (where tipo = 'suprimento'), 0),
         coalesce(sum(valor) filter (where tipo = 'sangria'), 0)
    into v_sup, v_san from public.caixa_movimentos where caixa_id = x.id;
  v_esperado := x.valor_inicial + (v_formas->>'dinheiro')::numeric + v_sup - v_san;

  v_resumo := jsonb_build_object('formas', v_formas, 'valor_inicial', x.valor_inicial,
    'suprimentos', v_sup, 'sangrias', v_san, 'dinheiro_esperado', v_esperado,
    'valor_contado', p_valor_contado, 'diferenca', p_valor_contado - v_esperado);
  update public.caixas set valor_contado = p_valor_contado, diferenca = p_valor_contado - v_esperado,
    resumo = v_resumo, fechado_por = auth.uid(), fechado_em = now()
  where id = x.id;
  return v_resumo;
end $$;

-- ===== relatório do dono =====
-- assinatura, pacote e vale contam quando são vendidos, não quando são usados
create or replace function public.resultado_do_periodo(p_barbearia uuid, p_inicio date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_fuso text; de timestamptz; ate timestamptz; v_vendas numeric(12,2); v_outros numeric(12,2);
  v_aluguel numeric(12,2); v_salario numeric(12,2); v_com numeric(12,2); v_custo numeric(12,2);
  v_desp numeric(12,2); v_taxas numeric(12,2); v_fat numeric(12,2); v_lucro numeric(12,2); v_formas jsonb;
begin
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  de := p_inicio::timestamp at time zone v_fuso;
  ate := (p_fim + 1)::timestamp at time zone v_fuso;

  select coalesce(sum(c.subtotal - c.desconto - least(c.subtotal - c.desconto, coalesce((
           select sum(p.valor) from public.pagamentos p
           where p.comanda_id = c.id and p.forma in ('assinatura','pacote','vale_presente')), 0))), 0)
    into v_vendas
  from public.comandas c where c.barbearia_id = p_barbearia and c.status = 'fechada'
    and c.fechada_em >= de and c.fechada_em < ate;
  select coalesce(sum(valor), 0) into v_outros from public.cobrancas
  where barbearia_id = p_barbearia and (
        (tipo in ('assinatura','pacote','vale_presente','taxa_falta') and status = 'pago' and pago_em >= de and pago_em < ate)
     or (tipo = 'sinal' and destino in ('taxa','credito') and destinado_em >= de and destinado_em < ate));
  select coalesce(sum(salario), 0), coalesce(sum(aluguel), 0) into v_salario, v_aluguel
  from public.fechamentos_comissao where barbearia_id = p_barbearia and fim between p_inicio and p_fim;
  select coalesce(sum(valor), 0) into v_com from public.comissoes k
  where k.barbearia_id = p_barbearia and k.competencia >= de and k.competencia < ate
    and k.tipo <> 'gorjeta' and coalesce(k.descricao, '') <> 'Estorno de gorjeta';
  -- venda (e reabertura) com o custo da época; perda e uso interno também custam
  select coalesce(sum(-qtd * coalesce(custo, 0)), 0) into v_custo from public.estoque_movimentos
  where barbearia_id = p_barbearia and tipo in ('venda','uso_interno','perda') and criado_em >= de and criado_em < ate;
  select coalesce(sum(valor), 0) into v_desp from public.despesas
  where barbearia_id = p_barbearia and cancelada_em is null and data between p_inicio and p_fim;
  select coalesce(sum(p.taxa), 0) into v_taxas from public.pagamentos p join public.comandas c on c.id = p.comanda_id
  where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.fechada_em >= de and c.fechada_em < ate;
  select coalesce(jsonb_object_agg(t.forma, t.v), '{}') into v_formas
  from (select p.forma, sum(p.valor) v from public.pagamentos p join public.comandas c on c.id = p.comanda_id
        where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.fechada_em >= de and c.fechada_em < ate
        group by p.forma) t;

  v_fat := v_vendas + v_outros + v_aluguel;
  v_lucro := v_fat - v_com - v_salario - v_custo - v_desp - v_taxas;
  return jsonb_build_object('inicio', p_inicio, 'fim', p_fim, 'faturamento', v_fat, 'vendas', v_vendas,
    'clube_pacotes_vales_taxas', v_outros, 'aluguel_cadeiras', v_aluguel, 'comissoes', v_com,
    'salarios', v_salario, 'custo_produtos', v_custo, 'despesas', v_desp, 'taxas', v_taxas,
    'lucro', v_lucro, 'margem_pct', case when v_fat > 0 then round(v_lucro * 100 / v_fat, 2) end,
    'formas', v_formas);
end $$;

-- com o período anterior de mesmo tamanho (mês cheio compara com o mês anterior)
create or replace function public.relatorio_dono(p_barbearia uuid, p_inicio date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_ai date; v_af date;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  if p_inicio is null or p_fim is null or p_fim < p_inicio or p_fim - p_inicio > 366 then
    raise exception 'Período inválido';
  end if;
  v_af := p_inicio - 1;
  if p_inicio = date_trunc('month', p_inicio) and p_fim = (date_trunc('month', p_inicio) + interval '1 month - 1 day')::date then
    v_ai := (p_inicio - interval '1 month')::date;
  else
    v_ai := v_af - (p_fim - p_inicio);
  end if;
  return public.resultado_do_periodo(p_barbearia, p_inicio, p_fim)
    || jsonb_build_object('anterior', public.resultado_do_periodo(p_barbearia, v_ai, v_af));
end $$;

-- ===== permissões de execução =====
revoke all on function
  public.eh_servidor(), public.exigir_equipe_ou_servidor(uuid, text[]), public.sinal_devido(uuid),
  public.comanda_fechar_interna(uuid, jsonb), public.resultado_do_periodo(uuid, date, date)
  from public, anon, authenticated;
-- só o servidor
revoke all on function
  public.registrar_cobranca_provedor(uuid, text, text, text, text), public.confirmar_pagamento(uuid, numeric),
  public.registrar_falha_cobranca(uuid), public.liberar_sinais_vencidos(timestamptz)
  from public, anon, authenticated;
grant execute on function
  public.registrar_cobranca_provedor(uuid, text, text, text, text), public.confirmar_pagamento(uuid, numeric),
  public.registrar_falha_cobranca(uuid), public.liberar_sinais_vencidos(timestamptz)
  to service_role;

revoke all on function
  public.criar_cobranca(uuid, text, uuid, numeric, uuid, uuid), public.resolver_sinal(uuid, boolean),
  public.criar_assinatura(uuid, uuid), public.alterar_assinatura(uuid, text),
  public.criar_vale_presente(uuid, numeric, text, text, int, uuid), public.beneficios_do_cliente(uuid),
  public.apurar_pote_clube(uuid, date), public.relatorio_dono(uuid, date, date),
  public.adicionar_item(uuid, text, uuid, int, uuid, numeric, uuid), public.fechar_comanda(uuid, jsonb),
  public.reabrir_comanda(uuid, text), public.fechar_caixa(uuid, numeric)
  from public, anon;
grant execute on function
  public.criar_cobranca(uuid, text, uuid, numeric, uuid, uuid), public.resolver_sinal(uuid, boolean),
  public.criar_assinatura(uuid, uuid), public.alterar_assinatura(uuid, text),
  public.criar_vale_presente(uuid, numeric, text, text, int, uuid), public.beneficios_do_cliente(uuid),
  public.apurar_pote_clube(uuid, date), public.relatorio_dono(uuid, date, date),
  public.adicionar_item(uuid, text, uuid, int, uuid, numeric, uuid), public.fechar_comanda(uuid, jsonb),
  public.reabrir_comanda(uuid, text), public.fechar_caixa(uuid, numeric)
  to authenticated, service_role;
