create temp table ids (n text primary key, v uuid) on commit drop;
grant all on ids to authenticated;
create function t.v(p text) returns uuid language sql as $$ select v from ids where n = p $$;
create function t.hoje() returns date language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
insert into config (barbearia_id, chave, valor) values (t.id('A'), 'vale_limite', '15');
insert into metas (barbearia_id, escopo, barbeiro_id, tipo, alvo, inicio, fim, premio)
  values (t.id('A'), 'barbeiro', t.id('b1'), 'faturamento', 50, t.hoje(), t.hoje(), 25);
insert into metas (barbearia_id, escopo, barbeiro_id, tipo, servico_id, alvo, inicio, fim)
  values (t.id('A'), 'barbeiro', t.id('b1'), 'servico', t.id('corte'), 5, t.hoje(), t.hoje());
insert into metas (barbearia_id, escopo, tipo, alvo, inicio, fim)
  values (t.id('A'), 'barbearia', 'ticket', 100, t.hoje(), t.hoje());
select t.erro($$ insert into metas (barbearia_id, escopo, tipo, alvo, inicio, fim) values (t.id('A'), 'barbeiro', 'ticket', 1, t.hoje(), t.hoje()) $$, 'check');
do $$
declare c uuid; f uuid; v uuid; r jsonb;
begin
  c := abrir_comanda(t.id('uA'), null, t.id('b1'));
  insert into ids values ('c1', c);
  perform adicionar_item(c, 'servico', t.id('corte'));
  perform adicionar_item(c, 'servico', t.id('barba'));
  perform ajustar_comanda(c, p_gorjeta => 5);
  perform fechar_comanda(c, '[{"forma":"dinheiro","valor":75}]');
  perform t.erro(format($q$ select fechar_comanda(%L, '[{"forma":"dinheiro","valor":75}]') $q$, c), 'já foi fechada');
  perform t.ok((select count(*) = 3 and sum(valor) = 40 from comissoes where comanda_id = c), 'comissão e gorjeta gravadas uma vez');
  perform t.ok((select atual = 70 and atingida from progresso_metas(t.id('A')) where tipo = 'faturamento'), 'meta de faturamento');
  perform t.ok((select atual = 1 and falta = 4 and not atingida from progresso_metas(t.id('A')) where tipo = 'servico'), 'meta de serviço');
  perform t.ok((select atual = 70 from progresso_metas(t.id('A')) where tipo = 'ticket'), 'ticket da barbearia');

  v := lancar_vale(t.id('b1'), 10, 'adiantamento', null, t.id('vale1'));
  perform t.ok(lancar_vale(t.id('b1'), 10, 'adiantamento', null, t.id('vale1')) = v and (select count(*) = 1 from vales), 'vale repetido');
  perform t.erro($q$ select lancar_vale(t.id('b1'), -1) $q$, 'inválido');
  perform t.erro($q$ select lancar_vale(t.id('b1'), 10) $q$, 'limite');
  perform t.erro($q$ select lancar_vale(t.id('bB'), 1) $q$, 'Sem acesso');

  r := previa_comissao(t.id('b1'), t.hoje() - 6, t.hoje());
  perform t.ok((r->>'comissao')::numeric = 60 and (r->>'gorjetas')::numeric = 5 and (r->>'vales')::numeric = 10
    and (r->>'liquido')::numeric = 55, 'prévia: ' || r::text);
  f := fechar_comissao(t.id('b1'), t.hoje() - 6, t.hoje());
  insert into ids values ('f1', f);
  perform t.ok((select comissao = 60 and gorjetas = 5 and vales = 10 and liquido = 55 and pago_em is not null
    from fechamentos_comissao where id = f), 'acerto com prêmio, gorjeta e vale');
  perform t.ok(fechar_comissao(t.id('b1'), t.hoje() - 6, t.hoje()) = f
    and (select count(*) = 1 from fechamentos_comissao), 'repetido não paga de novo');
  perform t.ok((previa_comissao(t.id('b1'), t.hoje() - 6, t.hoje())->>'liquido')::numeric = 0, 'nada em aberto');
  perform t.erro($q$ select fechar_comissao(t.id('b1'), t.hoje(), t.hoje() - 1) $q$, 'Período inválido');
  perform t.erro($q$ select fechar_comissao(t.id('b2'), t.hoje(), t.hoje()) $q$, 'Nada a pagar');

  -- reabrir depois de pago: estorna e não paga o mesmo item duas vezes
  perform t.ok(reabrir_comanda(c)::text like '%já foi paga%', 'aviso de comissão paga');
  perform t.ok((previa_comissao(t.id('b1'), t.hoje(), t.hoje())->>'comissao')::numeric = -40, 'estorno (comissão e gorjeta)');
  perform fechar_comanda(c, '[{"forma":"dinheiro","valor":75}]');
  r := previa_comissao(t.id('b1'), t.hoje(), t.hoje());
  perform t.ok((r->>'comissao')::numeric + (r->>'gorjetas')::numeric = 0, 'estorno anula o novo fechamento: ' || r::text);

  -- vale maior que o ganho vai para o próximo acerto
  v := lancar_vale(t.id('b2'), 15);
  f := fechar_comissao(t.id('b2'), t.hoje(), t.hoje());
  perform t.ok((select liquido = 0 and vales = 15 from fechamentos_comissao where id = f), 'líquido não fica negativo');
  perform t.ok((select valor = 15 and data = t.hoje() + 1 and fechamento_id is null from vales where motivo like 'Saldo%'), 'saldo levado');
