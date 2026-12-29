-- 0054: agendamento pelo link público (/b/<slug>). Só acréscimo; tudo só para o servidor (service_role).

-- tentativas por endereço de rede e por telefone: só o resumo (hash), nunca o IP ou o número
create table if not exists public.link_tentativas (
  id bigint generated always as identity primary key,
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  acao text not null check (acao in ('ver','codigo','agendar')),
  chave text not null,
  criado_em timestamptz not null default now()
);
create index if not exists link_tentativas_idx on public.link_tentativas (barbearia_id, acao, chave, criado_em);

-- código secreto do agendamento: o banco guarda só o hash
create table if not exists public.link_codigos (
  id uuid not null default gen_random_uuid() unique,
  agendamento_id uuid primary key,
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  codigo_hash text not null unique,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos (barbearia_id, id) on delete cascade
);

alter table public.link_tentativas enable row level security;
alter table public.link_codigos enable row level security;
revoke all on public.link_tentativas, public.link_codigos from public, anon, authenticated;
grant all on public.link_tentativas, public.link_codigos to service_role;
-- sem política: quem está logado conta zero linhas (e não lê chave nem hash)
grant select (id, barbearia_id) on public.link_tentativas, public.link_codigos to authenticated;

-- false = estourou o limite. Tentativa recusada não é gravada (a janela sempre anda).
create or replace function public.srv_link_tentar(
  p_barbearia uuid, p_acao text, p_ip_hash text, p_tel_hash text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_max_ip int; v_janela interval := interval '1 hour';
begin
  if p_ip_hash is null or p_acao is null or p_acao not in ('ver','codigo','agendar') then
    raise exception 'Pedido inválido';
  end if;
  if p_acao = 'ver' then v_max_ip := 200; v_janela := interval '10 minutes';
  elsif p_acao = 'codigo' then v_max_ip := 30;
  else v_max_ip := 20;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_barbearia::text || p_acao, 54));
  delete from public.link_tentativas where barbearia_id = p_barbearia and criado_em < now() - interval '1 day';
  if (select count(*) from public.link_tentativas where barbearia_id = p_barbearia and acao = p_acao
        and chave = 'ip:' || p_ip_hash and criado_em > now() - v_janela) >= v_max_ip then return false; end if;
  if p_acao = 'agendar' then
    if p_tel_hash is not null and (select count(*) from public.link_tentativas where barbearia_id = p_barbearia
          and acao = p_acao and chave = 'tel:' || p_tel_hash and criado_em > now() - v_janela) >= 6 then return false; end if;
    -- teto da barbearia inteira, para o caso de o endereço de rede ser falsificado
    if (select count(*) from public.link_tentativas where barbearia_id = p_barbearia and acao = p_acao
          and chave like 'ip:%' and criado_em > now() - v_janela) >= 150 then return false; end if;
    if p_tel_hash is not null then
      insert into public.link_tentativas (barbearia_id, acao, chave) values (p_barbearia, p_acao, 'tel:' || p_tel_hash);
    end if;
  end if;
  insert into public.link_tentativas (barbearia_id, acao, chave) values (p_barbearia, p_acao, 'ip:' || p_ip_hash);
  return true;
end $$;

-- o que quem tem o código pode ver: nada do cadastro do cliente
create or replace function public.srv_link_consultar(p_barbearia uuid, p_codigo_hash text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'inicio', a.inicio, 'fim', a.fim, 'status', a.status, 'valor', a.valor_previsto,
    'barbeiro', b.nome, 'unidade', u.nome, 'endereco', u.endereco,
    'servicos', (select coalesce(jsonb_agg(s.nome order by s.ordem, s.nome), '[]')
                 from public.agendamento_servicos g join public.servicos s on s.id = g.servico_id
                 where g.agendamento_id = a.id),
    'pode_cancelar', a.status in ('agendado','confirmado') and a.inicio > now())
  from public.link_codigos c
  join public.agendamentos a on a.id = c.agendamento_id and a.barbearia_id = c.barbearia_id
  join public.barbeiros b on b.id = a.barbeiro_id
  join public.unidades u on u.id = a.unidade_id
  where c.barbearia_id = p_barbearia and c.codigo_hash = p_codigo_hash;
