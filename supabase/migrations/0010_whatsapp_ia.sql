-- 0010: WhatsApp e IA (Etapa 2). Só acréscimo; as funções da agenda da 0004 mantêm assinatura e comportamento.

-- =====================================================================
-- 1. Miolo da agenda (interno). A tela e o servidor chamam o mesmo miolo.
-- =====================================================================

create or replace function public.agenda_horarios_livres(
  p_barbearia uuid, p_unidade uuid, p_servicos uuid[], p_barbeiro uuid, p_dia date)
returns table (barbeiro_id uuid, inicio timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_fuso text; v_passo int; v_minimo timestamptz;
begin
  select b.fuso into v_fuso from public.barbearias b where b.id = p_barbearia;
  perform public.conferir_servicos(p_barbearia, p_servicos);
  if p_dia is null then raise exception 'Informe o dia'; end if;

  v_passo := public.config_numero(p_barbearia, 'agenda_passo_min', 15);
  if v_passo < 5 or v_passo % 5 <> 0 then v_passo := 15; end if;
  v_minimo := now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int);

  return query
  select br.id, s.ini
  from public.barbeiros br
  cross join lateral (select public.duracao_servicos(p_barbearia, p_servicos, br.id) as dur) d
  join public.horarios_trabalho h on h.barbeiro_id = br.id and h.unidade_id = p_unidade
       and h.dia_semana = extract(dow from p_dia)
  cross join lateral generate_series(
       (p_dia + h.inicio) at time zone v_fuso,
       (p_dia + h.fim) at time zone v_fuso - make_interval(mins => d.dur),
       make_interval(mins => v_passo)) as s(ini)
  where br.barbearia_id = p_barbearia and br.ativo and d.dur is not null
    and (p_barbeiro is null or br.id = p_barbeiro)
    and s.ini >= v_minimo
    and public.cabe_na_jornada(p_unidade, br.id, s.ini, s.ini + make_interval(mins => d.dur))
    and not exists (select 1 from public.agendamentos a
         where a.barbeiro_id = br.id and a.status not in ('cancelado','faltou')
           and tstzrange(a.inicio, a.fim) && tstzrange(s.ini, s.ini + make_interval(mins => d.dur)))
  order by s.ini, br.ordem_rodizio, br.id;
end $$;

-- quem chama já conferiu o acesso e que a unidade é da barbearia
create or replace function public.agenda_criar(
  p_barbearia uuid, p_unidade uuid, p_cliente uuid, p_servicos uuid[], p_barbeiro uuid, p_inicio timestamptz,
  p_barbeiro_escolhido boolean, p_origem text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_fuso text; v_id uuid; v_dur int; v_fim timestamptz; c record; v_ocupado boolean := false;
begin
  select b.fuso into v_fuso from public.barbearias b where b.id = p_barbearia;
  perform public.conferir_servicos(p_barbearia, p_servicos);
  if p_inicio is null or extract(epoch from p_inicio)::bigint % 300 <> 0 then
    raise exception 'O horário precisa ser em múltiplos de 5 minutos';
  end if;
  if p_cliente is not null and not exists
     (select 1 from public.clientes where id = p_cliente and barbearia_id = p_barbearia) then
    raise exception 'Cliente não encontrado';
  end if;
  if coalesce(p_origem, 'painel') in ('ia','link')
     and p_inicio < now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int) then
    raise exception 'Horário com antecedência menor que a permitida';
  end if;

  -- sem preferência: evita que a chamada repetida marque o mesmo cliente com outro barbeiro
  if p_barbeiro is null and p_cliente is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_cliente::text, 0));
    if exists (select 1 from public.agendamentos a where a.cliente_id = p_cliente
               and a.status not in ('cancelado','faltou') and a.inicio <= p_inicio and a.fim > p_inicio) then
      raise exception 'Este cliente já tem um horário nesse período';
    end if;
  end if;

  for c in
    select br.id from public.barbeiros br
    where br.barbearia_id = p_barbearia and br.ativo and (p_barbeiro is null or br.id = p_barbeiro)
    order by (select count(*) from public.agendamentos a where a.barbeiro_id = br.id
                and a.status not in ('cancelado','faltou')
                and (a.inicio at time zone v_fuso)::date = (p_inicio at time zone v_fuso)::date),
             br.ordem_rodizio, br.id
  loop
    v_dur := public.duracao_servicos(p_barbearia, p_servicos, c.id);
    continue when v_dur is null;
    v_fim := p_inicio + make_interval(mins => v_dur);
    continue when not public.cabe_na_jornada(p_unidade, c.id, p_inicio, v_fim);
    begin
      insert into public.agendamentos (barbearia_id, unidade_id, cliente_id, barbeiro_id, inicio, fim,
                                       origem, barbeiro_escolhido)
      values (p_barbearia, p_unidade, p_cliente, c.id, p_inicio, v_fim, coalesce(p_origem, 'painel'),
              coalesce(p_barbeiro_escolhido, false))
      returning id into v_id;
    exception when exclusion_violation then
      v_ocupado := true;
      continue;
    end;
    exit;
  end loop;

  if v_id is null then
    if v_ocupado then raise exception 'Horário ocupado'; end if;
    raise exception 'Horário indisponível (fora da jornada, pausa, bloqueio ou barbeiro que não faz o serviço)';
  end if;

  insert into public.agendamento_servicos (barbearia_id, unidade_id, agendamento_id, servico_id, preco, duracao_min)
  select p_barbearia, p_unidade, v_id, s.id, coalesce(sb.preco, s.preco), coalesce(sb.duracao_min, s.duracao_min)
  from unnest(p_servicos) with ordinality x(id, ordem)
  join public.servicos s on s.id = x.id
  left join public.servico_barbeiro sb on sb.servico_id = s.id
       and sb.barbeiro_id = (select barbeiro_id from public.agendamentos where id = v_id)
  order by x.ordem;

  update public.agendamentos set valor_previsto =
    (select sum(preco) from public.agendamento_servicos where agendamento_id = v_id)
  where id = v_id;
  return v_id;
end $$;

