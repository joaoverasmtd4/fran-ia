-- 0052: funções das telas Conversas, WhatsApp e Tapa-furo. Só acréscimo.

-- resposta escrita no painel entra na fila com motivo próprio
alter table public.fila_envio drop constraint if exists fila_envio_motivo_check;
alter table public.fila_envio add constraint fila_envio_motivo_check check (motivo in
  ('lembrete','confirmacao','tapa_furo','retorno','pos_corte','pesquisa','promocao','aniversario','resposta'));

-- o que saiu da fila como resposta do painel é da equipe, não da Fran
create or replace function public.mensagens_autor_resposta()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.autor = 'ia' and new.direcao = 'saida' and exists (
       select 1 from public.fila_envio f join public.conversas c
         on c.id = new.conversa_id and c.telefone = f.telefone
       where f.conexao_id = new.conexao_id and f.motivo = 'resposta' and f.status = 'enviando' and f.texto = new.texto) then
    new.autor := 'humano';
  end if;
  return new;
end $$;
drop trigger if exists autor_resposta on public.mensagens;
create trigger autor_resposta before insert or update of autor on public.mensagens
  for each row execute function public.mensagens_autor_resposta();

-- mensagem pelo celular não encurta a pausa de quem assumiu a conversa (devolver zera)
create or replace function public.conversas_manter_pausa()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.ia_pausada_ate < old.ia_pausada_ate then new.ia_pausada_ate := old.ia_pausada_ate; end if;
  return new;
end $$;
drop trigger if exists manter_pausa on public.conversas;
create trigger manter_pausa before update of ia_pausada_ate on public.conversas
  for each row execute function public.conversas_manter_pausa();

-- lista da tela: security invoker, a RLS de conversas e mensagens decide o que aparece
create or replace function public.conversas_da_tela(p_barbearia uuid)
returns table (id uuid, nome text, telefone text, cliente_id uuid, classificacao text, contato_pessoal boolean,
  aguardando boolean, pausada_ate timestamptz, modo_ia text, barbeiro_do_numero text,
  ultima_texto text, ultima_autor text, ultima_em timestamptz)
language sql stable security invoker set search_path = public as $$
  select c.id, coalesce(k.nome, c.nome_contato, c.telefone), c.telefone, c.cliente_id, c.classificacao,
    c.contato_pessoal or coalesce(k.contato_pessoal, false), c.aguardando_humano,
    case when c.ia_pausada_ate > now() then c.ia_pausada_ate end, x.modo_ia, b.nome,
    m.texto, m.autor, coalesce(m.criado_em, c.ultima_mensagem_em, c.criado_em)
  from public.conversas c
  join public.conexoes_whatsapp x on x.id = c.conexao_id
  left join public.barbeiros b on b.id = x.barbeiro_id
  left join public.clientes k on k.id = c.cliente_id
  left join lateral (select g.texto, g.autor, g.criado_em from public.mensagens g
                     where g.conversa_id = c.id order by g.criado_em desc, g.id desc limit 1) m on true
  where c.barbearia_id = p_barbearia
  order by c.aguardando_humano desc, coalesce(m.criado_em, c.ultima_mensagem_em, c.criado_em) desc
  limit 200;
$$;

-- mesma regra da política "ler" de conversas (0010); trava a linha
create or replace function public.conversa_da_equipe(p_conversa uuid)
returns public.conversas language plpgsql security definer set search_path = public as $$
declare c public.conversas; v_papel text; v_pode boolean;
begin
  select * into c from public.conversas where id = p_conversa for update;
  if c.id is null then raise exception 'Conversa não encontrada'; end if;
  v_papel := public.exigir_papel(c.barbearia_id, array['dono','gerente','recepcao','barbeiro']);
  select coalesce(x.barbeiro_id = public.meu_barbeiro_id(c.barbearia_id), false)
      or case when c.contato_pessoal or c.classificacao = 'pessoal'
                or exists (select 1 from public.clientes k where k.id = c.cliente_id and k.contato_pessoal)
              then x.barbeiro_id is null and v_papel in ('dono','gerente')
              else v_papel in ('dono','gerente','recepcao') end
    into v_pode from public.conexoes_whatsapp x where x.id = c.conexao_id;
  if v_pode is not true then raise exception 'Conversa não encontrada'; end if;
  return c;
end $$;

