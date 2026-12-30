-- 0060: relatórios, cota-parte, recibo do acerto, "Meu dia" e ranking (Etapa 4: 4.6, 4.7, 4.10, 4.16, 4.17).
-- Só acréscimo: nenhuma função ou tabela existente é alterada.

-- ===== itens vendidos =====
-- Reparte o valor de cada comanda fechada entre os itens, em centavos exatos (arredondamento acumulado):
-- "venda" soma igual a resultado_do_periodo().vendas; "coberto" é o que clube, pacote ou vale já pagaram.
create or replace function public.itens_vendidos(p_barbearia uuid, p_de timestamptz, p_ate timestamptz)
returns table (comanda_id uuid, item_id uuid, tipo text, ref_id uuid, nome text, barbeiro_id uuid, qtd int,
               venda numeric, coberto numeric, fechada_em timestamptz, atendido_em timestamptz)
language sql stable security definer set search_path = public as $$
  with c as (
    select x.id, x.fechada_em, coalesce(a.inicio, x.criado_em) as atendido_em,
           x.subtotal - x.desconto as liquido,
           x.subtotal - x.desconto - least(x.subtotal - x.desconto, coalesce((
             select sum(p.valor) from public.pagamentos p
             where p.comanda_id = x.id and p.forma in ('assinatura','pacote','vale_presente')), 0)) as venda
    from public.comandas x
    left join public.agendamentos a on a.id = x.agendamento_id
    where x.barbearia_id = p_barbearia and x.status = 'fechada' and x.fechada_em >= p_de and x.fechada_em < p_ate
  ), i as (
    select c.*, k.id as item_id, k.tipo, k.ref_id, k.nome, k.barbeiro_id, k.qtd, k.total,
           sum(k.total) over (partition by c.id order by k.criado_em, k.id) as acumulado,
           sum(k.total) over (partition by c.id) as soma
    from c join public.comanda_itens k on k.comanda_id = c.id
  ), r as (
    select i.*,
           case when soma > 0 then round(liquido * acumulado / soma, 2) - round(liquido * (acumulado - total) / soma, 2) else 0 end as parte_liquida,
           case when soma > 0 then round(venda * acumulado / soma, 2) - round(venda * (acumulado - total) / soma, 2) else 0 end as parte_venda
    from i
  )
  select id, item_id, tipo, ref_id, nome, barbeiro_id, qtd, parte_venda, parte_liquida - parte_venda, fechada_em, atendido_em
  from r;
$$;

