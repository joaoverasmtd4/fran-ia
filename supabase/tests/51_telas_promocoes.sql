-- 0051: resumo e edição de rascunho. Corte 40
create function t.venda(cli uuid) returns uuid language plpgsql as $$
declare c uuid; v numeric;
begin
  c := abrir_comanda(t.id('uA'), cli, t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  select total into v from comandas where id = c;
  perform fechar_comanda(c, jsonb_build_array(jsonb_build_object('forma', 'pix', 'valor', v)));
  return c;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);

do $$
declare p uuid; c uuid; r jsonb; v numeric;
  regra jsonb := '{"gatilho":{"tipo":"a_cada_n_servicos","n":2},"premio":{"tipo":"servico_gratis"}}';
begin
  p := criar_promocao(t.id('A'), 'Rascunho', regra);
  perform editar_promocao(p, 'Fidelidade 2', regra);
  perform t.ok((select nome = 'Fidelidade 2' from promocoes where id = p), 'editou rascunho');
  perform t.erro(format('select editar_promocao(%L, %L, %L)', p, 'X', '{"gatilho":{"tipo":"lua"},"premio":{"tipo":"servico_gratis"}}'), 'Gatilho');
  perform ativar_promocao(p);
  perform t.erro(format('select editar_promocao(%L, %L, %L)', p, 'X', regra), 'rascunho');

  perform t.venda(t.id('joao')); perform t.venda(t.id('joao'));
  r := promocoes_resumo(t.id('A'))->0;
  perform t.ok((r->>'participantes')::int = 1 and (r->>'premios_dados')::int = 1 and (r->>'premios_a_usar')::int = 1
    and (r->>'faturamento')::numeric = 80, 'resumo com prêmio a usar: ' || r::text);

  c := abrir_comanda(t.id('uA'), t.id('joao'), t.id('b1'));
  perform adicionar_item(c, 'servico', t.id('corte'));
  select id into p from promocao_premios where status = 'disponivel';
  v := usar_premio(p, c);
  r := promocoes_resumo(t.id('A'))->0;
  perform t.ok(v = 40 and (r->>'premios_usados')::int = 0, 'comanda aberta não conta como uso');
  perform fechar_comanda(c, '[]');
  r := promocoes_resumo(t.id('A'))->0;
  perform t.ok((r->>'premios_usados')::int = 1 and (r->>'desconto_dado')::numeric = 40, 'uso contado: ' || r::text);
end $$;

select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
select t.erro($$ select promocoes_resumo(t.id('A')) $$, 'não permite');