create or replace function public.assumir_conversa(p_conversa uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.conversas;
begin
  c := public.conversa_da_equipe(p_conversa);
  update public.conversas set ia_pausada_ate = now() + interval '1 year', pausa_mensagem_id = null,
    aguardando_humano = false where id = c.id;
end $$;

create or replace function public.devolver_conversa(p_conversa uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.conversas;
begin
  c := public.conversa_da_equipe(p_conversa);
  update public.conversas set ia_pausada_ate = null, pausa_mensagem_id = null, aguardando_humano = false
  where id = c.id;
end $$;

-- entra na fila de envio. p_chave vem da tela: o mesmo toque não duplica
create or replace function public.responder_conversa(p_conversa uuid, p_texto text, p_chave uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.conversas; v_texto text := btrim(coalesce(p_texto, '')); v_id uuid; v_quando timestamptz; v_bloqueio text;
begin
  c := public.conversa_da_equipe(p_conversa);
  if p_chave is null then raise exception 'Envio sem identificação'; end if;
  if v_texto = '' then raise exception 'Escreva a mensagem'; end if;
  if length(v_texto) > 2000 then raise exception 'Mensagem grande demais (até 2000 letras)'; end if;
  v_bloqueio := public.contato_bloqueado(c.barbearia_id, c.telefone);
  if v_bloqueio = 'nao_aceita_mensagens' then raise exception 'Este cliente pediu para não receber mensagens'; end if;
  if v_bloqueio = 'contato_pessoal' or c.classificacao = 'pessoal' then
    raise exception 'Conversa pessoal: responda pelo celular';
  end if;
  v_quando := public.fora_do_silencio(c.barbearia_id, now());
  insert into public.fila_envio (barbearia_id, unidade_id, conexao_id, cliente_id, telefone, texto, motivo, proativa,
                                 chave, agendar_para, expira_em)
  values (c.barbearia_id, c.unidade_id, c.conexao_id, c.cliente_id, c.telefone, v_texto, 'resposta', false,
          'painel:' || p_chave, v_quando, v_quando + interval '12 hours')
  on conflict (barbearia_id, chave) where chave is not null do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from public.fila_envio where barbearia_id = c.barbearia_id and chave = 'painel:' || p_chave;
  else
    update public.conversas set aguardando_humano = false, ia_pausada_ate =
      greatest(ia_pausada_ate, now() + make_interval(mins => public.config_numero(c.barbearia_id, 'ia_pausa_humano_min', 30)::int))
    where id = c.id;
  end if;
  return jsonb_build_object('id', v_id, 'agendar_para', v_quando);
end $$;

-- respostas do painel que ainda não viraram mensagem
create or replace function public.respostas_na_fila(p_conversa uuid)
returns table (id uuid, texto text, status text, agendar_para timestamptz, criado_em timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare c public.conversas;
begin
  c := public.conversa_da_equipe(p_conversa);
  return query select f.id, f.texto, f.status, f.agendar_para, f.criado_em from public.fila_envio f
  where f.barbearia_id = c.barbearia_id and f.conexao_id = c.conexao_id and f.telefone = c.telefone
    and f.motivo = 'resposta' and f.status <> 'enviado' and f.criado_em > now() - interval '3 days'
  order by f.criado_em;
end $$;

create or replace function public.classificar_conversa(p_conversa uuid, p_classe text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.conversas;
begin
  c := public.conversa_da_equipe(p_conversa);
  if p_classe is null or p_classe not in ('barbearia','pessoal') then raise exception 'Classificação inválida'; end if;
  update public.conversas set classificacao = p_classe, aguardando_humano = false where id = c.id;
end $$;

create or replace function public.marcar_contato_pessoal(p_conversa uuid, p_pessoal boolean)
returns void language plpgsql security definer set search_path = public as $$
declare c public.conversas; v_papel text;
begin
  c := public.conversa_da_equipe(p_conversa);
  if p_pessoal is null then raise exception 'Informe se o contato é pessoal'; end if;
  v_papel := public.papel_atual(c.barbearia_id);
  update public.conversas set contato_pessoal = p_pessoal, aguardando_humano = false,
    classificacao = case when not p_pessoal and classificacao = 'pessoal' then 'indefinido' else classificacao end
  where id = c.id;
  -- a ficha vale para a barbearia toda: barbeiro marca só a conversa do número dele
  if c.cliente_id is not null and v_papel in ('dono','gerente','recepcao') then
    update public.clientes set contato_pessoal = p_pessoal where id = c.cliente_id;
  end if;
  if p_pessoal then
    update public.fila_envio set status = 'cancelado', erro = 'contato pessoal'
    where barbearia_id = c.barbearia_id and telefone = c.telefone and status = 'pendente';
  end if;
end $$;

-- ===== tapa-furo =====

-- desligado nas regras: cancelamento e falta não abrem busca
create or replace function public.tapa_furos_respeitar_desligado()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not public.config_ligado(new.barbearia_id, 'tapa_furo_ligado', true) then return null; end if;
  return new;
end $$;
drop trigger if exists respeitar_desligado on public.tapa_furos;
create trigger respeitar_desligado before insert on public.tapa_furos
  for each row execute function public.tapa_furos_respeitar_desligado();

create or replace function public.gravar_regras_tapa_furo(
  p_barbearia uuid, p_ligado boolean, p_sozinha boolean, p_desconto_max numeric)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  if p_ligado is null or p_sozinha is null then raise exception 'Informe as regras'; end if;
  if p_desconto_max is null or p_desconto_max < 0 or p_desconto_max > 100 then
    raise exception 'O desconto vai de 0 a 100';
  end if;
  insert into public.config (barbearia_id, chave, valor) values
    (p_barbearia, 'tapa_furo_ligado', to_jsonb(p_ligado)),
    (p_barbearia, 'tapa_furo_sempre', to_jsonb(p_sozinha)),
    (p_barbearia, 'tapa_furo_desconto_max_pct', to_jsonb(p_desconto_max))
  on conflict (barbearia_id, chave) do update set valor = excluded.valor;
  if not p_ligado then
    for r in select id from public.tapa_furos where barbearia_id = p_barbearia and status in ('aguardando','buscando') loop
      perform public.tapa_furo_encerrar(r.id, 'desistiu');
    end loop;
  end if;
end $$;

-- clientes na época ou atrasados e sem horário. barbeiro vê os que preferem ele
create or replace function public.na_hora_de_voltar(p_barbearia uuid)
returns table (cliente_id uuid, nome text, ciclo_dias int, ciclo_nivel text, proxima date, estado text, dias_atraso int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_papel text; v_hoje date;
begin
  v_papel := public.exigir_papel(p_barbearia, array['dono','gerente','recepcao','barbeiro']);
  select (now() at time zone b.fuso)::date into v_hoje from public.barbearias b where b.id = p_barbearia;
  return query
  select k.id, k.nome, k.ciclo_dias, k.ciclo_nivel, k.proxima_data_prevista,
    public.estado_ciclo(k.ciclo_dias, k.proxima_data_prevista, v_hoje), v_hoje - k.proxima_data_prevista
  from public.clientes k
  where k.barbearia_id = p_barbearia and not k.contato_pessoal
    and public.estado_ciclo(k.ciclo_dias, k.proxima_data_prevista, v_hoje) in ('na_epoca','atrasado','sumido')
    and (v_papel <> 'barbeiro' or k.barbeiro_preferido_id = public.meu_barbeiro_id(p_barbearia))
    and not exists (select 1 from public.agendamentos a where a.cliente_id = k.id
                    and a.status in ('agendado','confirmado','em_atendimento') and a.fim > now())
  order by v_hoje - k.proxima_data_prevista desc, k.nome
  limit 100;
end $$;

-- mês corrente: confirmado (comanda fechada) separado do estimado (ainda na agenda)
create or replace function public.dinheiro_recuperado_mes(p_barbearia uuid)
returns table (origem text, confirmado numeric, qtd_confirmado int, estimado numeric, qtd_estimado int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_fuso text; v_ini timestamptz; v_fim timestamptz;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  select b.fuso into v_fuso from public.barbearias b where b.id = p_barbearia;
  v_ini := date_trunc('month', now() at time zone v_fuso) at time zone v_fuso;
  v_fim := (date_trunc('month', now() at time zone v_fuso) + interval '1 month') at time zone v_fuso;
  return query
  select d.origem,
    coalesce(sum(d.valor) filter (where d.confirmado), 0), (count(*) filter (where d.confirmado))::int,
    coalesce(sum(case when d.valor > 0 then d.valor else a.valor_previsto end) filter (where not d.confirmado), 0),
    (count(*) filter (where not d.confirmado))::int
  from public.dinheiro_recuperado d
  join public.agendamentos a on a.id = d.agendamento_id
  where d.barbearia_id = p_barbearia
    and case when d.confirmado then d.confirmado_em >= v_ini and d.confirmado_em < v_fim
             else a.status in ('agendado','confirmado','em_atendimento') and a.inicio >= v_ini end
  group by d.origem;
end $$;

revoke all on function public.mensagens_autor_resposta(), public.conversas_manter_pausa(),
  public.conversa_da_equipe(uuid), public.tapa_furos_respeitar_desligado() from public, anon, authenticated;
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace
    and p.proname in ('conversas_da_tela','assumir_conversa','devolver_conversa','responder_conversa',
      'respostas_na_fila','classificar_conversa','marcar_contato_pessoal','gravar_regras_tapa_furo',
      'na_hora_de_voltar','dinheiro_recuperado_mes')
  loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
