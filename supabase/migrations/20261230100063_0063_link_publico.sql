-- 0063: código por WhatsApp no link público, "meus horários", tela de TV e totem. Só acréscimo.
-- Muda três funções existentes (copiadas inteiras da última versão):
--   srv_link_consultar e srv_link_cancelar (0054): passam a respeitar a antecedência mínima;
--   autenticar_totem (0022): endereço de TV não vale no totem.

-- ===== tabelas (só o servidor) =====
-- uma linha por telefone (resumo). Guarda só o resumo do código.
create table if not exists public.link_otp (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  tel_hash text not null,
  codigo_hash text,
  expira_em timestamptz,
  enviado_em timestamptz,
  erros int not null default 0,
  erros_dia int not null default 0,
  dia_inicio timestamptz not null default now(),
  bloqueado_ate timestamptz,
  criado_em timestamptz not null default now(),
  unique (barbearia_id, tel_hash)
);

-- um registro por código enviado, para os limites por telefone, rede e barbearia
create table if not exists public.link_envios (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  tel_hash text not null,
  ip_hash text not null,
  criado_em timestamptz not null default now()
);
create index if not exists link_envios_idx on public.link_envios (barbearia_id, criado_em);

-- telefone confirmado, por 30 minutos
create table if not exists public.link_sessoes (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  token_hash text not null unique,
  telefone text not null,
  expira_em timestamptz not null,
  criado_em timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['link_otp','link_envios','link_sessoes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    -- sem política: quem está logado conta zero linhas
    execute format('grant select (id, barbearia_id) on public.%I to authenticated', t);
  end loop;
end $$;

alter table public.totens add column if not exists tipo text not null default 'totem' check (tipo in ('totem','tv'));
grant select (tipo) on public.totens to authenticated;

-- ===== código pelo WhatsApp =====
create or replace function public.srv_link_exige_codigo(p_barbearia uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conexoes_whatsapp where barbearia_id = p_barbearia and status = 'conectada');
$$;

-- não consulta o cadastro de clientes: a resposta é a mesma para telefone conhecido e desconhecido
create or replace function public.srv_otp_pedir(p_barbearia uuid, p_tel_hash text, p_ip_hash text, p_codigo_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.link_otp; x record;
  v_muitas constant text := 'Muitas tentativas. Espere um pouco e tente de novo, ou fale com a barbearia.';
begin
  if coalesce(p_tel_hash, '') = '' or coalesce(p_ip_hash, '') = '' or coalesce(length(p_codigo_hash), 0) <> 64 then
    raise exception 'Pedido inválido';
  end if;
  select id, instancia into x from public.conexoes_whatsapp
  where barbearia_id = p_barbearia and status = 'conectada'
  order by (barbeiro_id is not null), criado_em, id limit 1;
  if x.id is null then raise exception 'Esta barbearia não está enviando código agora. Atualize a página.'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_barbearia::text, 63));
  delete from public.link_envios where barbearia_id = p_barbearia and criado_em < now() - interval '1 day';
  delete from public.link_sessoes where barbearia_id = p_barbearia and expira_em < now();
  insert into public.link_otp (barbearia_id, tel_hash) values (p_barbearia, p_tel_hash)
  on conflict (barbearia_id, tel_hash) do nothing;
  select * into o from public.link_otp where barbearia_id = p_barbearia and tel_hash = p_tel_hash for update;
  if o.bloqueado_ate > now() then raise exception '%', v_muitas; end if;
  -- toque duplo ou "reenviar" antes de 1 minuto: não manda outra mensagem
  if o.codigo_hash is not null and o.expira_em > now() and o.enviado_em > now() - interval '1 minute' then
    return jsonb_build_object('enviar', false);
  end if;
  if (select count(*) from public.link_envios where barbearia_id = p_barbearia and tel_hash = p_tel_hash
        and criado_em > now() - interval '1 hour') >= 3
     or (select count(*) from public.link_envios where barbearia_id = p_barbearia and ip_hash = p_ip_hash
        and criado_em > now() - interval '1 hour') >= 10
     -- teto da barbearia: protege o número de WhatsApp mesmo com endereço de rede falsificado
     or (select count(*) from public.link_envios where barbearia_id = p_barbearia
        and criado_em > now() - interval '1 hour') >= 60 then
    raise exception '%', v_muitas;
  end if;
  insert into public.link_envios (barbearia_id, tel_hash, ip_hash) values (p_barbearia, p_tel_hash, p_ip_hash);
  update public.link_otp set codigo_hash = p_codigo_hash, expira_em = now() + interval '10 minutes', enviado_em = now()
  where id = o.id;
  return jsonb_build_object('enviar', true, 'conexao_id', x.id, 'instancia', x.instancia);
end $$;

create or replace function public.srv_otp_falhou(p_barbearia uuid, p_tel_hash text)
returns void language sql security definer set search_path = public as $$
  update public.link_otp set codigo_hash = null, enviado_em = null
  where barbearia_id = p_barbearia and tel_hash = p_tel_hash;
$$;

-- registra o envio como mensagem da Fran (para o eco não pausar a IA), sem o código no texto
create or replace function public.srv_otp_enviado(p_barbearia uuid, p_conexao uuid, p_telefone text, p_wa_id text)
returns void language plpgsql security definer set search_path = public as $$
declare v_texto constant text := 'Código de confirmação enviado pelo link';
begin
  perform public.registrar_mensagem(p_barbearia, p_conexao, p_telefone, 'saida', 'ia', 'texto', v_texto, p_wa_id);
  update public.mensagens set texto = v_texto, autor = 'ia'
  where barbearia_id = p_barbearia and conexao_id = p_conexao and wa_id = p_wa_id;
end $$;

-- erro não vira exceção: a contagem precisa ficar gravada
create or replace function public.srv_otp_confirmar(
  p_barbearia uuid, p_telefone text, p_tel_hash text, p_codigo_hash text, p_sessao_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.link_otp; v_tel text := public.normalizar_telefone(p_telefone);
  v_erros int; v_dia int; v_inicio timestamptz;
begin
  if v_tel is null or coalesce(length(p_sessao_hash), 0) <> 64 then raise exception 'Pedido inválido'; end if;
  select * into o from public.link_otp where barbearia_id = p_barbearia and tel_hash = p_tel_hash for update;
  if o.id is null then return jsonb_build_object('ok', false, 'bloqueado', false); end if;
  if o.bloqueado_ate > now() then return jsonb_build_object('ok', false, 'bloqueado', true); end if;
  if exists (select 1 from public.link_sessoes where barbearia_id = p_barbearia and token_hash = p_sessao_hash
               and telefone = v_tel and expira_em > now()) then
    return jsonb_build_object('ok', true);
  end if;
  if o.codigo_hash is null or o.expira_em <= now() then
    return jsonb_build_object('ok', false, 'bloqueado', false);
  end if;
  if o.codigo_hash is distinct from p_codigo_hash then
    v_inicio := case when o.dia_inicio < now() - interval '1 day' then now() else o.dia_inicio end;
    v_dia := case when o.dia_inicio < now() - interval '1 day' then 1 else o.erros_dia + 1 end;
    v_erros := o.erros + 1;
    update public.link_otp set erros_dia = v_dia, dia_inicio = v_inicio,
      erros = case when v_erros >= 5 then 0 else v_erros end,
      codigo_hash = case when v_erros >= 5 or v_dia >= 15 then null else codigo_hash end,
      bloqueado_ate = case when v_dia >= 15 then v_inicio + interval '1 day'
                           when v_erros >= 5 then now() + interval '30 minutes' end
    where id = o.id;
    return jsonb_build_object('ok', false, 'bloqueado', v_erros >= 5 or v_dia >= 15);
  end if;
  -- código vale uma vez só
  update public.link_otp set codigo_hash = null, erros = 0, bloqueado_ate = null where id = o.id;
  insert into public.link_sessoes (barbearia_id, token_hash, telefone, expira_em)
  values (p_barbearia, p_sessao_hash, v_tel, now() + interval '30 minutes');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.srv_sessao_telefone(p_barbearia uuid, p_sessao_hash text)
returns text language sql stable security definer set search_path = public as $$
  select telefone from public.link_sessoes
  where barbearia_id = p_barbearia and token_hash = p_sessao_hash and expira_em > now();
$$;

-- marcar pelo link: exige telefone confirmado quando há WhatsApp conectado
create or replace function public.srv_link_marcar(
  p_barbearia uuid, p_unidade uuid, p_servicos uuid[], p_barbeiro uuid, p_inicio timestamptz,
  p_nome text, p_telefone text, p_codigo_hash text, p_sessao_hash text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_ja jsonb;
begin
  -- repetição de um pedido que já deu certo: quem tem o código do horário já o criou
  v_ja := public.srv_link_consultar(p_barbearia, p_codigo_hash);
  if v_ja is not null then return v_ja; end if;
  if public.srv_link_exige_codigo(p_barbearia)
     and public.srv_sessao_telefone(p_barbearia, p_sessao_hash) is distinct from
         coalesce(public.normalizar_telefone(p_telefone), '') then
    raise exception 'Confirme o seu telefone com o código do WhatsApp.';
  end if;
  return public.srv_link_agendar(p_barbearia, p_unidade, p_servicos, p_barbeiro, p_inicio, p_nome, p_telefone, p_codigo_hash);
end $$;

-- ===== link secreto do horário (0054), agora com a antecedência mínima =====
create or replace function public.srv_link_consultar(p_barbearia uuid, p_codigo_hash text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'inicio', a.inicio, 'fim', a.fim, 'status', a.status, 'valor', a.valor_previsto,
    'barbeiro', b.nome, 'unidade', u.nome, 'endereco', u.endereco,
    'servicos', (select coalesce(jsonb_agg(s.nome order by s.ordem, s.nome), '[]')
                 from public.agendamento_servicos g join public.servicos s on s.id = g.servico_id
                 where g.agendamento_id = a.id),
    'pode_cancelar', a.status in ('agendado','confirmado') and a.inicio > now()
      and a.inicio >= now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int))
  from public.link_codigos c
  join public.agendamentos a on a.id = c.agendamento_id and a.barbearia_id = c.barbearia_id
  join public.barbeiros b on b.id = a.barbeiro_id
  join public.unidades u on u.id = a.unidade_id
  where c.barbearia_id = p_barbearia and c.codigo_hash = p_codigo_hash;
$$;

create or replace function public.srv_link_cancelar(p_barbearia uuid, p_codigo_hash text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a record;
begin
  select g.id, g.cliente_id, g.status, g.inicio into a from public.link_codigos c
  join public.agendamentos g on g.id = c.agendamento_id
  where c.barbearia_id = p_barbearia and c.codigo_hash = p_codigo_hash
  for update of g;
  if not found then return null; end if;
  if a.status <> 'cancelado' then
    if a.inicio > now()
       and a.inicio < now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int) then
      raise exception 'Está muito em cima da hora para cancelar pelo link. Fale com a barbearia.';
    end if;
    perform public.srv_cancelar_agendamento(p_barbearia, a.cliente_id, a.id, 'Cancelado pelo cliente no link');
  end if;
  return public.srv_link_consultar(p_barbearia, p_codigo_hash);
end $$;

-- ===== meus horários =====
-- null = sessão inválida. Só horários futuros do telefone confirmado; nada do cadastro.
create or replace function public.srv_meus_horarios(p_barbearia uuid, p_sessao_hash text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_tel text := public.srv_sessao_telefone(p_barbearia, p_sessao_hash); v_min timestamptz;
begin
  if v_tel is null then return null; end if;
  v_min := now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int);
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'inicio', a.inicio, 'fim', a.fim, 'status', a.status, 'valor', a.valor_previsto,
      'barbeiro', b.nome, 'unidade', u.nome, 'endereco', u.endereco,
      'servicos', (select coalesce(jsonb_agg(s.nome order by s.ordem, s.nome), '[]')
                   from public.agendamento_servicos g join public.servicos s on s.id = g.servico_id
                   where g.agendamento_id = a.id),
      'pode_mudar', a.inicio >= v_min) order by a.inicio), '[]')
    from public.agendamentos a
    join public.clientes c on c.id = a.cliente_id and c.barbearia_id = a.barbearia_id and c.telefone = v_tel
    join public.barbeiros b on b.id = a.barbeiro_id
    join public.unidades u on u.id = a.unidade_id
    where a.barbearia_id = p_barbearia and a.status in ('agendado','confirmado') and a.inicio > now());