$$;

-- cliente + horário + código numa transação só. Repetir com o mesmo código devolve o mesmo horário.
-- Recusa de horário, lista negra, horário repetido e excesso de horários saem com a MESMA frase,
-- para o link não revelar nada sobre um telefone.
create or replace function public.srv_link_agendar(
  p_barbearia uuid, p_unidade uuid, p_servicos uuid[], p_barbeiro uuid, p_inicio timestamptz,
  p_nome text, p_telefone text, p_codigo_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_cli uuid; v_ag uuid; v_fuso text; v_ja jsonb;
  v_recusa constant text := 'Não deu para marcar esse horário pelo link. Escolha outro ou fale com a barbearia.';
begin
  if coalesce(length(p_codigo_hash), 0) <> 64 then raise exception 'Pedido inválido'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_codigo_hash, 54));
  v_ja := public.srv_link_consultar(p_barbearia, p_codigo_hash);
  if v_ja is not null then return v_ja; end if;
  if public.normalizar_telefone(p_telefone) is null then
    raise exception 'Telefone inválido: informe um celular com DDD';
  end if;
  if length(btrim(coalesce(p_nome, ''))) < 2 then raise exception 'Informe o seu nome'; end if;

  begin
    select fuso into v_fuso from public.barbearias where id = p_barbearia;
    if p_inicio is null
       or (p_inicio at time zone v_fuso)::date
          > (now() at time zone v_fuso)::date + public.config_numero(p_barbearia, 'link_dias_max', 30)::int then
      raise exception 'fora do prazo';
    end if;
    -- só o que a página oferece
    if not exists (select 1 from public.srv_horarios_livres(p_barbearia, p_unidade, p_servicos, p_barbeiro,
                     (p_inicio at time zone v_fuso)::date) h where h.inicio = p_inicio) then
      raise exception 'não oferecido';
    end if;
    v_cli := public.srv_criar_cliente(p_barbearia, p_nome, p_telefone);
    v_ag := public.srv_criar_agendamento(p_barbearia, p_unidade, v_cli, p_servicos, p_barbeiro, p_inicio,
                                         p_barbeiro is not null, 'link');
    -- horário que já existia não ganha código novo (senão quem sabe o telefone cancelaria o horário alheio)
    if not exists (select 1 from public.agendamentos where id = v_ag and criado_em = now()) then
      raise exception 'repetido';
    end if;
    if (select count(*) from public.agendamentos where cliente_id = v_cli and status in ('agendado','confirmado')
          and inicio > now()) > public.config_numero(p_barbearia, 'link_max_futuros', 3) then
      raise exception 'muitos horários';
    end if;
    insert into public.link_codigos (agendamento_id, barbearia_id, codigo_hash) values (v_ag, p_barbearia, p_codigo_hash);
  exception when raise_exception then
    raise exception '%', v_recusa;
  end;
  return public.srv_link_consultar(p_barbearia, p_codigo_hash);
end $$;

-- null = código não existe. Repetir o cancelamento não dá erro.
create or replace function public.srv_link_cancelar(p_barbearia uuid, p_codigo_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select g.id, g.cliente_id, g.status into a from public.link_codigos c
  join public.agendamentos g on g.id = c.agendamento_id
  where c.barbearia_id = p_barbearia and c.codigo_hash = p_codigo_hash
  for update of g;
  if not found then return null; end if;
  if a.status <> 'cancelado' then
    perform public.srv_cancelar_agendamento(p_barbearia, a.cliente_id, a.id, 'Cancelado pelo cliente no link');
  end if;
  return public.srv_link_consultar(p_barbearia, p_codigo_hash);
end $$;

revoke all on function
  public.srv_link_tentar(uuid, text, text, text), public.srv_link_consultar(uuid, text),
  public.srv_link_agendar(uuid, uuid, uuid[], uuid, timestamptz, text, text, text), public.srv_link_cancelar(uuid, text)
  from public, anon, authenticated;
grant execute on function
  public.srv_link_tentar(uuid, text, text, text), public.srv_link_consultar(uuid, text),
  public.srv_link_agendar(uuid, uuid, uuid[], uuid, timestamptz, text, text, text), public.srv_link_cancelar(uuid, text)
  to service_role;
