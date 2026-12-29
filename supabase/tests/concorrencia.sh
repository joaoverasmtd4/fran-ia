#!/usr/bin/env bash
# Chamadas simultâneas num Postgres real e descartável. Uso: bash concorrencia.sh (precisa do PostgreSQL 15+ instalado)
set -eu
AQUI=$(cd "$(dirname "$0")" && pwd)
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}
D=$(mktemp -d); mkdir "$D/sql"; cp "$AQUI"/_ambiente.sql "$AQUI"/_dados.sql "$D/sql/"; cp "$AQUI"/../migrations/*.sql "$D/sql/"
RUN=""; if [ "$(id -u)" = 0 ]; then chown -R postgres "$D"; chmod 755 "$D"; RUN="runuser -u postgres --"; fi
$RUN "$BIN/initdb" -D "$D/data" -A trust -U postgres >/dev/null
$RUN "$BIN/pg_ctl" -D "$D/data" -o "-k $D -c listen_addresses=''" -l "$D/log" -w start >/dev/null
trap '$RUN "$BIN/pg_ctl" -D "$D/data" -m immediate stop >/dev/null; rm -rf "$D"' EXIT
Q() { psql -h "$D" -U postgres -d postgres -qtA -v ON_ERROR_STOP=1 "$@"; }
Q -f "$D/sql/_ambiente.sql"
for f in "$D"/sql/[0-9]*.sql; do Q -f "$f" 2>/dev/null; done
Q -f "$D/sql/_dados.sql"
DONO="set role authenticated; select set_config('request.jwt.claim.sub', t.id('dono_a')::text, false) \g /dev/null"
# cada sessão segura a transação 1s para forçar a sobreposição
par() { for i in 1 2 3 4 5; do printf '%s\nbegin;\n%s;\nselect pg_sleep(1) \\g /dev/null\ncommit;\n' "$DONO" "$1" | Q >/dev/null 2>&1 & done; wait; }
falhas=0
confere() { r=$(Q -c "$2"); if [ "$r" = "$3" ]; then echo "ok    $1"; else echo "FALHA $1: esperado $3, veio $r"; falhas=1; fi; }

par "select criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('10:00'))"
confere "5 marcações no mesmo horário: 1 passa" "select count(*) from agendamentos" 1
par "select criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte')], null, t.em('15:00'))"
confere "sem preferência repetido: 1 por cliente" "select count(*) from agendamentos where cliente_id = t.id('joao')" 1
par "select abrir_comanda(t.id('uA'))"
confere "numeração sem furo nem repetição" "select string_agg(numero::text, ',' order by numero) from comandas" 1,2,3,4,5
par "select abrir_comanda(t.id('uA'), t.id('pedro'))"
confere "mesmo cliente: 1 comanda aberta" "select count(*) from comandas where cliente_id = t.id('pedro')" 1
C=$(Q -c "select id from comandas where cliente_id = t.id('pedro')")
printf '%s\nselect adicionar_item(%s, %s, t.id(%s));\nselect abrir_caixa(t.id(%s), 0);\n' "$DONO" "'$C'" "'produto'" "'pomada'" "'uA'" | Q >/dev/null
par "select fechar_comanda('$C', '[{\"forma\":\"pix\",\"valor\":35}]')"
confere "5 fechamentos: 1 pagamento" "select count(*) from pagamentos" 1
confere "estoque baixado 1 vez" "select estoque_atual from produtos where id = t.id('pomada')" 0
confere "cliente somado 1 vez" "select total_gasto from clientes where id = t.id('pedro')" 35.00
par "select abrir_caixa(t.id('uA'), 0)"
confere "1 caixa aberto" "select count(*) from caixas where fechado_em is null" 1

# 0006: cada sessão com um usuário diferente ou repetindo o mesmo
como() { echo "set role authenticated; select set_config('request.jwt.claim.sub', t.id('$1')::text, false) \g /dev/null"; }
sessao() { printf '%s\nbegin;\n%s;\nselect pg_sleep(1) \\g /dev/null\ncommit;\n' "$(como "$1")" "$2" | Q >/dev/null 2>&1 || true; }
Q -c "insert into auth.users select t.id(n) from unnest(array['n1','c1','c2','c3','c4','c5']) n" >/dev/null
for i in 1 2 3 4 5; do sessao n1 "select criar_barbearia('Simultânea')" & done; wait
confere "5 criações iguais: 1 barbearia" "select count(*) from barbearias where nome = 'Simultânea'" 1
for i in 1 2 3 4 5; do sessao c$i "select criar_barbearia('Mesmo Slug')" & done; wait
confere "5 donos com o mesmo nome: 5 slugs" "select count(distinct slug) from barbearias where nome = 'Mesmo Slug'" 5
T=$(printf '%s\nselect criar_convite(t.id(%s), %s);\n' "$(como dono_a)" "'A'" "'recepcao'" | Q | tail -1)
Q -c "insert into auth.users select t.id(n) from unnest(array['e1','e2','e3','e4','e5']) n" >/dev/null
for i in 1 2 3 4 5; do sessao e$i "select aceitar_convite('$T')" & done; wait
confere "5 aceitam o mesmo convite: 1 entra" "select count(*) from membros where user_id in (select t.id('e'||i) from generate_series(1,5) i)" 1
Q -c "insert into membros (barbearia_id, user_id, papel) values (t.id('B'), t.id('c1'), 'dono')" >/dev/null
for u in dono_b c1; do sessao $u "delete from membros where barbearia_id = t.id('B') and user_id = auth.uid()" & done; wait
confere "2 donos saem juntos: sobra 1" "select count(*) from membros where barbearia_id = t.id('B') and papel = 'dono'" 1

# 0010: vários trabalhadores pegando a fila
Q -c "insert into ia_config (barbearia_id, silencio_inicio, silencio_fim) values (t.id('A'), '00:00', '00:00');
  insert into conexoes_whatsapp (id, barbearia_id, instancia, status) values (t.id('cx'), t.id('A'), 'fran_a_1', 'conectada');
  select enfileirar_mensagem(t.id('A'), t.id('cx'), '479900000' || lpad(n::text, 2, '0'), 'oi', 'lembrete') from generate_series(1,5) n" >/dev/null
trab() { printf 'begin;\nselect id from pegar_lote_envio(10) \\g /dev/null\nselect pg_sleep(1) \\g /dev/null\ncommit;\n' | Q >/dev/null; }
for i in 1 2 3 4 5; do trab & done; wait
confere "5 trabalhadores: 1 item por conexão" "select count(*) || ',' || sum(tentativas) from fila_envio where status = 'enviando'" 1,1
for i in 1 2 3 4 5; do Q -c "update conexoes_whatsapp set proximo_envio_em = null" >/dev/null; trab & done; wait
confere "sem envio duplicado" "select max(tentativas) from fila_envio" 1
# repetidos ao mesmo tempo
srv() { printf 'begin;\n%s \\g /dev/null\nselect pg_sleep(1) \\g /dev/null\ncommit;\n' "$1" | Q >/dev/null 2>&1 || true; }
for i in 1 2 3 4 5; do srv "select enfileirar_mensagem(t.id('A'), t.id('cx'), '47991112222', 'volta $i', 'retorno')" & done; wait
confere "teto de 7 dias em disputa" "select count(*) from fila_envio where telefone = '5547991112222'" 1
for i in 1 2 3 4 5; do srv "select registrar_mensagem(t.id('A'), t.id('cx'), '47993334444', 'entrada', 'cliente', p_wa_id => 'Z1')" & done; wait
confere "mesma mensagem 5 vezes: 1" "select count(*) from mensagens where wa_id = 'Z1'" 1

# 0011: dois clientes aceitam a mesma vaga
Q -c "insert into clientes (id, barbearia_id, nome) values (t.id('s1'), t.id('A'), 'S1'), (t.id('s2'), t.id('A'), 'S2');
  insert into comandas (id, barbearia_id, unidade_id, numero, cliente_id, barbeiro_id)
  select t.id('vg'||n), t.id('A'), t.id('uA'), 900 + n, t.id('s'||n), t.id('b2') from generate_series(1,2) n;
  insert into comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, barbeiro_id, qtd, preco_unit, total)
  select t.id('A'), t.id('uA'), t.id('vg'||n), 'servico', t.id('corte'), 'Corte', t.id('b2'), 1, 40, 40 from generate_series(1,2) n;
  update comandas set status = 'fechada', primeira_fechada_em = now() - interval '15 days', fechada_em = now() - interval '15 days' where numero > 900;
  insert into agendamentos (id, barbearia_id, unidade_id, barbeiro_id, inicio, fim, status)
  values (t.id('vaga'), t.id('A'), t.id('uA'), t.id('b2'), t.em('10:00', current_date + 1), t.em('10:30', current_date + 1), 'cancelado');
  insert into tapa_furos (id, barbearia_id, unidade_id, agendamento_cancelado_id, barbeiro_id, inicio, fim, status)
  select t.id('tf'), barbearia_id, unidade_id, id, barbeiro_id, inicio, fim, 'buscando' from agendamentos where id = t.id('vaga');
  insert into tapa_furo_convites (barbearia_id, tapa_furo_id, cliente_id, onda)
  select t.id('A'), t.id('tf'), t.id('s'||n), 1 from generate_series(1,2) n" >/dev/null
for n in 1 2; do srv "select reservar_tapa_furo(t.id('A'), t.id('tf'), t.id('s$n'))" & done; wait
confere "2 aceitam juntos: 1 leva" "select count(*) from agendamentos where origem = 'tapa_furo'" 1
confere "vaga preenchida" "select status from tapa_furos where id = t.id('tf')" preenchido
# 0020-0022: saldo, pagamento, acerto e fila disputados ao mesmo tempo
Q >/dev/null <<'SQL'
insert into pacotes (id, barbearia_id, nome, servicos, qtd, preco) values (t.id('pac'), t.id('A'), '1 corte', array[t.id('corte')], 1, 30);
insert into pacotes_cliente (id, barbearia_id, pacote_id, cliente_id, servicos, valor_unit, saldo, expira_em)
  values (t.id('pc'), t.id('A'), t.id('pac'), t.id('joao'), array[t.id('corte')], 30, 1, current_date + 30);
insert into vales_presente (id, barbearia_id, codigo, valor, saldo, expira_em, status)
  values (t.id('vp'), t.id('A'), 'VALE1', 50, 50, current_date + 30, 'ativo');
insert into comandas (id, barbearia_id, unidade_id, numero, cliente_id, barbeiro_id, subtotal, total)
  select t.id(k||i), t.id('A'), t.id('uA'), case k when 'p' then 100 else 200 end + i,
         case k when 'p' then t.id('joao') end, t.id('b1'), 40, 40
  from unnest(array['p','v']) k, generate_series(1,5) i;
insert into comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, barbeiro_id, qtd, preco_unit, total)
  select barbearia_id, unidade_id, id, 'servico', t.id('corte'), 'Corte', barbeiro_id, 1, 40, 40 from comandas where numero > 100;
SQL
uma() { printf '%s\nbegin;\n%s;\nselect pg_sleep(1) \\g /dev/null\ncommit;\n' "$DONO" "$1" | Q >/dev/null 2>&1 || true; }
for i in 1 2 3 4 5; do uma "select fechar_comanda(t.id('p$i'), jsonb_build_array(jsonb_build_object('forma','pacote','valor',40,'ref',t.id('pc'))))" & done; wait
confere "último saldo do pacote: 1 usa" "select count(*) from comandas where numero between 101 and 105 and status = 'fechada'" 1
confere "pacote não fica negativo" "select saldo from pacotes_cliente where id = t.id('pc')" 0
for i in 1 2 3 4 5; do uma "select fechar_comanda(t.id('v$i'), '[{\"forma\":\"vale_presente\",\"valor\":40,\"codigo\":\"VALE1\"}]')" & done; wait
confere "último saldo do vale: 1 usa" "select count(*) from comandas where numero between 201 and 205 and status = 'fechada'" 1
confere "saldo do vale" "select saldo from vales_presente where id = t.id('vp')" 10.00

K=$(printf '%s\nselect criar_cobranca(t.id(%s), %s, t.id(%s), p_cliente => t.id(%s));\n' "$DONO" "'A'" "'pacote'" "'pac'" "'pedro'" | Q | tail -1)
for i in 1 2 3 4 5; do printf "begin;\nselect confirmar_pagamento('%s', 30);\nselect pg_sleep(1);\ncommit;\n" "$K" | Q >/dev/null 2>&1 & done; wait
confere "5 avisos do mesmo pagamento: 1 pacote" "select count(*) from pacotes_cliente where cliente_id = t.id('pedro')" 1

par "select fechar_comissao(t.id('b1'), current_date - 7, current_date + 1)"
confere "5 acertos iguais: 1 fechamento" "select count(*) from fechamentos_comissao" 1
confere "nenhum item pago duas vezes" "select (select comissao + gorjetas from fechamentos_comissao) = (select sum(valor) from comissoes where barbeiro_id = t.id('b1'))" t
for i in 1 2 3 4 5; do uma "select lancar_despesa(t.id('A'), 'agua', 10, current_date - 70, null, true, null, t.id('desp'))" & done; wait
confere "despesa repetida ao mesmo tempo: 1 origem" "select count(*) from despesas where origem_id is null" 1

Q -c "update horarios_trabalho set inicio = '00:00', fim = '23:59', pausa_inicio = null, pausa_fim = null" >/dev/null
for n in Um Dois Tres; do printf '%s\nselect entrar_na_fila(t.id(%s), %s, null, t.id(%s));\n' "$DONO" "'uA'" "'$n'" "'corte'" | Q >/dev/null; done
for i in 1 2 3 4 5; do printf "set request.jwt.claim.sub = '%s';\nbegin;\nselect fila_chamar(t.id('uA'), null, t.em('10:00', current_date + 20));\nselect pg_sleep(1);\ncommit;\n" "$(Q -c "select t.id('dono_a')")" | Q >/dev/null 2>&1 & done; wait
confere "5 chamadas da fila com 2 barbeiros: 2 chamados, um por barbeiro" "select count(*) || '/' || count(distinct barbeiro_id) from fila where status = 'chamado'" 2/2
# 0030: prêmio usado uma vez e limite total respeitado
P=$(printf '%s\nselect criar_promocao(t.id(%s), %s, %s);\n' "$(como dono_a)" "'A'" "'um'" "'{\"gatilho\":{\"tipo\":\"a_cada_n_servicos\",\"n\":1},\"premio\":{\"tipo\":\"servico_gratis\"},\"limite\":{\"total\":1}}'" | Q | tail -1)
sessao dono_a "select ativar_promocao('$P')"
for i in 1 2 3; do
  printf '%s\nselect adicionar_item(abrir_comanda(t.id(%s), null, t.id(%s)), %s, t.id(%s));\n' "$(como dono_a)" "'uA'" "'b1'" "'servico'" "'corte'" | Q >/dev/null
done
Q -c "insert into clientes (id, barbearia_id, nome) select t.id('k'||n), t.id('A'), 'K'||n from generate_series(1,3) n;
  update comandas set cliente_id = t.id('k'||x.n) from (select id, row_number() over (order by criado_em desc) n from comandas
  where status = 'aberta' and barbeiro_id = t.id('b1') and cliente_id is null and subtotal = 40) x where comandas.id = x.id and x.n <= 3" >/dev/null
for n in 1 2 3; do sessao dono_a "select fechar_comanda((select id from comandas where cliente_id = t.id('k$n')), '[{\"forma\":\"pix\",\"valor\":40}]')" & done; wait
confere "3 fechamentos, limite total 1: 1 prêmio" "select count(*) from promocao_premios where promocao_id = '$P'" 1
R=$(Q -c "select id from promocao_premios where promocao_id = '$P'")
K=$(Q -c "select cliente_id from promocao_premios where id = '$R'")
C2=$(printf '%s\nselect abrir_comanda(t.id(%s), %s, t.id(%s));\n' "$(como dono_a)" "'uA'" "'$K'" "'b1'" | Q | tail -1)
sessao dono_a "select adicionar_item('$C2', 'servico', t.id('corte'), 2)"
par "select usar_premio('$R', '$C2')"
confere "5 usos do mesmo prêmio: 1 desconto" "select total from comandas where id = '$C2'" 40.00
exit $falhas