-- a linha do agendamento já vem travada por quem chama
create or replace function public.agenda_remarcar(p_agendamento uuid, p_inicio timestamptz, p_barbeiro uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; v_novo uuid; v_dur int; v_servicos uuid[]; v_fim timestamptz;
begin
  select * into a from public.agendamentos where id = p_agendamento;
  if a.status not in ('agendado','confirmado') then
    raise exception 'Só dá para remarcar horário agendado ou confirmado';
  end if;
  if p_inicio is null or extract(epoch from p_inicio)::bigint % 300 <> 0 then
    raise exception 'O horário precisa ser em múltiplos de 5 minutos';
  end if;
  v_novo := coalesce(p_barbeiro, a.barbeiro_id);
  if p_inicio = a.inicio and v_novo = a.barbeiro_id then return a.id; end if;
  if not exists (select 1 from public.barbeiros where id = v_novo and barbearia_id = a.barbearia_id and ativo) then
    raise exception 'Barbeiro não encontrado ou inativo';
  end if;

  if v_novo = a.barbeiro_id then
    v_fim := p_inicio + (a.fim - a.inicio);
  else
    select array_agg(servico_id) into v_servicos from public.agendamento_servicos where agendamento_id = a.id;
    v_dur := public.duracao_servicos(a.barbearia_id, v_servicos, v_novo);
    if v_dur is null then raise exception 'Esse barbeiro não faz o serviço (ou o serviço foi desativado)'; end if;
    v_fim := p_inicio + make_interval(mins => v_dur);
  end if;
  if not public.cabe_na_jornada(a.unidade_id, v_novo, p_inicio, v_fim) then
    raise exception 'Horário indisponível (fora da jornada, pausa ou bloqueio)';
  end if;

  begin
    update public.agendamentos set inicio = p_inicio, fim = v_fim, barbeiro_id = v_novo, status = 'agendado',
      barbeiro_escolhido = barbeiro_escolhido or p_barbeiro is not null
    where id = a.id;
  exception when exclusion_violation then
    raise exception 'Horário ocupado';
  end;

  if v_novo <> a.barbeiro_id then
    update public.agendamento_servicos g set
      preco = coalesce(sb.preco, s.preco), duracao_min = coalesce(sb.duracao_min, s.duracao_min)
    from public.servicos s
    left join public.servico_barbeiro sb on sb.servico_id = s.id and sb.barbeiro_id = v_novo
    where g.agendamento_id = a.id and s.id = g.servico_id;
    update public.agendamentos set valor_previsto =
      (select sum(preco) from public.agendamento_servicos where agendamento_id = a.id)
    where id = a.id;
  end if;
  return a.id;
end $$;

create or replace function public.agenda_confirmar(p_agendamento uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  select status into v_status from public.agendamentos where id = p_agendamento;
  if v_status = 'confirmado' then return; end if;
  if v_status <> 'agendado' then raise exception 'Só dá para confirmar horário agendado'; end if;
  update public.agendamentos set status = 'confirmado' where id = p_agendamento;
end $$;

create or replace function public.agenda_cancelar(p_agendamento uuid, p_motivo text, p_por uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  select status into v_status from public.agendamentos where id = p_agendamento;
  if v_status = 'cancelado' then raise exception 'Este horário já foi cancelado'; end if;
  if v_status not in ('agendado','confirmado') then
    raise exception 'Só dá para cancelar horário agendado ou confirmado';
  end if;
  update public.agendamentos set status = 'cancelado', motivo_cancelamento = p_motivo,
    cancelado_por = p_por, cancelado_em = now()
  where id = p_agendamento;
end $$;

-- ===== funções públicas da 0004, agora sobre o miolo =====
create or replace function public.horarios_livres(p_unidade uuid, p_servicos uuid[], p_barbeiro uuid, p_dia date)
returns table (barbeiro_id uuid, inicio timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_barbearia uuid;
begin
  select u.barbearia_id into v_barbearia from public.unidades u where u.id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  return query select * from public.agenda_horarios_livres(v_barbearia, p_unidade, p_servicos, p_barbeiro, p_dia);
end $$;

create or replace function public.criar_agendamento(
  p_unidade uuid, p_cliente uuid, p_servicos uuid[], p_barbeiro uuid, p_inicio timestamptz,
  p_barbeiro_escolhido boolean default true, p_origem text default 'painel')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_papel text; v_barbeiro uuid := p_barbeiro;
begin
  select u.barbearia_id into v_barbearia from public.unidades u where u.id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  v_papel := public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  if v_papel = 'barbeiro' then
    v_barbeiro := coalesce(v_barbeiro, public.meu_barbeiro_id(v_barbearia));
    perform public.exigir_dono_do_registro(v_barbearia, v_papel, v_barbeiro);
  end if;
  return public.agenda_criar(v_barbearia, p_unidade, p_cliente, p_servicos, v_barbeiro, p_inicio,
    p_barbeiro is not null and coalesce(p_barbeiro_escolhido, true), p_origem);
end $$;

create or replace function public.remarcar_agendamento(p_agendamento uuid, p_inicio timestamptz, p_barbeiro uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.pegar_agendamento(p_agendamento);
  perform public.exigir_dono_do_registro(a.barbearia_id, public.papel_atual(a.barbearia_id),
    coalesce(p_barbeiro, a.barbeiro_id));
  return public.agenda_remarcar(a.id, p_inicio, p_barbeiro);
end $$;

create or replace function public.confirmar_agendamento(p_agendamento uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.pegar_agendamento(p_agendamento);
  perform public.agenda_confirmar(a.id);
end $$;

create or replace function public.cancelar_agendamento(p_agendamento uuid, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.pegar_agendamento(p_agendamento);
  perform public.agenda_cancelar(a.id, p_motivo, auth.uid());
end $$;

-- ===== variantes do servidor (só service_role) =====
create or replace function public.srv_conferir_unidade(p_barbearia uuid, p_unidade uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.unidades where id = p_unidade and barbearia_id = p_barbearia) then
    raise exception 'Unidade não encontrada';
  end if;
end $$;

-- trava o agendamento e confere que é desta barbearia, deste cliente e que ainda não passou
create or replace function public.srv_pegar_agendamento(p_barbearia uuid, p_cliente uuid, p_agendamento uuid)
returns public.agendamentos language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  select * into a from public.agendamentos
  where id = p_agendamento and barbearia_id = p_barbearia and cliente_id = p_cliente for update;
  if a.id is null then raise exception 'Agendamento não encontrado'; end if;
  if a.inicio <= now() then raise exception 'O horário já passou'; end if;
  return a;
end $$;

create or replace function public.srv_horarios_livres(
  p_barbearia uuid, p_unidade uuid, p_servicos uuid[], p_barbeiro uuid, p_dia date)
returns table (barbeiro_id uuid, inicio timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform public.srv_conferir_unidade(p_barbearia, p_unidade);
  return query select * from public.agenda_horarios_livres(p_barbearia, p_unidade, p_servicos, p_barbeiro, p_dia);
end $$;

-- chamada repetida (mesmo cliente, horário e serviços) devolve o mesmo agendamento
create or replace function public.srv_criar_agendamento(
  p_barbearia uuid, p_unidade uuid, p_cliente uuid, p_servicos uuid[], p_barbeiro uuid, p_inicio timestamptz,
  p_barbeiro_escolhido boolean default true, p_origem text default 'ia')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_negra boolean;
begin
  perform public.srv_conferir_unidade(p_barbearia, p_unidade);
  if p_cliente is null then raise exception 'Informe o cliente'; end if;
  select lista_negra into v_negra from public.clientes where id = p_cliente and barbearia_id = p_barbearia;
  if v_negra is null then raise exception 'Cliente não encontrado'; end if;
  if p_origem in ('ia','link') and v_negra and exists (select 1 from public.config
       where barbearia_id = p_barbearia and chave = 'lista_negra_efeito' and valor #>> '{}' = 'nao_marcar') then
    raise exception 'Este cliente só pode marcar direto com a barbearia';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_cliente::text, 0));
  select a.id into v_id from public.agendamentos a
  where a.barbearia_id = p_barbearia and a.unidade_id = p_unidade and a.cliente_id = p_cliente
    and a.inicio = p_inicio and a.status in ('agendado','confirmado')
    and (p_barbeiro is null or a.barbeiro_id = p_barbeiro)
    and (select array_agg(g.servico_id order by g.servico_id) from public.agendamento_servicos g
          where g.agendamento_id = a.id)
        = (select array_agg(x order by x) from unnest(p_servicos) x);
  if v_id is not null then return v_id; end if;
  return public.agenda_criar(p_barbearia, p_unidade, p_cliente, p_servicos, p_barbeiro, p_inicio,
    p_barbeiro is not null and coalesce(p_barbeiro_escolhido, true), p_origem);
end $$;

create or replace function public.srv_remarcar_agendamento(
  p_barbearia uuid, p_cliente uuid, p_agendamento uuid, p_inicio timestamptz, p_barbeiro uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.srv_pegar_agendamento(p_barbearia, p_cliente, p_agendamento);
  if p_inicio < now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int) then
    raise exception 'Horário com antecedência menor que a permitida';
  end if;
  return public.agenda_remarcar(a.id, p_inicio, p_barbeiro);
end $$;

create or replace function public.srv_cancelar_agendamento(
  p_barbearia uuid, p_cliente uuid, p_agendamento uuid, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.srv_pegar_agendamento(p_barbearia, p_cliente, p_agendamento);
  perform public.agenda_cancelar(a.id, p_motivo, null);
end $$;

create or replace function public.srv_confirmar_agendamento(p_barbearia uuid, p_cliente uuid, p_agendamento uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.srv_pegar_agendamento(p_barbearia, p_cliente, p_agendamento);
  perform public.agenda_confirmar(a.id);
end $$;

-- quando o horário foi marcado pela última vez (vale para os lembretes)
alter table public.agendamentos add column if not exists marcado_em timestamptz;

create or replace function public.agendamentos_marcado_em()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.inicio is distinct from old.inicio then new.marcado_em := now(); end if;
  return new;
end $$;
drop trigger if exists marcado_em on public.agendamentos;
create trigger marcado_em before insert or update of inicio on public.agendamentos
  for each row execute function public.agendamentos_marcado_em();

-- =====================================================================
-- 2. Tabelas
-- =====================================================================

create table if not exists public.conexoes_whatsapp (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  barbeiro_id uuid,
  instancia text not null unique,
  numero text,
  status text not null default 'desconectada' check (status in ('desconectada','conectando','conectada')),
  modo_ia text not null default 'so_barbearia' check (modo_ia in ('tudo','so_barbearia','desligada')),
  limite_proativo_dia int not null default 30 check (limite_proativo_dia between 0 and 80),
  conectada_em timestamptz,
  proximo_envio_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id)
);

create table if not exists public.conversas (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  conexao_id uuid not null,
  cliente_id uuid,
  telefone text not null,
  nome_contato text,
  classificacao text not null default 'indefinido' check (classificacao in ('barbearia','pessoal','indefinido')),
  contato_pessoal boolean not null default false,
  ia_pausada_ate timestamptz,
  pausa_mensagem_id uuid,
  aguardando_humano boolean not null default false,
  ultima_mensagem_em timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  unique (conexao_id, telefone),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, conexao_id) references public.conexoes_whatsapp (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete set null (cliente_id)
);
create index if not exists conversas_lista_idx on public.conversas (barbearia_id, ultima_mensagem_em desc);
create index if not exists conversas_telefone_idx on public.conversas (barbearia_id, telefone);

create table if not exists public.mensagens (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  conexao_id uuid not null,
  conversa_id uuid not null,
  direcao text not null check (direcao in ('entrada','saida')),
  autor text not null check (autor in ('cliente','ia','humano')),
  tipo text not null default 'texto' check (tipo in ('texto','audio','imagem','ligacao','outro')),
  texto text,
  midia_url text,
  wa_id text,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, conversa_id) references public.conversas (barbearia_id, id) on delete cascade
);
create unique index if not exists mensagens_wa_idx on public.mensagens (conexao_id, wa_id) where wa_id is not null;
create index if not exists mensagens_conversa_idx on public.mensagens (conversa_id, criado_em);

create table if not exists public.fila_envio (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  conexao_id uuid not null,
  cliente_id uuid,
  agendamento_id uuid,
  telefone text not null,
  texto text not null,
  motivo text not null check (motivo in ('lembrete','confirmacao','tapa_furo','retorno','pos_corte','pesquisa','promocao','aniversario')),
  proativa boolean not null,
  chave text,
  agendar_para timestamptz not null default now(),
  expira_em timestamptz,
  status text not null default 'pendente' check (status in ('pendente','enviando','enviado','falhou','cancelado')),
  tentativas int not null default 0,
  travado_em timestamptz,
  enviado_em timestamptz,
  wa_id text,
  erro text,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, conexao_id) references public.conexoes_whatsapp (barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id) on delete set null (cliente_id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id) on delete cascade
);
create unique index if not exists fila_chave_idx on public.fila_envio (barbearia_id, chave) where chave is not null;
create index if not exists fila_pendente_idx on public.fila_envio (conexao_id, agendar_para) where status = 'pendente';
create index if not exists fila_telefone_idx on public.fila_envio (barbearia_id, telefone);

create table if not exists public.ia_config (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null unique references public.barbearias(id) on delete cascade,
  nome_atendente text not null default 'Fran',
  tom text not null default 'descontraido',
  jeito_de_falar jsonb not null default '{}',
  regras jsonb not null default '{}',
  silencio_inicio time not null default '21:00',
  silencio_fim time not null default '08:00',
  criado_em timestamptz not null default now()
);

-- barbearia_id nulo: prompt padrão da plataforma (só o servidor lê)
create table if not exists public.ia_prompts (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid references public.barbearias(id) on delete cascade,
  chave text not null,
  versao int not null check (versao > 0),
  texto text not null,
  ativo boolean not null default false,
  criado_por uuid,
  criado_em timestamptz not null default now(),
  unique nulls not distinct (barbearia_id, chave, versao)
);
create unique index if not exists ia_prompts_ativo_idx on public.ia_prompts (barbearia_id, chave) nulls not distinct where ativo;

-- custo de IA em 6 casas: cada chamada custa fração de centavo
create table if not exists public.ia_uso (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  dia date not null,
  tipo text not null,
  tokens_entrada bigint not null default 0,
  tokens_saida bigint not null default 0,
  custo numeric(14,6) not null default 0,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, dia, tipo)
);

create table if not exists public.eventos_webhook (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid references public.barbearias(id) on delete cascade,
  origem text not null,
  evento_id text not null,
  corpo jsonb,
  processado boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (origem, evento_id)
);

-- os tokens chegam já cifrados pela função gcal
create table if not exists public.calendario_conexoes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  barbeiro_id uuid not null,
  conta text not null,
  token_acesso_cifrado text,
  token_atualizacao_cifrado text,
  expira_em timestamptz,
  calendario_id text,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, barbeiro_id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id) on delete cascade
);

create table if not exists public.dono_chat (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  user_id uuid,
  papel text not null check (papel in ('dono','fran')),
  texto text not null,
  acao_executada jsonb,
  criado_em timestamptz not null default now()
);
create index if not exists dono_chat_idx on public.dono_chat (barbearia_id, criado_em);

-- preenche a unidade (a primeira da barbearia) quando não informada
create or replace function public.preencher_unidade()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.unidade_id is null then
    select id into new.unidade_id from public.unidades
    where barbearia_id = new.barbearia_id order by criado_em, id limit 1;
  end if;
  return new;
end $$;

create or replace function public.conexoes_normalizar()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.numero is not null then
    new.numero := public.normalizar_telefone(new.numero);
    if new.numero is null then raise exception 'Telefone inválido: informe um celular com DDD'; end if;
  end if;
  if new.status = 'conectada' then
    new.conectada_em := coalesce(new.conectada_em, now());
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['conexoes_whatsapp','conversas','mensagens','fila_envio'] loop
    execute format('drop trigger if exists preencher_unidade on public.%I', t);
    execute format('create trigger preencher_unidade before insert on public.%I for each row execute function public.preencher_unidade()', t);
  end loop;
end $$;
drop trigger if exists normalizar on public.conexoes_whatsapp;
create trigger normalizar before insert or update on public.conexoes_whatsapp
  for each row execute function public.conexoes_normalizar();

-- horário mudou ou deixou de existir: os avisos pendentes dele não saem mais
create or replace function public.agendamentos_cancelar_avisos()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.inicio is distinct from old.inicio or new.status in ('cancelado','faltou','em_atendimento','concluido') then
    update public.fila_envio set status = 'cancelado'
    where agendamento_id = new.id and barbearia_id = new.barbearia_id and status = 'pendente'
      and motivo in ('lembrete','confirmacao');
  end if;
  return new;
end $$;
drop trigger if exists cancelar_avisos on public.agendamentos;
create trigger cancelar_avisos after update of inicio, status on public.agendamentos
  for each row execute function public.agendamentos_cancelar_avisos();

-- =====================================================================
-- 3. RLS e permissões
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['conexoes_whatsapp','conversas','mensagens','fila_envio','ia_config','ia_prompts',
                           'ia_uso','eventos_webhook','calendario_conexoes','dono_chat'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists ler on public.%I', t);
  end loop;
end $$;

grant select on public.conexoes_whatsapp, public.conversas, public.mensagens, public.fila_envio,
  public.ia_config, public.ia_prompts, public.ia_uso, public.dono_chat to authenticated;
grant update (modo_ia, limite_proativo_dia, barbeiro_id) on public.conexoes_whatsapp to authenticated;
grant insert, update on public.ia_config to authenticated;
-- o corpo do aviso e os tokens nunca chegam à tela
grant select (id, barbearia_id, origem, evento_id, processado, criado_em) on public.eventos_webhook to authenticated;
grant select (id, barbearia_id, barbeiro_id, conta, calendario_id, criado_em) on public.calendario_conexoes to authenticated;
grant delete on public.calendario_conexoes to authenticated;

create policy ler on public.conexoes_whatsapp for select to authenticated using (public.eh_membro(barbearia_id));
drop policy if exists alterar on public.conexoes_whatsapp;
create policy alterar on public.conexoes_whatsapp for update to authenticated
  using (public.eh_gestor(barbearia_id)) with check (public.eh_gestor(barbearia_id));

-- pessoal: só o barbeiro dono do número (número da barbearia: dono e gerente).
-- demais: dono, gerente e recepção; barbeiro só as do próprio número.
create policy ler on public.conversas for select to authenticated using (
  exists (select 1 from public.conexoes_whatsapp x where x.id = conexao_id and (
    x.barbeiro_id = public.meu_barbeiro_id(conversas.barbearia_id)
    or case when conversas.contato_pessoal or conversas.classificacao = 'pessoal'
              or exists (select 1 from public.clientes k where k.id = conversas.cliente_id and k.contato_pessoal)
         then x.barbeiro_id is null and public.eh_gestor(conversas.barbearia_id)
         else public.papel_atual(conversas.barbearia_id) in ('dono','gerente','recepcao') end)));
create policy ler on public.mensagens for select to authenticated using (
  exists (select 1 from public.conversas c where c.id = conversa_id));
-- a fila segue a mesma regra de quem pode ver o contato
create policy ler on public.fila_envio for select to authenticated using (
  public.papel_atual(barbearia_id) in ('dono','gerente','recepcao')
  or exists (select 1 from public.conexoes_whatsapp x where x.id = conexao_id
             and x.barbeiro_id = public.meu_barbeiro_id(fila_envio.barbearia_id)));
create policy ler on public.ia_config for select to authenticated using (public.eh_membro(barbearia_id));
drop policy if exists criar on public.ia_config;
create policy criar on public.ia_config for insert to authenticated with check (public.eh_gestor(barbearia_id));
drop policy if exists alterar on public.ia_config;
create policy alterar on public.ia_config for update to authenticated
  using (public.eh_gestor(barbearia_id)) with check (public.eh_gestor(barbearia_id));
create policy ler on public.ia_prompts for select to authenticated using (public.eh_gestor(barbearia_id));
create policy ler on public.ia_uso for select to authenticated using (public.eh_gestor(barbearia_id));
create policy ler on public.eventos_webhook for select to authenticated using (public.eh_gestor(barbearia_id));
create policy ler on public.calendario_conexoes for select to authenticated using (
  public.eh_gestor(barbearia_id) or barbeiro_id = public.meu_barbeiro_id(barbearia_id));
drop policy if exists apagar on public.calendario_conexoes;
create policy apagar on public.calendario_conexoes for delete to authenticated using (
  public.eh_gestor(barbearia_id) or barbeiro_id = public.meu_barbeiro_id(barbearia_id));
create policy ler on public.dono_chat for select to authenticated using (public.papel_atual(barbearia_id) = 'dono');

-- =====================================================================
-- 4. Fila, mensagens e eventos (só servidor)
-- =====================================================================

create or replace function public.config_ligado(p_barbearia uuid, p_chave text, p_padrao boolean)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select lower(c.valor #>> '{}') in ('true','1') from public.config c
                   where c.barbearia_id = p_barbearia and c.chave = p_chave), p_padrao);
$$;

-- devolve o mesmo instante, ou o fim do silêncio se cair dentro dele
create or replace function public.fora_do_silencio(p_barbearia uuid, p_quando timestamptz)
returns timestamptz language plpgsql stable security definer set search_path = public as $$
declare v_fuso text; v_ini time; v_fim time; v_local timestamp; v_hora time; v_dia date;
begin
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  select silencio_inicio, silencio_fim into v_ini, v_fim from public.ia_config where barbearia_id = p_barbearia;
  v_ini := coalesce(v_ini, '21:00'); v_fim := coalesce(v_fim, '08:00');
  v_local := p_quando at time zone v_fuso; v_hora := v_local::time; v_dia := v_local::date;
  if v_ini = v_fim then return p_quando; end if;
  if v_ini < v_fim then
    if v_hora >= v_ini and v_hora < v_fim then return (v_dia + v_fim) at time zone v_fuso; end if;
    return p_quando;
  end if;
  if v_hora >= v_ini then return (v_dia + 1 + v_fim) at time zone v_fuso; end if;
  if v_hora < v_fim then return (v_dia + v_fim) at time zone v_fuso; end if;
  return p_quando;
end $$;

-- número do barbeiro, se houver; senão o da barbearia (nunca o de outro barbeiro)
create or replace function public.escolher_conexao(p_barbearia uuid, p_unidade uuid, p_barbeiro uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.conexoes_whatsapp
  where barbearia_id = p_barbearia and (barbeiro_id is null or barbeiro_id = p_barbeiro)
  order by (status = 'conectada') desc, (unidade_id is not distinct from p_unidade) desc,
           (barbeiro_id is not null) desc, criado_em, id
  limit 1;
$$;

create or replace function public.contato_bloqueado(p_barbearia uuid, p_telefone text)
returns text language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.clientes where barbearia_id = p_barbearia and telefone = p_telefone
                 and not aceita_mensagens) then 'nao_aceita_mensagens'
    when exists (select 1 from public.clientes where barbearia_id = p_barbearia and telefone = p_telefone
                 and contato_pessoal)
      or exists (select 1 from public.conversas where barbearia_id = p_barbearia and telefone = p_telefone
                 and contato_pessoal) then 'contato_pessoal'
  end;
$$;

-- devolve {id, repetida, recusa, agendar_para}; recusa preenchida = nada entrou na fila
create or replace function public.enfileirar_mensagem(
  p_barbearia uuid, p_conexao uuid, p_telefone text, p_texto text, p_motivo text,
  p_cliente uuid default null, p_agendar_para timestamptz default null, p_chave text default null,
  p_agendamento uuid default null, p_expira_em timestamptz default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_tel text; v_cliente uuid := p_cliente; v_id uuid; v_quando timestamptz; v_proativa boolean;
  v_recusa text; x public.conexoes_whatsapp; v_fuso text; v_qtd int;
begin
  if p_motivo is null or p_motivo not in
     ('lembrete','confirmacao','tapa_furo','retorno','pos_corte','pesquisa','promocao','aniversario') then
    raise exception 'Motivo de envio inválido';
  end if;
  if btrim(coalesce(p_texto, '')) = '' then raise exception 'Mensagem vazia'; end if;
  if p_cliente is not null then
    select telefone into v_tel from public.clientes where id = p_cliente and barbearia_id = p_barbearia;
    if not found then raise exception 'Cliente não encontrado'; end if;
  end if;
  v_tel := coalesce(public.normalizar_telefone(p_telefone), v_tel);
  if v_tel is null then raise exception 'Telefone inválido'; end if;
  if v_cliente is null then
    select id into v_cliente from public.clientes where barbearia_id = p_barbearia and telefone = v_tel;
  end if;

  -- trava por telefone (teto de 7 dias) e por conexão (limite do dia)
  perform pg_advisory_xact_lock(hashtextextended(p_barbearia::text || v_tel, 2));
  if p_chave is not null then
    select id into v_id from public.fila_envio where barbearia_id = p_barbearia and chave = p_chave;
  else
    select id into v_id from public.fila_envio where barbearia_id = p_barbearia and telefone = v_tel
      and motivo = p_motivo and texto = p_texto and status in ('pendente','enviando') limit 1;
  end if;
  if v_id is not null then return jsonb_build_object('id', v_id, 'repetida', true, 'recusa', null); end if;

  select * into x from public.conexoes_whatsapp
  where id = p_conexao and barbearia_id = p_barbearia for no key update;
  if x.id is null then raise exception 'Conexão de WhatsApp não encontrada'; end if;

  v_recusa := public.contato_bloqueado(p_barbearia, v_tel);
  v_proativa := p_motivo not in ('lembrete','confirmacao');
  v_quando := public.fora_do_silencio(p_barbearia, coalesce(p_agendar_para, now()));
  if v_recusa is null and p_expira_em is not null and v_quando >= p_expira_em then v_recusa := 'fora_do_prazo'; end if;
  if v_recusa is null and v_proativa then
    select fuso into v_fuso from public.barbearias where id = p_barbearia;
    if exists (select 1 from public.fila_envio f where f.barbearia_id = p_barbearia and f.telefone = v_tel
         and f.proativa and f.status not in ('cancelado','falhou')
         and coalesce(f.enviado_em, f.agendar_para) > v_quando - interval '7 days'
         and coalesce(f.enviado_em, f.agendar_para) < v_quando + interval '7 days') then
      v_recusa := 'teto_7_dias';
    else
      select count(*) into v_qtd from public.fila_envio f where f.conexao_id = x.id
        and f.proativa and f.status not in ('cancelado','falhou')
        and (coalesce(f.enviado_em, f.agendar_para) at time zone v_fuso)::date = (v_quando at time zone v_fuso)::date;
      if v_qtd >= x.limite_proativo_dia then v_recusa := 'limite_diario'; end if;
    end if;
  end if;
  if v_recusa is not null then
    return jsonb_build_object('id', null, 'repetida', false, 'recusa', v_recusa);
  end if;

  insert into public.fila_envio (barbearia_id, unidade_id, conexao_id, cliente_id, agendamento_id, telefone, texto,
                                 motivo, proativa, chave, agendar_para, expira_em)
  values (p_barbearia, x.unidade_id, x.id, v_cliente, p_agendamento, v_tel, p_texto, p_motivo, v_proativa,
          p_chave, v_quando, p_expira_em)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'repetida', false, 'recusa', null, 'agendar_para', v_quando);
end $$;

-- um item por conexão a cada chamada, com intervalo aleatório de 20 a 90 segundos
create or replace function public.pegar_lote_envio(p_limite int default 10)
returns table (id uuid, barbearia_id uuid, conexao_id uuid, instancia text, telefone text, texto text,
               motivo text, tentativas int)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare c record; f public.fila_envio; v_quando timestamptz; v_n int := 0;
begin
  -- travado há mais de 5 minutos: o trabalhador morreu no meio
  update public.fila_envio q set status = case when q.tentativas >= 3 then 'falhou' else 'pendente' end,
    travado_em = null, erro = 'envio travado'
  where q.id in (select s.id from public.fila_envio s where s.status = 'enviando'
                 and s.travado_em < now() - interval '5 minutes' for update skip locked);
  update public.fila_envio q set status = 'cancelado', erro = 'fora do prazo'
  where q.id in (select s.id from public.fila_envio s where s.status = 'pendente'
                 and s.expira_em <= now() for update skip locked);

  for c in
    select x.id, x.instancia from public.conexoes_whatsapp x
    where x.status = 'conectada' and (x.proximo_envio_em is null or x.proximo_envio_em <= now())
      and exists (select 1 from public.fila_envio q where q.conexao_id = x.id
                  and q.status = 'pendente' and q.agendar_para <= now())
    order by x.proximo_envio_em nulls first, x.id
    for no key update of x skip locked
  loop
    exit when v_n >= greatest(coalesce(p_limite, 10), 0);
    loop
      select * into f from public.fila_envio q
      where q.conexao_id = c.id and q.status = 'pendente' and q.agendar_para <= now()
      order by case q.motivo when 'tapa_furo' then 0 when 'confirmacao' then 1 when 'lembrete' then 2 else 3 end,
               q.agendar_para, q.criado_em
      limit 1 for update skip locked;
      exit when f.id is null;
      if public.contato_bloqueado(f.barbearia_id, f.telefone) is not null then
        update public.fila_envio q set status = 'cancelado', erro = 'contato não recebe mensagens' where q.id = f.id;
        continue;
      end if;
      v_quando := public.fora_do_silencio(f.barbearia_id, now());
      if v_quando > now() then
        update public.fila_envio q set agendar_para = v_quando where q.id = f.id;
        continue;
      end if;
      update public.fila_envio q set status = 'enviando', travado_em = now(), tentativas = q.tentativas + 1
      where q.id = f.id;
      update public.conexoes_whatsapp x set proximo_envio_em = now() + make_interval(secs => 20 + random() * 70)
      where x.id = c.id;
      id := f.id; barbearia_id := f.barbearia_id; conexao_id := c.id; instancia := c.instancia;
      telefone := f.telefone; texto := f.texto; motivo := f.motivo; tentativas := f.tentativas + 1;
      v_n := v_n + 1;
      return next;
      exit;
    end loop;
  end loop;
end $$;

-- grava a mensagem uma vez por wa_id; resposta humana pausa a IA na conversa
create or replace function public.registrar_mensagem(
  p_barbearia uuid, p_conexao uuid, p_telefone text, p_direcao text, p_autor text, p_tipo text default 'texto',
  p_texto text default null, p_wa_id text default null, p_midia_url text default null,
  p_nome_contato text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_tel text; x public.conexoes_whatsapp; c public.conversas; m public.mensagens;
  v_cliente uuid; v_id uuid; v_autor text := p_autor; v_nova boolean := true; v_pode boolean; v_dito text;
begin
  if p_direcao is null or p_direcao not in ('entrada','saida') or p_autor is null
     or (p_direcao = 'entrada') <> (p_autor = 'cliente') or p_autor not in ('cliente','ia','humano') then
    raise exception 'Direção ou autor inválidos';
  end if;
  v_tel := public.normalizar_telefone(p_telefone);
  if v_tel is null then raise exception 'Telefone inválido'; end if;
  select * into x from public.conexoes_whatsapp where id = p_conexao and barbearia_id = p_barbearia;
  if x.id is null then raise exception 'Conexão de WhatsApp não encontrada'; end if;
  select id into v_cliente from public.clientes where barbearia_id = p_barbearia and telefone = v_tel;

  insert into public.conversas as k (barbearia_id, unidade_id, conexao_id, cliente_id, telefone, nome_contato)
  values (p_barbearia, x.unidade_id, x.id, v_cliente, v_tel, p_nome_contato)
  on conflict (conexao_id, telefone) do update
    set cliente_id = coalesce(k.cliente_id, excluded.cliente_id),
        nome_contato = coalesce(excluded.nome_contato, k.nome_contato)
  returning * into c;

  if p_wa_id is not null then
    select * into m from public.mensagens where conexao_id = x.id and wa_id = p_wa_id;
  end if;
  if m.id is not null then
    v_nova := false; v_id := m.id;
    -- o eco chegou antes: a mensagem era da Fran, então desfaz a pausa
    if m.autor = 'humano' and p_autor = 'ia' then
      update public.mensagens set autor = 'ia' where id = m.id;
      update public.conversas set ia_pausada_ate = null, pausa_mensagem_id = null
      where id = c.id and pausa_mensagem_id = m.id returning * into c;
    end if;
  else
    -- eco de um item da fila que ainda está saindo não é resposta humana
    if v_autor = 'humano' and exists (select 1 from public.fila_envio where conexao_id = x.id and telefone = v_tel
         and status = 'enviando' and texto = p_texto) then
      v_autor := 'ia';
    end if;
    insert into public.mensagens (barbearia_id, unidade_id, conexao_id, conversa_id, direcao, autor, tipo,
                                  texto, midia_url, wa_id)
    values (p_barbearia, c.unidade_id, x.id, c.id, p_direcao, v_autor, coalesce(p_tipo, 'texto'),
            p_texto, p_midia_url, p_wa_id)
    returning id into v_id;
    update public.conversas set ultima_mensagem_em = now() where id = c.id;
    if v_autor = 'humano' then
      update public.conversas set
        ia_pausada_ate = now() + make_interval(mins => public.config_numero(p_barbearia, 'ia_pausa_humano_min', 30)::int),
        pausa_mensagem_id = v_id, aguardando_humano = false
      where id = c.id returning * into c;
    end if;
    -- "sair" ou "não quero receber"
    if p_direcao = 'entrada' then
      v_dito := btrim(public.texto_busca(coalesce(p_texto, '')), ' .!');
      if v_dito in ('sair','parar de receber') or v_dito like 'nao quero receber%' then
        update public.clientes set aceita_mensagens = false where barbearia_id = p_barbearia and telefone = v_tel;
        update public.fila_envio set status = 'cancelado', erro = 'cliente pediu para sair'
        where barbearia_id = p_barbearia and telefone = v_tel and status = 'pendente';
      end if;
    end if;
  end if;

  v_pode := p_direcao = 'entrada' and v_nova and x.modo_ia <> 'desligada' and not c.contato_pessoal
    and not c.aguardando_humano and coalesce(c.ia_pausada_ate, '-infinity') <= now()
    and not exists (select 1 from public.clientes where id = c.cliente_id and contato_pessoal);
  return jsonb_build_object('mensagem_id', v_id, 'conversa_id', c.id, 'cliente_id', c.cliente_id,
    'duplicada', not v_nova, 'ia_pode_responder', v_pode);
end $$;

create or replace function public.marcar_enviado(p_id uuid, p_wa_id text default null)
returns void language plpgsql security definer set search_path = public as $$
declare f public.fila_envio;
begin
  select * into f from public.fila_envio where id = p_id for update;
  if f.id is null then raise exception 'Envio não encontrado'; end if;
  if f.status = 'enviado' then return; end if;
  if f.tentativas = 0 then raise exception 'Este envio não foi retirado da fila'; end if;
  -- grava antes de mudar o status, para o eco ser reconhecido
  perform public.registrar_mensagem(f.barbearia_id, f.conexao_id, f.telefone, 'saida', 'ia', 'texto', f.texto, p_wa_id);
  update public.fila_envio set status = 'enviado', enviado_em = now(), wa_id = p_wa_id, travado_em = null, erro = null
  where id = f.id;
end $$;

-- até 3 tentativas; repetida não conta de novo
create or replace function public.marcar_falha(p_id uuid, p_erro text default null)
returns text language plpgsql security definer set search_path = public as $$
declare f public.fila_envio; v_status text;
begin
  select * into f from public.fila_envio where id = p_id for update;
  if f.id is null then raise exception 'Envio não encontrado'; end if;
  if f.status <> 'enviando' then return f.status; end if;
  v_status := case when f.tentativas >= 3 then 'falhou' else 'pendente' end;
  update public.fila_envio set status = v_status, travado_em = null, erro = p_erro,
    agendar_para = now() + make_interval(mins => 2 * f.tentativas)
  where id = f.id;
  if v_status = 'falhou' then
    insert into public.logs_erro (barbearia_id, funcao, mensagem, contexto)
    values (f.barbearia_id, 'fila_envio', coalesce(p_erro, 'falha no envio'), jsonb_build_object('fila_id', f.id));
  end if;
  return v_status;
end $$;

-- true = aviso novo, pode processar
create or replace function public.registrar_evento_webhook(
  p_barbearia uuid, p_origem text, p_evento_id text, p_corpo jsonb default null)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if btrim(coalesce(p_origem, '')) = '' or btrim(coalesce(p_evento_id, '')) = '' then
    raise exception 'Informe a origem e o id do evento';
  end if;
  insert into public.eventos_webhook (barbearia_id, origem, evento_id, corpo)
  values (p_barbearia, p_origem, p_evento_id, p_corpo)
  on conflict (origem, evento_id) do nothing;
  return found;
end $$;

create or replace function public.registrar_uso_ia(
  p_barbearia uuid, p_tipo text, p_entrada bigint, p_saida bigint, p_custo numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if btrim(coalesce(p_tipo, '')) = '' or p_entrada is null or p_saida is null or p_custo is null
     or p_entrada < 0 or p_saida < 0 or p_custo < 0 then
    raise exception 'Uso de IA inválido';
  end if;
  insert into public.ia_uso as u (barbearia_id, dia, tipo, tokens_entrada, tokens_saida, custo)
  select b.id, (now() at time zone b.fuso)::date, p_tipo, p_entrada, p_saida, p_custo
  from public.barbearias b where b.id = p_barbearia
  on conflict (barbearia_id, dia, tipo) do update set tokens_entrada = u.tokens_entrada + excluded.tokens_entrada,
    tokens_saida = u.tokens_saida + excluded.tokens_saida, custo = u.custo + excluded.custo;
  if not found then raise exception 'Barbearia não encontrada'; end if;
end $$;

-- confirmação na hora (marcado pelo painel), lembretes de 24 h e 2 h e pergunta de confirmação
create or replace function public.enfileirar_lembretes(p_agora timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare
  r record; v_n int := 0; v_h1 numeric; v_h2 numeric; v_conexao uuid; v_tipo text; v_motivo text;
  v_texto text; v_quando text; v_res jsonb; v_marcado timestamptz;
begin
  for r in
    select a.*, b.fuso, b.nome as barbearia, br.nome as barbeiro, k.nome as cliente, k.telefone, u.endereco
    from public.agendamentos a
    join public.barbearias b on b.id = a.barbearia_id
    join public.barbeiros br on br.id = a.barbeiro_id
    join public.clientes k on k.id = a.cliente_id
    join public.unidades u on u.id = a.unidade_id
    where a.status in ('agendado','confirmado') and a.inicio > p_agora and k.telefone is not null
      and k.aceita_mensagens and not k.contato_pessoal
      and (a.inicio <= p_agora + interval '8 days' or a.marcado_em > p_agora - interval '30 minutes')
    order by a.inicio, a.id
  loop
    v_h1 := public.config_numero(r.barbearia_id, 'lembrete_1_horas', 24);
    v_h2 := public.config_numero(r.barbearia_id, 'lembrete_2_horas', 2);
    v_marcado := coalesce(r.marcado_em, r.criado_em);
    v_conexao := public.escolher_conexao(r.barbearia_id, r.unidade_id, r.barbeiro_id);
    continue when v_conexao is null;
    v_quando := to_char(r.inicio at time zone r.fuso, 'DD/MM "às" HH24:MI');

    foreach v_tipo in array array['marcado','antes1','antes2'] loop
      v_motivo := 'lembrete';
      if v_tipo = 'marcado' then
        continue when not (r.origem = 'painel' and v_marcado > p_agora - interval '30 minutes'
          and public.config_ligado(r.barbearia_id, 'confirmacao_na_hora', true));
        v_motivo := 'confirmacao';
        v_texto := format('Oi, %s! Seu horário na %s está marcado: %s com %s.%s',
          split_part(r.cliente, ' ', 1), r.barbearia, v_quando, r.barbeiro,
          coalesce(' Endereço: ' || r.endereco, ''));
      elsif v_tipo = 'antes1' then
        continue when not (p_agora >= r.inicio - make_interval(secs => v_h1 * 3600)
          and p_agora < r.inicio - make_interval(secs => v_h2 * 3600)
          and v_marcado <= r.inicio - make_interval(secs => v_h1 * 3600));
        if r.status = 'agendado'
           and r.inicio - v_marcado > make_interval(days => public.config_numero(r.barbearia_id, 'confirmacao_dias', 3)::int) then
          v_motivo := 'confirmacao';
          v_texto := format('Oi, %s! Posso confirmar seu horário de %s com %s? Responde sim ou não.',
            split_part(r.cliente, ' ', 1), v_quando, r.barbeiro);
        else
          v_texto := format('Oi, %s! Lembrete do seu horário: %s com %s.',
            split_part(r.cliente, ' ', 1), v_quando, r.barbeiro);
        end if;
      else
        continue when not (p_agora >= r.inicio - make_interval(secs => v_h2 * 3600)
          and v_marcado <= r.inicio - make_interval(secs => v_h2 * 3600));
        v_texto := format('%s, seu horário é daqui a pouco: %s com %s. Te esperamos!',
          split_part(r.cliente, ' ', 1), v_quando, r.barbeiro);
      end if;
      v_res := public.enfileirar_mensagem(r.barbearia_id, v_conexao, r.telefone, v_texto, v_motivo, r.cliente_id,
        p_agora, format('%s:%s:%s', v_tipo, r.id, extract(epoch from r.inicio)::bigint), r.id, r.inicio);
      if v_res->>'id' is not null and not (v_res->>'repetida')::boolean then v_n := v_n + 1; end if;
    end loop;
  end loop;
  return v_n;
end $$;

-- =====================================================================
-- 5. Execução das funções
-- =====================================================================
revoke all on function
  public.agenda_horarios_livres(uuid, uuid, uuid[], uuid, date),
  public.agenda_criar(uuid, uuid, uuid, uuid[], uuid, timestamptz, boolean, text),
  public.agenda_remarcar(uuid, timestamptz, uuid), public.agenda_confirmar(uuid),
  public.agenda_cancelar(uuid, text, uuid), public.srv_conferir_unidade(uuid, uuid),
  public.srv_pegar_agendamento(uuid, uuid, uuid), public.agendamentos_marcado_em(), public.preencher_unidade(),
  public.conexoes_normalizar(), public.agendamentos_cancelar_avisos(), public.config_ligado(uuid, text, boolean),
  public.fora_do_silencio(uuid, timestamptz), public.escolher_conexao(uuid, uuid, uuid),
  public.contato_bloqueado(uuid, text)
  from public, anon, authenticated;

do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('srv_horarios_livres','srv_criar_agendamento','srv_remarcar_agendamento',
      'srv_cancelar_agendamento','srv_confirmar_agendamento','enfileirar_mensagem','pegar_lote_envio',
      'marcar_enviado','marcar_falha','registrar_evento_webhook','registrar_mensagem','registrar_uso_ia',
      'enfileirar_lembretes')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
