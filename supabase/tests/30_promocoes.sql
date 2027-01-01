-- promoções. Corte 40, barba 30, pomada 35, cerveja 10
create function t.venda(cli uuid, servs text[], forma text default 'dinheiro') returns uuid language plpgsql as $$
declare c uuid; s text; v numeric;
begin
  c := abrir_comanda(t.id('uA'), cli, t.id('b1'));
  foreach s in array servs loop perform adicionar_item(c, 'servico', t.id(s)); end loop;
  select total into v from comandas where id = c;
  perform fechar_comanda(c, jsonb_build_array(jsonb_build_object('forma', forma, 'valor', v)));
  return c;
end $$;
create function t.st(n text) returns text language sql as $$ select status from public.promocao_premios where id = t.id(n) $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);

-- catálogo: 66 modelos, todos disponíveis e aceitos pelo validador (os que pedem escolha, depois de completar)
create function pg_temp.completa(r jsonb) returns jsonb language plpgsql as $f$
begin
  if r->'gatilho'->'servicos' = '[]' then r := jsonb_set(r, '{gatilho,servicos}', jsonb_build_array(t.id('corte'), t.id('barba'))); end if;
  if r->'condicoes'->'servicos' = '[]' then r := jsonb_set(r, '{condicoes,servicos}', jsonb_build_array(t.id('corte'))); end if;
  if r->'condicoes'->'barbeiros' = '[]' then r := jsonb_set(r, '{condicoes,barbeiros}', jsonb_build_array(t.id('b1'))); end if;
  return r;
end $f$;
select t.ok((select count(*) = 66 from promocao_modelos), '66 modelos');
select t.ok((select bool_and((validar_regra_promocao(pg_temp.completa(regra))->>'valida')::boolean) from promocao_modelos), 'modelos válidos');
select t.ok((select bool_and(disponivel and motivo_indisponivel is null) from promocao_modelos), 'todos disponíveis');
select t.erro($$ delete from promocao_modelos $$, 'permission denied');

-- validação: certo, inválido, repetido
select t.ok((validar_regra_promocao('{"gatilho":{"tipo":"a_cada_n_servicos","n":5},"premio":{"tipo":"servico_gratis"}}')->>'valida')::boolean, 'regra certa');
select t.ok(validar_regra_promocao('{"gatilho":{"tipo":"lua_cheia"},"premio":{"tipo":"servico_gratis"}}')->'pecas_desconhecidas' ? 'gatilho:lua_cheia', 'peça desconhecida');
select t.erro($$ select criar_promocao(t.id('A'), 'X', '{"gatilho":{"tipo":"lua_cheia"},"premio":{"tipo":"servico_gratis"}}') $$, 'Gatilho desconhecido');
select t.erro($$ select criar_promocao(t.id('A'), 'X', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"sorteio"}}') $$, 'Sorteio não é permitido');
select t.erro($$ select criar_promocao(t.id('A'), 'X', '{"gatilho":{"tipo":"avaliacao_google"},"premio":{"tipo":"servico_gratis"}}') $$, 'avaliação no Google');
select t.erro($$ select criar_promocao(t.id('A'), 'X', '{"gatilho":{"tipo":"a_cada_n_servicos","n":2.5},"premio":{"tipo":"servico_gratis"}}') $$, 'inteiro');
select t.erro($$ select criar_promocao(t.id('A'), 'X', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"desconto_pct","pct":150}}') $$, 'percentual');
select t.erro($$ select criar_promocao(t.id('A'), 'X', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"servico_gratis"},"extra":1}') $$, 'Peça desconhecida');
select t.erro($$ select criar_promocao(t.id('A'), 'X', jsonb_build_object('gatilho', '{"tipo":"primeira_visita"}'::jsonb,
  'premio', jsonb_build_object('tipo','servico_gratis','servico_id', t.id('corteB')))) $$, 'Regra inválida');
do $$ declare a uuid; b uuid; begin
  a := registrar_peca_pedida(t.id('A'), 'sorteio de uma moto', 'sorteio');
  b := registrar_peca_pedida(t.id('A'), 'sorteio de uma moto', 'sorteio');
  perform t.ok(a = b and (select count(*) = 1 from promo_pecas_pedidas), 'pedido de peça não repete');
end $$;

-- papéis
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
select t.erro($$ select criar_promocao(t.id('A'), 'X', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"servico_gratis"}}') $$, 'não permite');
select t.erro($$ select simular_promocao(t.id('A'), '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"servico_gratis"}}') $$, 'não permite');
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);

