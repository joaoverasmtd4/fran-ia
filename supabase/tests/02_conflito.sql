set local role authenticated;
select set_config('request.jwt.claim.sub', t.id('dono_a')::text, true);
do $$
declare a1 uuid; a2 uuid; a3 uuid;
begin
  a1 := criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte'), t.id('barba')], t.id('b1'), t.em('10:00'));
  perform t.ok((select valor_previsto = 70 and fim = t.em('10:50') and barbeiro_escolhido from agendamentos where id = a1), 'duração e valor somados');
  perform t.ok((select count(*) = 2 from agendamento_servicos where agendamento_id = a1), 'serviços gravados');
  -- repetida / conflito
  perform t.erro(format($q$ select criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte'), t.id('barba')], t.id('b1'), %L) $q$, t.em('10:00')), 'Horário ocupado');
  perform t.erro($q$ select criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('10:30')) $q$, 'Horário ocupado');
  a2 := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('10:50'));
  perform t.ok(a2 is not null, 'encostado pode');
  -- inválidos
  perform t.erro($q$ select criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('12:00')) $q$, 'indisponível');
  perform t.erro($q$ select criar_agendamento(t.id('uA'), null, array[t.id('corte')], t.id('b1'), t.em('10:02')) $q$, '5 minutos');
  perform t.erro($q$ select criar_agendamento(t.id('uA'), null, '{}', t.id('b1'), t.em('15:00')) $q$, 'pelo menos um');
  perform t.erro($q$ select criar_agendamento(t.id('uA'), null, array[t.id('corteB')], t.id('b1'), t.em('15:00')) $q$, 'Serviço não encontrado');
  perform t.erro($q$ select criar_agendamento(t.id('uA'), t.id('cliB'), array[t.id('corte')], t.id('b1'), t.em('15:00')) $q$, 'Cliente não encontrado');
  -- remarcar
  perform t.erro(format('select remarcar_agendamento(%L, %L)', a2, t.em('10:15')), 'Horário ocupado');
  perform remarcar_agendamento(a2, t.em('14:00'));
  perform remarcar_agendamento(a2, t.em('14:00'));
  perform t.ok((select inicio = t.em('14:00') and fim = t.em('14:30') from agendamentos where id = a2), 'remarcado (repetido)');
  perform t.erro(format('select remarcar_agendamento(%L, %L)', a2, t.em('20:00')), 'indisponível');
  -- confirmar
  perform confirmar_agendamento(a2); perform confirmar_agendamento(a2);
  perform t.ok((select status = 'confirmado' from agendamentos where id = a2), 'confirmado');
  -- cancelar libera a vaga
  perform cancelar_agendamento(a1, 'cliente pediu');
  perform t.erro(format('select cancelar_agendamento(%L)', a1), 'já foi cancelado');
  perform t.erro(format('select remarcar_agendamento(%L, %L)', a1, t.em('16:00')), 'remarcar');
  a3 := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('10:00'));
  perform t.ok(a3 is not null, 'vaga liberada');
  -- falta: só depois do horário, uma vez, e libera a vaga
  perform t.erro(format('select marcar_falta(%L)', a3), 'ainda não chegou');
  a3 := criar_agendamento(t.id('uA'), t.id('pedro'), array[t.id('corte')], t.id('b1'), t.em('10:00', current_date - 1));
  perform marcar_falta(a3);
  perform t.erro(format('select marcar_falta(%L)', a3), 'já foi marcada');
  perform t.ok((select faltas = 1 from clientes where id = t.id('pedro')), 'falta contada uma vez');
  perform t.ok(criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte')], t.id('b1'), t.em('10:00', current_date - 1)) is not null, 'falta libera');
  -- sem preferência: escolhe outro barbeiro livre e não duplica o cliente
  a3 := criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte')], null, t.em('14:00'));
  perform t.ok((select barbeiro_id = t.id('b2') and not barbeiro_escolhido from agendamentos where id = a3), 'sem preferência');
  perform t.erro($q$ select criar_agendamento(t.id('uA'), t.id('joao'), array[t.id('corte')], null, t.em('14:00')) $q$, 'já tem um horário');
end $$;
-- escrita direta é proibida
select t.erro($$ update agendamentos set status = 'cancelado' $$, 'permission denied');
-- a trava do banco vale mesmo sem passar pela função
reset role;
select t.erro($$ insert into agendamentos (barbearia_id, unidade_id, barbeiro_id, inicio, fim)
  values (t.id('A'), t.id('uA'), t.id('b1'), t.em('10:00'), t.em('10:30')) $$, 'agendamentos_sem_conflito');