-- ===== relatórios =====
create or replace function public.relatorio_vendas(p_barbearia uuid, p_inicio date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_fuso text; de timestamptz; ate timestamptz; v jsonb;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  if p_inicio is null or p_fim is null or p_fim < p_inicio or p_fim - p_inicio > 366 then
    raise exception 'Período inválido';
  end if;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  de := p_inicio::timestamp at time zone v_fuso;
  ate := (p_fim + 1)::timestamp at time zone v_fuso;

  with it as materialized (
    select * from public.itens_vendidos(p_barbearia, de, ate)
  ), k as (
    select barbeiro_id, tipo, descricao, valor from public.comissoes
    where barbearia_id = p_barbearia and competencia >= de and competencia < ate
  ), vb as (
    select barbeiro_id, count(distinct comanda_id) as atendimentos, sum(qtd) as qtd, sum(venda) as vendas, sum(coberto) as coberto
    from it group by barbeiro_id
  ), kb as (
    -- mesma separação de resultado_do_periodo: gorjeta (e o estorno dela) fora da comissão
    select barbeiro_id,
           coalesce(sum(valor) filter (where tipo <> 'gorjeta' and coalesce(descricao, '') <> 'Estorno de gorjeta'), 0) as comissao,
           coalesce(sum(valor) filter (where tipo = 'gorjeta' or descricao = 'Estorno de gorjeta'), 0) as gorjetas
    from k group by barbeiro_id
  ), barb as (
    select coalesce(b.nome, 'Sem barbeiro') as nome, coalesce(vb.atendimentos, 0) as atendimentos,
           coalesce(vb.qtd, 0) as qtd, coalesce(vb.vendas, 0) as vendas, coalesce(vb.coberto, 0) as coberto,
           coalesce(kb.comissao, 0) as comissao, coalesce(kb.gorjetas, 0) as gorjetas
    from (select barbeiro_id from vb union select barbeiro_id from kb) ids
    left join vb on vb.barbeiro_id is not distinct from ids.barbeiro_id
    left join kb on kb.barbeiro_id is not distinct from ids.barbeiro_id
    left join public.barbeiros b on b.id = ids.barbeiro_id
  ), pg as (
    select p.forma, count(*) as qtd, sum(p.valor) as valor, sum(p.taxa) as taxa
    from public.pagamentos p join public.comandas c on c.id = p.comanda_id
    where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.fechada_em >= de and c.fechada_em < ate
    group by p.forma
  )
  select jsonb_build_object(
    'resultado', public.resultado_do_periodo(p_barbearia, p_inicio, p_fim),
    'vendas', (select coalesce(sum(venda), 0) from it),
    'coberto', (select coalesce(sum(coberto), 0) from it),
    'atendimentos', (select count(distinct comanda_id) from it),
    'gorjetas_nas_comandas', (select coalesce(sum(gorjeta), 0) from public.comandas c
       where c.barbearia_id = p_barbearia and c.status = 'fechada' and c.fechada_em >= de and c.fechada_em < ate),
    'por_barbeiro', (select coalesce(jsonb_agg(to_jsonb(barb) order by vendas desc, nome), '[]') from barb),
    'por_servico', (select coalesce(jsonb_agg(to_jsonb(s) order by s.vendas desc, s.nome), '[]') from (
       select max(nome) as nome, sum(qtd) as qtd, sum(venda) as vendas, sum(coberto) as coberto
       from it where tipo = 'servico' group by ref_id) s),
    'por_produto', (select coalesce(jsonb_agg(to_jsonb(s) order by s.vendas desc, s.nome), '[]') from (
       select max(nome) as nome, sum(qtd) as qtd, sum(venda) as vendas, sum(coberto) as coberto
       from it where tipo in ('produto','bebida') group by ref_id) s),
    'outros_itens', (select coalesce(jsonb_agg(to_jsonb(s) order by s.nome), '[]') from (
       select max(nome) as nome, sum(qtd) as qtd, sum(venda) as vendas, sum(coberto) as coberto
       from it where tipo not in ('servico','produto','bebida') group by tipo, ref_id) s),
    'por_forma', (select coalesce(jsonb_agg(to_jsonb(pg) order by valor desc, forma), '[]') from pg),
    'por_hora', (select coalesce(jsonb_agg(to_jsonb(s) order by s.hora), '[]') from (
       select extract(hour from atendido_em at time zone v_fuso)::int as hora,
              count(distinct comanda_id) as atendimentos, sum(venda) as vendas
       from it group by 1) s),
    'por_dia_semana', (select coalesce(jsonb_agg(to_jsonb(s) order by s.dia), '[]') from (
       select extract(dow from atendido_em at time zone v_fuso)::int as dia,
              count(distinct comanda_id) as atendimentos, sum(venda) as vendas
       from it group by 1) s))
  into v;
  return v;
end $$;

-- ===== cota-parte (Lei 13.352/2016, salão parceiro) =====
-- Base: serviços depois do desconto, incluindo o que foi pago com clube, pacote ou vale.
-- Parte do profissional: comissões de serviço lançadas no período (com pote do clube e estornos).
-- Só entra na divisão quem é por comissão; aluguel e salário aparecem sem divisão.
create or replace function public.cota_parte(p_barbearia uuid, p_inicio date, p_fim date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_fuso text; de timestamptz; ate timestamptz; v jsonb;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente']);
  if p_inicio is null or p_fim is null or p_fim < p_inicio or p_fim - p_inicio > 366 then
    raise exception 'Período inválido';
  end if;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  de := p_inicio::timestamp at time zone v_fuso;
  ate := (p_fim + 1)::timestamp at time zone v_fuso;

  with it as materialized (
    select * from public.itens_vendidos(p_barbearia, de, ate)
  ), k as (
    select x.barbeiro_id, x.valor,
           coalesce(
             (select i.tipo in ('produto','bebida') from public.comanda_itens i where i.id = x.comanda_item_id),
             x.tipo = 'estorno' and exists (select 1 from public.produtos p
               where p.barbearia_id = x.barbearia_id and 'Estorno: ' || p.nome = x.descricao),
             false) as de_produto
    from public.comissoes x
    where x.barbearia_id = p_barbearia and x.competencia >= de and x.competencia < ate
      and x.tipo in ('item','clube','estorno') and coalesce(x.descricao, '') <> 'Estorno de gorjeta'
  ), ids as (
    select barbeiro_id from it where tipo = 'servico'
    union select barbeiro_id from k
  ), l as (
    select coalesce(b.nome, 'Sem barbeiro') as nome, coalesce(b.modelo, 'comissao') as modelo,
      coalesce((select sum(venda + coberto) from it where it.tipo = 'servico' and it.barbeiro_id is not distinct from ids.barbeiro_id), 0) as servicos,
      coalesce((select sum(coberto) from it where it.tipo = 'servico' and it.barbeiro_id is not distinct from ids.barbeiro_id), 0) as coberto,
      coalesce((select sum(valor) from k where not de_produto and k.barbeiro_id is not distinct from ids.barbeiro_id), 0) as profissional,
      coalesce((select sum(venda + coberto) from it where it.tipo in ('produto','bebida') and it.barbeiro_id is not distinct from ids.barbeiro_id), 0) as produtos,
      coalesce((select sum(valor) from k where de_produto and k.barbeiro_id is not distinct from ids.barbeiro_id), 0) as comissao_produtos
    from ids left join public.barbeiros b on b.id = ids.barbeiro_id
  )
  select jsonb_build_object(
    'inicio', p_inicio, 'fim', p_fim,
    'linhas', (select coalesce(jsonb_agg(to_jsonb(l) || jsonb_build_object(
                 'salao', case when modelo = 'comissao' then servicos - profissional end) order by nome), '[]') from l),
    'total', (select jsonb_build_object('servicos', coalesce(sum(servicos), 0), 'coberto', coalesce(sum(coberto), 0),
                 'profissional', coalesce(sum(profissional), 0), 'salao', coalesce(sum(servicos - profissional), 0))
              from l where modelo = 'comissao'))
  into v;
  return v;
end $$;

-- ===== recibo do acerto =====
create or replace function public.recibo_acerto(p_fechamento uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare f public.fechamentos_comissao; v_papel text;
begin
  select * into f from public.fechamentos_comissao where id = p_fechamento;
  if f.id is null then raise exception 'Acerto não encontrado'; end if;
  v_papel := public.exigir_papel(f.barbearia_id, array['dono','gerente','barbeiro']);
  perform public.exigir_dono_do_registro(f.barbearia_id, v_papel, f.barbeiro_id);
  return (to_jsonb(f) - 'pago_por' - 'barbearia_id') || jsonb_build_object(
    'barbearia', (select nome from public.barbearias where id = f.barbearia_id),
    'fuso', (select fuso from public.barbearias where id = f.barbearia_id),
    'barbeiro', (select nome from public.barbeiros where id = f.barbeiro_id),
    'itens', (select coalesce(jsonb_agg(jsonb_build_object('data', competencia, 'tipo', tipo,
                'descricao', descricao, 'valor', valor) order by competencia, id), '[]')
              from public.comissoes where fechamento_id = f.id),
    'lista_vales', (select coalesce(jsonb_agg(jsonb_build_object('data', data, 'valor', valor, 'motivo', motivo)
                order by data, id), '[]') from public.vales where fechamento_id = f.id));
end $$;

-- ===== meu dia =====
-- Sempre o barbeiro do próprio login: não existe parâmetro para escolher outro.
create or replace function public.meu_dia(p_barbearia uuid, p_dia date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_b uuid; v_fuso text; v_hoje date; v_dia date; de timestamptz; ate timestamptz; mes timestamptz; v jsonb;
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente','barbeiro','recepcao']);
  v_b := public.meu_barbeiro_id(p_barbearia);
  if v_b is null then raise exception 'Seu login não está ligado a um barbeiro'; end if;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  v_hoje := public.hoje_na_barbearia(p_barbearia);
  v_dia := coalesce(p_dia, v_hoje);
  de := v_dia::timestamp at time zone v_fuso;
  ate := (v_dia + 1)::timestamp at time zone v_fuso;
  mes := date_trunc('month', v_dia::timestamp) at time zone v_fuso;

  select jsonb_build_object(
    'dia', v_dia, 'hoje', v_hoje,
    'nome', (select nome from public.barbeiros where id = v_b),
    'agenda', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'inicio', a.inicio, 'fim', a.fim,
                 'status', a.status, 'cliente', c.nome, 'comanda_id', a.comanda_id,
                 'servicos', (select string_agg(s.nome, ', ' order by s.nome) from public.agendamento_servicos g
                              join public.servicos s on s.id = g.servico_id where g.agendamento_id = a.id))
                 order by a.inicio), '[]')
               from public.agendamentos a left join public.clientes c on c.id = a.cliente_id
               where a.barbearia_id = p_barbearia and a.barbeiro_id = v_b and a.inicio >= de and a.inicio < ate
                 and a.status <> 'cancelado'),
    -- só os itens dele, mesmo quando a comanda tem item de colega
    'comandas', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'numero', m.numero, 'status', m.status,
                 'cliente', c.nome, 'itens', m.itens, 'valor', m.valor, 'minha', m.barbeiro_id is not distinct from v_b)
                 order by m.numero), '[]')
               from (select x.id, x.numero, x.status, x.cliente_id, x.barbeiro_id,
                            string_agg(i.nome, ', ' order by i.criado_em, i.id) as itens, coalesce(sum(i.total), 0) as valor
                     from public.comandas x left join public.comanda_itens i on i.comanda_id = x.id and i.barbeiro_id = v_b
                     where x.barbearia_id = p_barbearia and x.status <> 'cancelada'
                       and (x.barbeiro_id = v_b or i.id is not null)
                       and ((x.status = 'fechada' and x.fechada_em >= de and x.fechada_em < ate)
                         or (x.status = 'aberta' and x.criado_em >= de and x.criado_em < ate))
                     group by x.id) m left join public.clientes c on c.id = m.cliente_id),
    'comissao_dia', (select coalesce(sum(valor), 0) from public.comissoes where barbeiro_id = v_b and competencia >= de and competencia < ate
                     and tipo <> 'gorjeta' and coalesce(descricao, '') <> 'Estorno de gorjeta'),
    'gorjetas_dia', (select coalesce(sum(valor), 0) from public.comissoes where barbeiro_id = v_b and competencia >= de and competencia < ate
                     and (tipo = 'gorjeta' or descricao = 'Estorno de gorjeta')),
    'comissao_mes', (select coalesce(sum(valor), 0) from public.comissoes where barbeiro_id = v_b and competencia >= mes and competencia < ate
                     and tipo <> 'gorjeta' and coalesce(descricao, '') <> 'Estorno de gorjeta'),
    'gorjetas_mes', (select coalesce(sum(valor), 0) from public.comissoes where barbeiro_id = v_b and competencia >= mes and competencia < ate
                     and (tipo = 'gorjeta' or descricao = 'Estorno de gorjeta')),
    'a_receber', (select coalesce(sum(valor), 0) from public.comissoes where barbeiro_id = v_b and fechamento_id is null)
                 - (select coalesce(sum(valor), 0) from public.vales
                    where barbeiro_id = v_b and fechamento_id is null and status = 'aprovado'),
    'metas', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'tipo', m.tipo,
                 'servico', (select nome from public.servicos where id = m.servico_id), 'alvo', m.alvo, 'atual', a.v,
                 'falta', greatest(m.alvo - a.v, 0), 'atingida', a.v >= m.alvo, 'premio', m.premio,
                 'inicio', m.inicio, 'fim', m.fim) order by m.fim, m.id), '[]')
              from public.metas m cross join lateral (select public.valor_da_meta(m.id) as v) a
              where m.barbearia_id = p_barbearia and m.barbeiro_id = v_b and v_dia between m.inicio and m.fim))
  into v;
  return v;