end $$;

-- barbeiro: só o dele
select set_config('request.jwt.claim.sub', t.id('barb2')::text, true);
select t.ok((select count(*) = 0 from comissoes) and (select count(*) = 1 from fechamentos_comissao) and (select count(*) = 0 from metas), 'não vê comissão alheia');
select t.erro($$ select extrato_barbeiro(t.id('A'), t.hoje(), t.hoje(), t.id('b1')) $$, 'no que é dele');
select t.erro($$ select previa_comissao(t.id('b1'), t.hoje(), t.hoje()) $$, 'no que é dele');
select t.erro($$ select fechar_comissao(t.id('b2'), t.hoje(), t.hoje()) $$, 'não permite');
select t.erro($$ select relatorio_dono(t.id('A'), t.hoje(), t.hoje()) $$, 'não permite');
select t.erro($$ select lancar_despesa(t.id('A'), 'agua', 10) $$, 'não permite');
select t.ok(not exists (select 1 from progresso_metas(t.id('A'))), 'sem metas alheias');
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.ok((extrato_barbeiro(t.id('A'), t.hoje(), t.hoje())->>'barbeiro_id')::uuid = t.id('b1')
  and jsonb_array_length(extrato_barbeiro(t.id('A'), t.hoje(), t.hoje())->'fechamentos') = 1, 'extrato próprio');
select t.ok((select count(*) = 2 from progresso_metas(t.id('A'))), 'só as próprias metas');
do $$
declare v uuid;
begin
  v := lancar_vale(t.id('b1'), 5);
  insert into ids values ('pedido', v);
  perform t.ok((select status = 'pendente' from vales where id = v), 'pedido pendente');
  perform t.erro(format('select responder_vale(%L, true)', v), 'não permite');
  perform t.erro($q$ select lancar_vale(t.id('b2'), 5) $q$, 'no que é dele');
end $$;

select set_config('request.jwt.claim.sub', t.id('gerente_a')::text, true);
select responder_vale(t.v('pedido'), true);
select responder_vale(t.v('pedido'), true);
select t.erro($$ select responder_vale(t.v('pedido'), false) $$, 'já foi respondido');

