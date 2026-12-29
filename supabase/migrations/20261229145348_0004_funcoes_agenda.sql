-- 0004: funções da agenda (tarefas 1.3 e 1.4)

-- ===== auxiliares internas (sem execução para usuários) =====

-- confere que quem chama é membro com um dos papéis; devolve o papel
create or replace function public.exigir_papel(p_barbearia uuid, p_papeis text[])
returns text language plpgsql stable security definer set search_path = public as $$
declare v text;
begin
  v := public.papel_atual(p_barbearia);
  if v is null then raise exception 'Sem acesso a esta barbearia'; end if;
  if not (v = any (p_papeis)) then raise exception 'Seu perfil não permite esta ação'; end if;
  return v;
end $$;

-- barbeiro só age no que é dele
create or replace function public.exigir_dono_do_registro(p_barbearia uuid, p_papel text, p_barbeiro uuid)
returns void language plpgsql stable security definer set search_path = public as $$
declare v uuid;
begin
  if p_papel <> 'barbeiro' then return; end if;
  v := public.meu_barbeiro_id(p_barbearia);
  if v is null or p_barbeiro is distinct from v then
    raise exception 'Barbeiro só pode mexer no que é dele';
  end if;
end $$;

create or replace function public.config_numero(p_barbearia uuid, p_chave text, p_padrao numeric)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select (c.valor #>> '{}')::numeric from public.config c
                   where c.barbearia_id = p_barbearia and c.chave = p_chave), p_padrao);
$$;

-- duração somada com a exceção do barbeiro; null se ele não faz algum serviço
create or replace function public.duracao_servicos(p_barbearia uuid, p_servicos uuid[], p_barbeiro uuid)
returns int language plpgsql stable security definer set search_path = public as $$
declare v_total int; v_ok int;
begin
  if coalesce(cardinality(p_servicos), 0) = 0 then
    raise exception 'Escolha pelo menos um serviço';
  end if;
  select sum(coalesce(sb.duracao_min, s.duracao_min)), count(*) filter (where coalesce(sb.faz, true))
    into v_total, v_ok
  from unnest(p_servicos) x(id)
  join public.servicos s on s.id = x.id and s.barbearia_id = p_barbearia and s.ativo
  left join public.servico_barbeiro sb on sb.servico_id = s.id and sb.barbeiro_id = p_barbeiro;
  if v_ok is distinct from cardinality(p_servicos) then return null; end if;
  return v_total;
end $$;

create or replace function public.conferir_servicos(p_barbearia uuid, p_servicos uuid[])
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if coalesce(cardinality(p_servicos), 0) = 0 then
    raise exception 'Escolha pelo menos um serviço';
  end if;
  if exists (select 1 from unnest(p_servicos) x(id) where not exists
             (select 1 from public.servicos s where s.id = x.id and s.barbearia_id = p_barbearia and s.ativo)) then
    raise exception 'Serviço não encontrado ou inativo';
  end if;
end $$;

-- o intervalo cabe na jornada, fora da pausa e dos bloqueios?
create or replace function public.cabe_na_jornada(p_unidade uuid, p_barbeiro uuid, p_inicio timestamptz, p_fim timestamptz)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.unidades u
    join public.barbearias b on b.id = u.barbearia_id
    cross join lateral (select (p_inicio at time zone b.fuso)::date as dia) d
    join public.horarios_trabalho h on h.unidade_id = u.id and h.barbeiro_id = p_barbeiro
         and h.dia_semana = extract(dow from d.dia)
    where u.id = p_unidade
      and p_inicio >= (d.dia + h.inicio) at time zone b.fuso
      and p_fim    <= (d.dia + h.fim) at time zone b.fuso
      and (h.pausa_inicio is null
           or p_fim <= (d.dia + h.pausa_inicio) at time zone b.fuso
           or p_inicio >= (d.dia + h.pausa_fim) at time zone b.fuso)
  ) and not exists (
    select 1 from public.bloqueios q
    where q.barbeiro_id = p_barbeiro and (q.unidade_id is null or q.unidade_id = p_unidade)
      and q.inicio < p_fim and q.fim > p_inicio
  );
