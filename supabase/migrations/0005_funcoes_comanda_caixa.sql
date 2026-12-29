-- 0005: funções da comanda e do caixa (tarefas 1.5 e 1.6)

-- ===== auxiliares internas =====

-- trava a comanda e confere acesso
create or replace function public.pegar_comanda(p_comanda uuid)
returns public.comandas language plpgsql security definer set search_path = public as $$
declare c public.comandas; v_papel text;
begin
  select * into c from public.comandas where id = p_comanda;
  if c.id is null then raise exception 'Comanda não encontrada'; end if;
  v_papel := public.exigir_papel(c.barbearia_id, array['dono','gerente','recepcao','barbeiro']);
  perform public.exigir_dono_do_registro(c.barbearia_id, v_papel, c.barbeiro_id);
  select * into c from public.comandas where id = p_comanda for update;
  return c;
end $$;

create or replace function public.recalcular_comanda(p_comanda uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_sub numeric(12,2); v_desc numeric(12,2); c public.comandas;
begin
  select coalesce(sum(total), 0) into v_sub from public.comanda_itens where comanda_id = p_comanda;
  select * into c from public.comandas where id = p_comanda;
  v_desc := case when c.desconto_pct is not null then round(v_sub * c.desconto_pct / 100, 2)
                 else least(c.desconto, v_sub) end;
  update public.comandas set subtotal = v_sub, desconto = v_desc, total = v_sub - v_desc + gorjeta
  where id = p_comanda;
end $$;

-- desconto somado (item + comanda) não passa do limite do papel
create or replace function public.conferir_desconto(p_comanda uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.comandas; v_papel text; v_max numeric; v_bruto numeric;
begin
  select * into c from public.comandas where id = p_comanda;
  v_papel := public.papel_atual(c.barbearia_id);
  if v_papel in ('dono','gerente') then return; end if;
  v_max := public.config_numero(c.barbearia_id, 'desconto_max_pct_' || v_papel, 10);
  select coalesce(sum(qtd * preco_unit), 0) into v_bruto from public.comanda_itens where comanda_id = p_comanda;
  if v_bruto - (c.subtotal - c.desconto) > round(v_bruto * v_max / 100, 2) then
    raise exception 'Desconto acima do limite do seu perfil (% por cento)', v_max;
  end if;
end $$;

-- ===== comanda =====

-- cliente nulo = balcão. Se o cliente já tem comanda aberta na unidade, devolve a mesma.
create or replace function public.abrir_comanda(p_unidade uuid, p_cliente uuid default null, p_barbeiro uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_papel text; v_barbeiro uuid := p_barbeiro; v_id uuid; v_dono uuid;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  v_papel := public.exigir_papel(v_barbearia, array['dono','gerente','recepcao','barbeiro']);
  if v_papel = 'barbeiro' then
    v_barbeiro := coalesce(v_barbeiro, public.meu_barbeiro_id(v_barbearia));
    perform public.exigir_dono_do_registro(v_barbearia, v_papel, v_barbeiro);
  end if;
  if v_barbeiro is not null and not exists
     (select 1 from public.barbeiros where id = v_barbeiro and barbearia_id = v_barbearia and ativo) then
    raise exception 'Barbeiro não encontrado ou inativo';
  end if;
  if p_cliente is not null then
    if not exists (select 1 from public.clientes where id = p_cliente and barbearia_id = v_barbearia) then
      raise exception 'Cliente não encontrado';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(p_cliente::text, 1));
    select id, barbeiro_id into v_id, v_dono from public.comandas
    where unidade_id = p_unidade and cliente_id = p_cliente and status = 'aberta'
    order by criado_em limit 1;
    if v_id is not null then
      if v_papel = 'barbeiro' and v_dono is distinct from v_barbeiro then
        raise exception 'Este cliente já tem uma comanda aberta com outra pessoa';
      end if;
      return v_id;
    end if;
  end if;
  insert into public.comandas (barbearia_id, unidade_id, numero, cliente_id, barbeiro_id)
  values (v_barbearia, p_unidade, public.proximo_numero_comanda(v_barbearia), p_cliente, v_barbeiro)
  returning id into v_id;
  return v_id;
end $$;

-- p_id opcional: a tela gera o id e o toque repetido não duplica o item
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

create or replace function public.remover_item(p_item uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_comanda uuid; c public.comandas;
begin
  select comanda_id into v_comanda from public.comanda_itens where id = p_item;
  if v_comanda is null then raise exception 'Item não encontrado'; end if;
  c := public.pegar_comanda(v_comanda);
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  delete from public.comanda_itens where id = p_item;
  if not found then raise exception 'Item não encontrado'; end if;
  perform public.recalcular_comanda(c.id);
  -- desconto em valor não pode virar percentual maior que o permitido
  if c.desconto > 0 and c.desconto_pct is null then perform public.conferir_desconto(c.id); end if;
end $$;

-- desconto em valor OU percentual (os dois nulos = sem desconto); gorjeta nula = mantém
create or replace function public.ajustar_comanda(
  p_comanda uuid, p_desconto numeric default null, p_desconto_pct numeric default null, p_gorjeta numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare c public.comandas;
begin
  c := public.pegar_comanda(p_comanda);
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  if p_desconto is not null and p_desconto_pct is not null then
    raise exception 'Informe o desconto em valor ou em percentual, não os dois';
  end if;
  if p_desconto < 0 or p_desconto > c.subtotal or p_desconto_pct < 0 or p_desconto_pct > 100 or p_gorjeta < 0 then
    raise exception 'Desconto ou gorjeta inválidos';
  end if;
  update public.comandas set desconto = coalesce(p_desconto, 0), desconto_pct = p_desconto_pct,
    gorjeta = coalesce(p_gorjeta, gorjeta)
  where id = c.id;
  perform public.recalcular_comanda(c.id);
  if coalesce(p_desconto, p_desconto_pct, 0) > 0 then perform public.conferir_desconto(c.id); end if;
end $$;

create or replace function public.cancelar_comanda(p_comanda uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.comandas;
begin
  -- agendamento antes da comanda, mesma ordem de iniciar_atendimento
  perform 1 from public.agendamentos a join public.comandas x on x.agendamento_id = a.id
  where x.id = p_comanda and public.eh_membro(x.barbearia_id) for update of a;
  c := public.pegar_comanda(p_comanda);
  if c.status <> 'aberta' then raise exception 'Só dá para cancelar comanda aberta'; end if;
  update public.comandas set status = 'cancelada' where id = c.id;
  update public.agendamentos set comanda_id = null,
    status = case when status = 'em_atendimento' then 'confirmado' else status end
  where id = c.agendamento_id and comanda_id = c.id;
end $$;

-- pagamentos: [{"forma":"pix","valor":50.00}, ...]
create or replace function public.fechar_comanda(p_comanda_id uuid, p_pagamentos jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c public.comandas; p jsonb; r record; v_soma numeric(12,2) := 0; v_valor numeric; v_forma text;
  v_caixa uuid; v_estoque int; v_avisos jsonb := '[]'; v_liquido numeric(12,2); v_servico boolean;
  v_anterior timestamptz; v_primeira timestamptz;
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

  for p in select * from jsonb_array_elements(p_pagamentos) loop
    v_forma := p->>'forma';
    v_valor := case when jsonb_typeof(p->'valor') = 'number' then (p->>'valor')::numeric end;
    if v_forma is null or v_forma not in ('dinheiro','pix','credito','debito') then
      raise exception 'Forma de pagamento inválida ou ainda não disponível: %', coalesce(v_forma, '(vazia)');
    end if;
    if v_valor is null or v_valor <= 0 or v_valor <> round(v_valor, 2) then
      raise exception 'Valor de pagamento inválido';
    end if;
    v_soma := v_soma + v_valor;
  end loop;
  if v_soma <> c.total then
    raise exception 'A soma dos pagamentos (%) é diferente do total (%)', v_soma, c.total;
  end if;

  select id into v_caixa from public.caixas where unidade_id = c.unidade_id and fechado_em is null for share;
  if v_caixa is null then v_avisos := v_avisos || jsonb_build_array('Não há caixa aberto: esta venda não entra em nenhum caixa'); end if;

  insert into public.pagamentos (barbearia_id, unidade_id, comanda_id, forma, valor)
  select c.barbearia_id, c.unidade_id, c.id, x->>'forma', (x->>'valor')::numeric
  from jsonb_array_elements(p_pagamentos) x;

  -- comissão: percentual do momento, sobre o item já com o desconto rateado da comanda
  v_liquido := c.subtotal - c.desconto;
  update public.comanda_itens i set
    comissao_pct = k.pct,
    comissao_valor = round(case when c.subtotal > 0 then i.total * v_liquido / c.subtotal else 0 end * k.pct / 100, 2)
  from (
    select x.id, coalesce(
      case when x.tipo = 'servico'
           then coalesce(sb.comissao_pct, s.comissao_pct, b.comissao_servico_pct)
           else coalesce(pr.comissao_pct, b.comissao_produto_pct) end, 0) as pct
    from public.comanda_itens x
    left join public.barbeiros b on b.id = x.barbeiro_id
    left join public.servicos s on x.tipo = 'servico' and s.id = x.ref_id
    left join public.servico_barbeiro sb on sb.servico_id = s.id and sb.barbeiro_id = x.barbeiro_id
    left join public.produtos pr on x.tipo in ('produto','bebida') and pr.id = x.ref_id
    where x.comanda_id = c.id
  ) k
  -- sem barbeiro não há comissão
  where i.id = k.id and i.barbeiro_id is not null;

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

  for r in select ref_id, sum(qtd)::int as qtd from public.comanda_itens
           where comanda_id = c.id and tipo in ('produto','bebida') group by ref_id order by ref_id loop
    update public.produtos set estoque_atual = estoque_atual + r.qtd where id = r.ref_id;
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

-- ===== caixa =====

create or replace function public.abrir_caixa(p_unidade uuid, p_valor_inicial numeric default 0)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_barbearia uuid; v_id uuid;
begin
  select barbearia_id into v_barbearia from public.unidades where id = p_unidade;
  if v_barbearia is null then raise exception 'Unidade não encontrada'; end if;
  perform public.exigir_papel(v_barbearia, array['dono','gerente','recepcao']);
  if p_valor_inicial is null or p_valor_inicial < 0 then raise exception 'Valor inicial inválido'; end if;
  begin
    insert into public.caixas (barbearia_id, unidade_id, aberto_por, valor_inicial)
    values (v_barbearia, p_unidade, auth.uid(), p_valor_inicial) returning id into v_id;
  exception when unique_violation then
    raise exception 'Já existe um caixa aberto nesta unidade';
  end;
  return v_id;
end $$;

create or replace function public.movimento_caixa(
  p_caixa uuid, p_tipo text, p_valor numeric, p_motivo text default null, p_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare x public.caixas; v_id uuid;
begin
  select * into x from public.caixas where id = p_caixa;
  if x.id is null then raise exception 'Caixa não encontrado'; end if;
  perform public.exigir_papel(x.barbearia_id, array['dono','gerente','recepcao']);
  select * into x from public.caixas where id = p_caixa for no key update;
  if p_id is not null and exists (select 1 from public.caixa_movimentos where id = p_id and caixa_id = x.id) then
    return p_id;
  end if;
  if x.fechado_em is not null then raise exception 'Este caixa já foi fechado'; end if;
  if p_tipo is null or p_tipo not in ('sangria','suprimento') then raise exception 'Tipo de movimento inválido'; end if;
  if p_valor is null or p_valor <= 0 or p_valor <> round(p_valor, 2) then raise exception 'Valor inválido'; end if;
  insert into public.caixa_movimentos (id, barbearia_id, unidade_id, caixa_id, tipo, valor, motivo)
  values (coalesce(p_id, gen_random_uuid()), x.barbearia_id, x.unidade_id, x.id, p_tipo, p_valor, p_motivo)
  returning id into v_id;
  return v_id;
end $$;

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
  from (select p.forma, sum(p.valor) v from public.pagamentos p
        join public.comandas c on c.id = p.comanda_id
        where c.caixa_id = x.id and c.status = 'fechada' group by p.forma) t;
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

-- ===== permissões de execução =====
revoke all on function public.pegar_comanda(uuid), public.recalcular_comanda(uuid), public.conferir_desconto(uuid)
  from public, anon, authenticated;

revoke all on function
  public.abrir_comanda(uuid, uuid, uuid), public.adicionar_item(uuid, text, uuid, int, uuid, numeric, uuid),
  public.remover_item(uuid), public.ajustar_comanda(uuid, numeric, numeric, numeric),
  public.cancelar_comanda(uuid), public.fechar_comanda(uuid, jsonb), public.reabrir_comanda(uuid, text),
  public.abrir_caixa(uuid, numeric), public.movimento_caixa(uuid, text, numeric, text, uuid),
  public.fechar_caixa(uuid, numeric)
  from public, anon;
grant execute on function
  public.abrir_comanda(uuid, uuid, uuid), public.adicionar_item(uuid, text, uuid, int, uuid, numeric, uuid),
  public.remover_item(uuid), public.ajustar_comanda(uuid, numeric, numeric, numeric),
  public.cancelar_comanda(uuid), public.fechar_comanda(uuid, jsonb), public.reabrir_comanda(uuid, text),
  public.abrir_caixa(uuid, numeric), public.movimento_caixa(uuid, text, numeric, text, uuid),
  public.fechar_caixa(uuid, numeric)
  to authenticated, service_role;
