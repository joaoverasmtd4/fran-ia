insert into ia_config (barbearia_id, silencio_inicio, silencio_fim) values (t.id('A'), '00:00', '00:00');
insert into conexoes_whatsapp (id, barbearia_id, instancia, status) values (t.id('cx'), t.id('A'), 'fran_a_1', 'conectada');
insert into conexoes_whatsapp (id, barbearia_id, barbeiro_id, instancia, status) values (t.id('cx1'), t.id('A'), t.id('b1'), 'fran_a_2', 'conectada');
select registrar_mensagem(t.id('A'), t.id('cx'), '47992201622', 'entrada', 'cliente', 'texto', 'quero cortar', 'w1');
select registrar_mensagem(t.id('A'), t.id('cx1'), '47977776666', 'entrada', 'cliente', 'texto', 'oi', 'w2');
create temp table ids as select id, conexao_id from conversas;
grant select on ids to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('barb2')::text, true);
select t.ok((select count(*) = 0 from conversas_da_tela(t.id('A'))), 'barbeiro 2 não vê conversa alheia');
select t.erro(format('select responder_conversa(%L, ''oi'', gen_random_uuid())', (select id from ids where conexao_id = t.id('cx'))), 'não encontrada');
select t.erro(format('select respostas_na_fila(%L)', (select id from ids where conexao_id = t.id('cx1'))), 'não encontrada');
select set_config('request.jwt.claim.sub', t.id('barb1')::text, true);
select t.ok((select count(*) = 1 from conversas_da_tela(t.id('A'))), 'barbeiro 1 vê só a do número dele');
select t.erro(format('select assumir_conversa(%L)', (select id from ids where conexao_id = t.id('cx'))), 'não encontrada');
select t.erro($$ select gravar_regras_tapa_furo(t.id('A'), true, true, 10) $$, 'não permite');
select t.erro($$ select * from dinheiro_recuperado_mes(t.id('A')) $$, 'não permite');
select set_config('request.jwt.claim.sub', t.id('dono_b')::text, true);
select t.ok((select count(*) = 0 from conversas_da_tela(t.id('A'))), 'outra barbearia');
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
do $$
declare v uuid := (select id from ids where conexao_id = t.id('cx')); k uuid := gen_random_uuid(); r jsonb; r2 jsonb;
begin
  perform assumir_conversa(v);
  r := responder_conversa(v, ' Pode vir às 15h ', k);
  r2 := responder_conversa(v, 'Pode vir às 15h', k);
  perform t.ok(r->>'id' = r2->>'id', 'mesma chave não duplica');
  perform t.ok((select count(*) = 1 from respostas_na_fila(v)), 'na fila');
  perform t.erro(format('select responder_conversa(%L, ''  '', gen_random_uuid())', v), 'Escreva');
  perform t.ok((select ia_pausada_ate > now() + interval '300 days' from conversas where id = v), 'assumida segue pausada');
end $$;
reset role;
-- envio: a mensagem gravada é da equipe, e o eco não muda isso
do $$
declare l record; v uuid := (select id from ids where conexao_id = t.id('cx'));
begin
  select * into l from pegar_lote_envio(5);
  perform marcar_enviado(l.id, 'w3');
  perform registrar_mensagem(t.id('A'), t.id('cx'), '47992201622', 'saida', 'humano', 'texto', 'Pode vir às 15h', 'w3');
  perform t.ok((select autor = 'humano' from mensagens where wa_id = 'w3'), 'autor equipe');
  perform registrar_mensagem(t.id('A'), t.id('cx'), '47992201622', 'saida', 'humano', 'texto', 'do celular', 'w4');
  perform t.ok((select ia_pausada_ate > now() + interval '300 days' from conversas where id = v), 'celular não encurta');
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('recep_a')::text, true);
select devolver_conversa(id) from ids where conexao_id = t.id('cx');
select t.ok((select pausada_ate is null from conversas_da_tela(t.id('A')) where telefone = '5547992201622'), 'devolvida');
select classificar_conversa(id, 'pessoal') from ids where conexao_id = t.id('cx');
select t.ok((select count(*) = 0 from conversas_da_tela(t.id('A')) where telefone = '5547992201622'), 'pessoal some da recepção');
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
select t.erro(format('select responder_conversa(%L, ''oi'', gen_random_uuid())', (select id from ids where conexao_id = t.id('cx'))), 'pessoal');
select marcar_contato_pessoal(id, true) from ids where conexao_id = t.id('cx');
select t.ok((select contato_pessoal from clientes where id = t.id('joao')), 'ficha marcada');
select marcar_contato_pessoal(id, false) from ids where conexao_id = t.id('cx');
select t.ok((select not contato_pessoal and classificacao = 'indefinido' from conversas_da_tela(t.id('A')) where telefone = '5547992201622'), 'desmarcado');
select t.erro($$ select gravar_regras_tapa_furo(t.id('A'), true, true, 101) $$, '0 a 100');
select gravar_regras_tapa_furo(t.id('A'), false, false, 15);
select t.ok((select valor = 'false' from config where barbearia_id = t.id('A') and chave = 'tapa_furo_ligado'), 'regras gravadas');
select t.ok((select count(*) >= 0 from na_hora_de_voltar(t.id('A'))) and (select count(*) = 0 from dinheiro_recuperado_mes(t.id('A'))), 'listas');
reset role;