$$;

-- ===== horários livres =====
create or replace function public.horarios_livres(p_unidade uuid, p_servicos uuid[], p_barbeiro uuid, p_dia date)
returns table (barbeiro_id uuid, inicio timestamptz)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_barbearia uuid;
  v_fuso text;
  v_passo int;
  v_minimo timestamptz;
begin
  select u.barbearia_id, b.fuso into v_barbearia, v_fuso
  from public.unidades u join public.barbearias b on b.id = u.barbearia_id where u.id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  perform public.conferir_servicos(v_barbearia, p_servicos);
  if p_dia is null then raise exception 'Informe o dia'; end if;

  v_passo := public.config_numero(v_barbearia, 'agenda_passo_min', 15);
  if v_passo < 5 or v_passo % 5 <> 0 then v_passo := 15; end if;
  v_minimo := now() + make_interval(mins => public.config_numero(v_barbearia, 'agenda_antecedencia_min', 0)::int);

  return query
  select br.id, s.ini
  from public.barbeiros br
  cross join lateral (select public.duracao_servicos(v_barbearia, p_servicos, br.id) as dur) d
  join public.horarios_trabalho h on h.barbeiro_id = br.id and h.unidade_id = p_unidade
       and h.dia_semana = extract(dow from p_dia)
  cross join lateral generate_series(
       (p_dia + h.inicio) at time zone v_fuso,
       (p_dia + h.fim) at time zone v_fuso - make_interval(mins => d.dur),
       make_interval(mins => v_passo)) as s(ini)
  where br.barbearia_id = v_barbearia and br.ativo and d.dur is not null
    and (p_barbeiro is null or br.id = p_barbeiro)
    and s.ini >= v_minimo
    and public.cabe_na_jornada(p_unidade, br.id, s.ini, s.ini + make_interval(mins => d.dur))
    and not exists (select 1 from public.agendamentos a
         where a.barbeiro_id = br.id and a.status not in ('cancelado','faltou')
           and tstzrange(a.inicio, a.fim) && tstzrange(s.ini, s.ini + make_interval(mins => d.dur)))
  order by s.ini, br.ordem_rodizio, br.id;
end $$;

-- ===== criar =====
create or replace function public.criar_agendamento(
  p_unidade uuid, p_cliente uuid, p_servicos uuid[], p_barbeiro uuid, p_inicio timestamptz,
  p_barbeiro_escolhido boolean default true, p_origem text default 'painel')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_barbearia uuid; v_fuso text; v_papel text; v_barbeiro uuid := p_barbeiro;
  v_id uuid; v_dur int; v_fim timestamptz; c record; v_ocupado boolean := false;
