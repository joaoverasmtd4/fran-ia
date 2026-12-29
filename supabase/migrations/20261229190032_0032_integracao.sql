-- 0032: costura das frentes (WhatsApp, financeiro, promoções) e ajustes pedidos pelas telas

-- desconto manual não soma o que veio de promoção
create or replace function public.conferir_desconto(p_comanda uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.comandas; v_papel text; v_max numeric; v_bruto numeric; v_liq numeric; v_todos numeric;
begin
  select * into c from public.comandas where id = p_comanda;
  v_papel := public.papel_atual(c.barbearia_id);
  if v_papel in ('dono','gerente') then return; end if;
  v_max := public.config_numero(c.barbearia_id, 'desconto_max_pct_' || v_papel, 10);
  select coalesce(sum(qtd * preco_unit) filter (where promocao_id is null), 0),
         coalesce(sum(total) filter (where promocao_id is null), 0), coalesce(sum(total), 0)
    into v_bruto, v_liq, v_todos from public.comanda_itens where comanda_id = p_comanda;
  -- o desconto da comanda pesa nos itens comuns na proporção deles
  if v_todos > 0 then v_liq := v_liq - c.desconto * v_liq / v_todos; end if;
  if round(v_bruto - v_liq, 2) > round(v_bruto * v_max / 100, 2) then
    raise exception 'Desconto acima do limite do seu perfil (% por cento)', v_max;
  end if;
end $$;
revoke all on function public.conferir_desconto(uuid) from public, anon, authenticated;

-- a Fran cadastra quem nunca veio; repetida devolve o mesmo cliente e não troca o nome
create or replace function public.srv_criar_cliente(p_barbearia uuid, p_nome text, p_telefone text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_tel text := public.normalizar_telefone(p_telefone); v_nome text := left(btrim(coalesce(p_nome, '')), 80); v_id uuid;
begin
  if not exists (select 1 from public.barbearias where id = p_barbearia) then raise exception 'Barbearia não encontrada'; end if;
  if v_tel is null then raise exception 'Telefone inválido: informe um celular com DDD'; end if;
  if length(v_nome) < 2 then raise exception 'Informe o nome do cliente'; end if;
  insert into public.clientes (barbearia_id, nome, telefone) values (p_barbearia, v_nome, v_tel)
  on conflict (barbearia_id, telefone) do nothing returning id into v_id;
  if v_id is null then
    select id into v_id from public.clientes where barbearia_id = p_barbearia and telefone = v_tel;
  end if;
  return v_id;
end $$;
revoke all on function public.srv_criar_cliente(uuid, text, text) from public, anon, authenticated;
grant execute on function public.srv_criar_cliente(uuid, text, text) to service_role;

-- semana inteira numa transação: dia fora da lista vira folga
create or replace function public.gravar_jornada(p_unidade uuid, p_barbeiro uuid, p_dias jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; d record;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente']);
  if not exists (select 1 from public.barbeiros where id = p_barbeiro and barbearia_id = v_barbearia) then
    raise exception 'Barbeiro não encontrado';
  end if;
  if p_dias is null or jsonb_typeof(p_dias) <> 'array' then raise exception 'Informe os dias da semana'; end if;
  perform 1 from public.barbeiros where id = p_barbeiro for no key update;
  delete from public.horarios_trabalho where unidade_id = p_unidade and barbeiro_id = p_barbeiro;
  for d in select * from jsonb_to_recordset(p_dias)
             as x(dia_semana int, inicio time, fim time, pausa_inicio time, pausa_fim time) loop
    if d.inicio is null or d.fim is null or d.fim <= d.inicio then raise exception 'O fim precisa ser depois do início'; end if;
    if (d.pausa_inicio is null) <> (d.pausa_fim is null)
       or d.pausa_inicio < d.inicio or d.pausa_fim > d.fim or d.pausa_fim <= d.pausa_inicio then
      raise exception 'A pausa precisa ficar dentro do horário de trabalho';
    end if;
    insert into public.horarios_trabalho (barbearia_id, unidade_id, barbeiro_id, dia_semana, inicio, fim, pausa_inicio, pausa_fim)
    values (v_barbearia, p_unidade, p_barbeiro, d.dia_semana, d.inicio, d.fim, d.pausa_inicio, d.pausa_fim);
  end loop;
exception when unique_violation then raise exception 'Um dia da semana aparece mais de uma vez';
end $$;
revoke all on function public.gravar_jornada(uuid, uuid, jsonb) from public, anon;
grant execute on function public.gravar_jornada(uuid, uuid, jsonb) to authenticated, service_role;

-- telas ao vivo (a RLS continua valendo para quem escuta)
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then return; end if;
  foreach t in array array['agendamentos','conversas','mensagens','conexoes_whatsapp','fila'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