-- ===== fidelidade: a cada 2, ganha 1 =====
do $$
declare p uuid; j uuid := t.id('joao'); c uuid; c2 uuid; c3 uuid; pr uuid; r jsonb; v numeric;
  regra jsonb := '{"gatilho":{"tipo":"a_cada_n_servicos","n":2},"premio":{"tipo":"servico_gratis"},"limite":{"validade_dias":30}}';
begin
  perform t.ok(simular_promocao(t.id('A'), regra)->>'situacao' = 'dados insuficientes', 'sem histórico');
  p := criar_promocao(t.id('A'), 'Fidelidade', regra, p_id => t.id('fid'));
  perform t.ok(criar_promocao(t.id('A'), 'Fidelidade', regra, p_id => t.id('fid')) = p and (select count(*) = 1 from promocoes), 'criar repetido');
  perform t.erro(format('select pausar_promocao(%L)', p), 'ativa');
  perform t.ok(ativar_promocao(p) = 'ativa' and ativar_promocao(p) = 'ativa', 'ativar repetido');

  c := t.venda(j, array['corte']);
  perform t.ok((select contador = 1 from promocao_progresso where cliente_id = j), 'contou 1');
  c2 := t.venda(j, array['corte']);
  perform t.ok((select contador = 0 from promocao_progresso where cliente_id = j)
    and (select count(*) = 1 and min(valor) = 40 and min(status) = 'disponivel' from promocao_premios), 'ganhou 1 corte');

  -- reabrir desfaz; fechar de novo não dobra
  perform reabrir_comanda(c2);
  perform t.ok((select contador = 1 from promocao_progresso where cliente_id = j)
    and (select count(*) = 1 from promocao_premios where status = 'cancelado')
    and not exists (select 1 from promocao_premios where status = 'disponivel'), 'reabrir desfaz');
  perform fechar_comanda(c2, '[{"forma":"dinheiro","valor":40}]');
  perform t.ok((select count(*) = 1 from promocao_premios where status = 'disponivel')
    and (select contador = 0 from promocao_progresso where cliente_id = j), 'fechar de novo conta uma vez');

  -- usar o prêmio
  select id into pr from promocao_premios where status = 'disponivel';
  c3 := abrir_comanda(t.id('uA'), j, t.id('b1'));
  r := avaliar_promocoes_comanda(c3);
  perform t.ok(jsonb_array_length(r->'premios_disponiveis') = 1, 'aviso ao abrir');
  perform t.erro(format('select usar_premio(%L, %L)', pr, c3), 'Adicione');
  perform adicionar_item(c3, 'servico', t.id('corte'), p_id => t.id('gratis'));
  v := usar_premio(pr, c3);
  perform t.ok(v = 40 and usar_premio(pr, c3) = 40, 'usar e repetir');
  perform t.ok((select total = 0 and desconto = 40 and promocao_id = p from comanda_itens where id = t.id('gratis'))
    and (select total = 0 from comandas where id = c3), 'item com desconto e promocao_id');
  c2 := abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b1'));
  perform t.erro(format('select usar_premio(%L, %L)', pr, c2), 'já foi usado');
  perform cancelar_comanda(c2);
  select id into c2 from comandas where numero = 2;

  -- remover o item devolve o prêmio; retirar também
  perform remover_item(t.id('gratis'));
  perform t.ok((select status = 'disponivel' from promocao_premios where id = pr), 'remover devolve');
  perform adicionar_item(c3, 'servico', t.id('corte'), p_id => t.id('gratis'));
  perform usar_premio(pr, c3);
  perform retirar_promocao(c3, p);
  perform retirar_promocao(c3, p);
  perform t.ok((select status = 'disponivel' from promocao_premios where id = pr) and (select total = 40 from comandas where id = c3), 'retirar');
  perform usar_premio(pr, c3);
  perform cancelar_comanda(c3);
  perform t.ok((select status = 'disponivel' from promocao_premios where id = pr), 'cancelar devolve');

  -- o corte grátis não conta para o próximo
  c3 := abrir_comanda(t.id('uA'), j, t.id('b1'));
  perform adicionar_item(c3, 'servico', t.id('corte'));
  perform usar_premio(pr, c3);
  perform fechar_comanda(c3, '[]');
  perform t.ok((select contador = 0 from promocao_progresso where cliente_id = j), 'grátis não conta');

  -- prêmio de comanda reaberta, já usado em outra, fica e não é dado de novo
  perform reabrir_comanda(c2);
  perform fechar_comanda(c2, '[{"forma":"dinheiro","valor":40}]');
  perform t.ok((select count(*) = 1 from promocao_premios where status <> 'cancelado')
    and (select contador = 0 from promocao_progresso where cliente_id = j), 'usado não duplica');

  -- simulação: joão tem 2 cortes pagos (o grátis não conta) = 1 prêmio de 40; pedro com 1 fica a 1 do prêmio
  perform t.venda(t.id('pedro'), array['corte']);
  r := simular_promocao(t.id('A'), regra);
  perform t.ok((r->>'premios')::int = 1 and (r->>'custo_estimado')::numeric = 40 and (r->>'clientes_que_ganhariam')::int = 1
    and (r->>'clientes_a_1_do_premio')::int = 1 and jsonb_array_length(r->'exemplos') = 1, 'simulação ' || r::text);
  perform t.ok(simular_promocao(t.id('A'), regra) = r and (select count(*) = 2 from promocao_premios), 'simular repetido não grava');
  perform t.erro(format('select simular_promocao(t.id(''A''), %L, 0)', regra), 'Período');

  perform t.ok(pausar_promocao(p) = 'pausada' and pausar_promocao(p) = 'pausada', 'pausar');
  c := t.venda(t.id('pedro'), array['corte']);
  perform t.ok((select contador = 1 from promocao_progresso where cliente_id = t.id('pedro')), 'pausada não conta');
  perform t.ok(encerrar_promocao(p) = 'encerrada' and encerrar_promocao(p) = 'encerrada', 'encerrar');
  perform t.erro(format('select ativar_promocao(%L)', p), 'encerrada');
