-- 0081: o preço que a agenda, o link e a Fran mostram é o que a comanda cobra; avisos, bônus e prêmio reservado
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
insert into servicos (id, barbearia_id, nome, duracao_min, preco) values (t.id('sob'), t.id('A'), 'Sobrancelha', 10, 15);
update produtos set estoque_atual = 5000 where barbearia_id = t.id('A');
insert into planos_clube (id, barbearia_id, nome, preco, periodicidade, beneficios) values
  (t.id('plano'), t.id('A'), 'Clube', 90, 'mensal', jsonb_build_object('servicos', jsonb_build_array(t.id('sob'))));

create function pg_temp.completa(r jsonb) returns jsonb language plpgsql as $f$
begin
  if r->'gatilho'->'servicos' = '[]' then r := jsonb_set(r, '{gatilho,servicos}', jsonb_build_array(t.id('corte'), t.id('barba'))); end if;
  if r->'condicoes'->'servicos' = '[]' then r := jsonb_set(r, '{condicoes,servicos}', jsonb_build_array(t.id('corte'))); end if;
  if r->'condicoes'->'barbeiros' = '[]' then r := jsonb_set(r, '{condicoes,barbeiros}', jsonb_build_array(t.id('b1'))); end if;
  if r->'gatilho'->>'tipo' = 'data_especial' then
    r := jsonb_set(jsonb_set(r, '{gatilho,de}', to_jsonb(to_char(t.dia(), 'MM-DD'))), '{gatilho,ate}', to_jsonb(to_char(t.dia(), 'MM-DD'))); end if;
  if r->'gatilho'->>'tipo' = 'dia_semana' then r := jsonb_set(r, '{gatilho,dias}', jsonb_build_array(extract(dow from t.dia())::int)); end if;
  if r->'condicoes' ? 'dias_semana' then r := jsonb_set(r, '{condicoes,dias_semana}', jsonb_build_array(extract(dow from t.dia())::int)); end if;
  return r;
end $f$;

-- ===== cada modelo, sozinho: marca com ele ligado, atende, e o total bate com o que foi mostrado =====
create table t.passou(numero int, desconto numeric);
grant all on t.passou to authenticated;
create function pg_temp.ao_fechar() returns void language sql as 'select 1';
do $$
declare m record; p uuid; k uuid; a uuid; c uuid; pv jsonb; co comandas; x record; v_hora time; n int := 0; v_serv uuid[]; v_com numeric; rel jsonb;
begin
  for m in select * from promocao_modelos where destino is null and regra->'gatilho'->>'tipo' not in ('compra_vale') order by numero loop
    n := n + 1;
    p := criar_promocao(t.id('A'), m.nome, pg_temp.completa(m.regra));
    perform ativar_promocao(p);
    insert into clientes (barbearia_id, nome, nascimento, ultimo_atendimento_em, total_atendimentos, marcadores) values (t.id('A'), 'Cli ' || m.numero,
      (t.dia() - interval '30 years')::date,
      case m.regra->'gatilho'->>'tipo' when 'sem_vir_dias' then t.dia() - 90 when 'voltou_em_dias' then t.dia() - 5 when 'primeira_visita' then null else t.dia() - 40 end, 0,
      array['estudante','CONVENIO','60+','Parceiro']) returning id into k;
    insert into assinaturas_clube (barbearia_id, cliente_id, plano_id, status, valido_ate) values (t.id('A'), k, t.id('plano'), 'ativa', t.dia() + 30);
    v_hora := case when m.numero = 42 then '15:00' else '09:00' end;
    v_serv := case when m.numero in (7) then array[t.id('corte'), t.id('corte')] when m.numero = 50 then array[t.id('corte'), t.id('corte'), t.id('corte')]
                   else array[t.id('corte'), t.id('barba'), t.id('sob')] end;
    if m.numero in (7, 50) then  -- mesmo serviço repetido: direto na comanda
      c := abrir_comanda(t.id('uA'), k, t.id('b1'));
      perform adicionar_item(c, 'servico', t.id('corte'), cardinality(v_serv));
      perform promo_automatica(c); pv := null;
    else
      a := agenda_criar(t.id('A'), t.id('uA'), k, v_serv, t.id('b1'), t.em(v_hora, t.dia() + case when m.numero = 44 then 2 else 0 end), true, case when m.numero = 38 then 'link' when m.numero = 10 then 'tapa_furo' else 'painel' end);
      select promo_prevista into pv from agendamentos where id = a;
      c := iniciar_atendimento(a);
    end if;
    select * into co from comandas where id = c;
    perform t.ok(co.total = coalesce((pv->>'total')::numeric, case when m.numero in (7, 50) then co.total else 85 end),
      format('modelo %s: agenda %s, comanda %s', m.numero, pv->>'total', co.total));
    insert into t.passou values (m.numero, 85 - co.total);
    -- produto e bebida entram depois: a promoção refaz a conta sozinha
    if m.regra->'gatilho'->>'tipo' = 'compra_produto' or m.regra->'premio'->>'alvo' = 'produto' or m.regra->'premio'->>'tipo' = 'brinde' then
      perform adicionar_item(c, case when coalesce(m.regra->'gatilho'->>'categoria', m.regra->'premio'->>'categoria') = 'bebida' then 'bebida' else 'produto' end,
        case when coalesce(m.regra->'gatilho'->>'categoria', m.regra->'premio'->>'categoria') = 'bebida' then t.id('cerveja') else t.id('pomada') end,
        greatest((m.regra->'gatilho'->>'quantidade')::int, 2));
      perform promo_automatica(c);
      select * into co from comandas where id = c;
      perform t.ok(co.total < (select sum(qtd * preco_unit) from comanda_itens where comanda_id = c), format('modelo %s: desconto com produto entrou', m.numero));
    end if;
    if m.regra->'condicoes' ? 'formas_pagamento' then
      perform t.ok(pv->'condicionais'->0->>'total' is not null, format('modelo %s: agenda diz o preço por forma de pagamento', m.numero));
      perform aplicar_promocao(c, p);
      select * into co from comandas where id = c;
      perform t.ok(co.total = (pv->'condicionais'->0->>'total')::numeric, format('modelo %s: preço no Pix confere', m.numero));
    end if;
    perform fechar_comanda(c, case when co.total > 0 then jsonb_build_array(jsonb_build_object('forma', 'pix', 'valor', co.total)) else '[]'::jsonb end);
    perform t.ok((select sum(valor) from pagamentos where comanda_id = c) is not distinct from nullif(co.total, 0), format('modelo %s: o que entrou no caixa é o total', m.numero));
    perform encerrar_promocao(p);
    update agendamentos set status = 'cancelado' where id = a and status <> 'concluido';
    update agendamentos set inicio = inicio - make_interval(days => 60 + n), fim = fim - make_interval(days => 60 + n) where id = a;
  end loop;
  perform t.ok(n = 64, '64 modelos passaram pela agenda e pela comanda: ' || n);
