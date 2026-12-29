-- 0011: ciclo de corte, tapa-furo, retorno, pós-corte e lista negra (Etapa 3). Só acréscimo.
-- Não altera as funções da comanda: tudo que depende do fechamento entra por gatilho.

alter table public.clientes add column if not exists ciclo_nivel text
  check (ciclo_nivel in ('alta','media','baixa','estimativa'));
alter table public.clientes add column if not exists lista_negra_desde timestamptz;
alter table public.clientes add column if not exists lista_negra_saiu_em timestamptz;

create table if not exists public.tapa_furos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  agendamento_cancelado_id uuid not null,
  barbeiro_id uuid not null,
  inicio timestamptz not null,
  fim timestamptz not null,
  status text not null default 'aguardando'
    check (status in ('aguardando','buscando','preenchido','expirado','desistiu')),
  desconto_max_pct numeric(5,2) not null default 0 check (desconto_max_pct between 0 and 100),
  agendamento_novo_id uuid,
  desconto_pct numeric(5,2) not null default 0,
  onda_atual int not null default 0,
  proxima_onda_em timestamptz,
  encerrado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  unique (barbearia_id, agendamento_cancelado_id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id),
  foreign key (barbearia_id, agendamento_cancelado_id) references public.agendamentos (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, agendamento_novo_id) references public.agendamentos (barbearia_id, id)
);
create index if not exists tapa_furos_status_idx on public.tapa_furos (status, proxima_onda_em);

