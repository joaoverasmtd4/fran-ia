set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
do $$
declare cx uuid; c uuid; r jsonb;
begin
  c := abrir_comanda(t.id('uA'));
  perform adicionar_item(c, 'bebida', t.id('cerveja'));
  perform t.ok(fechar_comanda(c, '[{"forma":"pix","valor":10}]')::text like '%caixa aberto%', 'aviso sem caixa');
  perform t.erro($q$ select abrir_caixa(t.id('uA'), -1) $q$, 'inválido');
  cx := abrir_caixa(t.id('uA'), 100);
  perform t.erro($q$ select abrir_caixa(t.id('uA'), 100) $q$, 'Já existe');
  perform movimento_caixa(cx, 'sangria', 30, 'troco', t.id('mov1'));
  perform movimento_caixa(cx, 'sangria', 30, 'troco', t.id('mov1'));
  perform movimento_caixa(cx, 'suprimento', 20);
  perform t.erro(format($q$ select movimento_caixa(%L, 'outro', 5) $q$, cx), 'inválido');
  perform t.erro(format($q$ select movimento_caixa(%L, 'sangria', 0) $q$, cx), 'inválido');
  c := abrir_comanda(t.id('uA'), null, t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  perform ajustar_comanda(c, p_gorjeta => 5);
  perform fechar_comanda(c, '[{"forma":"dinheiro","valor":25},{"forma":"credito","valor":20}]');
  perform t.erro(format('select fechar_caixa(%L, null)', cx), 'contado');
  r := fechar_caixa(cx, 110);
  -- 100 + 25 - 30 + 20 = 115
  perform t.ok((r->>'dinheiro_esperado')::numeric = 115 and (r->>'diferenca')::numeric = -5, 'diferença');
  perform t.ok((r->'formas'->>'credito')::numeric = 20 and (r->'formas'->>'pix')::numeric = 0, 'por forma');
  perform t.erro(format('select fechar_caixa(%L, 110)', cx), 'já foi fechado');
  perform t.erro(format($q$ select movimento_caixa(%L, 'sangria', 5) $q$, cx), 'já foi fechado');
  perform t.ok(abrir_caixa(t.id('uA')) is not null, 'abre outro depois');
  perform set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
  perform t.ok(reabrir_comanda(c)::text like '%já foi fechado%', 'aviso ao reabrir com caixa fechado');
end $$;
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.erro($$ select abrir_caixa(t.id('uA'), 0) $$, 'não permite');
select t.ok((select count(*) = 0 from caixas), 'barbeiro não vê caixa');
select t.ok((select count(*) = 0 from caixa_movimentos), 'barbeiro não vê movimentos');