end $$;
-- os que dão desconto na hora deram de verdade
select t.ok((select bool_and(desconto > 0) from t.passou where numero in (5,6,8,9,10,12,13,17,19,20,21,22,24,37,38,39,40,41,42,43,44,46,47,49,55,56,57,59,61,62,63,64,65,66)),
  'desconto na hora entrou sozinho: falta ' || coalesce((select string_agg(numero::text, ',') from t.passou where desconto <= 0 and numero in (5,6,8,9,10,12,13,17,19,20,21,22,24,37,38,39,40,41,42,43,44,46,47,49,55,56,57,59,61,62,63,64,65,66)), 'nada'));

-- ===== preço fixo, mais barato e mesmo serviço =====
do $$
declare p uuid; c uuid;
begin
  p := criar_promocao(t.id('A'), 'Combo 60', jsonb_build_object('gatilho', jsonb_build_object('tipo','servicos_juntos','servicos', jsonb_build_array(t.id('corte'), t.id('barba'))), 'premio', '{"tipo":"preco_fixo","valor":60}'::jsonb));
  perform ativar_promocao(p);
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte')); perform promo_automatica(c);
  perform t.ok((select total = 40 from comandas where id = c), 'um serviço só não é combo');
  perform adicionar_item(c, 'servico', t.id('barba')); perform t.ok(promo_automatica(c), 'mudou o total');
  perform t.ok((select total = 60 from comandas where id = c), 'combo por 60');
  perform t.ok(not promo_automatica(c), 'sem mudança não mexe');
  perform adicionar_item(c, 'servico', t.id('sob')); perform promo_automatica(c);
  perform t.ok((select total = 75 from comandas where id = c), 'sobrancelha fica fora do combo');
  -- quem tira não recebe de volta sozinho
  perform retirar_promocao(c, p);
  perform adicionar_item(c, 'bebida', t.id('cerveja')); perform promo_automatica(c);
  perform t.ok((select total = 95 from comandas where id = c), 'tirou, não volta');
  perform aplicar_promocao(c, p);
  perform t.ok((select total = 85 and promo_recusadas = '{}' from comandas where id = c), 'aplicar de novo funciona');
  perform cancelar_comanda(c);
  perform encerrar_promocao(p);
end $$;