end $$;

-- ===== cashback 10% com validade =====
do $$
declare p uuid; q uuid := t.id('pedro'); c uuid; c2 uuid;
begin
  p := criar_promocao(t.id('A'), 'Cashback', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"premio":{"tipo":"cashback","pct":10},"limite":{"validade_dias":30}}');
  perform ativar_promocao(p);
  c := t.venda(q, array['corte','barba']);  -- 70 -> 7
  perform t.ok(saldo_cashback(q) = 7 and (select saldo_cashback = 7 from clientes where id = q), 'ganhou 7');
  perform reabrir_comanda(c);
  perform t.ok(saldo_cashback(q) = 0, 'reabrir tira');
  perform fechar_comanda(c, '[{"forma":"pix","valor":70}]');
  perform t.ok(saldo_cashback(q) = 7 and (select count(*) = 1 from extrato_cashback(q)), 'fechar de novo não dobra');
  c2 := abrir_comanda(t.id('uA'), q, t.id('b1'));
  perform t.erro(format($q$ select fechar_comanda(%L, '[{"forma":"cashback","valor":1}]') $q$, c2), 'não tem itens');
  -- a comanda aberta do pedro recebe um item para o teste de débito
  perform adicionar_item(c2, 'servico', t.id('corte'));
end $$;

-- pagar com cashback ainda não passa por fechar_comanda: o débito é o gatilho em pagamentos
reset role;
create temp table cb on commit drop as select id from comandas where status = 'aberta' and cliente_id = t.id('pedro') order by numero desc limit 1;
insert into pagamentos (id, barbearia_id, unidade_id, comanda_id, forma, valor)
  select t.id('pg'), t.id('A'), t.id('uA'), id, 'cashback', 3 from cb;
select t.erro($$ insert into pagamentos (barbearia_id, unidade_id, comanda_id, forma, valor)
  select t.id('A'), t.id('uA'), id, 'cashback', 4.01 from cb $$, 'insuficiente');
select t.ok((select saldo_cashback = 4 from clientes where id = t.id('pedro')), 'uso parcial');
delete from pagamentos where id = t.id('pg');
delete from pagamentos where id = t.id('pg');
select t.ok((select saldo_cashback = 7 from clientes where id = t.id('pedro')), 'apagar o pagamento devolve uma vez');
insert into pagamentos (barbearia_id, unidade_id, comanda_id, forma, valor) select t.id('A'), t.id('uA'), id, 'cashback', 2 from cb;
update cashback_movimentos set expira_em = now() - interval '1 day' where tipo = 'ganho';
set local role authenticated;
select t.ok(saldo_cashback(t.id('pedro')) = 0, 'vencido não vale');
select t.ok(promocoes_rotina(t.id('A'))->>'cashback_expirado' = '1', 'rotina expira');
select t.ok(promocoes_rotina(t.id('A'))->>'cashback_expirado' = '0', 'rotina repetida');
select t.ok((select sum(valor) = 0 and count(*) = 3 from extrato_cashback(t.id('pedro'))), 'extrato 7 - 2 - 5');
select encerrar_promocao(id) from promocoes where status <> 'encerrada';

