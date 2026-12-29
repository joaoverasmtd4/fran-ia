-- 0022: fila, rodízio, totem e página pública de agendamento (Etapa 8). Só acréscimo.

alter table public.agendamentos add column if not exists chegou_em timestamptz;  -- check-in

-- ===== tabelas =====
create table if not exists public.fila (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  cliente_id uuid,
  nome text not null,
  telefone text,
  servico_id uuid not null,
  barbeiro_preferido_id uuid,
  barbeiro_id uuid,                -- quem chamou
  agendamento_id uuid,
  origem text not null default 'recepcao' check (origem in ('recepcao','totem','qr','whatsapp')),
  status text not null default 'aguardando' check (status in ('aguardando','chamado','atendido','desistiu')),
  entrou_em timestamptz not null default clock_timestamp(),
  chamado_em timestamptz,
  previsao_min int,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, cliente_id) references public.clientes (barbearia_id, id),
  foreign key (barbearia_id, servico_id) references public.servicos (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_preferido_id) references public.barbeiros (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id)
);
create index if not exists fila_espera_idx on public.fila (unidade_id, status, entrou_em);

-- menor posição = próximo da vez
create table if not exists public.rodizio (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  barbeiro_id uuid not null,
  posicao int not null,
  ultima_vez timestamptz,
  criado_em timestamptz not null default now(),
  unique (unidade_id, barbeiro_id),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id),
  foreign key (barbearia_id, barbeiro_id) references public.barbeiros (barbearia_id, id) on delete cascade
);

create table if not exists public.totens (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid not null,
  nome text not null,
  token_hash text not null unique,
  revogado_em timestamptz,
  ultimo_acesso timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, unidade_id) references public.unidades (barbearia_id, id)
);

