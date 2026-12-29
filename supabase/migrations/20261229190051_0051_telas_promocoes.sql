-- 0051: o que as telas de promoções precisam e o banco ainda não dava. Só acréscimo.

-- números por promoção (só conta comanda fechada como uso e faturamento)
create or replace function public.promocoes_resumo(p_barbearia uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'promocao_id', p.id,
      'participantes', (select count(*) from (
          select cliente_id from public.promocao_progresso_eventos where promocao_id = p.id
          union select u.cliente_id from public.promocao_premios u left join public.comandas c on c.id = u.comanda_uso_id
            where u.promocao_id = p.id and u.status <> 'cancelado' and (not u.na_hora or c.status = 'fechada')
          union select cliente_id from public.cashback_movimentos where promocao_id = p.id and tipo = 'ganho' and not cancelado) x),
      'premios_dados',
          (select count(*) from public.promocao_premios u left join public.comandas c on c.id = u.comanda_uso_id
            where u.promocao_id = p.id and u.status <> 'cancelado' and (not u.na_hora or c.status = 'fechada'))
        + (select count(*) from public.cashback_movimentos where promocao_id = p.id and tipo = 'ganho' and not cancelado),
      'premios_usados', (select count(*) from public.promocao_premios u join public.comandas c on c.id = u.comanda_uso_id
            where u.promocao_id = p.id and u.status = 'usado' and c.status = 'fechada'),
      'premios_a_usar', (select count(*) from public.promocao_premios
            where promocao_id = p.id and status = 'disponivel' and (expira_em is null or expira_em > now())),
      'desconto_dado', (select coalesce(sum(public.promo_soma(u.aplicacao)), 0) from public.promocao_premios u
            join public.comandas c on c.id = u.comanda_uso_id
            where u.promocao_id = p.id and u.status = 'usado' and c.status = 'fechada'),
      'cashback_gerado', (select coalesce(sum(valor), 0) from public.cashback_movimentos
            where promocao_id = p.id and tipo = 'ganho' and not cancelado),
      'faturamento', (select coalesce(sum(c.total), 0) from public.comandas c
            where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.id in (
              select comanda_id from public.promocao_progresso_eventos where promocao_id = p.id
              union select comanda_uso_id from public.promocao_premios where promocao_id = p.id and status = 'usado'
              union select comanda_origem_id from public.promocao_premios where promocao_id = p.id and status <> 'cancelado'
              union select comanda_id from public.cashback_movimentos where promocao_id = p.id and tipo = 'ganho' and not cancelado))
    )) from public.promocoes p where p.barbearia_id = p_barbearia), '[]');
end $$;

-- ajustar um rascunho (promoção que já rodou não muda de regra)
create or replace function public.editar_promocao(p_promocao uuid, p_nome text, p_regra jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare pr public.promocoes;
begin
  select * into pr from public.promocoes where id = p_promocao;
  if pr.id is null then raise exception 'Promoção não encontrada'; end if;
  perform public.exigir_papel(pr.barbearia_id, array['dono','gerente']);
  select * into pr from public.promocoes where id = p_promocao for update;
  if pr.status <> 'rascunho' then raise exception 'Só rascunho pode ser alterado'; end if;
  if btrim(coalesce(p_nome, '')) = '' then raise exception 'Informe o nome da promoção'; end if;
  perform public.promo_exigir_regra(pr.barbearia_id, p_regra);
  update public.promocoes set nome = btrim(p_nome), regra = p_regra,
    inicio = (p_regra->'limite'->>'inicio')::date, fim = (p_regra->'limite'->>'fim')::date
  where id = pr.id;
end $$;

revoke all on function public.promocoes_resumo(uuid), public.editar_promocao(uuid, text, jsonb) from public, anon;
grant execute on function public.promocoes_resumo(uuid), public.editar_promocao(uuid, text, jsonb) to authenticated, service_role;