-- ===== indicação: os dois ganham =====
reset role;
insert into clientes (id, barbearia_id, nome) values (t.id('novo'), t.id('A'), 'Novo');
set local role authenticated;
do $$
declare p uuid; i uuid; c uuid; cod text;
begin
  p := criar_promocao(t.id('A'), 'Indique', '{"gatilho":{"tipo":"indicacao"},"premio":{"tipo":"desconto_valor","valor":10,"para":"os_dois"}}');
  perform ativar_promocao(p);
  select codigo_indicacao into cod from clientes where id = t.id('joao');
  i := registrar_indicacao(t.id('novo'), p_codigo => lower(cod));
  perform t.ok(registrar_indicacao(t.id('novo'), t.id('joao')) = i, 'indicação repetida');
  perform t.erro($q$ select registrar_indicacao(t.id('novo'), t.id('pedro')) $q$, 'já tem indicação');
  perform t.erro($q$ select registrar_indicacao(t.id('novo'), t.id('novo')) $q$, 'si mesmo');
  perform t.erro($q$ select registrar_indicacao(t.id('pedro'), t.id('cliB')) $q$, 'não foi encontrado');
  perform t.erro($q$ select registrar_indicacao(t.id('pedro'), t.id('joao')) $q$, 'ainda não foi atendido');
  c := t.venda(t.id('novo'), array['corte']);
  perform t.ok((select count(*) = 2 from promocao_premios where promocao_id = p and status = 'disponivel')
    and (select status = 'concluida' from indicacoes), 'os dois ganham');
  perform reabrir_comanda(c);
  perform t.ok(not exists (select 1 from promocao_premios where promocao_id = p and status = 'disponivel')
    and (select status = 'pendente' from indicacoes), 'reabrir volta a pendente');
  perform fechar_comanda(c, '[{"forma":"pix","valor":40}]');
  perform t.ok((select count(*) = 2 from promocao_premios where promocao_id = p and status = 'disponivel'), 'sem dobrar');
  perform t.venda(t.id('novo'), array['corte']);
  perform t.ok((select count(*) = 2 from promocao_premios where promocao_id = p and status = 'disponivel'), 'só no primeiro atendimento');
  perform encerrar_promocao(p);
end $$;

-- ===== na hora: não acumulam, vale a melhor; Pix conferido no fechamento =====
do $$
declare a uuid; b uuid; x uuid; c uuid; r jsonb;
begin
  a := criar_promocao(t.id('A'), 'Dez', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"premio":{"tipo":"desconto_pct","pct":10,"quando":"na_hora"}}');
  b := criar_promocao(t.id('A'), 'Vinte no Pix', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"condicoes":{"formas_pagamento":["pix"],"valor_minimo":40},"premio":{"tipo":"desconto_pct","pct":20,"quando":"na_hora"}}');
  x := criar_promocao(t.id('A'), 'Total um', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"premio":{"tipo":"desconto_valor","valor":1,"quando":"na_hora"},"limite":{"total":1,"acumula":true}}');
  perform ativar_promocao(a); perform ativar_promocao(b); perform ativar_promocao(x);
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  r := avaliar_promocoes_comanda(c);
  perform t.ok(r->'promocoes'->0->>'promocao_id' = b::text and (r->'promocoes'->0->>'melhor')::boolean
    and (r->'promocoes'->0->>'valor_estimado')::numeric = 8, 'mostra a melhor');
  perform t.ok(aplicar_promocao(c, a) = 4 and aplicar_promocao(c, a) = 4, 'aplica uma vez');
  perform t.ok(aplicar_promocao(c, b) = 8, 'troca pela melhor');
  perform t.ok((select total = 32 from comandas where id = c), 'só uma ficou');
  perform t.erro(format('select aplicar_promocao(%L, %L)', c, a), 'melhor');
  perform t.erro(format($q$ select fechar_comanda(%L, '[{"forma":"dinheiro","valor":32}]') $q$, c), 'forma de pagamento');
  perform fechar_comanda(c, '[{"forma":"pix","valor":32}]');
  perform t.ok((select status = 'fechada' from comandas where id = c), 'fecha no pix');
  perform cancelar_comanda(abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b1')));  -- sobra do cashback
  c := abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('barba'));
  perform t.erro(format('select aplicar_promocao(%L, %L)', c, b), 'não atende');
  perform t.ok(aplicar_promocao(c, x) = 1, 'limite total: primeiro');
  c := abrir_comanda(t.id('uA'), t.id('novo'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('barba'));
  perform t.erro(format('select aplicar_promocao(%L, %L)', c, x), 'limite');
end $$;

-- ===== outra barbearia =====
create temp table alvo on commit drop as select
  (select id from promocoes where barbearia_id = t.id('A') limit 1) as promo,
  (select id from promocao_premios where barbearia_id = t.id('A') and status = 'disponivel' limit 1) as premio,
  (select id from comandas where barbearia_id = t.id('A') and status = 'aberta' limit 1) as comanda;
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from promocoes) and (select count(*) = 0 from promocao_premios)
  and (select count(*) = 0 from cashback_movimentos) and (select count(*) = 0 from indicacoes)
  and (select count(*) = 0 from promo_pecas_pedidas), 'B não lê');