do $$
declare t text;
begin
  foreach t in array array['fila','rodizio','totens'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists ler on public.%I', t);
  end loop;
  foreach t in array array['fila','rodizio'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy ler on public.%I for select to authenticated using (public.eh_membro(barbearia_id))', t);
  end loop;
end $$;
-- sem token_hash
grant select (id, barbearia_id, unidade_id, nome, revogado_em, ultimo_acesso, criado_em) on public.totens to authenticated;
create policy ler on public.totens for select to authenticated using (public.eh_gestor(barbearia_id));

-- ===== auxiliares internas =====
create or replace function public.sincronizar_rodizio(p_unidade uuid)
returns void language sql security definer set search_path = public as $$
  insert into public.rodizio (barbearia_id, unidade_id, barbeiro_id, posicao)
  select b.barbearia_id, p_unidade, b.id,
         coalesce((select max(posicao) from public.rodizio where unidade_id = p_unidade), 0)
         + row_number() over (order by b.ordem_rodizio, b.id)
  from public.barbeiros b join public.unidades u on u.barbearia_id = b.barbearia_id and u.id = p_unidade
  where b.ativo
    and exists (select 1 from public.horarios_trabalho h where h.barbeiro_id = b.id and h.unidade_id = p_unidade)
    and not exists (select 1 from public.rodizio r where r.unidade_id = p_unidade and r.barbeiro_id = b.id)
  on conflict (unidade_id, barbeiro_id) do nothing;
$$;

create or replace function public.rodizio_para_o_fim(p_unidade uuid, p_barbeiro uuid, p_atendeu boolean)
returns void language sql security definer set search_path = public as $$
  update public.rodizio r set
    posicao = case when r.posicao = m.maximo then r.posicao else m.maximo + 1 end,
    ultima_vez = case when p_atendeu then now() else r.ultima_vez end
  from (select max(posicao) as maximo from public.rodizio where unidade_id = p_unidade) m
  where r.unidade_id = p_unidade and r.barbeiro_id = p_barbeiro;
$$;

-- primeiro instante a partir de p_desde em que o serviço cabe sem atrasar ninguém; null = não cabe hoje
create or replace function public.proximo_livre(p_unidade uuid, p_barbeiro uuid, p_desde timestamptz, p_dur int)
returns timestamptz language plpgsql stable security definer set search_path = public as $$
declare t timestamptz := p_desde; v_fim timestamptz; v_prox timestamptz; v_fuso text; v_dia date; h record;
begin
  select b.fuso into v_fuso from public.unidades u join public.barbearias b on b.id = u.barbearia_id where u.id = p_unidade;
  v_dia := (p_desde at time zone v_fuso)::date;
  select * into h from public.horarios_trabalho
  where unidade_id = p_unidade and barbeiro_id = p_barbeiro and dia_semana = extract(dow from v_dia);
  if not found then return null; end if;
  t := greatest(t, (v_dia + h.inicio) at time zone v_fuso);
  for i in 1..200 loop
    v_fim := t + make_interval(mins => p_dur);
    if v_fim > (v_dia + h.fim) at time zone v_fuso then return null; end if;
    select max(x.fim) into v_prox from (
      select a.fim from public.agendamentos a where a.barbeiro_id = p_barbeiro
        and a.status not in ('cancelado','faltou') and a.inicio < v_fim and a.fim > t
      union all
      select q.fim from public.bloqueios q where q.barbeiro_id = p_barbeiro
        and (q.unidade_id is null or q.unidade_id = p_unidade) and q.inicio < v_fim and q.fim > t
      union all
      select (v_dia + h.pausa_fim) at time zone v_fuso where h.pausa_inicio is not null
        and (v_dia + h.pausa_inicio) at time zone v_fuso < v_fim and (v_dia + h.pausa_fim) at time zone v_fuso > t
    ) x;
    if v_prox is null then return t; end if;
    t := v_prox;
  end loop;
  return null;
end $$;

-- simula a fila em ordem de chegada
create or replace function public.fila_prever(p_unidade uuid, p_agora timestamptz)
returns table (fila_id uuid, posicao int, espera_min int, barbeiro_id uuid)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare e record; k record; v_cursor jsonb := '{}'; v_t timestamptz; v_melhor timestamptz;
  v_barb uuid; v_dur int; v_melhor_dur int; v_n int := 0; v_barbearia uuid;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  for e in select * from public.fila f where f.unidade_id = p_unidade and f.status = 'aguardando'
           order by f.entrou_em, f.id loop
    v_n := v_n + 1; v_melhor := null; v_barb := null;
    for k in select b.id from public.barbeiros b
             left join public.rodizio r on r.barbeiro_id = b.id and r.unidade_id = p_unidade
             where b.barbearia_id = v_barbearia and b.ativo
               and (e.barbeiro_preferido_id is null or b.id = e.barbeiro_preferido_id)
             order by r.posicao nulls last, b.ordem_rodizio, b.id loop
      v_dur := public.duracao_servicos(v_barbearia, array[e.servico_id], k.id);
      continue when v_dur is null;
      v_t := public.proximo_livre(p_unidade, k.id, greatest(p_agora, coalesce((v_cursor->>(k.id::text))::timestamptz, p_agora)), v_dur);
      if v_t is not null and (v_melhor is null or v_t < v_melhor) then
        v_melhor := v_t; v_barb := k.id; v_melhor_dur := v_dur;
      end if;
    end loop;
    if v_barb is not null then
      v_cursor := v_cursor || jsonb_build_object(v_barb::text, v_melhor + make_interval(mins => v_melhor_dur));
    end if;
    fila_id := e.id; posicao := v_n; barbeiro_id := v_barb;
    espera_min := ceil(extract(epoch from (v_melhor - p_agora)) / 60);
    return next;
  end loop;
end $$;

-- repetida (mesmo telefone ainda na fila) devolve a mesma entrada
create or replace function public.fila_inserir(
  p_unidade uuid, p_nome text, p_telefone text, p_servico uuid, p_barbeiro uuid, p_origem text, p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_tel text; v_cli uuid; v_id uuid; v_nome text := btrim(coalesce(p_nome, ''));
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_unidade::text, 25));
  if p_id is not null and exists (select 1 from public.fila where id = p_id and unidade_id = p_unidade) then return p_id; end if;
  if length(v_nome) < 2 then raise exception 'Informe o nome'; end if;
  if btrim(coalesce(p_telefone, '')) <> '' then
    v_tel := public.normalizar_telefone(p_telefone);
    if v_tel is null then raise exception 'Telefone inválido: informe um celular com DDD'; end if;
  end if;
  perform public.conferir_servicos(v_barbearia, array[p_servico]);
  if p_barbeiro is not null then
    if not exists (select 1 from public.barbeiros where id = p_barbeiro and barbearia_id = v_barbearia and ativo) then
      raise exception 'Barbeiro não encontrado ou inativo';
    end if;
    if public.duracao_servicos(v_barbearia, array[p_servico], p_barbeiro) is null then
      raise exception 'Esse barbeiro não faz o serviço';
    end if;
  end if;
  select id into v_id from public.fila where unidade_id = p_unidade and status = 'aguardando'
    and (telefone = v_tel or (v_tel is null and telefone is null and lower(nome) = lower(v_nome)));
  if v_id is not null then return v_id; end if;
  if v_tel is not null then
    insert into public.clientes (barbearia_id, nome, telefone) values (v_barbearia, v_nome, v_tel)
    on conflict (barbearia_id, telefone) do nothing;
    select id into v_cli from public.clientes where barbearia_id = v_barbearia and telefone = v_tel;
  end if;
  insert into public.fila (id, barbearia_id, unidade_id, cliente_id, nome, telefone, servico_id,
                           barbeiro_preferido_id, origem)
  values (coalesce(p_id, gen_random_uuid()), v_barbearia, p_unidade, v_cli, v_nome, v_tel, p_servico,
          p_barbeiro, coalesce(p_origem, 'recepcao'))
  returning id into v_id;
  perform public.sincronizar_rodizio(p_unidade);
  update public.fila f set previsao_min = x.espera_min
  from public.fila_prever(p_unidade, now()) x where f.id = v_id and x.fila_id = v_id;
  return v_id;
end $$;

-- chama o próximo que cabe agora, cria o horário (origem 'fila') e roda a vez
create or replace function public.fila_chamar(p_unidade uuid, p_barbeiro uuid, p_agora timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $$
declare e record; k record; f record; v_barbearia uuid; v_ini timestamptz; v_dur int; v_ag uuid;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  perform pg_advisory_xact_lock(hashtextextended(p_unidade::text, 25));
  perform public.sincronizar_rodizio(p_unidade);
  -- o barbeiro ainda não começou quem ele chamou: devolve o mesmo
  if p_barbeiro is not null then
    select x.id, x.barbeiro_id, x.agendamento_id, x.nome into f from public.fila x
    join public.agendamentos a on a.id = x.agendamento_id
    where x.unidade_id = p_unidade and x.barbeiro_id = p_barbeiro and x.status = 'chamado'
      and a.status in ('agendado','confirmado');
    if found then
      return jsonb_build_object('fila_id', f.id, 'barbeiro_id', f.barbeiro_id, 'agendamento_id', f.agendamento_id, 'nome', f.nome);
    end if;
  end if;
  v_ini := to_timestamp(ceil(extract(epoch from p_agora) / 300) * 300);

  for e in select * from public.fila where unidade_id = p_unidade and status = 'aguardando' order by entrou_em, id loop
    for k in select b.id from public.rodizio r join public.barbeiros b on b.id = r.barbeiro_id
             where r.unidade_id = p_unidade and b.ativo
               and (p_barbeiro is null or b.id = p_barbeiro)
               and (e.barbeiro_preferido_id is null or b.id = e.barbeiro_preferido_id)
               and not exists (select 1 from public.fila x join public.agendamentos a on a.id = x.agendamento_id
                               where x.barbeiro_id = b.id and x.status = 'chamado' and a.status in ('agendado','confirmado'))
             order by r.posicao loop
      v_dur := public.duracao_servicos(v_barbearia, array[e.servico_id], k.id);
      continue when v_dur is null;
      continue when public.proximo_livre(p_unidade, k.id, v_ini, v_dur) is distinct from v_ini;
      v_ag := public.criar_agendamento(p_unidade, e.cliente_id, array[e.servico_id], k.id, v_ini,
                                       e.barbeiro_preferido_id is not null, 'fila');
      update public.fila set status = 'chamado', barbeiro_id = k.id, agendamento_id = v_ag,
        chamado_em = now(), previsao_min = 0 where id = e.id;
      update public.agendamentos set chegou_em = e.entrou_em where id = v_ag;
      perform public.rodizio_para_o_fim(p_unidade, k.id, true);
      return jsonb_build_object('fila_id', e.id, 'barbeiro_id', k.id, 'agendamento_id', v_ag, 'nome', e.nome);
    end loop;
  end loop;
  return null;
end $$;

-- ===== funções da equipe =====
create or replace function public.entrar_na_fila(
  p_unidade uuid, p_nome text, p_telefone text, p_servico uuid,
  p_barbeiro uuid default null, p_origem text default 'recepcao', p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform public.exigir_equipe_ou_servidor(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  return public.fila_inserir(p_unidade, p_nome, p_telefone, p_servico, p_barbeiro, p_origem, p_id);
end $$;

create or replace function public.previsao_fila(p_unidade uuid)
returns table (fila_id uuid, posicao int, espera_min int, barbeiro_id uuid)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_barbearia uuid;
begin
  select u.barbearia_id into v_barbearia from public.unidades u where u.id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform public.exigir_equipe_ou_servidor(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  return query select * from public.fila_prever(p_unidade, now());
end $$;

create or replace function public.chamar_proximo(p_unidade uuid, p_barbeiro uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_papel text; v_b uuid := p_barbeiro;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  v_papel := public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  if v_papel = 'barbeiro' then
    v_b := coalesce(v_b, public.meu_barbeiro_id(v_barbearia));
    perform public.exigir_dono_do_registro(v_barbearia, v_papel, v_b);
  end if;
  return public.fila_chamar(p_unidade, v_b, now());
end $$;

create or replace function public.encerrar_fila(p_fila uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare f public.fila;
begin
  select * into f from public.fila where id = p_fila;
  if f.id is null then raise exception 'Entrada da fila não encontrada'; end if;
  perform public.exigir_papel(f.barbearia_id, array['dono','gerente','recepcao','barbeiro']);
  perform pg_advisory_xact_lock(hashtextextended(f.unidade_id::text, 25));
  select * into f from public.fila where id = p_fila for update;
  if p_status is null or p_status not in ('atendido','desistiu') then raise exception 'Situação inválida'; end if;
  if f.status = p_status then return; end if;
  if f.status in ('atendido','desistiu') then raise exception 'Esta entrada já foi encerrada'; end if;
  if p_status = 'desistiu' and exists (select 1 from public.agendamentos
       where id = f.agendamento_id and status in ('agendado','confirmado')) then
    perform public.cancelar_agendamento(f.agendamento_id, 'Desistiu da fila');
  end if;
  update public.fila set status = p_status where id = f.id;
end $$;

create or replace function public.vez_do_rodizio(p_unidade uuid)
returns table (barbeiro_id uuid, nome text, posicao int, ultima_vez timestamptz, livre boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare v_barbearia uuid;
begin
  select u.barbearia_id into v_barbearia from public.unidades u where u.id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform public.exigir_equipe_ou_servidor(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  perform public.sincronizar_rodizio(p_unidade);
  return query
  select b.id, b.nome, (row_number() over (order by r.posicao))::int, r.ultima_vez,
         public.cabe_na_jornada(p_unidade, b.id, now(), now() + interval '5 minutes')
         and not exists (select 1 from public.agendamentos a where a.barbeiro_id = b.id
              and a.status not in ('cancelado','faltou','concluido') and a.inicio <= now() and a.fim > now())
  from public.rodizio r join public.barbeiros b on b.id = r.barbeiro_id
  where r.unidade_id = p_unidade and b.ativo
  order by r.posicao;
end $$;

create or replace function public.passar_vez(p_unidade uuid, p_barbeiro uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_papel text;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  v_papel := public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  perform public.exigir_dono_do_registro(v_barbearia, v_papel, p_barbeiro);
  perform pg_advisory_xact_lock(hashtextextended(p_unidade::text, 25));
  perform public.sincronizar_rodizio(p_unidade);
  if not exists (select 1 from public.rodizio where unidade_id = p_unidade and barbeiro_id = p_barbeiro) then
    raise exception 'Barbeiro fora do rodízio desta unidade';
  end if;
  perform public.rodizio_para_o_fim(p_unidade, p_barbeiro, false);
end $$;

-- ===== totem =====
-- devolve o token uma única vez; o banco guarda só o hash
create or replace function public.criar_totem(p_unidade uuid, p_nome text, p_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_token text; v_id uuid;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente']);
  if p_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_id::text, 26));
    if exists (select 1 from public.totens where id = p_id and barbearia_id = v_barbearia) then
      return jsonb_build_object('id', p_id, 'token', null);
    end if;
  end if;
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Informe o nome do aparelho'; end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.totens (id, barbearia_id, unidade_id, nome, token_hash)
  values (coalesce(p_id, gen_random_uuid()), v_barbearia, p_unidade, btrim(p_nome),
          encode(sha256(convert_to(v_token, 'UTF8')), 'hex'))
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'token', v_token);
end $$;

create or replace function public.revogar_totem(p_totem uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid;
begin
  select barbearia_id into v_barbearia from public.totens where id = p_totem;
  if v_barbearia is null then raise exception 'Totem não encontrado'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente']);
  update public.totens set revogado_em = coalesce(revogado_em, now()) where id = p_totem;
end $$;

-- só o servidor (rota /totem/<token>)
create or replace function public.autenticar_totem(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.totens;
begin
  update public.totens set ultimo_acesso = now()
  where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and revogado_em is null
  returning * into t;
  if t.id is null then return jsonb_build_object('valido', false); end if;
  return jsonb_build_object('valido', true, 'totem_id', t.id, 'barbearia_id', t.barbearia_id,
    'unidade_id', t.unidade_id, 'barbearia', (select nome from public.barbearias where id = t.barbearia_id));
end $$;

-- não devolve dado de outro cliente
create or replace function public.totem_entrar_fila(
  p_token text, p_nome text, p_telefone text, p_servico uuid, p_barbeiro uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a jsonb := public.autenticar_totem(p_token); v_id uuid; r record;
begin
  if not (a->>'valido')::boolean then raise exception 'Totem não autorizado'; end if;
  if btrim(coalesce(p_telefone, '')) = '' then raise exception 'Informe o telefone'; end if;
  v_id := public.fila_inserir((a->>'unidade_id')::uuid, p_nome, p_telefone, p_servico, p_barbeiro, 'totem', null);
  select posicao, espera_min into r from public.fila_prever((a->>'unidade_id')::uuid, now()) where fila_id = v_id;
  return jsonb_build_object('fila_id', v_id, 'posicao', r.posicao, 'espera_min', r.espera_min);
end $$;

-- "Tenho horário": grava a chegada no horário de hoje
create or replace function public.totem_checkin(p_token text, p_telefone text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a jsonb := public.autenticar_totem(p_token); g record; v_fuso text; v_tel text;
begin
  if not (a->>'valido')::boolean then raise exception 'Totem não autorizado'; end if;
  v_tel := public.normalizar_telefone(p_telefone);
  if v_tel is null then raise exception 'Telefone inválido: informe um celular com DDD'; end if;
  select fuso into v_fuso from public.barbearias where id = (a->>'barbearia_id')::uuid;
  select x.id, x.inicio, x.barbeiro_id, b.nome as barbeiro into g
  from public.agendamentos x
  join public.clientes c on c.id = x.cliente_id and c.telefone = v_tel
  join public.barbeiros b on b.id = x.barbeiro_id
  where x.unidade_id = (a->>'unidade_id')::uuid and x.status in ('agendado','confirmado')
    and (x.inicio at time zone v_fuso)::date = (now() at time zone v_fuso)::date
  order by x.inicio limit 1;
  if g.id is null then return jsonb_build_object('encontrado', false); end if;
  update public.agendamentos set chegou_em = coalesce(chegou_em, now()) where id = g.id;
  return jsonb_build_object('encontrado', true, 'agendamento_id', g.id, 'inicio', g.inicio,
    'barbeiro_id', g.barbeiro_id, 'barbeiro', g.barbeiro);
end $$;

-- ===== página pública /b/<slug> =====
-- aberta a anon: só nome, unidades, serviços ativos (preço e duração) e nome dos barbeiros ativos
create or replace function public.agenda_publica(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'nome', b.nome,
    'unidades', (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'nome', u.nome) order by u.criado_em, u.nome), '[]')
                 from public.unidades u where u.barbearia_id = b.id),
    'servicos', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.nome, 'preco', s.preco,
                        'duracao_min', s.duracao_min) order by s.ordem, s.nome), '[]')
                 from public.servicos s where s.barbearia_id = b.id and s.ativo),
    'barbeiros', (select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'nome', k.nome) order by k.ordem_rodizio, k.nome), '[]')
                  from public.barbeiros k where k.barbearia_id = b.id and k.ativo))
  from public.barbearias b where b.slug = lower(btrim(p_slug));
$$;

-- ===== permissões de execução =====
revoke all on function
  public.sincronizar_rodizio(uuid), public.rodizio_para_o_fim(uuid, uuid, boolean),
  public.proximo_livre(uuid, uuid, timestamptz, int), public.fila_prever(uuid, timestamptz),
  public.fila_inserir(uuid, text, text, uuid, uuid, text, uuid), public.fila_chamar(uuid, uuid, timestamptz)
  from public, anon, authenticated;
revoke all on function
  public.autenticar_totem(text), public.totem_entrar_fila(text, text, text, uuid, uuid), public.totem_checkin(text, text)
  from public, anon, authenticated;
grant execute on function
  public.autenticar_totem(text), public.totem_entrar_fila(text, text, text, uuid, uuid), public.totem_checkin(text, text)
  to service_role;
revoke all on function
  public.entrar_na_fila(uuid, text, text, uuid, uuid, text, uuid), public.previsao_fila(uuid),
  public.chamar_proximo(uuid, uuid), public.encerrar_fila(uuid, text), public.vez_do_rodizio(uuid),
  public.passar_vez(uuid, uuid), public.criar_totem(uuid, text, uuid), public.revogar_totem(uuid),
  public.agenda_publica(text)
  from public, anon;
grant execute on function
  public.entrar_na_fila(uuid, text, text, uuid, uuid, text, uuid), public.previsao_fila(uuid),
  public.chamar_proximo(uuid, uuid), public.encerrar_fila(uuid, text), public.vez_do_rodizio(uuid),
  public.passar_vez(uuid, uuid), public.criar_totem(uuid, text, uuid), public.revogar_totem(uuid)
  to authenticated, service_role;
grant execute on function public.agenda_publica(text) to anon, authenticated, service_role;