begin
  select u.barbearia_id, b.fuso into v_barbearia, v_fuso
  from public.unidades u join public.barbearias b on b.id = u.barbearia_id where u.id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  v_papel := public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  if v_papel = 'barbeiro' then
    v_barbeiro := coalesce(v_barbeiro, public.meu_barbeiro_id(v_barbearia));
    perform public.exigir_dono_do_registro(v_barbearia, v_papel, v_barbeiro);
  end if;
  perform public.conferir_servicos(v_barbearia, p_servicos);
  if p_inicio is null or extract(epoch from p_inicio)::bigint % 300 <> 0 then
    raise exception 'O horário precisa ser em múltiplos de 5 minutos';
  end if;
  if p_cliente is not null and not exists
     (select 1 from public.clientes where id = p_cliente and barbearia_id = v_barbearia) then
    raise exception 'Cliente não encontrado';
  end if;
  if coalesce(p_origem, 'painel') in ('ia','link')
     and p_inicio < now() + make_interval(mins => public.config_numero(v_barbearia, 'agenda_antecedencia_min', 0)::int) then
    raise exception 'Horário com antecedência menor que a permitida';
  end if;

  -- sem preferência: evita que a chamada repetida marque o mesmo cliente com outro barbeiro
  if v_barbeiro is null and p_cliente is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_cliente::text, 0));
    if exists (select 1 from public.agendamentos a where a.cliente_id = p_cliente
               and a.status not in ('cancelado','faltou') and a.inicio <= p_inicio and a.fim > p_inicio) then
      raise exception 'Este cliente já tem um horário nesse período';
    end if;
  end if;

  for c in
    select br.id from public.barbeiros br
    where br.barbearia_id = v_barbearia and br.ativo and (v_barbeiro is null or br.id = v_barbeiro)
    order by (select count(*) from public.agendamentos a where a.barbeiro_id = br.id
                and a.status not in ('cancelado','faltou')
                and (a.inicio at time zone v_fuso)::date = (p_inicio at time zone v_fuso)::date),
             br.ordem_rodizio, br.id
  loop
    v_dur := public.duracao_servicos(v_barbearia, p_servicos, c.id);
    continue when v_dur is null;
    v_fim := p_inicio + make_interval(mins => v_dur);
    continue when not public.cabe_na_jornada(p_unidade, c.id, p_inicio, v_fim);
    begin
      insert into public.agendamentos (barbearia_id, unidade_id, cliente_id, barbeiro_id, inicio, fim,
                                       origem, barbeiro_escolhido)
      values (v_barbearia, p_unidade, p_cliente, c.id, p_inicio, v_fim, coalesce(p_origem, 'painel'),
              p_barbeiro is not null and coalesce(p_barbeiro_escolhido, true))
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
  select v_barbearia, p_unidade, v_id, s.id, coalesce(sb.preco, s.preco), coalesce(sb.duracao_min, s.duracao_min)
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

-- trava a linha e confere acesso
create or replace function public.pegar_agendamento(p_agendamento uuid)
returns public.agendamentos language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; v_papel text;
begin
  select * into a from public.agendamentos where id = p_agendamento;
  if a.id is null then raise exception 'Agendamento não encontrado'; end if;
  v_papel := public.exigir_papel(a.barbearia_id, array['dono','gerente','recepcao','barbeiro']);
  perform public.exigir_dono_do_registro(a.barbearia_id, v_papel, a.barbeiro_id);
  select * into a from public.agendamentos where id = p_agendamento for update;
  return a;
end $$;

