insert into servico_barbeiro (barbearia_id, servico_id, barbeiro_id, comissao_pct) values (t.id('A'), t.id('barba'), t.id('b1'), 60);
update produtos set comissao_pct = 20 where id = t.id('cerveja');
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
do $$
declare a uuid; c uuid; c2 uuid; i uuid; r jsonb; pag jsonb;
begin
  a := criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte'), t.id('barba')], t.id('b1'), t.em('10:00'));
  perform t.erro(format('select concluir_atendimento(%L)', a), 'não foi iniciado');
  c := iniciar_atendimento(a);
  perform t.ok(iniciar_atendimento(a) = c, 'iniciar repetido devolve a mesma');
  perform t.ok((select subtotal = 70 and total = 70 and numero = 1 from comandas where id = c), 'comanda com os serviços');
  perform t.ok(abrir_comanda(t.id('uA'), t.id('joao')) = c, 'abrir repetido devolve a aberta');
  c2 := abrir_comanda(t.id('uA'));
  perform t.ok((select numero = 2 and cliente_id is null from comandas where id = c2), 'balcão e sequência');
  perform t.erro($q$ select abrir_comanda(t.id('uA'), t.id('cliB')) $q$, 'Cliente não encontrado');

  i := adicionar_item(c, 'produto', t.id('pomada'), 2, p_id => t.id('item1'));
  perform t.ok(adicionar_item(c, 'produto', t.id('pomada'), 2, p_id => t.id('item1')) = i, 'mesmo p_id não duplica');
  perform adicionar_item(c, 'bebida', t.id('cerveja'), 1, t.id('b2'));
  i := adicionar_item(c, 'bebida', t.id('cerveja'), 1);
  perform remover_item(i);
  perform t.erro(format('select remover_item(%L)', i), 'não encontrado');
  perform t.erro(format($q$ select adicionar_item(%L, 'produto', t.id('prodB')) $q$, c), 'não encontrado');
  perform t.erro(format($q$ select adicionar_item(%L, 'pacote', t.id('pomada')) $q$, c), 'inválido');
  perform t.erro(format($q$ select adicionar_item(%L, 'bebida', t.id('cerveja'), 0) $q$, c), 'Quantidade');

  perform ajustar_comanda(c, p_desconto => 15, p_gorjeta => 5);
  perform ajustar_comanda(c, p_desconto => 15, p_gorjeta => 5);
  -- 70 + 70 + 10 = 150; -15 + 5 = 140
  perform t.ok((select subtotal = 150 and desconto = 15 and total = 140 from comandas where id = c), 'totais');
  perform t.erro(format('select ajustar_comanda(%L, 1, 1)', c), 'não os dois');
  perform t.erro(format('select ajustar_comanda(%L, 999)', c), 'inválidos');

  pag := '[{"forma":"pix","valor":100},{"forma":"dinheiro","valor":40}]';
  perform t.erro(format($q$ select fechar_comanda(%L, '[{"forma":"pix","valor":139.99}]') $q$, c), 'diferente do total');
  perform t.erro(format($q$ select fechar_comanda(%L, '[{"forma":"cashback","valor":140}]') $q$, c), 'não disponível');
  perform t.erro(format($q$ select fechar_comanda(%L, '[{"forma":"pix","valor":150},{"forma":"pix","valor":-10}]') $q$, c), 'inválido');
  perform t.ok((select status = 'aberta' from comandas where id = c) and (select count(*) = 0 from pagamentos where comanda_id = c), 'nada gravado após erro');

  r := fechar_comanda(c, pag);
  perform t.ok(r::text like '%Estoque negativo: Pomada (-1)%', 'aviso de estoque');
  perform t.erro(format('select fechar_comanda(%L, %L)', c, pag), 'já foi fechada');
  perform t.ok((select estoque_atual = -1 from produtos where id = t.id('pomada')), 'estoque negativo, baixado uma vez');
  perform t.ok((select estoque_atual = 9 from produtos where id = t.id('cerveja')), 'cerveja');
  perform t.ok((select total_atendimentos = 1 and total_gasto = 135 and ultimo_atendimento_em is not null from clientes where id = t.id('joao')), 'cliente sem gorjeta');
  perform t.ok((select status = 'concluido' from agendamentos where id = a), 'agendamento concluído');
  perform t.ok((select count(*) = 2 from pagamentos where comanda_id = c), 'pagamentos uma vez');
  -- fator 0,9: corte 36*50% = 18; barba 27*60% = 16,20; pomada 63*10% = 6,30; cerveja 9*20% = 1,80
  perform t.ok((select sum(comissao_valor) = 42.30 and count(*) = 4 from ver_comissoes_itens(t.id('A'), c)), 'comissão');
  perform t.erro(format($q$ select adicionar_item(%L, 'bebida', t.id('cerveja')) $q$, c), 'não está aberta');
  perform t.erro(format('select cancelar_comanda(%L)', c), 'comanda aberta');
  perform t.erro(format($q$ select fechar_comanda(%L, '[]') $q$, c2), 'não tem itens');

  -- reabrir: só dono
  perform set_config('request.jwt.claim.sub', t.id('gerente_a')::text, true);
  perform t.erro(format('select reabrir_comanda(%L)', c), 'não permite');
  perform set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
  perform reabrir_comanda(c, 'erro no pagamento');
  perform t.erro(format('select reabrir_comanda(%L)', c), 'fechada');
  perform t.ok((select estoque_atual = 1 from produtos where id = t.id('pomada')), 'estoque desfeito');
  perform t.ok((select total_atendimentos = 0 and total_gasto = 0 and ultimo_atendimento_em is null from clientes where id = t.id('joao')), 'cliente desfeito');
  perform t.ok((select count(*) = 1 from auditoria where acao = 'reabrir_comanda'), 'auditoria');
  perform fechar_comanda(c, pag);
  perform t.ok((select total_atendimentos = 1 and total_gasto = 135 from clientes where id = t.id('joao')), 'fecha de novo sem duplicar');

  -- desconto percentual acompanha os itens; 100% fecha sem pagamento
  perform adicionar_item(c2, 'bebida', t.id('cerveja'));
  perform ajustar_comanda(c2, p_desconto_pct => 100);
  perform adicionar_item(c2, 'bebida', t.id('cerveja'));
  perform t.ok((select total = 0 and desconto = 20 from comandas where id = c2), 'percentual recalcula');
  perform fechar_comanda(c2, '[]');

  -- cancelar comanda devolve o horário para confirmado
  a := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('15:00'));
  c := iniciar_atendimento(a);
  perform t.erro(format('select cancelar_agendamento(%L)', a), 'agendado ou confirmado');
  perform cancelar_comanda(c);
  perform t.erro(format('select cancelar_comanda(%L)', c), 'comanda aberta');
  perform t.ok((select status = 'confirmado' and comanda_id is null from agendamentos where id = a), 'voltou');
  c2 := iniciar_atendimento(a);
  perform concluir_atendimento(a); perform concluir_atendimento(a);
  perform t.ok(c2 <> c and (select status = 'concluido' from agendamentos where id = a), 'concluído (repetido)');
end $$;
-- limite de desconto do barbeiro e da recepção
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
do $$
declare c uuid; i uuid;
begin
  c := abrir_comanda(t.id('uA'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  perform t.erro(format('select ajustar_comanda(%L, p_desconto_pct => 11)', c), 'limite');
  perform t.erro(format($q$ select adicionar_item(%L, 'servico', t.id('barba'), 1, null, 10) $q$, c), 'limite');
  perform ajustar_comanda(c, p_desconto_pct => 10);
  -- valor fixo não pode sobrar depois de remover item
  i := adicionar_item(c, 'servico', t.id('corte'), 3);
  perform ajustar_comanda(c, p_desconto => 16);
  perform t.erro(format('select remover_item(%L)', i), 'limite');
end $$;