end $$;

-- horário do telefone confirmado, travado; erro se for de outra pessoa
create or replace function public.srv_meu_agendamento(p_barbearia uuid, p_telefone text, p_agendamento uuid)
returns public.agendamentos language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  select g.* into a from public.agendamentos g
  join public.clientes c on c.id = g.cliente_id and c.barbearia_id = g.barbearia_id and c.telefone = p_telefone
  where g.id = p_agendamento and g.barbearia_id = p_barbearia
  for update of g;
  if a.id is null then raise exception 'Horário não encontrado'; end if;
  return a;
end $$;

-- horários livres para remarcar, com o mesmo barbeiro e serviços
create or replace function public.srv_meu_livres(p_barbearia uuid, p_sessao_hash text, p_agendamento uuid, p_dia date)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_tel text := public.srv_sessao_telefone(p_barbearia, p_sessao_hash); a public.agendamentos;
  v_servicos uuid[]; v_fuso text;
begin
  if v_tel is null then return null; end if;
  a := public.srv_meu_agendamento(p_barbearia, v_tel, p_agendamento);
  select array_agg(servico_id) into v_servicos from public.agendamento_servicos where agendamento_id = a.id;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  if p_dia > (now() at time zone v_fuso)::date + public.config_numero(p_barbearia, 'link_dias_max', 30)::int then
    return '[]';
  end if;
  return (select coalesce(jsonb_agg(h.inicio order by h.inicio), '[]')
          from public.srv_horarios_livres(p_barbearia, a.unidade_id, v_servicos, a.barbeiro_id, p_dia) h);