select t.erro($$ select criar_promocao(t.id('A'), 'X', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"servico_gratis"}}') $$, 'Sem acesso');
select t.erro($$ select ativar_promocao((select promo from alvo)) $$, 'Sem acesso');
select t.erro($$ select usar_premio((select premio from alvo), (select comanda from alvo)) $$, 'Sem acesso');
select t.erro($$ select avaliar_promocoes_comanda((select comanda from alvo)) $$, 'Sem acesso');
select t.erro($$ select saldo_cashback(t.id('pedro')) $$, 'Sem acesso');
select t.erro($$ select promocoes_rotina(t.id('A')) $$, 'Sem acesso');
select t.erro($$ select usar_premio((select premio from alvo), abrir_comanda(t.id('uB'), t.id('cliB'))) $$, 'não encontrado');
select t.erro($$ insert into promocoes (barbearia_id, nome, regra) values (t.id('B'), 'x', '{}') $$, 'permission denied');
select t.erro($$ select promo_entregar((select promo from alvo), t.id('cliB'), (select comanda from alvo)) $$, 'permission denied');

-- ===== todos os modelos disponíveis rodam: ativar, simular, avaliar e fechar =====
reset role;
update promocoes set status = 'encerrada';
update comandas set status = 'cancelada' where status = 'aberta';
update clientes set nascimento = current_date - interval '30 years' where id = t.id('joao');
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
do $$
declare m record; p uuid; c uuid; n int := 0; r jsonb; total numeric; q uuid;
begin
  for m in select * from promocao_modelos where disponivel order by numero loop
    m.regra := pg_temp.completa(m.regra);
    p := criar_promocao(t.id('A'), m.nome, m.regra);
    perform ativar_promocao(p);
    r := simular_promocao(t.id('A'), m.regra);
    perform t.ok(r->>'situacao' = 'ok' and (r->>'custo_estimado')::numeric >= 0, 'simula modelo ' || m.numero);
    n := n + 1;
  end loop;
  perform t.ok(n = 66, '66 modelos ativáveis');
  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  perform adicionar_item(c, 'servico', t.id('barba'));
  perform adicionar_item(c, 'bebida', t.id('cerveja'));
  r := avaliar_promocoes_comanda(c);
  perform t.ok(jsonb_array_length(r->'promocoes') >= 5, 'vários valem: ' || (r->'promocoes')::text);
  select (e->>'promocao_id')::uuid into q from jsonb_array_elements(r->'promocoes') e where (e->>'melhor')::boolean;
  perform aplicar_promocao(c, q);
  select co.total into total from comandas co where co.id = c;
  perform fechar_comanda(c, jsonb_build_array(jsonb_build_object('forma', 'pix', 'valor', total)));
  perform t.ok((select status = 'fechada' from comandas where id = c), 'fecha com todos ativos');
  perform reabrir_comanda(c);
  perform fechar_comanda(c, jsonb_build_array(jsonb_build_object('forma', 'pix', 'valor', total)));
  perform t.ok((select count(*) = 0 from (select 1 from cashback_movimentos where comanda_id = c and tipo = 'ganho' and not cancelado
      group by promocao_id, cliente_id having count(*) > 1) x), 'reabrir não dobra');
end $$;

-- valores de brinde e escala
select encerrar_promocao(id) from promocoes where status <> 'encerrada';
do $$
declare p uuid; c uuid;
begin
  c := abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b1'));
  perform adicionar_item(c, 'produto', t.id('pomada'), 3);
  p := criar_promocao(t.id('A'), 'L3P2', (select regra from promocao_modelos where numero = 28));
  perform ativar_promocao(p);
  perform t.ok(aplicar_promocao(c, p) = 35, 'leve 3 pague 2');
  perform cancelar_comanda(c);
  c := abrir_comanda(t.id('uA'), t.id('pedro'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  perform adicionar_item(c, 'servico', t.id('barba'));
  p := criar_promocao(t.id('A'), 'Progressivo', (select regra from promocao_modelos where numero = 17));
  perform ativar_promocao(p);
  perform t.ok(aplicar_promocao(c, p) = 3.5, '2 serviços: 5% de 70');
end $$;
