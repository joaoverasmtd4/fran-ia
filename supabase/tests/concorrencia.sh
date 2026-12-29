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
for f in "$D"/sql/0*.sql; do Q -f "$f" 2>/dev/null; done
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
exit $falhas