-- aluguel de cadeira
reset role;
update barbeiros set modelo = 'aluguel', aluguel_valor = 100 where id = t.id('b2');
set local role authenticated;
do $$
declare c uuid; f uuid; f2 uuid;
begin
  c := abrir_comanda(t.id('uA'), null, t.id('b2'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  perform ajustar_comanda(c, p_gorjeta => 7);
  perform fechar_comanda(c, '[{"forma":"pix","valor":47}]');
  perform t.ok((select sum(valor) = 0 from comissoes where comanda_id = c and tipo = 'item'), 'aluguel não gera comissão');
  f := fechar_comissao(t.id('b2'), t.hoje(), t.hoje());
  perform t.ok((select aluguel = 100 and gorjetas = 7 and liquido = -93 from fechamentos_comissao where id = f), 'cobra o aluguel');
  perform t.ok(fechar_comissao(t.id('b2'), t.hoje(), t.hoje()) = f, 'aluguel uma vez');
end $$;

-- estoque
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
do $$
declare m uuid; c uuid;
begin
  m := movimentar_estoque(t.id('pomada'), 'entrada', 10, 20, 'compra', t.id('mov1'));
  perform t.ok(movimentar_estoque(t.id('pomada'), 'entrada', 10, 20, 'compra', t.id('mov1')) = m, 'mesmo p_id');
  perform t.ok((select estoque_atual = 11 and custo = 20 from produtos where id = t.id('pomada')), 'entrada');
  perform movimentar_estoque(t.id('pomada'), 'entrada', 11, 40);
  perform t.ok((select custo = 30 from produtos where id = t.id('pomada')), 'custo médio');
  perform movimentar_estoque(t.id('pomada'), 'uso_interno', 2);
  perform t.erro($q$ select movimentar_estoque(t.id('pomada'), 'venda', 1) $q$, 'inválido');
  perform t.erro($q$ select movimentar_estoque(t.id('pomada'), 'perda', -1) $q$, 'Quantidade');
  perform t.erro($q$ select movimentar_estoque(t.id('prodB'), 'perda', 1) $q$, 'Sem acesso');
  perform t.ok(contar_estoque(t.id('pomada'), 15) is not null and contar_estoque(t.id('pomada'), 15) is null, 'contagem repetida');
  c := abrir_comanda(t.id('uA'));
  perform adicionar_item(c, 'produto', t.id('pomada'));
  perform fechar_comanda(c, '[{"forma":"pix","valor":35}]');
  perform t.ok((select qtd = -1 and custo = 30 from estoque_movimentos where comanda_id = c), 'baixa da venda registrada');
  perform reabrir_comanda(c);
  perform t.ok((select sum(qtd) = 0 and count(*) = 2 from estoque_movimentos where comanda_id = c), 'reabrir devolve');
  perform fechar_comanda(c, '[{"forma":"pix","valor":35}]');
end $$;

-- despesas e resultado
do $$
declare d uuid; r jsonb; base date := date_trunc('month', t.hoje())::date;
begin
  d := lancar_despesa(t.id('A'), 'aluguel', 1000, (base - interval '2 months')::date, 'sala', true, null, t.id('desp'));
  perform t.ok(lancar_despesa(t.id('A'), 'aluguel', 1000, base, 'sala', true, null, t.id('desp')) = d, 'repetida');
  perform t.ok((select count(*) = 3 from despesas), 'recorrência gera os meses');
  perform cancelar_despesa((select id from despesas where data = base and origem_id = d));
  perform lancar_despesa(t.id('A'), 'agua', 50, t.hoje(), null, true);
  perform t.ok((select count(*) = 4 from despesas), 'cancelada não volta');
  perform pagar_despesa(d); perform pagar_despesa(d);
  perform t.erro($q$ select lancar_despesa(t.id('A'), 'festa', 10) $q$, 'Categoria');
  perform t.erro($q$ select lancar_despesa(t.id('A'), 'agua', 0) $q$, 'inválido');
  r := relatorio_dono(t.id('A'), t.hoje(), t.hoje());
  -- 70 + 40 + 35, sem gorjetas = 145; mais 100 de aluguel de cadeira
  perform t.ok((r->>'vendas')::numeric = 145 and (r->>'faturamento')::numeric = 245, 'faturamento: ' || r::text);
  -- produtos: venda 30 + uso 60 + ajuste não entra
  perform t.ok((r->>'custo_produtos')::numeric = 90, 'custo: ' || r::text);
  perform t.ok((r->>'lucro')::numeric = (r->>'faturamento')::numeric - (r->>'comissoes')::numeric - (r->>'salarios')::numeric
    - (r->>'custo_produtos')::numeric - (r->>'despesas')::numeric - (r->>'taxas')::numeric and r ? 'anterior', 'lucro');
  perform t.erro($q$ select relatorio_dono(t.id('A'), t.hoje(), t.hoje() - 1) $q$, 'Período');
end $$;
reset role;
select t.ok(gerar_despesas_recorrentes() >= 0 and gerar_despesas_recorrentes() = 0, 'rotina repetida');

-- outra barbearia
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from comissoes) and (select count(*) = 0 from despesas) and (select count(*) = 0 from estoque_movimentos)
  and (select count(*) = 0 from vales) and (select count(*) = 0 from metas), 'B não vê A');
select t.erro($$ select relatorio_dono(t.id('A'), t.hoje(), t.hoje()) $$, 'Sem acesso');
select t.erro($$ select fechar_comissao(t.id('b1'), t.hoje(), t.hoje()) $$, 'Sem acesso');
select t.erro($$ select responder_vale(t.v('pedido'), true) $$, 'Sem acesso');
select t.erro($$ insert into metas (barbearia_id, escopo, barbeiro_id, tipo, alvo, inicio, fim) values (t.id('B'), 'barbeiro', t.id('b1'), 'ticket', 1, t.hoje(), t.hoje()) $$, 'foreign key');
