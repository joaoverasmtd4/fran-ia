-- dados inventados da cópia de teste (v4)
select set_config('request.jwt.claim.sub', '00000000-0000-4000-9000-000000000001', false);
select public.criar_barbearia_exemplo();
insert into public.membros (barbearia_id, user_id, papel, barbeiro_id)
select b.id, x.u::uuid, x.p, case when x.p = 'barbeiro' then (select id from public.barbeiros where barbearia_id = b.id order by nome limit 1) end
from public.barbearias b, (values ('00000000-0000-4000-9000-000000000002','gerente'),('00000000-0000-4000-9000-000000000003','recepcao'),('00000000-0000-4000-9000-000000000004','barbeiro')) x(u,p)
where b.exemplo on conflict do nothing;
update public.clientes k set telefone = '55479880' || lpad(x.n::text, 5, '0') from (select id, row_number() over (order by nome) n from public.clientes) x where x.id = k.id;
-- vira uma barbearia comum (o exemplo não abre link público nem envia), com promoções ligadas e um prêmio ganho
update public.barbearias set exemplo = false, exemplo_dono = null, nome = 'Barbearia de Teste', slug = 'teste', status = 'ativa' where exemplo;
update public.unidades set endereco = 'Rua do Teste, 100' where endereco is null;
insert into public.servico_barbeiro (barbearia_id, servico_id, barbeiro_id, preco, faz)
select s.barbearia_id, s.id, b.id, 55, true from public.servicos s join public.barbeiros b on b.barbearia_id = s.barbearia_id and b.nome like 'Nando%' where s.nome = 'Corte';
do $$
declare v_b uuid; p uuid; m record; r jsonb;
begin
  select id into v_b from public.barbearias where slug = 'teste';
  for m in select * from public.promocao_modelos where numero in (1, 3, 6, 9, 27, 29) order by numero loop
    r := m.regra;
    if m.numero = 9 then r := jsonb_set(r, '{gatilho,dias}', '[0,1,2,3,4,5,6]'); end if;
    p := public.criar_promocao(v_b, m.nome, r); perform public.ativar_promocao(p);
    if m.numero = 1 then
      insert into public.promocao_premios (barbearia_id, promocao_id, cliente_id, tipo, valor, status, expira_em)
      select v_b, p, k.id, 'servico_gratis', 0, 'disponivel', now() + interval '40 days' from public.clientes k where k.barbearia_id = v_b and k.nome like 'Ana%';
    end if;
  end loop;
end $$;
select set_config('request.jwt.claim.sub', '', false);
-- uma comanda aberta para ver a promoção entrando sozinha
select set_config('request.jwt.claim.sub', '00000000-0000-4000-9000-000000000001', false);
select public.iniciar_atendimento((select a.id from public.agendamentos a where a.status = 'agendado' and a.inicio > now() order by a.inicio limit 1));
select set_config('request.jwt.claim.sub', '', false);
-- WhatsApp: um número já lido (com jeito de falar esperando o sim) e o de um barbeiro sendo lido agora
do $$
declare v_b uuid := (select id from public.barbearias where slug = 'teste'); x uuid; y uuid; l uuid; k record; i int := 0;
  v_tipo text[] := array['sem_resposta','nao_fechou','prometeu','sumiu','nao_fechou'];
  v_mot text[] := array['Perguntou se tinha horário no sábado de manhã e ninguém respondeu','Perguntou quanto era corte com barba e não marcou','Disse que ia ver com a esposa e confirmava','Cortava todo mês e parou de falar em outubro','Quis saber se fazia sobrancelha'];
  v_msg text[] := array['Fala Duda! Vi agora teu recado do sábado. Ainda quer vir de manhã?','E aí, meu bom! Bora deixar corte e barba no jeito essa semana?','Fala parceiro! Conseguiu ver com a esposa? Separo um horário pra ti','Faz tempo hein! Bora renovar o corte?','Faço sobrancelha sim, chefe. Quer encaixar essa semana?'];
  v_nome text[] := array['Duda','Renan','Otávio','Wesley',null];
  v_dias int[] := array[1, 3, 9, 74, 5]; v_serv text[] := array['Corte','Corte e barba',null,'Corte','Sobrancelha'];
begin
  insert into public.conexoes_whatsapp (barbearia_id, instancia, status, numero, conectada_em) values (v_b, 'copia_loja', 'conectada', '5547988009999', now()) returning id into x;
  insert into public.conexoes_whatsapp (barbearia_id, barbeiro_id, instancia, status, numero, conectada_em)
  values (v_b, (select id from public.barbeiros where barbearia_id = v_b and nome like 'Nando%'), 'copia_nando', 'conectada', '5547988008888', now()) returning id into y;
  insert into public.leituras (barbearia_id, conexao_id, origem, status, mensagens, total, lidas, pessoais, clientes_novos, oportunidades, sem_numero, concluida_em, rascunho)
  values (v_b, x, 'historico', 'pronta', 1840, 212, 212, 61, 38, 5, 3, now(),
    '{"resumo":"Fala curto e animado, e chama todo mundo de parceiro ou chefe.","saudacao":"Fala meu bom!","despedida":"Tamo junto","tamanho":"curtas","emojis":"usa o de tesoura de vez em quando","expressoes":["meu bom","chefe","no jeito","bora"],"exemplos":["Bora! Te espero às 15h então, chefe","Fala meu bom, tem vaga sim. Prefere manhã ou tarde?"],"respostas":[{"pergunta":"Tem estacionamento?","resposta":"Tem na frente, é tranquilo."},{"pergunta":"Atende criança?","resposta":"Atende sim, a partir de 2 anos."}]}')
  returning id into l;
  insert into public.leituras (barbearia_id, conexao_id, origem, status, mensagens, total, lidas, pessoais, clientes_novos, oportunidades, trava_ate)
  values (v_b, y, 'historico', 'lendo', 630, 84, 32, 20, 4, 2, now() + interval '30 days');
  for i in 1..5 loop
    insert into public.oportunidades (barbearia_id, conexao_id, leitura_id, telefone, nome, tipo, motivo, mensagem, servico_id, conversa_em)
    values (v_b, x, l, '554798801' || lpad(i::text, 4, '0'), v_nome[i], v_tipo[i], v_mot[i], v_msg[i],
      (select id from public.servicos where barbearia_id = v_b and nome = v_serv[i]), now() - make_interval(days => v_dias[i]));
  end loop;
  for k in select id, telefone, nome from public.clientes where barbearia_id = v_b and telefone is not null order by nome limit 3 loop
    i := i + 1;
    insert into public.oportunidades (barbearia_id, conexao_id, leitura_id, cliente_id, telefone, nome, tipo, motivo, mensagem, conversa_em, status, enviada_em)
    values (v_b, x, l, k.id, k.telefone, k.nome, 'nao_fechou', 'Perguntou e não marcou', 'Bora marcar?', now() - interval '6 days',
      (array['recuperada','respondeu','enviada'])[i], now() - interval '1 day');
  end loop;
end $$;
