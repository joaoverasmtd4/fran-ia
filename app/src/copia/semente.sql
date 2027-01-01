-- dados inventados da cópia de teste
select set_config('request.jwt.claim.sub', '00000000-0000-4000-9000-000000000001', false);
select public.criar_barbearia_exemplo();
insert into public.membros (barbearia_id, user_id, papel, barbeiro_id)
select b.id, x.u::uuid, x.p, case when x.p = 'barbeiro' then (select id from public.barbeiros where barbearia_id = b.id order by nome limit 1) end
from public.barbearias b, (values ('00000000-0000-4000-9000-000000000002','gerente'),('00000000-0000-4000-9000-000000000003','recepcao'),('00000000-0000-4000-9000-000000000004','barbeiro')) x(u,p)
where b.exemplo on conflict do nothing;
update public.clientes k set telefone = '55479880' || lpad(x.n::text, 5, '0') from (select id, row_number() over (order by nome) n from public.clientes) x where x.id = k.id;
select set_config('request.jwt.claim.sub', '', false);