-- ===== prometido vale, mesmo que a promoção pare; quem já estava marcado vê a promoção nova =====
do $$
declare p uuid; a uuid; b uuid; c uuid;
begin
  a := criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00'));
  perform t.ok((select promo_prevista is null from agendamentos where id = a), 'sem promoção, sem aviso');
  p := criar_promocao(t.id('A'), 'Tudo 25', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"premio":{"tipo":"desconto_pct","pct":25,"alvo":"servico"}}');
  perform ativar_promocao(p);
  perform t.ok((select (promo_prevista->>'total')::numeric = 30 from agendamentos where id = a), 'ligar a promoção atualiza quem já está na agenda');
  perform pausar_promocao(p);
  perform t.ok((prever_preco(t.id('A'), t.id('uA'), t.id('pedro'), t.id('b1'), array[t.id('corte')], t.em('11:00'))->>'total')::numeric = 40, 'pausada não vale para marcação nova');
  c := iniciar_atendimento(a);
  perform t.ok((select total = 30 from comandas where id = c), 'o prometido foi cobrado');
  perform fechar_comanda(c, '[{"forma":"dinheiro","valor":30}]');
  perform t.ok((select sum(valor) = 15 from comissoes where comanda_id = c), 'comissão sobre o que entrou');
  perform ativar_promocao(p);
  -- remarcar refaz; outro dia pode ter outro preço
  b := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte'), t.id('barba')], t.id('b1'), t.em('14:00'));
  perform t.ok((select (promo_prevista->>'total')::numeric = 52.5 from agendamentos where id = b), 'previsto na marcação');
  perform t.ok((select count(*) = 0 from comandas where numero < 0) and (select count(*) = 0 from clientes where nome = 'Cliente novo'), 'o ensaio não deixa rastro');
  perform encerrar_promocao(p);
  perform cancelar_agendamento(b, 'teste');
end $$;

-- ===== prêmio: aparece no horário, o cliente escolhe usar, e entra sozinho na comanda =====
do $$
declare p uuid; c uuid; a uuid; x uuid; pv jsonb; s jsonb;
begin
  p := criar_promocao(t.id('A'), 'Fidelidade 2', '{"gatilho":{"tipo":"a_cada_n_servicos","n":2},"premio":{"tipo":"servico_gratis"},"limite":{"validade_dias":30}}');
  perform ativar_promocao(p);
  c := abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b1')); perform adicionar_item(c, 'servico', t.id('corte'));
  perform fechar_comanda(c, '[{"forma":"pix","valor":40}]');
  perform t.ok(promo_novidade(c) = ' Falta só 1 para você ganhar 1 serviço grátis.', 'avisa que falta 1: ' || promo_novidade(c));
  c := abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b1')); perform adicionar_item(c, 'servico', t.id('corte'));
  perform fechar_comanda(c, '[{"forma":"pix","valor":40}]');
  perform t.ok(promo_novidade(c) like ' E você ganhou 1 serviço grátis, vale até %', 'avisa que ganhou: ' || promo_novidade(c));
  a := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('16:00'));
  select promo_prevista into pv from agendamentos where id = a;
  perform t.ok((pv->>'total')::numeric = 40 and jsonb_array_length(pv->'premios') = 1, 'mostra o prêmio sem gastar');
  x := (pv->'premios'->0->>'premio_id')::uuid;
  pv := agendamento_usar_premio(a, x);
  perform t.ok((pv->>'total')::numeric = 0, 'com o prêmio sai de graça');
  s := srv_promocoes(t.id('A'), t.id('pedro'));
  perform t.ok(s->'ativas'->0->>'como_funciona' = '1 serviço grátis a cada 2 serviços' and jsonb_array_length(s->'premios_do_cliente') = 1, 'a Fran sabe explicar: ' || s::text);
  c := iniciar_atendimento(a);
  perform t.ok((select total = 0 from comandas where id = c) and (select status = 'usado' from promocao_premios where id = x), 'prêmio entrou sozinho');
  perform fechar_comanda(c, '[]');
  perform t.ok((select sum(valor) = 20 from comissoes where comanda_id = c), 'barbeiro recebe a comissão cheia da cortesia');
  perform encerrar_promocao(p);
end $$;

-- ===== próximo marcado, vale com bônus, aviso de vencimento =====
do $$
declare p uuid; c uuid; a uuid; v jsonb; n int;
begin
  p := criar_promocao(t.id('A'), 'Próximo', (select regra from promocao_modelos where numero = 33));
  perform ativar_promocao(p);
  a := criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('17:00'));
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1')); perform adicionar_item(c, 'servico', t.id('barba'));
  perform fechar_comanda(c, '[{"forma":"pix","valor":30}]');
  perform t.ok((select (promo_prevista->>'total')::numeric = 36 from agendamentos where id = a), 'próximo já sai com 10%');
  perform encerrar_promocao(p);

  p := criar_promocao(t.id('A'), 'Vale', (select regra from promocao_modelos where numero = 29));
  perform ativar_promocao(p);
  v := criar_vale_presente(t.id('A'), 90); perform t.ok((v->>'bonus')::numeric = 0, 'abaixo do mínimo, sem bônus');
  v := criar_vale_presente(t.id('A'), 100); perform t.ok((v->>'bonus')::numeric = 10, 'bônus de 10');
  perform encerrar_promocao(p);
  perform abrir_caixa(t.id('uA'), 0);
  perform receber_no_balcao((v->>'cobranca_id')::uuid, 'dinheiro', 100, t.id('uA'));
  perform t.ok((select saldo = 110 and valor = 100 from vales_presente where id = (v->>'vale_id')::uuid), 'paga 100, usa 110');