create or replace function public.remarcar_agendamento(p_agendamento uuid, p_inicio timestamptz, p_barbeiro uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; v_novo uuid; v_dur int; v_servicos uuid[]; v_fim timestamptz;
begin
  a := public.pegar_agendamento(p_agendamento);
  if a.status not in ('agendado','confirmado') then
    raise exception 'Só dá para remarcar horário agendado ou confirmado';
  end if;
  if p_inicio is null or extract(epoch from p_inicio)::bigint % 300 <> 0 then
    raise exception 'O horário precisa ser em múltiplos de 5 minutos';
  end if;
  v_novo := coalesce(p_barbeiro, a.barbeiro_id);
  perform public.exigir_dono_do_registro(a.barbearia_id, public.papel_atual(a.barbearia_id), v_novo);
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

create or replace function public.confirmar_agendamento(p_agendamento uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.pegar_agendamento(p_agendamento);
  if a.status = 'confirmado' then return; end if;
  if a.status <> 'agendado' then raise exception 'Só dá para confirmar horário agendado'; end if;
  update public.agendamentos set status = 'confirmado' where id = a.id;
end $$;

create or replace function public.cancelar_agendamento(p_agendamento uuid, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.pegar_agendamento(p_agendamento);
  if a.status = 'cancelado' then raise exception 'Este horário já foi cancelado'; end if;
  if a.status not in ('agendado','confirmado') then
    raise exception 'Só dá para cancelar horário agendado ou confirmado';
  end if;
  update public.agendamentos set status = 'cancelado', motivo_cancelamento = p_motivo,
    cancelado_por = auth.uid(), cancelado_em = now()
  where id = a.id;
end $$;

create or replace function public.marcar_falta(p_agendamento uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.pegar_agendamento(p_agendamento);
  if a.status = 'faltou' then raise exception 'A falta deste horário já foi marcada'; end if;
  if a.status not in ('agendado','confirmado') then
    raise exception 'Só dá para marcar falta em horário agendado ou confirmado';
  end if;
  if a.inicio > now() then raise exception 'O horário ainda não chegou'; end if;
  update public.agendamentos set status = 'faltou' where id = a.id;
  update public.clientes set faltas = faltas + 1 where id = a.cliente_id;
end $$;

create or replace function public.proximo_numero_comanda(p_barbearia uuid)
returns int language sql security definer set search_path = public as $$
  insert into public.comanda_contadores as c (barbearia_id, ultimo) values (p_barbearia, 1)
  on conflict (barbearia_id) do update set ultimo = c.ultimo + 1
  returning ultimo;
$$;

-- abre a comanda já com os serviços do horário; repetida devolve a mesma
create or replace function public.iniciar_atendimento(p_agendamento uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; v_comanda uuid;
begin
  a := public.pegar_agendamento(p_agendamento);
  if a.status = 'em_atendimento' then return a.comanda_id; end if;
  if a.status not in ('agendado','confirmado') then
    raise exception 'Este horário não pode ser iniciado (status: %)', a.status;
  end if;
  insert into public.comandas (barbearia_id, unidade_id, numero, cliente_id, barbeiro_id, agendamento_id)
  values (a.barbearia_id, a.unidade_id, public.proximo_numero_comanda(a.barbearia_id),
          a.cliente_id, a.barbeiro_id, a.id)
  returning id into v_comanda;
  insert into public.comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome,
                                    barbeiro_id, qtd, preco_unit, total)
  select a.barbearia_id, a.unidade_id, v_comanda, 'servico', g.servico_id, s.nome,
         a.barbeiro_id, 1, g.preco, g.preco
  from public.agendamento_servicos g join public.servicos s on s.id = g.servico_id
  where g.agendamento_id = a.id;
  update public.comandas c set subtotal = t.v, total = t.v
  from (select coalesce(sum(total), 0) v from public.comanda_itens where comanda_id = v_comanda) t
  where c.id = v_comanda;
  update public.agendamentos set status = 'em_atendimento', comanda_id = v_comanda where id = a.id;
  return v_comanda;
end $$;

create or replace function public.concluir_atendimento(p_agendamento uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.pegar_agendamento(p_agendamento);
  if a.status = 'concluido' then return; end if;
  if a.status <> 'em_atendimento' then raise exception 'O atendimento ainda não foi iniciado'; end if;
  update public.agendamentos set status = 'concluido' where id = a.id;
end $$;

-- ===== permissões de execução =====
revoke all on function
  public.exigir_papel(uuid, text[]), public.exigir_dono_do_registro(uuid, text, uuid),
  public.config_numero(uuid, text, numeric), public.duracao_servicos(uuid, uuid[], uuid),
  public.conferir_servicos(uuid, uuid[]), public.cabe_na_jornada(uuid, uuid, timestamptz, timestamptz),
  public.pegar_agendamento(uuid), public.proximo_numero_comanda(uuid)
  from public, anon, authenticated;

revoke all on function
  public.horarios_livres(uuid, uuid[], uuid, date),
  public.criar_agendamento(uuid, uuid, uuid[], uuid, timestamptz, boolean, text),
  public.remarcar_agendamento(uuid, timestamptz, uuid), public.confirmar_agendamento(uuid),
  public.cancelar_agendamento(uuid, text), public.marcar_falta(uuid),
  public.iniciar_atendimento(uuid), public.concluir_atendimento(uuid)
  from public, anon;
grant execute on function
  public.horarios_livres(uuid, uuid[], uuid, date),
  public.criar_agendamento(uuid, uuid, uuid[], uuid, timestamptz, boolean, text),
  public.remarcar_agendamento(uuid, timestamptz, uuid), public.confirmar_agendamento(uuid),
  public.cancelar_agendamento(uuid, text), public.marcar_falta(uuid),
  public.iniciar_atendimento(uuid), public.concluir_atendimento(uuid)
  to authenticated, service_role;
