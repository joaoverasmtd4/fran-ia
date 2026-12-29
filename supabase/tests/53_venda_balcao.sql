select t.ok(not has_function_privilege('anon', 'public.receber_no_balcao(uuid,text,numeric,uuid)', 'execute'), 'anon não recebe');

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
do $$
declare pac uuid; k uuid; k2 uuid; cx uuid; pc uuid; co uuid; pl uuid; s uuid; v jsonb; r jsonb; i int;
begin
  perform set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
  insert into pacotes (barbearia_id, nome, servicos, qtd, preco)
  values (t.id('A'), '5 cortes', array[t.id('corte')], 5, 150) returning id into pac;
  insert into planos_clube (barbearia_id, nome, preco, beneficios)
  values (t.id('A'), 'Clube', 90, jsonb_build_object('servicos', array[t.id('corte')])) returning id into pl;
  perform set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);

  k := criar_cobranca(t.id('A'), 'pacote', pac, null, t.id('joao'), t.id('venda1'));
  perform t.erro(format($q$ select receber_no_balcao(%L, 'dinheiro', 150, t.id('uA')) $q$, k), 'Abra o caixa');
  cx := abrir_caixa(t.id('uA'), 20);
  perform t.erro(format($q$ select receber_no_balcao(%L, 'dinheiro', 149, t.id('uA')) $q$, k), 'exatamente');
  perform t.erro(format($q$ select receber_no_balcao(%L, 'cheque', 150, t.id('uA')) $q$, k), 'Escolha');
  perform t.ok(not (receber_no_balcao(k, 'dinheiro', 150, t.id('uA'))->>'repetido')::boolean, 'recebeu');
  perform t.ok((receber_no_balcao(k, 'dinheiro', 150, t.id('uA'))->>'repetido')::boolean, 'repetido');
  perform t.ok(criar_cobranca(t.id('A'), 'pacote', pac, null, t.id('joao'), t.id('venda1')) = k, 'mesma venda');
  perform t.ok((select count(*) = 1 and min(saldo) = 5 from pacotes_cliente where cliente_id = t.id('joao')), 'um pacote só');
  perform t.ok((select recebido_por = t.id('recep_a') and caixa_id = cx and forma_balcao = 'dinheiro' and status = 'pago'
                from cobrancas where id = k), 'registro');

  select id into pc from pacotes_cliente where cliente_id = t.id('joao');
  co := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(co, 'servico', t.id('corte'));
  perform fechar_comanda(co, jsonb_build_array(jsonb_build_object('forma', 'pacote', 'ref', pc, 'valor', 40)));
  perform t.ok((select saldo = 4 from pacotes_cliente where id = pc), 'saldo 4');

  s := criar_assinatura(t.id('pedro'), pl);
  k2 := criar_cobranca(t.id('A'), 'assinatura', s);
  perform receber_no_balcao(k2, 'pix', 90, t.id('uA'));
  perform t.ok((select status = 'ativa' and valido_ate > current_date from assinaturas_clube where id = s), 'assinatura ativa');
  v := criar_vale_presente(t.id('A'), 60, 'Ana', 'Beto');
  perform receber_no_balcao((v->>'cobranca_id')::uuid, 'credito', 60, t.id('uA'));
  perform t.ok((select status = 'ativo' and saldo = 60 from vales_presente where id = (v->>'vale_id')::uuid), 'vale ativo');

  r := fechar_caixa(cx, 170);
  perform t.ok((r->'formas'->>'dinheiro')::numeric = 150 and (r->'formas'->>'pix')::numeric = 90
    and (r->'formas'->>'credito')::numeric = 60 and (r->>'dinheiro_esperado')::numeric = 170
    and (r->>'diferenca')::numeric = 0, 'caixa: ' || r::text);

  perform set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
  perform t.erro(format($q$ select receber_no_balcao(%L, 'dinheiro', 150, t.id('uA')) $q$, k), 'perfil');
end $$;