end $$;

create or replace function public.srv_meu_remarcar(
  p_barbearia uuid, p_sessao_hash text, p_agendamento uuid, p_inicio timestamptz)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_tel text := public.srv_sessao_telefone(p_barbearia, p_sessao_hash); a public.agendamentos;
  v_dia date; v_fuso text;
begin
  if v_tel is null then return null; end if;
  a := public.srv_meu_agendamento(p_barbearia, v_tel, p_agendamento);
  if p_inicio is null then raise exception 'Escolha o novo horário'; end if;
  -- repetida: já está nesse horário
  if a.inicio = p_inicio and a.status in ('agendado','confirmado') then
    return public.srv_meus_horarios(p_barbearia, p_sessao_hash);
  end if;
  if a.status not in ('agendado','confirmado') or a.inicio <= now()
     or a.inicio < now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int) then
    raise exception 'Este horário não pode mais ser mudado pelo link. Fale com a barbearia.';
  end if;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  v_dia := (p_inicio at time zone v_fuso)::date;
  if not exists (select 1 from jsonb_array_elements_text(
       public.srv_meu_livres(p_barbearia, p_sessao_hash, a.id, v_dia)) h where h::timestamptz = p_inicio) then
    raise exception 'Esse horário não está livre. Escolha outro.';
  end if;
  perform public.srv_remarcar_agendamento(p_barbearia, a.cliente_id, a.id, p_inicio, null);
  return public.srv_meus_horarios(p_barbearia, p_sessao_hash);