create table if not exists public.tapa_furo_convites (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  tapa_furo_id uuid not null,
  cliente_id uuid not null,
  onda int not null check (onda between 1 and 3),
  pontuacao numeric(6,2),
  desconto_pct numeric(5,2) not null default 0,
  fila_id uuid,
  enviado_em timestamptz,
  resposta text not null default 'sem_resposta' check (resposta in ('aceitou','recusou','sem_resposta')),
  respondido_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (tapa_furo_id, cliente_id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, tapa_furo_id) references public.tapa_furos (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete cascade
);

create table if not exists public.retorno_contatos (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  cliente_id uuid not null,
  motivo text not null check (motivo in ('ciclo_vencido','saiu_sem_marcar','sumido')),
  fila_id uuid,
  enviado_em timestamptz,
  resultado text not null default 'aguardando' check (resultado in ('aguardando','marcou','recusou','sem_resposta')),
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete cascade
);
create index if not exists retorno_cliente_idx on public.retorno_contatos (cliente_id, criado_em);

create table if not exists public.pesquisas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  agendamento_id uuid,
  comanda_id uuid not null,
  cliente_id uuid,
  barbeiro_id uuid,
  nota int check (nota between 1 and 5),
  comentario text,
  respondida_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (comanda_id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id),
  foreign key (barbearia_id, comanda_id) references public.comandas (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete set null (cliente_id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);

create table if not exists public.dinheiro_recuperado (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  origem text not null check (origem in ('tapa_furo','retorno','pos_corte')),
  agendamento_id uuid not null,
  valor numeric(12,2) not null default 0,
  confirmado boolean not null default false,
  confirmado_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (agendamento_id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id) on delete cascade
);

do $$
declare t text;
begin
  foreach t in array array['tapa_furos','tapa_furo_convites','retorno_contatos','pesquisas','dinheiro_recuperado'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop policy if exists ler on public.%I', t);
    execute format('drop trigger if exists preencher_unidade on public.%I', t);
    execute format('create trigger preencher_unidade before insert on public.%I for each row execute function public.preencher_unidade()', t);
  end loop;
end $$;
create policy ler on public.tapa_furos for select to authenticated using (
  public.papel_atual(barbearia_id) in ('dono','gerente','recepcao')
  or barbeiro_id = public.meu_barbeiro_id(barbearia_id));
create policy ler on public.tapa_furo_convites for select to authenticated using (
  exists (select 1 from public.tapa_furos f where f.id = tapa_furo_id));
create policy ler on public.retorno_contatos for select to authenticated using (
  public.papel_atual(barbearia_id) in ('dono','gerente','recepcao'));
create policy ler on public.pesquisas for select to authenticated using (
  public.papel_atual(barbearia_id) in ('dono','gerente','recepcao')
  or barbeiro_id = public.meu_barbeiro_id(barbearia_id));
create policy ler on public.dinheiro_recuperado for select to authenticated using (public.eh_gestor(barbearia_id));

-- =====================================================================
-- Ciclo de corte
-- =====================================================================

-- atendimentos que contam: comanda fechada com serviço marcado conta_no_ciclo, um por dia
create or replace function public.visitas_ciclo(p_cliente uuid)
returns table (dia date, momento timestamptz, barbeiro_id uuid, comanda_id uuid)
language sql stable security definer set search_path = public as $$
  select distinct on (d.dia) d.dia, c.primeira_fechada_em, c.barbeiro_id, c.id
  from public.comandas c
  join public.barbearias b on b.id = c.barbearia_id
  cross join lateral (select (c.primeira_fechada_em at time zone b.fuso)::date as dia) d
  where c.cliente_id = p_cliente and c.status = 'fechada'
    and exists (select 1 from public.comanda_itens i join public.servicos s on s.id = i.ref_id
                where i.comanda_id = c.id and i.tipo = 'servico' and s.conta_no_ciclo)
  order by d.dia, c.primeira_fechada_em desc;
$$;

create or replace function public.calcular_ciclo_cliente(p_cliente uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  k public.clientes; v_datas date[]; v_int int[]; v_usados int[]; v_n int; v_total int;
  v_mediana numeric; v_ciclo int; v_media numeric; v_cv numeric; v_nivel text;
begin
  select * into k from public.clientes where id = p_cliente for no key update;
  if k.id is null then raise exception 'Cliente não encontrado'; end if;
  select array_agg(v.dia order by v.dia) into v_datas from public.visitas_ciclo(k.id) v;
  v_n := coalesce(cardinality(v_datas), 0);

  if v_n >= 3 then
    select array_agg(v_datas[i + 1] - v_datas[i] order by i) into v_int from generate_series(1, v_n - 1) i;
    if cardinality(v_int) >= 4 then
      select percentile_cont(0.5) within group (order by x) into v_mediana from unnest(v_int) x;
      select array_agg(x order by o) into v_int from unnest(v_int) with ordinality u(x, o)
      where x <= 2.5 * v_mediana;
    end if;
    v_total := cardinality(v_int);
    v_usados := v_int[greatest(v_total - 5, 1):v_total];
    -- o mais recente pesa 1, o anterior 0,8, depois 0,64...
    select round(sum(x * power(0.8, cardinality(v_usados) - o)) / sum(power(0.8, cardinality(v_usados) - o))),
           avg(x), stddev_pop(x) / nullif(avg(x), 0)
      into v_ciclo, v_media, v_cv
    from unnest(v_usados) with ordinality u(x, o);
    -- variação = desvio padrão dividido pela média
    v_nivel := case when cardinality(v_usados) >= 5 and v_cv <= 0.25 then 'alta'
                    when cardinality(v_usados) <= 2 or v_cv > 0.5 then 'baixa'
                    else 'media' end;
  else
    select round(percentile_cont(0.5) within group (order by ciclo_dias)) into v_ciclo
    from public.clientes where barbearia_id = k.barbearia_id and id <> k.id
      and ciclo_nivel in ('alta','media','baixa');
    v_ciclo := coalesce(v_ciclo, 30);
    v_nivel := 'estimativa';
  end if;

  update public.clientes set ciclo_dias = v_ciclo, ciclo_nivel = v_nivel,
    ciclo_confianca = case v_nivel when 'alta' then 1 when 'media' then 0.5 when 'baixa' then 0.2 else 0 end,
    proxima_data_prevista = case when v_n > 0 then v_datas[v_n] + v_ciclo end
  where id = k.id;
end $$;

-- rotina das 03:00
create or replace function public.recalcular_ciclos()
returns int language plpgsql security definer set search_path = public as $$
declare r record; v_n int := 0;
begin
  for r in select distinct cliente_id from public.comandas where status = 'fechada' and cliente_id is not null
           order by cliente_id loop
    perform public.calcular_ciclo_cliente(r.cliente_id);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- na_epoca, atrasado, sumido ou em_dia
create or replace function public.estado_ciclo(p_ciclo int, p_proxima date, p_hoje date)
returns text language sql immutable set search_path = public as $$
  select case
    when p_ciclo is null or p_proxima is null then null
    when p_hoje - (p_proxima - p_ciclo) > 2 * p_ciclo then 'sumido'
    when p_hoje > p_proxima then 'atrasado'
    when p_proxima - p_hoje <= greatest(2, ceil(p_ciclo * 0.2)) then 'na_epoca'
    else 'em_dia' end;
$$;

-- =====================================================================
-- Comanda fechada ou reaberta (gatilho)
-- =====================================================================
create or replace function public.comandas_apos_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_desde timestamptz;
begin
  if new.status = 'fechada' then
    update public.dinheiro_recuperado set confirmado = true, confirmado_em = now(),
      valor = new.subtotal - new.desconto
    where agendamento_id = new.agendamento_id and barbearia_id = new.barbearia_id;
  elsif old.status = 'fechada' then
    update public.dinheiro_recuperado set confirmado = false, confirmado_em = null
    where agendamento_id = new.agendamento_id and barbearia_id = new.barbearia_id;
  end if;
  -- uma falha aqui não pode impedir o fechamento da comanda
  begin
    if new.cliente_id is not null then
      perform public.calcular_ciclo_cliente(new.cliente_id);
      select lista_negra_desde into v_desde from public.clientes where id = new.cliente_id and lista_negra;
      if v_desde is not null and (select count(*) from public.comandas c
           where c.cliente_id = new.cliente_id and c.status = 'fechada' and c.primeira_fechada_em >= v_desde)
         >= public.config_numero(new.barbearia_id, 'lista_negra_comparecimentos', 3) then
        update public.clientes set lista_negra = false where id = new.cliente_id;
      end if;
    end if;
  exception when others then
    insert into public.logs_erro (barbearia_id, funcao, mensagem, contexto)
    values (new.barbearia_id, 'comandas_apos_status', sqlerrm, jsonb_build_object('comanda_id', new.id));
  end;
  return new;
end $$;
drop trigger if exists apos_status on public.comandas;
create trigger apos_status after update of status on public.comandas
  for each row when (old.status is distinct from new.status and (old.status = 'fechada' or new.status = 'fechada'))
  execute function public.comandas_apos_status();

-- =====================================================================
-- Lista negra
-- =====================================================================
create or replace function public.clientes_marcar_lista_negra()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.lista_negra and not old.lista_negra then new.lista_negra_desde := now(); end if;
  if old.lista_negra and not new.lista_negra then new.lista_negra_saiu_em := now(); end if;
  return new;
end $$;
drop trigger if exists lista_negra_datas on public.clientes;
create trigger lista_negra_datas before update of lista_negra on public.clientes
  for each row execute function public.clientes_marcar_lista_negra();

-- =====================================================================
-- Tapa-furo
-- =====================================================================
create or replace function public.tapa_furo_criar(p_agendamento uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; v_id uuid;
begin
  select * into a from public.agendamentos where id = p_agendamento;
  if a.status not in ('cancelado','faltou') or a.inicio < now() + interval '30 minutes'
     or a.inicio > now() + interval '48 hours' then
    return null;
  end if;
  insert into public.tapa_furos (barbearia_id, unidade_id, agendamento_cancelado_id, barbeiro_id, inicio, fim,
                                 status, desconto_max_pct)
  values (a.barbearia_id, a.unidade_id, a.id, a.barbeiro_id, a.inicio, a.fim,
    case when public.config_ligado(a.barbearia_id, 'tapa_furo_sempre', false) then 'buscando' else 'aguardando' end,
    least(greatest(public.config_numero(a.barbearia_id, 'tapa_furo_desconto_max_pct', 0), 0), 100))
  on conflict (barbearia_id, agendamento_cancelado_id) do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.tapa_furos where agendamento_cancelado_id = a.id;
  end if;
  return v_id;
end $$;

create or replace function public.agendamentos_apos_mudanca()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_qtd int;
begin
  if tg_op = 'INSERT' then
    -- marcou até 72 h depois de uma mensagem de retorno ou de pós-corte
    if new.cliente_id is not null and new.origem <> 'tapa_furo' then
      if exists (select 1 from public.retorno_contatos r where r.cliente_id = new.cliente_id
                 and r.barbearia_id = new.barbearia_id and r.enviado_em > now() - interval '72 hours') then
        insert into public.dinheiro_recuperado (barbearia_id, unidade_id, origem, agendamento_id)
        values (new.barbearia_id, new.unidade_id, 'retorno', new.id) on conflict do nothing;
        update public.retorno_contatos set resultado = 'marcou'
        where cliente_id = new.cliente_id and enviado_em > now() - interval '72 hours';
      elsif new.origem in ('ia','link','retorno') and exists (select 1 from public.fila_envio f
              where f.cliente_id = new.cliente_id and f.barbearia_id = new.barbearia_id
              and f.motivo in ('pos_corte','pesquisa') and f.enviado_em > now() - interval '72 hours') then
        insert into public.dinheiro_recuperado (barbearia_id, unidade_id, origem, agendamento_id)
        values (new.barbearia_id, new.unidade_id, 'pos_corte', new.id) on conflict do nothing;
      end if;
    end if;
    return new;
  end if;

  if new.status is distinct from old.status and new.status in ('cancelado','faltou') then
    perform public.tapa_furo_criar(new.id);
  end if;
  if new.status = 'faltou' and old.status <> 'faltou' and new.cliente_id is not null then
    select count(*) into v_qtd from public.agendamentos a, public.clientes k
    where k.id = new.cliente_id and a.cliente_id = k.id and a.status = 'faltou'
      and a.inicio > now() - make_interval(days => public.config_numero(new.barbearia_id, 'lista_negra_dias', 90)::int)
      and a.inicio > coalesce(k.lista_negra_saiu_em, '-infinity');
    if v_qtd >= public.config_numero(new.barbearia_id, 'lista_negra_faltas', 2) then
      update public.clientes set lista_negra = true where id = new.cliente_id and not lista_negra;
    end if;
  end if;
  -- desconto do tapa-furo entra na comanda quando ela é aberta
  if new.comanda_id is not null and old.comanda_id is null and new.origem = 'tapa_furo' then
    update public.comandas c set desconto_pct = f.desconto_pct,
      desconto = round(c.subtotal * f.desconto_pct / 100, 2),
      total = c.subtotal - round(c.subtotal * f.desconto_pct / 100, 2) + c.gorjeta
    from public.tapa_furos f
    where f.agendamento_novo_id = new.id and f.desconto_pct > 0
      and c.id = new.comanda_id and c.desconto = 0 and c.desconto_pct is null;
  end if;
  return new;
end $$;
drop trigger if exists apos_criar on public.agendamentos;
create trigger apos_criar after insert on public.agendamentos
  for each row execute function public.agendamentos_apos_mudanca();
drop trigger if exists apos_mudanca on public.agendamentos;
create trigger apos_mudanca after update of status, comanda_id on public.agendamentos
  for each row execute function public.agendamentos_apos_mudanca();

-- encerra e tira da fila o que ainda não saiu
create or replace function public.tapa_furo_encerrar(p_tapa_furo uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare f public.tapa_furos;
begin
  update public.tapa_furos set status = p_status, encerrado_em = now(), proxima_onda_em = null
  where id = p_tapa_furo and status in ('aguardando','buscando') returning * into f;
  if f.id is null then return; end if;
  update public.fila_envio set status = 'cancelado', erro = 'tapa-furo encerrado'
  where barbearia_id = f.barbearia_id and status = 'pendente' and chave like 'tapa_furo:' || f.id || ':%';
end $$;

-- botão manual na tela
create or replace function public.abrir_tapa_furo(p_agendamento uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; v_id uuid;
begin
  a := public.pegar_agendamento(p_agendamento);
  if a.status not in ('cancelado','faltou') then raise exception 'O horário não está vago'; end if;
  v_id := public.tapa_furo_criar(a.id);
  if v_id is null then raise exception 'O encaixe só vale para horário entre 30 minutos e 48 horas à frente'; end if;
  return v_id;
end $$;

-- "Sim", "Agora não", "Sempre tentar sozinha" e "parar"
create or replace function public.responder_tapa_furo(p_tapa_furo uuid, p_resposta text)
returns text language plpgsql security definer set search_path = public as $$
declare f public.tapa_furos; v_papel text;
begin
  select * into f from public.tapa_furos where id = p_tapa_furo;
  if f.id is null then raise exception 'Tentativa de encaixe não encontrada'; end if;
  v_papel := public.exigir_papel(f.barbearia_id, array['dono','gerente','recepcao','barbeiro']);
  perform public.exigir_dono_do_registro(f.barbearia_id, v_papel, f.barbeiro_id);
  if p_resposta is null or p_resposta not in ('sim','nao','sempre','parar') then
    raise exception 'Resposta inválida';
  end if;
  select * into f from public.tapa_furos where id = p_tapa_furo for update;
  if p_resposta = 'sempre' then
    if v_papel not in ('dono','gerente') then raise exception 'Seu perfil não permite esta ação'; end if;
    insert into public.config (barbearia_id, chave, valor) values (f.barbearia_id, 'tapa_furo_sempre', 'true')
    on conflict (barbearia_id, chave) do update set valor = excluded.valor;
  end if;
  if p_resposta in ('sim','sempre') then
    update public.tapa_furos set status = 'buscando' where id = f.id and status = 'aguardando';
  else
    perform public.tapa_furo_encerrar(f.id, 'desistiu');
  end if;
  return (select status from public.tapa_furos where id = f.id);
end $$;

-- serviços do último atendimento do cliente
create or replace function public.servicos_habituais(p_cliente uuid)
returns uuid[] language sql stable security definer set search_path = public as $$
  select array_agg(i.ref_id order by i.ref_id) from public.comanda_itens i
  where i.tipo = 'servico' and i.comanda_id =
    (select v.comanda_id from public.visitas_ciclo(p_cliente) v order by v.dia desc limit 1);
$$;

create or replace function public.turno(p_hora time)
returns text language sql immutable set search_path = public as $$
  select case when p_hora < '12:00' then 'manha' when p_hora < '18:00' then 'tarde' else 'noite' end;
$$;

-- quem pode ser chamado, na ordem: atraso 40, mesmo barbeiro 20, dia e turno 15, já aceitou 15, confiança 10
create or replace function public.candidatos_tapa_furo(p_tapa_furo uuid)
returns table (cliente_id uuid, nome text, telefone text, pontuacao numeric)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare f public.tapa_furos; v_fuso text; v_dia date; v_dow int; v_turno text; v_min int;
begin
  select * into f from public.tapa_furos where id = p_tapa_furo;
  if f.id is null then raise exception 'Tentativa de encaixe não encontrada'; end if;
  select fuso into v_fuso from public.barbearias where id = f.barbearia_id;
  v_dia := (f.inicio at time zone v_fuso)::date;
  v_dow := extract(dow from v_dia);
  v_turno := public.turno((f.inicio at time zone v_fuso)::time);
  v_min := extract(epoch from (f.fim - f.inicio)) / 60;

  return query
  select k.id, k.nome, k.telefone, round((
      40 * least(1, greatest(0, (v_dia - k.proxima_data_prevista)::numeric / nullif(k.ciclo_dias, 0)))
    + 20 * (coalesce(k.barbeiro_preferido_id, h.barbeiro) is not distinct from f.barbeiro_id)::int
    + 15 * coalesce(h.dia_turno, 0)
    + 15 * exists (select 1 from public.tapa_furo_convites c where c.cliente_id = k.id and c.resposta = 'aceitou')::int
    + 10 * coalesce(k.ciclo_confianca, 0))::numeric, 2) as pontos
  from public.clientes k
  cross join lateral (
    select mode() within group (order by v.barbeiro_id) as barbeiro,
      avg(((extract(dow from v.dia) = v_dow)::int
         + (public.turno((v.momento at time zone v_fuso)::time) = v_turno)::int) / 2.0) as dia_turno
    from public.visitas_ciclo(k.id) v) h
  where k.barbearia_id = f.barbearia_id and k.telefone is not null
    and k.aceita_mensagens and not k.contato_pessoal and not k.lista_negra
    and public.estado_ciclo(k.ciclo_dias, k.proxima_data_prevista, v_dia) in ('na_epoca','atrasado')
    and public.contato_bloqueado(f.barbearia_id, k.telefone) is null
    and not exists (select 1 from public.agendamentos a where a.cliente_id = k.id
                    and a.status in ('agendado','confirmado','em_atendimento') and a.fim > now())
    and not exists (select 1 from public.agendamentos a where a.id = f.agendamento_cancelado_id and a.cliente_id = k.id)
    and not exists (select 1 from public.fila_envio q where q.barbearia_id = f.barbearia_id and q.telefone = k.telefone
                    and q.proativa and q.status not in ('cancelado','falhou')
                    and coalesce(q.enviado_em, q.agendar_para) > now() - interval '7 days')
    and not exists (select 1 from public.tapa_furo_convites c where c.tapa_furo_id = f.id and c.cliente_id = k.id)
    and public.duracao_servicos(f.barbearia_id, public.servicos_habituais(k.id), f.barbeiro_id) <= v_min
  order by pontos desc, k.id;
end $$;

-- manda a próxima onda (3 clientes, no máximo 3 ondas) ou encerra.
-- p_textos opcional: {"<cliente_id>": "mensagem escrita pela IA"}
create or replace function public.proxima_onda_tapa_furo(
  p_tapa_furo uuid, p_agora timestamptz default now(), p_textos jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  f public.tapa_furos; c record; v_fuso text; v_onda int; v_n int := 0; v_res jsonb; v_conexao uuid;
  v_desc numeric(5,2); v_texto text; v_quando text; v_dias int;
begin
  select * into f from public.tapa_furos where id = p_tapa_furo for update;
  if f.id is null then raise exception 'Tentativa de encaixe não encontrada'; end if;
  if f.status <> 'buscando' then return jsonb_build_object('status', f.status, 'convidados', 0); end if;

  if p_agora >= f.inicio - interval '30 minutes' then
    perform public.tapa_furo_encerrar(f.id, 'expirado');
    return jsonb_build_object('status', 'expirado', 'convidados', 0);
  end if;
  -- silêncio para uma busca em andamento; a que ainda não começou espera
  if public.fora_do_silencio(f.barbearia_id, p_agora) > p_agora then
    if f.onda_atual > 0 then
      perform public.tapa_furo_encerrar(f.id, 'expirado');
      return jsonb_build_object('status', 'expirado', 'convidados', 0);
    end if;
    return jsonb_build_object('status', 'buscando', 'convidados', 0, 'esperando', 'silencio');
  end if;
  if f.proxima_onda_em > p_agora then
    return jsonb_build_object('status', 'buscando', 'convidados', 0, 'esperando', 'prazo');
  end if;
  if f.onda_atual >= 3 then
    perform public.tapa_furo_encerrar(f.id, 'expirado');
    return jsonb_build_object('status', 'expirado', 'convidados', 0);
  end if;

  v_onda := f.onda_atual + 1;
  v_desc := case when v_onda > 1 then f.desconto_max_pct else 0 end;
  select fuso into v_fuso from public.barbearias where id = f.barbearia_id;
  v_quando := case (f.inicio at time zone v_fuso)::date - (p_agora at time zone v_fuso)::date
    when 0 then 'hoje' when 1 then 'amanhã' else 'dia ' || to_char(f.inicio at time zone v_fuso, 'DD/MM') end
    || to_char(f.inicio at time zone v_fuso, ' "às" HH24:MI');
  v_conexao := public.escolher_conexao(f.barbearia_id, f.unidade_id, f.barbeiro_id);

  if v_conexao is not null then
    for c in select * from public.candidatos_tapa_furo(f.id) loop
      exit when v_n >= 3;
      select (p_agora at time zone v_fuso)::date - max(dia) into v_dias from public.visitas_ciclo(c.cliente_id);
      v_texto := coalesce(p_textos ->> c.cliente_id::text,
        format('Fala, %s! Faz uns %s dias do teu corte. Abriu um horário %s, quer que eu te encaixe?%s',
          split_part(c.nome, ' ', 1), v_dias, v_quando,
          case when v_desc > 0 then format(' Nesse horário tem %s%% de desconto.', trim_scale(v_desc)) else '' end));
      v_res := public.enfileirar_mensagem(f.barbearia_id, v_conexao, c.telefone, v_texto, 'tapa_furo', c.cliente_id,
        p_agora, format('tapa_furo:%s:%s', f.id, c.cliente_id), null, f.inicio - interval '30 minutes');
      continue when v_res->>'id' is null;
      insert into public.tapa_furo_convites (barbearia_id, unidade_id, tapa_furo_id, cliente_id, onda, pontuacao,
                                             desconto_pct, fila_id)
      values (f.barbearia_id, f.unidade_id, f.id, c.cliente_id, v_onda, c.pontuacao, v_desc, (v_res->>'id')::uuid);
      v_n := v_n + 1;
    end loop;
  end if;

  if v_n = 0 then
    perform public.tapa_furo_encerrar(f.id, 'expirado');
    return jsonb_build_object('status', 'expirado', 'convidados', 0);
  end if;
  update public.tapa_furos set onda_atual = v_onda, proxima_onda_em = p_agora
    + case when f.inicio - p_agora < interval '3 hours' then interval '5 minutes' else interval '10 minutes' end
  where id = f.id;
  return jsonb_build_object('status', 'buscando', 'onda', v_onda, 'convidados', v_n);
end $$;

-- rotina: ondas e expiração
create or replace function public.processar_tapa_furos(p_agora timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare r record; v_n int := 0;
begin
  -- pergunta sem resposta perde a validade
  for r in select id from public.tapa_furos where status = 'aguardando' and inicio - interval '30 minutes' <= p_agora
           order by id for update skip locked loop
    perform public.tapa_furo_encerrar(r.id, 'expirado');
  end loop;
  for r in select id from public.tapa_furos where status = 'buscando'
             and (proxima_onda_em is null or proxima_onda_em <= p_agora or inicio - interval '30 minutes' <= p_agora)
           order by inicio, id for update skip locked loop
    perform public.proxima_onda_tapa_furo(r.id, p_agora);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- o primeiro "sim" leva a vaga. resultado: reservado, preenchida, encerrada ou indisponivel
create or replace function public.reservar_tapa_furo(p_barbearia uuid, p_tapa_furo uuid, p_cliente uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare f public.tapa_furos; c public.tapa_furo_convites; v_novo uuid; v_erro text;
begin
  select * into f from public.tapa_furos where id = p_tapa_furo and barbearia_id = p_barbearia for update;
  if f.id is null then raise exception 'Tentativa de encaixe não encontrada'; end if;
  select * into c from public.tapa_furo_convites where tapa_furo_id = f.id and cliente_id = p_cliente;
  if c.id is null then raise exception 'Este cliente não foi convidado'; end if;

  if f.status = 'preenchido' and exists (select 1 from public.agendamentos
       where id = f.agendamento_novo_id and cliente_id = p_cliente) then
    return jsonb_build_object('resultado', 'reservado', 'agendamento_id', f.agendamento_novo_id, 'repetida', true);
  end if;
  update public.tapa_furo_convites set resposta = 'aceitou', respondido_em = now() where id = c.id;
  if f.status = 'preenchido' then return jsonb_build_object('resultado', 'preenchida'); end if;
  if f.status <> 'buscando' or f.inicio <= now() then return jsonb_build_object('resultado', 'encerrada'); end if;

  begin
    v_novo := public.agenda_criar(p_barbearia, f.unidade_id, p_cliente, public.servicos_habituais(p_cliente),
      f.barbeiro_id, f.inicio, false, 'tapa_furo');
  exception when raise_exception then
    v_erro := sqlerrm;
  end;
  if v_novo is null then
    -- se alguém marcou por fora, a busca acabou
    if exists (select 1 from public.agendamentos a where a.barbeiro_id = f.barbeiro_id
               and a.status not in ('cancelado','faltou') and tstzrange(a.inicio, a.fim) && tstzrange(f.inicio, f.fim)) then
      perform public.tapa_furo_encerrar(f.id, 'desistiu');
      return jsonb_build_object('resultado', 'preenchida');
    end if;
    return jsonb_build_object('resultado', 'indisponivel', 'mensagem', v_erro);
  end if;

  update public.tapa_furos set agendamento_novo_id = v_novo, desconto_pct = c.desconto_pct where id = f.id;
  perform public.tapa_furo_encerrar(f.id, 'preenchido');
  insert into public.dinheiro_recuperado (barbearia_id, unidade_id, origem, agendamento_id, valor)
  select p_barbearia, f.unidade_id, 'tapa_furo', a.id, round(a.valor_previsto * (100 - c.desconto_pct) / 100, 2)
  from public.agendamentos a where a.id = v_novo
  on conflict (agendamento_id) do nothing;
  return jsonb_build_object('resultado', 'reservado', 'agendamento_id', v_novo, 'repetida', false);
end $$;

create or replace function public.recusar_tapa_furo(p_barbearia uuid, p_tapa_furo uuid, p_cliente uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.tapa_furo_convites set resposta = 'recusou', respondido_em = coalesce(respondido_em, now())
  where barbearia_id = p_barbearia and tapa_furo_id = p_tapa_furo and cliente_id = p_cliente
    and resposta <> 'aceitou';
  if not found and not exists (select 1 from public.tapa_furo_convites where barbearia_id = p_barbearia
       and tapa_furo_id = p_tapa_furo and cliente_id = p_cliente) then
    raise exception 'Este cliente não foi convidado';
  end if;
end $$;

-- =====================================================================
-- Retorno e sumidos
-- =====================================================================
create or replace function public.enfileirar_retornos(p_agora timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare
  k record; v_n int := 0; v_hoje date; v_hora time; v_estado text; v_chave text; v_motivo text; v_texto text;
  v_conexao uuid; v_unidade uuid; v_res jsonb; v_opcoes text; v_dow int; v_turno text; v_servicos uuid[];
  v_barbeiro uuid; v_sumido1 timestamptz;
begin
  for k in
    select c.*, b.fuso from public.clientes c join public.barbearias b on b.id = c.barbearia_id
    where c.telefone is not null and c.aceita_mensagens and not c.contato_pessoal and not c.lista_negra
      and c.proxima_data_prevista <= (p_agora at time zone b.fuso)::date - 2
      and (p_agora at time zone b.fuso)::time >= '09:00' and (p_agora at time zone b.fuso)::time < '11:00'
      and not exists (select 1 from public.agendamentos a where a.cliente_id = c.id
                      and a.status in ('agendado','confirmado','em_atendimento') and a.fim > p_agora)
    order by c.barbearia_id, c.ciclo_confianca desc nulls last, c.proxima_data_prevista, c.id
  loop
    v_hoje := (p_agora at time zone k.fuso)::date;
    v_estado := public.estado_ciclo(k.ciclo_dias, k.proxima_data_prevista, v_hoje);
    continue when v_estado not in ('atrasado','sumido');

    v_barbeiro := coalesce(k.barbeiro_preferido_id,
      (select mode() within group (order by v.barbeiro_id) from public.visitas_ciclo(k.id) v));
    select c.unidade_id into v_unidade from public.comandas c
    where c.cliente_id = k.id and c.status = 'fechada' order by c.primeira_fechada_em desc limit 1;
    continue when v_unidade is null;

    if v_estado = 'atrasado' then
      v_motivo := 'ciclo_vencido';
      v_chave := format('retorno:%s:%s', k.id, k.proxima_data_prevista);
    else
      v_motivo := 'sumido';
      v_chave := format('sumido1:%s:%s', k.id, k.proxima_data_prevista);
      select coalesce(enviado_em, agendar_para) into v_sumido1 from public.fila_envio
      where barbearia_id = k.barbearia_id and chave = v_chave and status not in ('cancelado','falhou');
      if v_sumido1 is not null then
        continue when v_sumido1 > p_agora - interval '30 days';
        v_chave := format('sumido2:%s:%s', k.id, k.proxima_data_prevista);
      end if;
    end if;
    continue when exists (select 1 from public.fila_envio where barbearia_id = k.barbearia_id and chave = v_chave);

    -- dois horários no dia e turno em que o cliente costuma vir
    select mode() within group (order by extract(dow from v.dia)::int),
           mode() within group (order by public.turno((v.momento at time zone k.fuso)::time))
      into v_dow, v_turno from public.visitas_ciclo(k.id) v;
    v_servicos := public.servicos_habituais(k.id);
    v_opcoes := null;
    if v_servicos is not null and not exists (select 1 from unnest(v_servicos) x
         where not exists (select 1 from public.servicos s where s.id = x and s.ativo)) then
      -- um horário por dia, preferindo o dia da semana e o turno de costume
      select string_agg(to_char(o.inicio at time zone k.fuso, 'DD/MM "às" HH24:MI'), ' ou ' order by o.inicio)
        into v_opcoes
      from (
        select d.inicio from (
          select distinct on (v_hoje + g) h.inicio, extract(dow from v_hoje + g) = v_dow as no_dia
          from generate_series(1, 14) g
          cross join lateral public.agenda_horarios_livres(k.barbearia_id, v_unidade, v_servicos, v_barbeiro, v_hoje + g) h
          order by v_hoje + g, (public.turno((h.inicio at time zone k.fuso)::time) = v_turno) desc, h.inicio
        ) d
        order by d.no_dia desc, d.inicio limit 2
      ) o;
    end if;

    v_texto := format(case when v_motivo = 'sumido' then 'Oi, %s! Faz tempo que você não aparece por aqui.'
                           else 'Oi, %s! Já passou da hora daquele corte.' end, split_part(k.nome, ' ', 1))
      || case when coalesce(v_opcoes, '') <> '' then format(' Tenho %s. Algum serve?', v_opcoes)
              else ' Quer que eu veja um horário?' end;
    v_conexao := public.escolher_conexao(k.barbearia_id, v_unidade, v_barbeiro);
    continue when v_conexao is null;
    v_res := public.enfileirar_mensagem(k.barbearia_id, v_conexao, k.telefone, v_texto, 'retorno', k.id, p_agora, v_chave);
    continue when v_res->>'id' is null or (v_res->>'repetida')::boolean;
    insert into public.retorno_contatos (barbearia_id, unidade_id, cliente_id, motivo, fila_id)
    values (k.barbearia_id, v_unidade, k.id, v_motivo, (v_res->>'id')::uuid);
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- =====================================================================
-- Pós-corte e pesquisa
-- =====================================================================
create or replace function public.enfileirar_pos_corte(p_agora timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare c record; v_n int := 0; v_conexao uuid; v_res jsonb;
begin
  for c in
    select x.*, k.nome as cliente, k.telefone, b.nome as barbearia
    from public.comandas x
    join public.clientes k on k.id = x.cliente_id
    join public.barbearias b on b.id = x.barbearia_id
    where x.status = 'fechada' and x.fechada_em <= p_agora - interval '2 hours'
      and x.primeira_fechada_em > p_agora - interval '24 hours' and k.telefone is not null
      and exists (select 1 from public.comanda_itens i where i.comanda_id = x.id and i.tipo = 'servico')
      and not exists (select 1 from public.pesquisas p where p.comanda_id = x.id)
    order by x.fechada_em, x.id
  loop
    v_conexao := public.escolher_conexao(c.barbearia_id, c.unidade_id, c.barbeiro_id);
    continue when v_conexao is null;
    v_res := public.enfileirar_mensagem(c.barbearia_id, v_conexao, c.telefone,
      format('Valeu pela visita, %s! De 1 a 5, que nota você dá para o atendimento na %s?',
             split_part(c.cliente, ' ', 1), c.barbearia),
      'pesquisa', c.cliente_id, p_agora, 'pesquisa:' || c.id);
    continue when v_res->>'id' is null;
    insert into public.pesquisas (barbearia_id, unidade_id, agendamento_id, comanda_id, cliente_id, barbeiro_id)
    values (c.barbearia_id, c.unidade_id, c.agendamento_id, c.id, c.cliente_id, c.barbeiro_id)
    on conflict (comanda_id) do nothing;
    if found then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end $$;

-- responde a pesquisa mais recente do cliente (até 7 dias); repetida não troca a nota
create or replace function public.registrar_pesquisa(
  p_barbearia uuid, p_cliente uuid, p_nota int, p_comentario text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p public.pesquisas;
begin
  if p_nota is null or p_nota < 1 or p_nota > 5 then raise exception 'A nota vai de 1 a 5'; end if;
  select * into p from public.pesquisas where barbearia_id = p_barbearia and cliente_id = p_cliente
    and criado_em > now() - interval '7 days' order by criado_em desc, id limit 1 for update;
  if p.id is null then raise exception 'Nenhuma pesquisa em aberto para este cliente'; end if;
  update public.pesquisas set nota = coalesce(nota, p_nota), comentario = coalesce(p_comentario, comentario),
    respondida_em = coalesce(respondida_em, now())
  where id = p.id returning * into p;
  return jsonb_build_object('pesquisa_id', p.id, 'nota', p.nota, 'avisar_dono', p.nota <= 3,
                            'pedir_google', p.nota = 5);
end $$;

-- marca no convite e no retorno a hora em que a mensagem saiu de fato
create or replace function public.fila_apos_envio()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.motivo = 'tapa_furo' then
    update public.tapa_furo_convites set enviado_em = new.enviado_em where fila_id = new.id;
  elsif new.motivo = 'retorno' then
    update public.retorno_contatos set enviado_em = new.enviado_em where fila_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists apos_envio on public.fila_envio;
create trigger apos_envio after update of status on public.fila_envio
  for each row when (new.status = 'enviado' and old.status is distinct from 'enviado')
  execute function public.fila_apos_envio();

-- =====================================================================
-- Execução das funções
-- =====================================================================
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('visitas_ciclo','calcular_ciclo_cliente','recalcular_ciclos','estado_ciclo',
      'comandas_apos_status','clientes_marcar_lista_negra','tapa_furo_criar','agendamentos_apos_mudanca',
      'tapa_furo_encerrar','servicos_habituais','turno','candidatos_tapa_furo','proxima_onda_tapa_furo',
      'processar_tapa_furos','reservar_tapa_furo','recusar_tapa_furo','enfileirar_retornos',
      'enfileirar_pos_corte','registrar_pesquisa','fila_apos_envio','abrir_tapa_furo','responder_tapa_furo')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
grant execute on function public.abrir_tapa_furo(uuid), public.responder_tapa_furo(uuid, text) to authenticated;
