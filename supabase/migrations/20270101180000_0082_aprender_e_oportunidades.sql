-- 0082: a Fran lê as conversas do WhatsApp (antigas e as de cada dia) para achar cliente perdido e aprender o jeito da barbearia.
-- O texto lido é apagado assim que a conversa é lida; conversa pessoal não deixa nada além da contagem.

-- ---------- leituras ----------
create table if not exists public.leituras (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  conexao_id uuid not null,
  origem text not null check (origem in ('historico','guardadas','diaria')),
  status text not null default 'esperando'
    check (status in ('esperando','recebendo','lendo','resumindo','pronta','vazia','erro','cancelada')),
  mensagens int not null default 0,
  total int not null default 0,
  lidas int not null default 0,
  pessoais int not null default 0,
  clientes_novos int not null default 0,
  oportunidades int not null default 0,
  sem_numero int not null default 0,
  amostras jsonb not null default '[]',
  rascunho jsonb,
  decisao text check (decisao in ('aplicado','descartado')),
  falhas int not null default 0,
  trava_ate timestamptz,
  recebida_em timestamptz,
  concluida_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, conexao_id) references public.conexoes_whatsapp(barbearia_id, id) on delete cascade
);
create index if not exists leituras_conexao_idx on public.leituras (barbearia_id, conexao_id);
create index if not exists leituras_lista_idx on public.leituras (barbearia_id, criado_em desc);
create unique index if not exists leituras_aberta_idx on public.leituras (conexao_id)
  where status in ('esperando','recebendo','lendo','resumindo');

-- o que chegou para ler: só o servidor enxerga, e some depois de lido
create table if not exists public.leitura_conversas (
  id uuid not null default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  leitura_id uuid not null references public.leituras(id) on delete cascade,
  telefone text not null,
  nome text,
  lida boolean not null default false,
  primary key (leitura_id, telefone)
);
create table if not exists public.leitura_mensagens (
  id uuid not null default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  leitura_id uuid not null references public.leituras(id) on delete cascade,
  wa_id text not null,
  telefone text not null,
  da_barbearia boolean not null,
  texto text not null,
  quando timestamptz not null,
  primary key (leitura_id, wa_id)
);
create index if not exists leitura_mensagens_conversa_idx on public.leitura_mensagens (leitura_id, telefone, quando);

-- ---------- oportunidades ----------
create table if not exists public.oportunidades (
  id uuid primary key default gen_random_uuid(),
  barbearia_id uuid not null references public.barbearias(id) on delete cascade,
  unidade_id uuid,
  conexao_id uuid not null,
  leitura_id uuid references public.leituras(id) on delete set null,
  cliente_id uuid,
  telefone text not null,
  nome text,
  tipo text not null check (tipo in ('sem_resposta','nao_fechou','prometeu','sumiu')),
  motivo text not null check (char_length(motivo) <= 300),
  mensagem text not null check (char_length(mensagem) <= 1000),
  servico_id uuid,
  conversa_em timestamptz not null,
  status text not null default 'nova'
    check (status in ('nova','enviada','respondeu','recuperada','marcou_sozinho','dispensada','venceu')),
  agendamento_id uuid,
  enviada_em timestamptz,
  criado_em timestamptz not null default now(),
  foreign key (barbearia_id, conexao_id) references public.conexoes_whatsapp(barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, cliente_id) references public.clientes(barbearia_id, id) on delete cascade,
  foreign key (barbearia_id, servico_id) references public.servicos(barbearia_id, id) on delete set null (servico_id),
  foreign key (barbearia_id, agendamento_id) references public.agendamentos(barbearia_id, id) on delete set null (agendamento_id)
);
create unique index if not exists oportunidades_nova_idx on public.oportunidades (barbearia_id, telefone) where status = 'nova';
create index if not exists oportunidades_lista_idx on public.oportunidades (barbearia_id, status, criado_em desc);
create index if not exists oportunidades_telefone_idx on public.oportunidades (barbearia_id, telefone);

alter table public.conexoes_whatsapp add column if not exists jeito_de_falar jsonb;
alter table public.conversas add column if not exists oportunidade_lida_em timestamptz;

