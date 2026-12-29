-- 0053: receber no balcão as cobranças de plano, pacote, vale-presente e taxa de falta. Só acréscimo.
-- Substitui fechar_caixa (mesma assinatura): soma também o que foi recebido direto no balcão.

alter table public.cobrancas add column if not exists forma_balcao text
  check (forma_balcao in ('dinheiro','pix','credito','debito'));
alter table public.cobrancas add column if not exists caixa_id uuid;
alter table public.cobrancas add column if not exists recebido_por uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cobrancas_caixa_fk') then
    alter table public.cobrancas add constraint cobrancas_caixa_fk
      foreign key (barbearia_id, caixa_id) references public.caixas (barbearia_id, id);
  end if;
end $$;
create index if not exists cobrancas_caixa_idx on public.cobrancas (caixa_id) where caixa_id is not null;

-- repetida devolve o mesmo, sem lançar de novo
create or replace function public.receber_no_balcao(
  p_cobranca uuid, p_forma text, p_valor numeric, p_unidade uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c public.cobrancas; v_caixa uuid; v_res jsonb;
begin
  select * into c from public.cobrancas where id = p_cobranca;
  if c.id is null then raise exception 'Cobrança não encontrada'; end if;
  perform public.exigir_papel(c.barbearia_id, array['dono','gerente','recepcao']);
  if c.tipo not in ('assinatura','pacote','vale_presente','taxa_falta') then
    raise exception 'Esta cobrança não se recebe por aqui: feche pela comanda';
  end if;
  if p_forma is null or p_forma not in ('dinheiro','pix','credito','debito') then
    raise exception 'Escolha dinheiro, Pix, crédito ou débito';
  end if;
  -- mesma ordem de trava de confirmar_pagamento: agendamento, cobrança
  if c.agendamento_id is not null then
    perform 1 from public.agendamentos where id = c.agendamento_id for update;
  end if;
  select * into c from public.cobrancas where id = p_cobranca for update;
  if c.pago_em is not null then
    if c.forma_balcao is null then raise exception 'Esta cobrança já foi paga fora do balcão'; end if;
    return jsonb_build_object('cobranca_id', c.id, 'status', c.status, 'repetido', true);
  end if;
  if c.status <> 'pendente' then raise exception 'Esta cobrança foi cancelada ou venceu'; end if;
  if p_valor is null or p_valor <> c.valor then
    raise exception 'O valor recebido tem de ser exatamente R$ %', replace(c.valor::text, '.', ',');
  end if;
  if c.assinatura_id is not null and exists (select 1 from public.assinaturas_clube
       where id = c.assinatura_id and status = 'cancelada') then
    raise exception 'Esta assinatura foi cancelada';
  end if;
  select id into v_caixa from public.caixas
  where unidade_id = p_unidade and barbearia_id = c.barbearia_id and fechado_em is null for share;
  if v_caixa is null then raise exception 'Abra o caixa para receber no balcão'; end if;

  v_res := public.confirmar_pagamento(c.id, p_valor);
  update public.cobrancas set forma_balcao = p_forma, caixa_id = v_caixa, recebido_por = auth.uid()
  where id = c.id;
  return v_res;
end $$;

-- igual à 0021, mais as cobranças recebidas no balcão deste caixa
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
  from (select u.forma, sum(u.valor) v from (
          select case when k.tipo = 'sinal' then 'sinal' else p.forma end as forma, p.valor
          from public.pagamentos p
          join public.comandas c on c.id = p.comanda_id
          left join public.cobrancas k on k.id = p.cobranca_id
          where c.caixa_id = x.id and c.status = 'fechada'
          union all
          select b.forma_balcao, b.valor from public.cobrancas b
          where b.caixa_id = x.id and b.forma_balcao is not null and b.pago_em is not null
        ) u group by u.forma) t;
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

revoke all on function public.receber_no_balcao(uuid, text, numeric, uuid), public.fechar_caixa(uuid, numeric)
  from public, anon;
grant execute on function public.receber_no_balcao(uuid, text, numeric, uuid), public.fechar_caixa(uuid, numeric)
  to authenticated, service_role;