end $$;

-- ===== ranking da equipe (desligado por padrão; só o dono liga) =====
create or replace function public.ranking_so_dono()
returns trigger language plpgsql security definer set search_path = public as $$
declare r public.config;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if (r.chave = 'ranking_equipe' or (tg_op = 'UPDATE' and old.chave = 'ranking_equipe'))
     and auth.uid() is not null
     and exists (select 1 from public.barbearias where id = r.barbearia_id)
     and public.papel_atual(r.barbearia_id) is distinct from 'dono' then
    raise exception 'Só o dono liga ou desliga o ranking';
  end if;
  return r;
end $$;
drop trigger if exists ranking_so_dono on public.config;
create trigger ranking_so_dono before insert or update or delete on public.config
  for each row execute function public.ranking_so_dono();

create or replace function public.ligar_ranking(p_barbearia uuid, p_ligado boolean)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform public.exigir_papel(p_barbearia, array['dono']);
  if p_ligado is null then raise exception 'Informe se liga ou desliga'; end if;
  insert into public.config (barbearia_id, chave, valor) values (p_barbearia, 'ranking_equipe', to_jsonb(p_ligado))
  on conflict (barbearia_id, chave) do update set valor = excluded.valor;
  return p_ligado;
end $$;

-- ordena pelas vendas do período. Barbeiro vê nomes e posições; valores, só os dele.
create or replace function public.ranking_equipe(p_barbearia uuid, p_inicio date default null, p_fim date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_papel text; v_ligado boolean; v_fuso text; v_i date; v_f date; v_eu uuid; v jsonb;
begin
  v_papel := public.exigir_papel(p_barbearia, array['dono','gerente','barbeiro']);
  v_f := coalesce(p_fim, public.hoje_na_barbearia(p_barbearia));
  v_i := coalesce(p_inicio, date_trunc('month', v_f::timestamp)::date);
  if v_f < v_i or v_f - v_i > 366 then raise exception 'Período inválido'; end if;
  v_ligado := public.config_texto(p_barbearia, 'ranking_equipe', 'false') = 'true';
  if not v_ligado then
    return jsonb_build_object('ligado', false, 'inicio', v_i, 'fim', v_f, 'linhas', '[]'::jsonb);
  end if;
  select fuso into v_fuso from public.barbearias where id = p_barbearia;
  v_eu := public.meu_barbeiro_id(p_barbearia);
  with s as (
    select barbeiro_id, sum(venda + coberto) as vendas, count(distinct comanda_id) as atendimentos
    from public.itens_vendidos(p_barbearia, v_i::timestamp at time zone v_fuso, (v_f + 1)::timestamp at time zone v_fuso)
    group by barbeiro_id
  ), r as (
    select b.id, b.nome, coalesce(s.vendas, 0) as vendas, coalesce(s.atendimentos, 0) as atendimentos,
           rank() over (order by coalesce(s.vendas, 0) desc) as posicao
    from public.barbeiros b left join s on s.barbeiro_id = b.id
    where b.barbearia_id = p_barbearia and b.ativo
  )
  select coalesce(jsonb_agg(jsonb_build_object('posicao', posicao, 'nome', nome, 'voce', id is not distinct from v_eu,
      'vendas', case when v_papel <> 'barbeiro' or id = v_eu then vendas end,
      'atendimentos', case when v_papel <> 'barbeiro' or id = v_eu then atendimentos end)
      order by posicao, nome), '[]')
    into v from r;
  return jsonb_build_object('ligado', true, 'inicio', v_i, 'fim', v_f, 'linhas', v);
end $$;

-- ===== permissões =====
revoke all on function public.itens_vendidos(uuid, timestamptz, timestamptz), public.ranking_so_dono()
  from public, anon, authenticated;
revoke all on function
  public.relatorio_vendas(uuid, date, date), public.cota_parte(uuid, date, date), public.recibo_acerto(uuid),
  public.meu_dia(uuid, date), public.ligar_ranking(uuid, boolean), public.ranking_equipe(uuid, date, date)
  from public, anon;
grant execute on function
  public.relatorio_vendas(uuid, date, date), public.cota_parte(uuid, date, date), public.recibo_acerto(uuid),
  public.meu_dia(uuid, date), public.ligar_ranking(uuid, boolean), public.ranking_equipe(uuid, date, date)
  to authenticated, service_role;