do $$
declare t text;
begin
  foreach t in array array['leituras','leitura_conversas','leitura_mensagens','oportunidades'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
drop trigger if exists preencher_unidade on public.oportunidades;
create trigger preencher_unidade before insert on public.oportunidades for each row execute function public.preencher_unidade();

grant select (id, barbearia_id, conexao_id, origem, status, mensagens, total, lidas, pessoais, clientes_novos, oportunidades,
              sem_numero, rascunho, decisao, recebida_em, concluida_em, criado_em) on public.leituras to authenticated;
grant select on public.oportunidades to authenticated;
-- sem política: ninguém vê linha nenhuma; só o id, para o teste de isolamento poder perguntar
grant select (id, barbearia_id) on public.leitura_conversas, public.leitura_mensagens to authenticated;
drop policy if exists ler on public.leituras;
create policy ler on public.leituras for select to authenticated using (public.eh_gestor(barbearia_id));
drop policy if exists ler on public.oportunidades;
create policy ler on public.oportunidades for select to authenticated using (
  public.papel_atual(barbearia_id) in ('dono','gerente','recepcao')
  or exists (select 1 from public.conexoes_whatsapp x
             where x.id = conexao_id and x.barbeiro_id = public.meu_barbeiro_id(oportunidades.barbearia_id)));

-- ---------- o novo motivo de envio e a origem do dinheiro recuperado ----------
alter table public.fila_envio drop constraint if exists fila_envio_motivo_check;
alter table public.fila_envio add constraint fila_envio_motivo_check check (motivo in
  ('aniversario','avaliacao','confirmacao','lembrete','pesquisa','pos_corte','promocao','resposta','resumo_dono',
   'resumo_mentor','retorno','tapa_furo','oportunidade'));
alter table public.dinheiro_recuperado drop constraint if exists dinheiro_recuperado_origem_check;
alter table public.dinheiro_recuperado add constraint dinheiro_recuperado_origem_check
  check (origem in ('tapa_furo','retorno','pos_corte','oportunidade'));

CREATE OR REPLACE FUNCTION public.enfileirar_mensagem(p_barbearia uuid, p_conexao uuid, p_telefone text, p_texto text, p_motivo text, p_cliente uuid DEFAULT NULL::uuid, p_agendar_para timestamp with time zone DEFAULT NULL::timestamp with time zone, p_chave text DEFAULT NULL::text, p_agendamento uuid DEFAULT NULL::uuid, p_expira_em timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tel text; v_cliente uuid := p_cliente; v_id uuid; v_quando timestamptz; v_proativa boolean;
  v_recusa text; x public.conexoes_whatsapp; v_fuso text; v_qtd int;
begin
  if p_motivo is null or p_motivo not in
     ('lembrete','confirmacao','tapa_furo','retorno','pos_corte','pesquisa','promocao','aniversario','oportunidade') then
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
end $function$
;

-- ---------- pedir, esperar e cancelar ----------
-- a tela de conectar chama pelo servidor: a pessoa escolheu (ou não) deixar ler as conversas antigas
create or replace function public.srv_leitura_esperar(p_conexao uuid, p_quer boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_quer then
    insert into public.leituras (barbearia_id, conexao_id, origem)
    select barbearia_id, id, 'historico' from public.conexoes_whatsapp where id = p_conexao
    on conflict (conexao_id) where status in ('esperando','recebendo','lendo','resumindo') do nothing;
  else
    update public.leituras set status = 'cancelada', concluida_em = now()
    where conexao_id = p_conexao and origem = 'historico' and status = 'esperando';
  end if;
end $$;

-- lê o que a própria Fran já guardou deste número
create or replace function public.leitura_pedir(p_conexao uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare x public.conexoes_whatsapp; v_id uuid;
begin
  select * into x from public.conexoes_whatsapp where id = p_conexao;
  if x.id is null then raise exception 'Conexão de WhatsApp não encontrada'; end if;
  perform public.exigir_papel(x.barbearia_id, array['dono','gerente']);
  if exists (select 1 from public.leituras where conexao_id = x.id and status in ('esperando','recebendo','lendo','resumindo')) then
    raise exception 'A Fran já está lendo as conversas deste número';
  end if;
  if exists (select 1 from public.leituras where conexao_id = x.id and origem = 'guardadas' and status = 'pronta'
             and concluida_em > now() - interval '12 hours') then
    raise exception 'A Fran leu este número há pouco. Tente de novo amanhã';
  end if;
  insert into public.leituras (barbearia_id, conexao_id, origem, status) values (x.barbearia_id, x.id, 'guardadas', 'lendo')
  returning id into v_id;
  if public.leitura_copiar(v_id, now() - interval '120 days') = 0 then
    raise exception 'Este número ainda não tem conversas guardadas para ler';
  end if;
  return v_id;
end $$;

create or replace function public.leitura_cancelar(p_leitura uuid)
returns void language plpgsql security definer set search_path = public as $$
declare l public.leituras;
begin
  select * into l from public.leituras where id = p_leitura for update;
  if l.id is null then raise exception 'Leitura não encontrada'; end if;
  perform public.exigir_papel(l.barbearia_id, array['dono','gerente']);
  if l.status not in ('esperando','recebendo','lendo','resumindo') then return; end if;
  delete from public.leitura_mensagens where leitura_id = l.id;
  delete from public.leitura_conversas where leitura_id = l.id;
  update public.leituras set status = 'cancelada', concluida_em = now(), amostras = '[]' where id = l.id;
end $$;

-- copia para a leitura as conversas que o app já tem (nunca as pessoais)
create or replace function public.leitura_copiar(p_leitura uuid, p_desde timestamptz, p_so_paradas boolean default false)
returns int language plpgsql security definer set search_path = public as $$
declare l public.leituras; v_total int;
begin
  select * into l from public.leituras where id = p_leitura;
  insert into public.leitura_conversas (barbearia_id, leitura_id, telefone, nome)
  select l.barbearia_id, l.id, c.telefone, coalesce(k.nome, c.nome_contato)
  from public.conversas c left join public.clientes k on k.id = c.cliente_id
  where c.conexao_id = l.conexao_id and c.classificacao <> 'pessoal'
    and public.contato_bloqueado(c.barbearia_id, c.telefone) is null
    and c.ultima_mensagem_em >= p_desde
    and exists (select 1 from public.mensagens m where m.conversa_id = c.id and m.direcao = 'entrada' and m.texto is not null)
    and (not p_so_paradas or (c.ultima_mensagem_em < now() - interval '20 hours'
      and c.ultima_mensagem_em > coalesce(c.oportunidade_lida_em, '-infinity')
      and not exists (select 1 from public.agendamentos a where a.cliente_id = c.cliente_id
                      and (a.inicio > now() or a.criado_em > c.ultima_mensagem_em - interval '3 days'))))
  order by c.ultima_mensagem_em desc limit case when p_so_paradas then 60 else 400 end;
  insert into public.leitura_mensagens (barbearia_id, leitura_id, wa_id, telefone, da_barbearia, texto, quando)
  select l.barbearia_id, l.id, m.id::text, c.telefone, m.direcao = 'saida', left(coalesce(m.texto, '[' || m.tipo || ']'), 500), m.criado_em
  from public.leitura_conversas lc
  join public.conversas c on c.conexao_id = l.conexao_id and c.telefone = lc.telefone
  cross join lateral (select * from public.mensagens x where x.conversa_id = c.id and x.criado_em >= p_desde
                      order by x.criado_em desc limit 40) m
  where lc.leitura_id = l.id;
  update public.conversas c set oportunidade_lida_em = now() from public.leitura_conversas lc
  where lc.leitura_id = l.id and c.conexao_id = l.conexao_id and c.telefone = lc.telefone;
  select count(*) into v_total from public.leitura_conversas where leitura_id = l.id;
  update public.leituras set total = v_total,
    mensagens = (select count(*) from public.leitura_mensagens where leitura_id = l.id) where id = l.id;
  return v_total;
end $$;

-- ---------- conversas antigas que o WhatsApp manda ao conectar ----------
-- p_mensagens: [{"i": id, "t": telefone, "b": da barbearia, "x": texto, "q": segundos, "n": nome}]
create or replace function public.srv_leitura_receber(p_conexao uuid, p_mensagens jsonb, p_sem_numero int default 0)
returns int language plpgsql security definer set search_path = public as $$
declare l public.leituras; v_qtd int;
begin
  select * into l from public.leituras where conexao_id = p_conexao and origem = 'historico'
    and status in ('esperando','recebendo','lendo') for update;
  if l.id is null then return 0; end if;
  with chegou as (
    select distinct on (m->>'i') m->>'i' as wa_id, public.normalizar_telefone(m->>'t') as tel, (m->>'b')::boolean as nossa,
      left(m->>'x', 500) as texto, to_timestamp((m->>'q')::bigint) as quando,
      case when not (m->>'b')::boolean then nullif(btrim(left(m->>'n', 80)), '') end as nome
    from jsonb_array_elements(p_mensagens) m
    where coalesce(m->>'i', '') <> '' and coalesce(m->>'x', '') <> ''
  ), serve as (
    select c.* from chegou c
    where c.tel is not null and c.quando > now() - interval '120 days' and c.quando < now() + interval '1 day'
      and c.tel is distinct from (select numero from public.conexoes_whatsapp where id = p_conexao)
      and public.contato_bloqueado(l.barbearia_id, c.tel) is null
      and not exists (select 1 from public.leitura_conversas lc where lc.leitura_id = l.id and lc.telefone = c.tel and lc.lida)
  ), conversas as (
    insert into public.leitura_conversas as lc (barbearia_id, leitura_id, telefone, nome)
    select l.barbearia_id, l.id, tel, max(nome) from serve group by tel
    on conflict (leitura_id, telefone) do update set nome = coalesce(excluded.nome, lc.nome)
  ), gravou as (
    insert into public.leitura_mensagens (barbearia_id, leitura_id, wa_id, telefone, da_barbearia, texto, quando)
    select l.barbearia_id, l.id, wa_id, tel, nossa, texto, quando from serve
    on conflict do nothing returning 1
  )
  select count(*) into v_qtd from gravou;
  update public.leituras set status = case when status = 'esperando' then 'recebendo' else status end,
    mensagens = mensagens + v_qtd, sem_numero = sem_numero + greatest(coalesce(p_sem_numero, 0), 0), recebida_em = now(),
    total = (select count(*) from public.leitura_conversas where leitura_id = l.id)
  where id = l.id;
  return v_qtd;
end $$;

-- ---------- o trabalho da rotina ----------
-- devolve o próximo pedaço: {"leitura","barbearia","etapa":"ler","conversas":[...]} ou {"etapa":"resumir","amostras":[...]}
create or replace function public.srv_leitura_proxima(p_quantas int default 18, p_agora timestamptz default now())
returns jsonb language plpgsql security definer set search_path = public as $$
declare l public.leituras; v jsonb;
begin
  -- quem conectou e nada chegou: diz que o WhatsApp não mandou, em vez de ficar rodando para sempre
  update public.leituras r set status = 'vazia', concluida_em = p_agora from public.conexoes_whatsapp x
  where r.status = 'esperando' and x.id = r.conexao_id
    and ((x.status = 'conectada' and coalesce(x.conectada_em, r.criado_em) < p_agora - interval '30 minutes' and r.criado_em < p_agora - interval '30 minutes')
         or r.criado_em < p_agora - interval '2 days');
  -- parou de chegar há 90 segundos: separa o que vale ler (o contato escreveu alguma vez) e começa
  for l in select * from public.leituras where status = 'recebendo' and recebida_em < p_agora - interval '90 seconds' for update skip locked loop
    delete from public.leitura_conversas lc where lc.leitura_id = l.id and (
      not exists (select 1 from public.leitura_mensagens m where m.leitura_id = l.id and m.telefone = lc.telefone and not m.da_barbearia)
      or lc.telefone not in (select telefone from public.leitura_mensagens where leitura_id = l.id
                             group by telefone order by max(quando) desc limit 400));
    delete from public.leitura_mensagens m where m.leitura_id = l.id
      and not exists (select 1 from public.leitura_conversas lc where lc.leitura_id = l.id and lc.telefone = m.telefone);
    update public.leituras set total = (select count(*) from public.leitura_conversas where leitura_id = l.id) where id = l.id returning * into l;
    update public.leituras set status = case when l.total = 0 then 'vazia' else 'lendo' end,
      concluida_em = case when l.total = 0 then p_agora end where id = l.id;
  end loop;

  select * into l from public.leituras where status in ('lendo','resumindo') and coalesce(trava_ate, '-infinity') < p_agora
  order by (origem = 'diaria'), criado_em limit 1 for update skip locked;
  if l.id is null then return null; end if;
  if l.falhas >= 8 then
    delete from public.leitura_mensagens where leitura_id = l.id;
    delete from public.leitura_conversas where leitura_id = l.id;
    update public.leituras set status = 'erro', concluida_em = p_agora, amostras = '[]' where id = l.id;
    return null;
  end if;

  if l.status = 'lendo' then
    select jsonb_agg(jsonb_build_object('telefone', c.telefone, 'nome', c.nome, 'mensagens', c.msgs) order by c.ultima desc) into v
    from (
      select lc.telefone, lc.nome, max(m.quando) as ultima,
        jsonb_agg(jsonb_build_object('b', m.da_barbearia, 'x', m.texto, 'q', m.quando) order by m.quando) as msgs
      from public.leitura_conversas lc
      cross join lateral (select * from public.leitura_mensagens x where x.leitura_id = l.id and x.telefone = lc.telefone
                          order by x.quando desc limit 40) m
      where lc.leitura_id = l.id and not lc.lida
      group by lc.telefone, lc.nome order by max(m.quando) desc limit p_quantas
    ) c;
    if v is null then
      if l.origem = 'diaria' or jsonb_array_length(l.amostras) = 0 then
        update public.leituras set status = 'pronta', concluida_em = p_agora, trava_ate = null, amostras = '[]' where id = l.id;
        delete from public.leitura_conversas where leitura_id = l.id;
        return public.srv_leitura_proxima(p_quantas, p_agora);
      end if;
      update public.leituras set status = 'resumindo' where id = l.id returning * into l;
    end if;
  end if;
  update public.leituras set trava_ate = p_agora + interval '3 minutes' where id = l.id;
  return jsonb_build_object('leitura', l.id, 'barbearia', l.barbearia_id, 'origem', l.origem,
    'etapa', case when l.status = 'lendo' then 'ler' else 'resumir' end, 'conversas', coalesce(v, '[]'),
    'amostras', case when l.status = 'resumindo' then l.amostras else '[]' end);
end $$;

-- grava o que a IA entendeu. A IA sugere; quem decide se vale é o banco.
-- p_lidas: [{"telefone","assunto":"cliente|pessoal|outro","nome","ja_cliente","oportunidade":{"tipo","motivo","mensagem","servico"},"amostra":{...}}]
create or replace function public.srv_leitura_gravar(p_leitura uuid, p_lidas jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  l public.leituras; r jsonb; o jsonb; lc public.leitura_conversas; v_cliente uuid; v_nome text; v_ultima timestamptz; v_dela boolean;
  v_serv uuid; v_novos int := 0; v_ops int := 0; v_pess int := 0; v_lidas int := 0; v_am jsonb := '[]'; v_tipo text;
begin
  select * into l from public.leituras where id = p_leitura and status = 'lendo' for update;
  if l.id is null then return jsonb_build_object('parou', true); end if;
  for r in select * from jsonb_array_elements(p_lidas) loop
    select * into lc from public.leitura_conversas where leitura_id = l.id and telefone = r->>'telefone' and not lida;
    if lc.telefone is null then continue; end if;
    v_lidas := v_lidas + 1;
    if r->>'assunto' = 'pessoal' then
      v_pess := v_pess + 1;
    elsif r->>'assunto' = 'cliente' then
      select quando, da_barbearia into v_ultima, v_dela from public.leitura_mensagens
      where leitura_id = l.id and telefone = lc.telefone order by quando desc limit 1;
      select id into v_cliente from public.clientes where barbearia_id = l.barbearia_id and telefone = lc.telefone;
      v_nome := nullif(btrim(regexp_replace(left(coalesce(nullif(btrim(r->>'nome'), ''), lc.nome, ''), 80), '[<>{}\[\]]', '', 'g')), '');
      if v_nome !~ '[[:alpha:]]{2}' then v_nome := null; end if;
      if v_cliente is null and v_nome is not null then
        insert into public.clientes (barbearia_id, nome, telefone, marcadores)
        values (l.barbearia_id, v_nome, lc.telefone, case when (r->>'ja_cliente')::boolean then array['Cliente antigo'] else '{}' end)
        returning id into v_cliente;
        v_novos := v_novos + 1;
      end if;
      if v_cliente is not null then
        update public.conversas set cliente_id = v_cliente where conexao_id = l.conexao_id and telefone = lc.telefone and cliente_id is null;
      end if;
      if jsonb_typeof(r->'amostra') = 'object' and l.origem <> 'diaria' then v_am := v_am || jsonb_build_array(r->'amostra'); end if;

      o := r->'oportunidade'; v_tipo := o->>'tipo';
      if v_tipo in ('sem_resposta','nao_fechou','prometeu','sumiu') and btrim(coalesce(o->>'mensagem', '')) <> ''
         and btrim(coalesce(o->>'motivo', '')) <> ''
         and (v_tipo <> 'sem_resposta' or not v_dela)
         and v_ultima < now() - interval '12 hours'
         and (v_tipo <> 'sumiu' or v_ultima < now() - interval '25 days')
         and public.contato_bloqueado(l.barbearia_id, lc.telefone) is null
         and not exists (select 1 from public.clientes where id = v_cliente and lista_negra)
         and not exists (select 1 from public.agendamentos a where a.cliente_id = v_cliente and a.status <> 'cancelado'
                         and (a.inicio > now() or a.criado_em > v_ultima or a.inicio > v_ultima))
         and not exists (select 1 from public.comandas c where c.cliente_id = v_cliente and c.criado_em > v_ultima)
         and not exists (select 1 from public.oportunidades p where p.barbearia_id = l.barbearia_id and p.telefone = lc.telefone
                         and p.criado_em > now() - interval '30 days') then
        select id into v_serv from public.servicos where barbearia_id = l.barbearia_id and ativo
          and public.texto_busca(nome) = public.texto_busca(coalesce(o->>'servico', '')) limit 1;
        insert into public.oportunidades (barbearia_id, conexao_id, leitura_id, cliente_id, telefone, nome, tipo, motivo, mensagem, servico_id, conversa_em)
        values (l.barbearia_id, l.conexao_id, l.id, v_cliente, lc.telefone, v_nome, v_tipo, left(btrim(o->>'motivo'), 300),
                left(btrim(o->>'mensagem'), 1000), v_serv, v_ultima);
        v_ops := v_ops + 1;
      end if;
    end if;
    update public.leitura_conversas set lida = true, nome = null where leitura_id = l.id and telefone = lc.telefone;
    delete from public.leitura_mensagens where leitura_id = l.id and telefone = lc.telefone;
  end loop;
  update public.leituras set lidas = lidas + v_lidas, pessoais = pessoais + v_pess, clientes_novos = clientes_novos + v_novos,
    oportunidades = oportunidades + v_ops, amostras = (select coalesce(jsonb_agg(x), '[]') from (
      select x from jsonb_array_elements(amostras || v_am) with ordinality e(x, n) order by n limit 120) y),
    falhas = case when v_lidas > 0 then 0 else falhas + 1 end, trava_ate = null
  where id = l.id;
  return jsonb_build_object('parou', false, 'lidas', v_lidas, 'oportunidades', v_ops);
end $$;

-- o que o jeito de falar pode guardar: textos curtos, sem link, telefone nem preço
create or replace function public.limpar_jeito(p jsonb)
returns jsonb language sql immutable set search_path = public as $$
  with limpo as (
    select c.chave, left(btrim(p->>c.chave), c.tam) as v from (values ('resumo', 300), ('saudacao', 120), ('despedida', 120), ('tamanho', 60), ('emojis', 60)) c(chave, tam)
    where jsonb_typeof(p->c.chave) = 'string' and btrim(p->>c.chave) <> ''
  ), listas as (
    select c.chave, (select jsonb_agg(left(btrim(e), c.tam)) from (select e from jsonb_array_elements_text(p->c.chave) with ordinality z(e, n)
        where btrim(e) <> '' and e !~* '(https?://|www\.|[0-9]{4}[- ]?[0-9]{4}|r\$)' order by n limit c.qtd) q) as v
    from (values ('expressoes', 40, 12), ('exemplos', 200, 5)) c(chave, tam, qtd) where jsonb_typeof(p->c.chave) = 'array'
  ), respostas as (
    select jsonb_agg(jsonb_build_object('pergunta', left(btrim(e->>'pergunta'), 150), 'resposta', left(btrim(e->>'resposta'), 300))) as v
    from (select e from jsonb_array_elements(case when jsonb_typeof(p->'respostas') = 'array' then p->'respostas' else '[]' end) with ordinality z(e, n)
          where btrim(coalesce(e->>'pergunta', '')) <> '' and btrim(coalesce(e->>'resposta', '')) <> ''
            and e->>'resposta' !~* '(https?://|www\.|[0-9]{4}[- ]?[0-9]{4}|r\$)' order by n limit 8) q
  )
  select coalesce((select jsonb_object_agg(chave, v) from limpo), '{}')
    || coalesce((select jsonb_object_agg(chave, v) from listas where v is not null), '{}')
    || coalesce((select jsonb_build_object('respostas', v) from respostas where v is not null), '{}');
$$;

create or replace function public.srv_leitura_concluir(p_leitura uuid, p_rascunho jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v jsonb := public.limpar_jeito(coalesce(p_rascunho, '{}'));
begin
  update public.leituras set status = 'pronta', concluida_em = now(), trava_ate = null, amostras = '[]',
    rascunho = case when v = '{}' then null else v end
  where id = p_leitura and status = 'resumindo';
  if found then delete from public.leitura_conversas where leitura_id = p_leitura; end if;
end $$;

create or replace function public.srv_leitura_falhou(p_leitura uuid)
returns void language sql security definer set search_path = public as $$
  update public.leituras set falhas = falhas + 1, trava_ate = now() + interval '1 minute'
  where id = p_leitura and status in ('lendo','resumindo');
$$;

-- todo dia: conversas que pararam sem virar horário
create or replace function public.srv_leituras_do_dia()
returns int language plpgsql security definer set search_path = public as $$
declare x record; v_id uuid; v_qtd int := 0;
begin
  update public.oportunidades set status = 'venceu' where status = 'nova' and criado_em < now() - interval '45 days';
  for x in select c.id, c.barbearia_id from public.conexoes_whatsapp c join public.barbearias b on b.id = c.barbearia_id
    where c.status = 'conectada' and c.modo_ia <> 'desligada' and not coalesce(b.exemplo, false)
      and not exists (select 1 from public.leituras l where l.conexao_id = c.id and l.status in ('esperando','recebendo','lendo','resumindo'))
      and not exists (select 1 from public.leituras l where l.conexao_id = c.id and l.origem = 'diaria' and l.criado_em > now() - interval '20 hours')
  loop
    insert into public.leituras (barbearia_id, conexao_id, origem, status) values (x.barbearia_id, x.id, 'diaria', 'lendo') returning id into v_id;
    if public.leitura_copiar(v_id, now() - interval '14 days', true) = 0 then delete from public.leituras where id = v_id;
    else v_qtd := v_qtd + 1; end if;
  end loop;
  return v_qtd;
end $$;

-- ---------- o jeito aprendido ----------
create or replace function public.leitura_decidir(p_leitura uuid, p_aplicar boolean)
returns void language plpgsql security definer set search_path = public as $$
declare l public.leituras; v_barbeiro uuid;
begin
  select * into l from public.leituras where id = p_leitura for update;
  if l.id is null then raise exception 'Leitura não encontrada'; end if;
  perform public.exigir_papel(l.barbearia_id, array['dono','gerente']);
  if l.rascunho is null or l.status <> 'pronta' then raise exception 'Esta leitura não tem o que aplicar'; end if;
  if p_aplicar then
    select barbeiro_id into v_barbeiro from public.conexoes_whatsapp where id = l.conexao_id;
    -- número de um barbeiro: a Fran fala como ele só naquele número
    if v_barbeiro is not null then
      update public.conexoes_whatsapp set jeito_de_falar = l.rascunho where id = l.conexao_id;
    else
      insert into public.ia_config (barbearia_id, jeito_de_falar) values (l.barbearia_id, l.rascunho)
      on conflict (barbearia_id) do update set jeito_de_falar = excluded.jeito_de_falar;
    end if;
  end if;
  update public.leituras set decisao = case when p_aplicar then 'aplicado' else 'descartado' end where id = l.id;
end $$;

create or replace function public.jeito_esquecer(p_conexao uuid)
returns void language plpgsql security definer set search_path = public as $$
declare x public.conexoes_whatsapp;
begin
  select * into x from public.conexoes_whatsapp where id = p_conexao;
  if x.id is null then raise exception 'Conexão de WhatsApp não encontrada'; end if;
  perform public.exigir_papel(x.barbearia_id, array['dono','gerente']);
  if x.barbeiro_id is not null then update public.conexoes_whatsapp set jeito_de_falar = null where id = x.id;
  else update public.ia_config set jeito_de_falar = '{}' where barbearia_id = x.barbearia_id; end if;
end $$;

-- ---------- agir na oportunidade ----------
create or replace function public.oportunidade_exigir(p_id uuid)
returns public.oportunidades language plpgsql security definer set search_path = public as $$
declare o public.oportunidades;
begin
  select * into o from public.oportunidades where id = p_id for update;
  if o.id is null then raise exception 'Oportunidade não encontrada'; end if;
  if not (coalesce(public.papel_atual(o.barbearia_id) in ('dono','gerente','recepcao'), false)
    or exists (select 1 from public.conexoes_whatsapp x where x.id = o.conexao_id and x.barbeiro_id = public.meu_barbeiro_id(o.barbearia_id))) then
    raise exception 'Seu perfil não permite esta ação';
  end if;
  return o;
end $$;

create or replace function public.oportunidade_enviar(p_id uuid, p_texto text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o public.oportunidades; v jsonb;
begin
  o := public.oportunidade_exigir(p_id);
  if o.status <> 'nova' then raise exception 'Esta oportunidade já foi resolvida'; end if;
  if char_length(btrim(coalesce(p_texto, ''))) not between 1 and 1000 then raise exception 'Escreva a mensagem com até 1000 letras'; end if;
  if not exists (select 1 from public.conexoes_whatsapp where id = o.conexao_id and status = 'conectada') then
    raise exception 'O número está desconectado. Conecte o WhatsApp para mandar';
  end if;
  v := public.enfileirar_mensagem(o.barbearia_id, o.conexao_id, o.telefone, btrim(p_texto), 'oportunidade', o.cliente_id, null, 'oportunidade:' || o.id);
  if v->>'recusa' is null then
    update public.oportunidades set status = 'enviada', enviada_em = now(), mensagem = btrim(p_texto) where id = o.id;
  end if;
  return v;
end $$;

create or replace function public.oportunidade_dispensar(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare o public.oportunidades;
begin
  o := public.oportunidade_exigir(p_id);
  if o.status <> 'nova' then raise exception 'Esta oportunidade já foi resolvida'; end if;
  update public.oportunidades set status = 'dispensada' where id = o.id;
end $$;

-- respondeu, marcou: a oportunidade anda sozinha
create or replace function public.oportunidade_ao_responder()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.oportunidades o set status = 'respondeu' from public.conversas c
  where c.id = new.conversa_id and o.barbearia_id = new.barbearia_id and o.telefone = c.telefone and o.status = 'enviada';
  return new;
end $$;
drop trigger if exists oportunidade_ao_responder on public.mensagens;
create trigger oportunidade_ao_responder after insert on public.mensagens
  for each row when (new.direcao = 'entrada') execute function public.oportunidade_ao_responder();

create or replace function public.oportunidade_ao_marcar()
returns trigger language plpgsql security definer set search_path = public as $$
declare o public.oportunidades; v_tel text;
begin
  select telefone into v_tel from public.clientes where id = new.cliente_id;
  if v_tel is null then return new; end if;
  update public.oportunidades set status = 'marcou_sozinho', agendamento_id = new.id, cliente_id = new.cliente_id
  where barbearia_id = new.barbearia_id and telefone = v_tel and status = 'nova';
  select * into o from public.oportunidades where barbearia_id = new.barbearia_id and telefone = v_tel
    and status in ('enviada','respondeu') and enviada_em > now() - interval '15 days' order by enviada_em desc limit 1;
  if o.id is not null then
    update public.oportunidades set status = 'recuperada', agendamento_id = new.id, cliente_id = new.cliente_id where id = o.id;
    insert into public.dinheiro_recuperado (barbearia_id, unidade_id, origem, agendamento_id)
    values (new.barbearia_id, new.unidade_id, 'oportunidade', new.id) on conflict do nothing;
  end if;
  return new;
end $$;
-- o nome faz este gatilho rodar depois de "apos_criar": uma origem só por horário
drop trigger if exists oportunidade_ao_marcar on public.agendamentos;
create trigger oportunidade_ao_marcar after insert on public.agendamentos
  for each row when (new.cliente_id is not null) execute function public.oportunidade_ao_marcar();

-- ---------- permissões ----------
do $$
declare f text;
begin
  foreach f in array array['srv_leitura_esperar(uuid,boolean)','srv_leitura_receber(uuid,jsonb,integer)','srv_leitura_proxima(integer,timestamptz)',
    'srv_leitura_gravar(uuid,jsonb)','srv_leitura_concluir(uuid,jsonb)','srv_leitura_falhou(uuid)','srv_leituras_do_dia()',
    'leitura_copiar(uuid,timestamptz,boolean)','limpar_jeito(jsonb)','oportunidade_exigir(uuid)','oportunidade_ao_responder()','oportunidade_ao_marcar()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to service_role', f);
  end loop;
  foreach f in array array['leitura_pedir(uuid)','leitura_cancelar(uuid)','leitura_decidir(uuid,boolean)','jeito_esquecer(uuid)',
    'oportunidade_enviar(uuid,text)','oportunidade_dispensar(uuid)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated, service_role', f);
  end loop;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('fran_leituras', '* * * * *', $c$select public.chamar_rotina('leituras')$c$);
    perform cron.schedule('fran_leituras_dia', '15 12 * * *', $c$select public.chamar_rotina('leituras_dia')$c$);
  end if;
end $$;