end $$;
reset role;
insert into conexoes_whatsapp (id, barbearia_id, instancia, status) values (t.id('cx'), t.id('A'), 'fran_t', 'conectada');
update agendamentos set status = 'cancelado' where status in ('agendado','confirmado');
insert into cashback_movimentos (barbearia_id, cliente_id, tipo, valor, restante, promocao_id, expira_em)
select t.id('A'), t.id('joao'), 'ganho', 12.5, 12.5, id, now() + interval '3 days' from promocoes where barbearia_id = t.id('A') limit 1;
select t.ok(enfileirar_promocoes() = 1, 'um aviso de vencimento');
select t.ok((select texto like 'Oi, João! Você tem R$ 12,50 de saldo aqui na Barbearia A, vale até %' from fila_envio where motivo = 'promocao'), 'texto do aviso');
select t.ok(enfileirar_promocoes() = 0, 'não repete');

-- ===== quem não pode =====
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.erro(format('select prever_preco(%L,%L,%L,%L,array[%L]::uuid[],now())', t.id('A'), t.id('uA'), t.id('joao'), t.id('b1'), t.id('corte')), 'Sem acesso');
select t.erro(format('select srv_promocoes(%L,%L)', t.id('A'), t.id('joao')), 'permission denied');
select t.erro(format('select srv_prever_preco(%L,%L,%L,%L,array[%L]::uuid[],now())', t.id('A'), t.id('uA'), t.id('joao'), t.id('b1'), t.id('corte')), 'permission denied');
reset role;

-- ===== link e "qualquer um": o preço mostrado é o que fica no horário =====
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
update servicos set preco = 40 where id = t.id('corte');
insert into servico_barbeiro (barbearia_id, servico_id, barbeiro_id, preco, faz) values (t.id('A'), t.id('corte'), t.id('b2'), 55, true);
do $$
declare p uuid; v jsonb; a uuid; i int; v_ini timestamptz; v_reg agendamentos;
begin
  p := criar_promocao(t.id('A'), 'Primeira', (select regra from promocao_modelos where numero = 6)); perform ativar_promocao(p);
  -- a cada vez a agenda escolhe o barbeiro menos cheio: o preço mostrado antes tem de ser o dele
  for i in 0..3 loop
    v_ini := t.em('09:00', t.dia() + 3) + make_interval(mins => 30 * i);
    v := srv_link_preco(t.id('A'), t.id('uA'), array[t.id('corte')], null, v_ini, '4799111000' || i);
    perform t.ok(not v ? 'premios', 'sem confirmar o telefone, prêmio não aparece');
    insert into clientes (barbearia_id, nome, telefone) values (t.id('A'), 'Novo ' || i, '4799111000' || i);
    a := srv_criar_agendamento(t.id('A'), t.id('uA'), (select id from clientes where nome = 'Novo ' || i and barbearia_id = t.id('A')), array[t.id('corte')], null, v_ini, false, 'link');
    select * into v_reg from agendamentos where id = a;
    perform t.ok((v->>'cheio')::numeric = v_reg.valor_previsto and (v->>'total')::numeric = (v_reg.promo_prevista->>'total')::numeric and (v->>'desconto')::numeric > 0,
      format('qualquer um, vez %s: mostrou %s, ficou %s', i, v, v_reg.promo_prevista));
  end loop;
  perform t.ok((select count(distinct barbeiro_id) = 2 from agendamentos where barbearia_id = t.id('A') and inicio >= t.em('09:00', t.dia() + 3)), 'passou pelos dois barbeiros');
  -- cliente da casa de antes do app: não ganha primeira visita
  update clientes set marcadores = '{"Cliente antigo"}' where nome = 'Novo 0' and barbearia_id = t.id('A');
  v := srv_prever_preco(t.id('A'), t.id('uA'), (select id from clientes where nome = 'Novo 0' and barbearia_id = t.id('A')), t.id('b1'), array[t.id('corte')], t.em('15:00', t.dia() + 4));
  perform t.ok(coalesce((v->>'desconto')::numeric, 0) = 0, 'cliente antigo sem primeira visita: ' || v::text);
  perform encerrar_promocao(p);
end $$;
set local role authenticated;
select t.erro(format('select srv_link_preco(%L,%L,array[%L]::uuid[],null,now())', t.id('A'), t.id('uA'), t.id('corte')), 'permission denied');
reset role;
