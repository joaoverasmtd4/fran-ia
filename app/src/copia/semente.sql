-- dados inventados da cópia de teste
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