end $$;

create or replace function public.srv_meu_cancelar(p_barbearia uuid, p_sessao_hash text, p_agendamento uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_tel text := public.srv_sessao_telefone(p_barbearia, p_sessao_hash); a public.agendamentos;
begin
  if v_tel is null then return null; end if;
  a := public.srv_meu_agendamento(p_barbearia, v_tel, p_agendamento);
  if a.status <> 'cancelado' then
    if a.status not in ('agendado','confirmado') or a.inicio <= now()
       or a.inicio < now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int) then
      raise exception 'Este horário não pode mais ser cancelado pelo link. Fale com a barbearia.';
    end if;
    perform public.srv_cancelar_agendamento(p_barbearia, a.cliente_id, a.id, 'Cancelado pelo cliente no link');
  end if;
  return public.srv_meus_horarios(p_barbearia, p_sessao_hash);
end $$;

-- ===== TV e totem =====
create or replace function public.criar_aparelho(p_unidade uuid, p_nome text, p_tipo text, p_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if p_tipo is null or p_tipo not in ('totem','tv') then raise exception 'Tipo de aparelho inválido'; end if;
  r := public.criar_totem(p_unidade, p_nome, p_id);  -- confere o papel; repetida devolve token nulo
  if r->>'token' is not null then
    update public.totens set tipo = p_tipo where id = (r->>'id')::uuid;
  end if;
  return r;
end $$;

-- só o servidor (rota /totem/<token>): endereço de TV não entra
create or replace function public.autenticar_totem(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.totens;
begin
  update public.totens set ultimo_acesso = now()
  where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and revogado_em is null
    and tipo = 'totem'
  returning * into t;
  if t.id is null then return jsonb_build_object('valido', false); end if;
  return jsonb_build_object('valido', true, 'totem_id', t.id, 'barbearia_id', t.barbearia_id,
    'unidade_id', t.unidade_id, 'barbearia', (select nome from public.barbearias where id = t.barbearia_id));
end $$;

-- o que o totem precisa para montar a tela; null = endereço inválido
create or replace function public.srv_totem_dados(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a jsonb := public.autenticar_totem(p_token); p jsonb;
begin
  if not (a->>'valido')::boolean then return null; end if;
  select public.agenda_publica(slug) into p from public.barbearias where id = (a->>'barbearia_id')::uuid;
  return jsonb_build_object('barbearia', p->>'nome', 'servicos', p->'servicos', 'barbeiros', p->'barbeiros');
end $$;

-- painel da TV: só primeiro nome; null = endereço inválido
create or replace function public.srv_tv_painel(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare t public.totens;
begin
  update public.totens set ultimo_acesso = now()
  where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') and revogado_em is null
    and tipo = 'tv'
  returning * into t;
  if t.id is null then return null; end if;
  return jsonb_build_object(
    'barbearia', (select nome from public.barbearias where id = t.barbearia_id),
    'chamados', (select coalesce(jsonb_agg(jsonb_build_object('nome', split_part(btrim(f.nome), ' ', 1),
                        'barbeiro', split_part(btrim(b.nome), ' ', 1)) order by f.chamado_em desc), '[]')
                 from public.fila f
                 join public.agendamentos a on a.id = f.agendamento_id and a.status in ('agendado','confirmado')
                 join public.barbeiros b on b.id = f.barbeiro_id
                 where f.unidade_id = t.unidade_id and f.status = 'chamado' and f.chamado_em > now() - interval '12 hours'),
    'fila', (select coalesce(jsonb_agg(jsonb_build_object('nome', split_part(btrim(f.nome), ' ', 1),
                        'espera_min', p.espera_min) order by p.posicao), '[]')
             from public.fila_prever(t.unidade_id, now()) p
             join public.fila f on f.id = p.fila_id
             where f.entrou_em > now() - interval '12 hours'));
end $$;

-- ===== permissões =====
revoke all on function
  public.srv_link_exige_codigo(uuid), public.srv_otp_pedir(uuid, text, text, text), public.srv_otp_falhou(uuid, text),
  public.srv_otp_enviado(uuid, uuid, text, text), public.srv_otp_confirmar(uuid, text, text, text, text),
  public.srv_sessao_telefone(uuid, text),
  public.srv_link_marcar(uuid, uuid, uuid[], uuid, timestamptz, text, text, text, text),
  public.srv_link_consultar(uuid, text), public.srv_link_cancelar(uuid, text),
  public.srv_meus_horarios(uuid, text), public.srv_meu_agendamento(uuid, text, uuid),
  public.srv_meu_livres(uuid, text, uuid, date), public.srv_meu_remarcar(uuid, text, uuid, timestamptz),
  public.srv_meu_cancelar(uuid, text, uuid), public.autenticar_totem(text), public.srv_totem_dados(text),
  public.srv_tv_painel(text), public.criar_aparelho(uuid, text, text, uuid)
  from public, anon, authenticated;
grant execute on function
  public.srv_link_exige_codigo(uuid), public.srv_otp_pedir(uuid, text, text, text), public.srv_otp_falhou(uuid, text),
  public.srv_otp_enviado(uuid, uuid, text, text), public.srv_otp_confirmar(uuid, text, text, text, text),
  public.srv_sessao_telefone(uuid, text),
  public.srv_link_marcar(uuid, uuid, uuid[], uuid, timestamptz, text, text, text, text),
  public.srv_link_consultar(uuid, text), public.srv_link_cancelar(uuid, text),
  public.srv_meus_horarios(uuid, text), public.srv_meu_livres(uuid, text, uuid, date),
  public.srv_meu_remarcar(uuid, text, uuid, timestamptz), public.srv_meu_cancelar(uuid, text, uuid),
  public.autenticar_totem(text), public.srv_totem_dados(text), public.srv_tv_painel(text)
  to service_role;
grant execute on function public.criar_aparelho(uuid, text, text, uuid) to authenticated, service_role;

-- Check-in: prefere o próximo horário a um que já passou e ficou sem baixa (cópia da 0022 com nova ordem).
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
  order by (x.inicio < now() - interval '30 minutes'), x.inicio limit 1;
  if g.id is null then return jsonb_build_object('encontrado', false); end if;
  update public.agendamentos set chegou_em = coalesce(chegou_em, now()) where id = g.id;
  return jsonb_build_object('encontrado', true, 'agendamento_id', g.id, 'inicio', g.inicio,
    'barbeiro_id', g.barbeiro_id, 'barbeiro', g.barbeiro);
end $$;
