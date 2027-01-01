-- 0081: a promoção vale no sistema todo. O mesmo motor da comanda diz o preço na agenda, no link, na Fran e na hora de cobrar.
-- 1) peças novas da regra; 2) previsão do preço no agendamento; 3) desconto entra sozinho na comanda;
-- 4) avisos de prêmio ganho e perto de vencer; 5) biblioteca com mais modelos.

-- ===== colunas =====
alter table public.promocao_modelos add column if not exists categoria text not null default 'Fidelidade';
alter table public.promocao_modelos add column if not exists pede jsonb not null default '[]';   -- o que o dono precisa escolher antes de ativar
alter table public.promocao_modelos add column if not exists destino text;                        -- modelo que mora em outra tela
alter table public.clientes add column if not exists marcadores text[] not null default '{}';     -- Estudante, Convênio Padaria...
alter table public.agendamentos add column if not exists promo_prevista jsonb;                    -- {cheio, desconto, total, itens, condicionais, premios}
alter table public.agendamentos add column if not exists premio_id uuid references public.promocao_premios(id) on delete set null;
alter table public.comandas add column if not exists promo_recusadas uuid[] not null default '{}';
alter table public.comandas add column if not exists promo_chave text;
alter table public.vales_presente add column if not exists bonus numeric(12,2) not null default 0 check (bonus >= 0);
create index if not exists agendamentos_premio_idx on public.agendamentos (premio_id) where premio_id is not null;

-- ===== 1) peças novas da regra =====
create or replace function public.validar_regra_promocao(p_regra jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $$
declare
  erros text[] := '{}'; novas text[] := '{}';
  g jsonb; c jsonb; p jsonb; a jsonb; l jsonb; k text; e jsonb; tg text; tp text; permitidas text[];
  re_uuid constant text := '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$';
  re_hora constant text := '^([01][0-9]|2[0-3]):[0-5][0-9]$';
  re_dia constant text := '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$';
  re_data constant text := '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$';
begin
  if p_regra is null or jsonb_typeof(p_regra) <> 'object' then
    return jsonb_build_object('valida', false, 'erros', jsonb_build_array('A regra precisa ser um objeto JSON'),
      'pecas_desconhecidas', '[]'::jsonb);
  end if;
  if p_regra::text ~* 'sorteio|sortear|rifa' then
    erros := erros || 'Sorteio não é permitido: exige autorização do governo'::text;
  end if;
  if p_regra::text ~* 'avalia[cç][aã]o|review|google|estrelas' then
    erros := erros || 'Brinde em troca de avaliação no Google não é permitido pelo Google'::text;
  end if;
  for k in select jsonb_object_keys(p_regra) loop
    if k not in ('gatilho','condicoes','premio','aviso','limite') then
      novas := novas || k; erros := erros || format('Peça desconhecida na regra: %s', k);
    end if;
  end loop;
  g := p_regra->'gatilho'; p := p_regra->'premio';
  c := coalesce(p_regra->'condicoes', '{}'); a := coalesce(p_regra->'aviso', '{}'); l := coalesce(p_regra->'limite', '{}');
  if g is null or jsonb_typeof(g) <> 'object' or p is null or jsonb_typeof(p) <> 'object'
     or jsonb_typeof(c) <> 'object' or jsonb_typeof(a) <> 'object' or jsonb_typeof(l) <> 'object' then
    erros := erros || 'A regra precisa de gatilho e premio; condicoes, aviso e limite são objetos'::text;
    return jsonb_build_object('valida', false, 'erros', to_jsonb(erros), 'pecas_desconhecidas', to_jsonb(novas));
  end if;

  -- gatilho
  tg := g->>'tipo';
  permitidas := case tg
    when 'a_cada_n_servicos' then array['n','servicos'] when 'valor_gasto' then array['valor']
    when 'indicacao' then '{}'::text[] when 'aniversario' then array['periodo']
    when 'dia_semana' then array['dias'] when 'faixa_horario' then array['inicio','fim']
    when 'primeira_visita' then '{}'::text[] when 'voltou_em_dias' then array['dias']
    when 'sem_vir_dias' then array['dias'] when 'compra_produto' then array['produtos','categoria','quantidade']
    when 'servicos_juntos' then array['servicos','quantidade','mesmo_servico'] when 'assinante_clube' then '{}'::text[]
    when 'data_especial' then array['de','ate'] when 'horario_vago' then array['horas']
    when 'compra_vale' then array['valor'] end;
  if permitidas is null then
    novas := novas || ('gatilho:' || coalesce(tg, '(vazio)'));
    erros := erros || format('Gatilho desconhecido: %s', coalesce(tg, '(vazio)'));
  else
    for k in select jsonb_object_keys(g) loop
      if k <> 'tipo' and not k = any (permitidas) then
        novas := novas || ('gatilho.' || k); erros := erros || format('Campo desconhecido no gatilho: %s', k);
      end if;
    end loop;
    if tg = 'a_cada_n_servicos' and not public.promo_e_numero(g->'n', 1, true) then erros := erros || 'Informe n (inteiro a partir de 1)'::text; end if;
    if tg = 'valor_gasto' and not public.promo_e_numero(g->'valor', 0.01) then erros := erros || 'Informe o valor gasto'::text; end if;
    if tg = 'aniversario' and coalesce(g->>'periodo', 'mes') not in ('dia','semana','mes') then erros := erros || 'periodo deve ser dia, semana ou mes'::text; end if;
    if tg = 'dia_semana' and not public.promo_lista_ok(g->'dias', '^[0-6]$') then erros := erros || 'Informe os dias da semana (0 = domingo a 6 = sábado)'::text; end if;
    if tg = 'faixa_horario' and not (coalesce(g->>'inicio', '') ~ re_hora and coalesce(g->>'fim', '') ~ re_hora and g->>'fim' > g->>'inicio') then
      erros := erros || 'Informe inicio e fim no formato HH:MM'::text; end if;
    if tg in ('voltou_em_dias','sem_vir_dias') and not public.promo_e_numero(g->'dias', 1, true) then erros := erros || 'Informe a quantidade de dias'::text; end if;
    if tg = 'compra_produto' then
      if g ? 'produtos' and not public.promo_lista_ok(g->'produtos', re_uuid) then erros := erros || 'Lista de produtos inválida'::text; end if;
      if g ? 'categoria' and coalesce(g->>'categoria', '') not in ('cosmetico','bebida','outro') then erros := erros || 'Categoria de produto inválida'::text; end if;
      if g ? 'quantidade' and not public.promo_e_numero(g->'quantidade', 1, true) then erros := erros || 'Quantidade inválida'::text; end if;
    end if;
    if tg = 'servicos_juntos' then
      if g ? 'servicos' then
        if not public.promo_lista_ok(g->'servicos', re_uuid) or jsonb_array_length(g->'servicos') < 2 then erros := erros || 'Informe pelo menos 2 serviços'::text; end if;
      elsif not public.promo_e_numero(g->'quantidade', 1, true) then erros := erros || 'Informe quantos serviços juntos'::text; end if;
    end if;
    if tg = 'servicos_juntos' and g ? 'mesmo_servico' and (jsonb_typeof(g->'mesmo_servico') <> 'boolean' or g ? 'servicos') then
      erros := erros || 'mesmo_servico é verdadeiro ou falso e não combina com lista de serviços'::text; end if;
    if tg = 'compra_vale' and not public.promo_e_numero(g->'valor', 0.01) then erros := erros || 'Informe o valor mínimo do vale'::text; end if;
    if (tg = 'compra_vale') <> (coalesce(p->>'tipo', '') = 'bonus_vale') then erros := erros || 'Bônus no vale só vale na compra de vale-presente'::text; end if;
    if tg = 'data_especial' and not (coalesce(g->>'de', '') ~ re_dia and coalesce(g->>'ate', '') ~ re_dia) then erros := erros || 'Informe de e ate no formato MM-DD'::text; end if;
    if tg = 'horario_vago' and g ? 'horas' and not public.promo_e_numero(g->'horas', 1, true) then erros := erros || 'horas inválidas'::text; end if;
    if tg = 'a_cada_n_servicos' and g ? 'servicos' and not public.promo_lista_ok(g->'servicos', re_uuid) then erros := erros || 'Lista de serviços inválida'::text; end if;
  end if;

  -- condições
  for k in select jsonb_object_keys(c) loop
    if k in ('servicos','barbeiros','unidades') then
      if not public.promo_lista_ok(c->k, re_uuid) then erros := erros || format('Lista inválida em %s', k); end if;
    elsif k = 'dias_semana' then
      if not public.promo_lista_ok(c->k, '^[0-6]$') then erros := erros || 'dias_semana inválido'::text; end if;
    elsif k = 'horario' then
      if not (jsonb_typeof(c->k) = 'object' and coalesce(c->k->>'inicio', '') ~ re_hora and coalesce(c->k->>'fim', '') ~ re_hora and c->k->>'fim' > c->k->>'inicio') then
        erros := erros || 'horario precisa de inicio e fim (HH:MM)'::text; end if;
    elsif k = 'valor_minimo' then
      if not public.promo_e_numero(c->k, 0.01) then erros := erros || 'valor_minimo inválido'::text; end if;
    elsif k = 'formas_pagamento' then
      if not public.promo_lista_ok(c->k, '^(dinheiro|pix|credito|debito)$') then erros := erros || 'formas_pagamento inválidas'::text; end if;
    elsif k = 'tipo_cliente' then
      if coalesce(c->>k, '') not in ('novo','recorrente','assinante') then erros := erros || 'tipo_cliente deve ser novo, recorrente ou assinante'::text; end if;
    elsif k = 'marcador' then
      if jsonb_typeof(c->k) <> 'string' or length(btrim(c->>k)) not between 2 and 40 then erros := erros || 'marcador deve ter de 2 a 40 letras'::text; end if;
    elsif k = 'origem' then
      if not public.promo_lista_ok(c->k, '^(painel|ia|link|totem|fila|tapa_furo|retorno|recorrente)$') then erros := erros || 'origem inválida'::text; end if;
    elsif k = 'antecedencia_dias' then
      if not public.promo_e_numero(c->k, 1, true) then erros := erros || 'antecedencia_dias inválida'::text; end if;
    elsif k in ('no_horario','proximo_marcado') then
      if c->k <> 'true'::jsonb then erros := erros || format('%s só aceita verdadeiro', k); end if;
    else
      novas := novas || ('condicoes.' || k); erros := erros || format('Condição desconhecida: %s', k);
    end if;
  end loop;

  -- prêmio
  tp := p->>'tipo';
  permitidas := case tp
    when 'servico_gratis' then array['servico_id'] when 'servico_extra' then array['servico_id']
    when 'desconto_pct' then array['pct','alvo','escala'] when 'desconto_valor' then array['valor','alvo']
    when 'cashback' then array['pct','valor'] when 'brinde' then array['categoria','produto_id','qtd']
    when 'pontos' then array['pontos'] when 'preco_fixo' then array['valor','servico_id']
    when 'bonus_vale' then array['valor','pct'] end;
  if permitidas is null then
    novas := novas || ('premio:' || coalesce(tp, '(vazio)'));
    erros := erros || format('Prêmio desconhecido: %s', coalesce(tp, '(vazio)'));
  else
    for k in select jsonb_object_keys(p) loop
      if k not in ('tipo','para','quando') and not k = any (permitidas) then
        novas := novas || ('premio.' || k); erros := erros || format('Campo desconhecido no prêmio: %s', k);
      end if;
    end loop;
    for k in select unnest(array['servico_id','produto_id']) loop
      if p ? k and coalesce(p->>k, '') !~ re_uuid then erros := erros || format('%s inválido', k); end if;
    end loop;
    if p ? 'alvo' and coalesce(p->>'alvo', '') not in ('comanda','servico','produto','mais_barato') then erros := erros || 'alvo deve ser comanda, servico, produto ou mais_barato'::text; end if;
    if tp = 'preco_fixo' and not public.promo_e_numero(p->'valor', 0.01) then erros := erros || 'Informe o preço especial'::text; end if;
    if tp = 'bonus_vale' and ((p ? 'pct') = (p ? 'valor') or (p ? 'pct' and not public.promo_e_numero(p->'pct', 0.01)) or (p ? 'valor' and not public.promo_e_numero(p->'valor', 0.01))) then
      erros := erros || 'Bônus precisa de pct ou valor (só um)'::text; end if;
    if tp = 'desconto_pct' then
      if p ? 'escala' then
        if jsonb_typeof(p->'escala') <> 'array' or jsonb_array_length(p->'escala') = 0 then erros := erros || 'escala inválida'::text;
        else
          for e in select * from jsonb_array_elements(p->'escala') loop
            if not (public.promo_e_numero(e->'servicos', 1, true) and public.promo_e_numero(e->'pct', 0.01) and (e->>'pct')::numeric <= 100) then
              erros := erros || 'Cada degrau da escala precisa de servicos e pct até 100'::text; end if;
          end loop;
        end if;
      elsif not public.promo_e_numero(p->'pct', 0.01) or (p->>'pct')::numeric > 100 then erros := erros || 'Informe o percentual (até 100)'::text; end if;
    end if;
    if tp = 'desconto_valor' and not public.promo_e_numero(p->'valor', 0.01) then erros := erros || 'Informe o valor do desconto'::text; end if;
    if tp = 'cashback' then
      if (p ? 'pct') = (p ? 'valor') then erros := erros || 'Cashback precisa de pct ou valor (só um)'::text;
      elsif p ? 'pct' and (not public.promo_e_numero(p->'pct', 0.01) or (p->>'pct')::numeric > 100) then erros := erros || 'Percentual de cashback inválido'::text;
      elsif p ? 'valor' and not public.promo_e_numero(p->'valor', 0.01) then erros := erros || 'Valor de cashback inválido'::text; end if;
    end if;
    if tp = 'brinde' then
      if coalesce(p->>'categoria', '') not in ('produto','bebida') then erros := erros || 'Brinde precisa de categoria produto ou bebida'::text; end if;
      if p ? 'qtd' and not public.promo_e_numero(p->'qtd', 1, true) then erros := erros || 'qtd inválida'::text; end if;
    end if;
    if tp = 'pontos' and not public.promo_e_numero(p->'pontos', 1, true) then erros := erros || 'Informe os pontos'::text; end if;
    if p ? 'para' and (coalesce(p->>'para', '') not in ('indicador','indicado','os_dois') or tg is distinct from 'indicacao') then
      erros := erros || 'para (indicador, indicado, os_dois) só vale em indicação'::text; end if;
    if p ? 'quando' then
      if coalesce(p->>'quando', '') not in ('na_hora','proxima') then erros := erros || 'quando deve ser na_hora ou proxima'::text;
      elsif p->>'quando' = 'na_hora' and (tg in ('valor_gasto','indicacao') or (tg = 'a_cada_n_servicos' and g->'n' is distinct from '1'::jsonb)) then
        erros := erros || 'Este gatilho só dá prêmio para a próxima visita'::text; end if;
    end if;
  end if;

  -- aviso e limite
  for k in select jsonb_object_keys(a) loop
    if k in ('na_tela','ganhou','falta_1','em_pontos') then
      if jsonb_typeof(a->k) <> 'boolean' then erros := erros || format('aviso.%s deve ser verdadeiro ou falso', k); end if;
    elsif k = 'antes_de_expirar_dias' then
      if not public.promo_e_numero(a->k, 1, true) then erros := erros || 'antes_de_expirar_dias inválido'::text; end if;
    else
      novas := novas || ('aviso.' || k); erros := erros || format('Aviso desconhecido: %s', k);
    end if;
  end loop;
  for k in select jsonb_object_keys(l) loop
    if k in ('por_cliente','total','validade_dias') then
      if not public.promo_e_numero(l->k, 1, true) then erros := erros || format('limite.%s deve ser inteiro a partir de 1', k); end if;
    elsif k = 'acumula' then
      if jsonb_typeof(l->k) <> 'boolean' then erros := erros || 'limite.acumula deve ser verdadeiro ou falso'::text; end if;
    elsif k in ('inicio','fim') then
      if coalesce(l->>k, '') !~ re_data then erros := erros || format('limite.%s deve ser uma data AAAA-MM-DD', k); end if;
    else
      novas := novas || ('limite.' || k); erros := erros || format('Limite desconhecido: %s', k);
    end if;
  end loop;

  if l->>'fim' < l->>'inicio' then erros := erros || 'limite.fim não pode ser antes do início'::text; end if;

  return jsonb_build_object('valida', cardinality(erros) = 0, 'erros', to_jsonb(erros), 'pecas_desconhecidas', to_jsonb(novas));
end $$;

create or replace function public.promo_qualifica(p_regra jsonb, p_comanda uuid, p_formas text[] DEFAULT NULL::text[])
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare
  c public.comandas; g jsonb := p_regra->'gatilho'; x jsonb := coalesce(p_regra->'condicoes', '{}');
  v_fuso text; v_ag public.agendamentos; v_ref timestamp; v_antes timestamptz; v_antigo boolean; v_nasc date; v_n numeric; v_dias int;
  v_md text; v_aniv date; v_prev jsonb;
begin
  select * into c from public.comandas where id = p_comanda;
  select fuso into v_fuso from public.barbearias where id = c.barbearia_id;
  select * into v_ag from public.agendamentos where id = c.agendamento_id;
  -- previsão de um horário que ainda não existe: a origem e a hora da marcação vêm de quem pergunta
  v_prev := nullif(current_setting('fran.promo_previsao', true), '')::jsonb;
  if v_ag.id is null and v_prev->>'comanda' = c.id::text then
    v_ag.id := c.id; v_ag.inicio := (v_prev->>'inicio')::timestamptz; v_ag.criado_em := now(); v_ag.origem := v_prev->>'origem';
  end if;
  v_ref := coalesce(v_ag.inicio, c.primeira_fechada_em, c.criado_em) at time zone v_fuso;

  -- última visita antes desta comanda
  select max(o.primeira_fechada_em) into v_antes from public.comandas o
  where o.cliente_id = c.cliente_id and o.id <> c.id and o.status = 'fechada'
    and (o.primeira_fechada_em, o.numero) < (coalesce(c.primeira_fechada_em, now()),
         case when c.primeira_fechada_em is null then 2147483647 else c.numero end)
    and exists (select 1 from public.comanda_itens i where i.comanda_id = o.id and i.tipo = 'servico');
  if v_antes is null and c.status = 'aberta' then
    select ultimo_atendimento_em into v_antes from public.clientes where id = c.cliente_id;
  end if;
  v_antes := coalesce(v_antes, c.cliente_ultimo_anterior);
  -- quem já era da casa antes do app não conta como primeira visita (grupo posto na ficha ou pela leitura das conversas)
  v_antigo := exists (select 1 from public.clientes where id = c.cliente_id and 'Cliente antigo' = any(marcadores));

  if x ? 'servicos' and not exists (select 1 from public.comanda_itens i where i.comanda_id = c.id
       and i.tipo = 'servico' and x->'servicos' ? i.ref_id::text) then return false; end if;
  if x ? 'barbeiros' and not (coalesce(x->'barbeiros' ? c.barbeiro_id::text, false) or exists
       (select 1 from public.comanda_itens i where i.comanda_id = c.id and x->'barbeiros' ? i.barbeiro_id::text)) then return false; end if;
  if x ? 'unidades' and not x->'unidades' ? c.unidade_id::text then return false; end if;
  if x ? 'dias_semana' and not exists (select 1 from jsonb_array_elements_text(x->'dias_semana') d
       where d::int = extract(dow from v_ref)) then return false; end if;
  if x ? 'horario' and not (v_ref::time >= (x->'horario'->>'inicio')::time and v_ref::time < (x->'horario'->>'fim')::time) then return false; end if;
  -- valor cheio: o desconto da própria promoção não pode derrubar o mínimo
  if x ? 'valor_minimo' and (select coalesce(sum(qtd * preco_unit), 0) from public.comanda_itens where comanda_id = c.id)
     < (x->>'valor_minimo')::numeric then return false; end if;
  if x ? 'formas_pagamento' and p_formas is not null and
     (cardinality(p_formas) = 0 or exists (select 1 from unnest(p_formas) f where not x->'formas_pagamento' ? f)) then return false; end if;
  if x->>'tipo_cliente' = 'novo' and (c.cliente_id is null or v_antes is not null or v_antigo) then return false; end if;
  if x->>'tipo_cliente' = 'recorrente' and v_antes is null and not v_antigo then return false; end if;
  if (x->>'tipo_cliente' = 'assinante' or g->>'tipo' = 'assinante_clube') and not exists (
       select 1 from public.assinaturas_clube s where s.cliente_id = c.cliente_id and s.status in ('ativa','atrasada')
         and v_ref::date <= s.valido_ate + 7) then return false; end if;
  if x ? 'marcador' and not exists (select 1 from public.clientes k, unnest(k.marcadores) m where k.id = c.cliente_id
       and public.texto_busca(m) = public.texto_busca(x->>'marcador')) then return false; end if;
  if x ? 'origem' and not coalesce(x->'origem' ? v_ag.origem, false) then return false; end if;
  if x ? 'antecedencia_dias' and not coalesce(v_ag.inicio - v_ag.criado_em >= make_interval(days => (x->>'antecedencia_dias')::int), false) then return false; end if;
  -- chegou no horário: até 10 minutos depois do marcado (chegada registrada ou abertura da comanda)
  if x ? 'no_horario' and not coalesce(coalesce(v_ag.chegou_em, c.criado_em) <= v_ag.inicio + interval '10 minutes', false) then return false; end if;
  if x ? 'proximo_marcado' and not exists (select 1 from public.agendamentos n where n.cliente_id = c.cliente_id
       and n.id is distinct from c.agendamento_id and n.status in ('agendado','confirmado') and n.inicio > now()) then return false; end if;

  v_dias := case when v_antes is null then null else v_ref::date - (v_antes at time zone v_fuso)::date end;
  case g->>'tipo'
    when 'a_cada_n_servicos' then
      return exists (select 1 from public.comanda_itens i where i.comanda_id = c.id and i.tipo = 'servico'
        and (not g ? 'servicos' or g->'servicos' ? i.ref_id::text));
    when 'valor_gasto' then return true;
    when 'aniversario' then
      select nascimento into v_nasc from public.clientes where id = c.cliente_id;
      if v_nasc is null then return false; end if;
      if coalesce(g->>'periodo', 'mes') = 'mes' then return extract(month from v_nasc) = extract(month from v_ref); end if;
      -- interval de anos cuida de 29/02
      v_aniv := (v_nasc + make_interval(years => (extract(year from v_ref) - extract(year from v_nasc))::int))::date;
      if g->>'periodo' = 'dia' then return v_aniv = v_ref::date; end if;
      return abs(v_aniv - v_ref::date) <= 3 or abs((v_aniv + interval '1 year')::date - v_ref::date) <= 3
          or abs((v_aniv - interval '1 year')::date - v_ref::date) <= 3;
    when 'dia_semana' then
      return exists (select 1 from jsonb_array_elements_text(g->'dias') d where d::int = extract(dow from v_ref));
    when 'faixa_horario' then
      return v_ref::time >= (g->>'inicio')::time and v_ref::time < (g->>'fim')::time;
    when 'primeira_visita' then return c.cliente_id is not null and v_antes is null and not v_antigo;
    when 'voltou_em_dias' then return coalesce(v_dias <= (g->>'dias')::int, false);
    when 'sem_vir_dias' then return coalesce(v_dias >= (g->>'dias')::int, false);
    when 'compra_produto' then
      select coalesce(sum(i.qtd), 0) into v_n from public.comanda_itens i
      left join public.produtos pr on pr.id = i.ref_id
      where i.comanda_id = c.id and i.tipo in ('produto','bebida')
        and (not g ? 'produtos' or g->'produtos' ? i.ref_id::text)
        and (not g ? 'categoria' or pr.categoria = g->>'categoria');
      return v_n >= coalesce((g->>'quantidade')::int, 1);
    when 'servicos_juntos' then
      if g ? 'servicos' then
        return not exists (select 1 from jsonb_array_elements_text(g->'servicos') s where not exists
          (select 1 from public.comanda_itens i where i.comanda_id = c.id and i.tipo = 'servico' and i.ref_id = s::uuid));
      end if;
      if (g->>'mesmo_servico')::boolean then
        return coalesce((select max(q) from (select sum(i.qtd) q from public.comanda_itens i
          where i.comanda_id = c.id and i.tipo = 'servico' group by i.ref_id) y) >= (g->>'quantidade')::int, false);
      end if;
      select coalesce(sum(i.qtd * case when s.tipo = 'combo' then 2 else 1 end), 0) into v_n
      from public.comanda_itens i join public.servicos s on s.id = i.ref_id
      where i.comanda_id = c.id and i.tipo = 'servico';
      return v_n >= (g->>'quantidade')::int;
    when 'data_especial' then
      v_md := to_char(v_ref, 'MM-DD');
      if g->>'de' <= g->>'ate' then return v_md between g->>'de' and g->>'ate'; end if;
      return v_md >= g->>'de' or v_md <= g->>'ate';
    when 'horario_vago' then
      return v_ag.id is not null and (v_ag.origem = 'tapa_furo'
        or v_ag.inicio - v_ag.criado_em between interval '0' and make_interval(hours => coalesce((g->>'horas')::int, 2)));
    when 'assinante_clube' then return true;  -- a assinatura já foi conferida acima
    else return false;  -- indicação e vale-presente são tratados à parte
  end case;
end $$;

create or replace function public.promo_calcular_desconto(p_comanda uuid, p_regra jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare
  p jsonb := p_regra->'premio'; g jsonb := p_regra->'gatilho'; x jsonb := coalesce(p_regra->'condicoes', '{}');
  tp text := p_regra->'premio'->>'tipo'; r record; v jsonb := '[]'; v_resta numeric(12,2); v_d numeric(12,2);
  v_unid int; v_pct numeric; v_servs numeric; v_filtro jsonb; v_alvo text := coalesce(p_regra->'premio'->>'alvo', 'comanda');
begin
  if tp in ('servico_gratis','servico_extra') then
    v_filtro := case when p ? 'servico_id' then jsonb_build_array(p->'servico_id')
                     else coalesce(g->'servicos', x->'servicos') end;
    select i.id, least(i.preco_unit, i.total) as d into r from public.comanda_itens i
    where i.comanda_id = p_comanda and i.tipo = 'servico' and i.promocao_id is null and i.total > 0
      and (v_filtro is null or v_filtro ? i.ref_id::text)
    order by case when tp = 'servico_extra' then i.preco_unit else -i.preco_unit end, i.id limit 1;
    if r.id is not null then v := jsonb_build_array(jsonb_build_object('item', r.id, 'valor', r.d)); end if;
  elsif tp = 'brinde' then
    v_unid := coalesce((p->>'qtd')::int, 1);
    v_filtro := case when p ? 'produto_id' then jsonb_build_array(p->'produto_id') else g->'produtos' end;
    for r in select i.id, i.qtd, i.preco_unit, i.total from public.comanda_itens i
             where i.comanda_id = p_comanda and i.tipo = (case p->>'categoria' when 'bebida' then 'bebida' else 'produto' end)
               and i.promocao_id is null and i.total > 0 and (v_filtro is null or v_filtro ? i.ref_id::text)
             order by i.preco_unit, i.id loop
      exit when v_unid <= 0;
      v_d := least(r.preco_unit * least(r.qtd, v_unid), r.total);
      v_unid := v_unid - least(r.qtd, v_unid);
      v := v || jsonb_build_object('item', r.id, 'valor', v_d);
    end loop;
  elsif tp = 'preco_fixo' then
    -- o serviço (ou o conjunto) sai por este preço; quem já custa menos não muda
    v_filtro := case when p ? 'servico_id' then jsonb_build_array(p->'servico_id') else coalesce(g->'servicos', x->'servicos') end;
    if g->>'tipo' = 'servicos_juntos' then
      select coalesce(sum(i.total), 0) into v_servs from public.comanda_itens i where i.comanda_id = p_comanda and i.tipo = 'servico'
        and i.promocao_id is null and (v_filtro is null or v_filtro ? i.ref_id::text);
      v_resta := v_servs - (p->>'valor')::numeric;
      for r in select i.id, i.total from public.comanda_itens i where i.comanda_id = p_comanda and i.tipo = 'servico'
                 and i.promocao_id is null and i.total > 0 and (v_filtro is null or v_filtro ? i.ref_id::text) order by i.total desc, i.id loop
        exit when v_resta <= 0;
        v_d := least(r.total, v_resta); v_resta := v_resta - v_d;
        v := v || jsonb_build_object('item', r.id, 'valor', v_d);
      end loop;
    else
      for r in select i.id, i.total - i.qtd * (p->>'valor')::numeric as d from public.comanda_itens i
               where i.comanda_id = p_comanda and i.tipo = 'servico' and i.promocao_id is null
                 and (v_filtro is null or v_filtro ? i.ref_id::text) order by i.total desc, i.id loop
        if r.d > 0 then v := v || jsonb_build_object('item', r.id, 'valor', r.d::numeric(12,2)); end if;
        exit when v_filtro is null;  -- sem serviço escolhido, vale para um só
      end loop;
    end if;
  elsif tp = 'desconto_pct' and v_alvo = 'mais_barato' then
    select i.id, round(i.preco_unit * (p->>'pct')::numeric / 100, 2) as d into r from public.comanda_itens i
    where i.comanda_id = p_comanda and i.tipo = 'servico' and i.promocao_id is null and i.total >= i.preco_unit and i.total > 0
      and (not x ? 'servicos' or x->'servicos' ? i.ref_id::text)
    order by i.preco_unit, i.id limit 1;
    if r.id is not null then v := jsonb_build_array(jsonb_build_object('item', r.id, 'valor', r.d)); end if;
  elsif tp in ('desconto_pct','desconto_valor') then
    if tp = 'desconto_pct' then
      if p ? 'escala' then
        select coalesce(sum(i.qtd), 0) into v_servs from public.comanda_itens i where i.comanda_id = p_comanda and i.tipo = 'servico';
        select max((e->>'pct')::numeric) into v_pct from jsonb_array_elements(p->'escala') e where (e->>'servicos')::int <= v_servs;
      else v_pct := (p->>'pct')::numeric; end if;
      if v_pct is null then return v; end if;
    else v_resta := (p->>'valor')::numeric; end if;
    for r in select i.id, i.total from public.comanda_itens i
             where i.comanda_id = p_comanda and i.promocao_id is null and i.total > 0
               and (v_alvo = 'comanda' or (v_alvo = 'servico' and i.tipo = 'servico') or (v_alvo = 'produto' and i.tipo in ('produto','bebida')))
               and (i.tipo <> 'servico' or not x ? 'servicos' or x->'servicos' ? i.ref_id::text)
             order by i.total desc, i.id loop
      if tp = 'desconto_pct' then v_d := round(r.total * v_pct / 100, 2);
      else v_d := least(r.total, v_resta); v_resta := v_resta - v_d; end if;
      if v_d > 0 then v := v || jsonb_build_object('item', r.id, 'valor', v_d); end if;
    end loop;
  end if;
  return v;
end $$;

create or replace function public.promo_mudar_status(p_promocao uuid, p_novo text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare pr public.promocoes;
begin
  select * into pr from public.promocoes where id = p_promocao;
  if pr.id is null then raise exception 'Promoção não encontrada'; end if;
  perform public.exigir_papel(pr.barbearia_id, array['dono','gerente']);
  select * into pr from public.promocoes where id = p_promocao for update;
  if pr.status = p_novo then return pr.status; end if;
  if pr.status = 'encerrada' then raise exception 'Promoção encerrada não volta. Crie outra'; end if;
  if p_novo = 'pausada' and pr.status <> 'ativa' then raise exception 'Só dá para pausar promoção ativa'; end if;
  if p_novo = 'ativa' then
    perform public.promo_exigir_regra(pr.barbearia_id, pr.regra);
    if pr.fim < public.promo_hoje(pr.barbearia_id) then raise exception 'A data final já passou'; end if;
  end if;
  update public.promocoes set status = p_novo where id = pr.id;
  -- quem já está marcado passa a ver o preço novo; promoção que para não tira o que foi prometido
  if p_novo = 'ativa' then perform public.promo_rever_agenda(pr.barbearia_id); end if;
  return p_novo;
end $$;

-- o miolo, sem conferir papel: quem chama já conferiu
create or replace function public.promo_aplicar_interna(p_comanda uuid, p_promocao uuid)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare c public.comandas; pr public.promocoes; u public.promocao_premios; v_ap jsonb; v_v numeric(12,2); l jsonb; v_total int; v_cli int; v_hoje date; v_antigo numeric; v_prometida boolean;
begin
  select * into c from public.comandas where id = p_comanda for update;
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  select * into pr from public.promocoes where id = p_promocao and barbearia_id = c.barbearia_id for no key update;
  if pr.id is null then raise exception 'Promoção não encontrada'; end if;
  select * into u from public.promocao_premios where promocao_id = pr.id and comanda_uso_id = c.id and na_hora and status = 'usado';
  if u.id is not null then return u.valor; end if;
  v_hoje := public.promo_hoje(c.barbearia_id);
  -- o que foi mostrado ao cliente na hora de marcar continua valendo, mesmo que a promoção tenha parado
  v_prometida := exists (select 1 from public.agendamentos a where a.id = c.agendamento_id
    and a.promo_prevista->'itens' @> jsonb_build_array(jsonb_build_object('promocao_id', pr.id)));
  if not v_prometida and (pr.status <> 'ativa' or pr.inicio > v_hoje or pr.fim < v_hoje) then raise exception 'Esta promoção não está ativa'; end if;
  if public.promo_quando(pr.regra) <> 'na_hora' or pr.regra->'gatilho'->>'tipo' = 'indicacao' then
    raise exception 'Esta promoção gera prêmio ou crédito no fechamento, não desconto na hora';
  end if;
  if c.cliente_id is null then raise exception 'Coloque o cliente na comanda para usar promoção'; end if;
  if not public.promo_qualifica(pr.regra, c.id) then raise exception 'Esta comanda não atende as condições da promoção'; end if;
  l := coalesce(pr.regra->'limite', '{}');
  select count(*), count(*) filter (where cliente_id = c.cliente_id) into v_total, v_cli
  from public.promocao_premios where promocao_id = pr.id and status <> 'cancelado';
  if not v_prometida and ((l ? 'total' and v_total >= (l->>'total')::int) or (l ? 'por_cliente' and v_cli >= (l->>'por_cliente')::int)) then
    raise exception 'O limite desta promoção já foi atingido';
  end if;
  v_antigo := public.promo_retirar_conflitos(c.id, pr.id);
  v_ap := public.promo_calcular_desconto(c.id, pr.regra);
  v_v := public.promo_soma(v_ap);
  if v_antigo > 0 and v_v <= v_antigo then raise exception 'A comanda já tem uma promoção melhor, e elas não acumulam'; end if;
  if v_v <= 0 then raise exception 'Não há item na comanda que receba este desconto'; end if;
  perform public.promo_gravar_desconto(c.id, pr.id, v_ap);
  insert into public.promocao_premios (barbearia_id, promocao_id, cliente_id, tipo, valor, status, na_hora,
    comanda_origem_id, comanda_uso_id, aplicacao, usado_em)
  values (c.barbearia_id, pr.id, c.cliente_id, pr.regra->'premio'->>'tipo', v_v, 'usado', true, c.id, c.id, v_ap, now());
  return v_v;
end $$;

create or replace function public.aplicar_promocao(p_comanda uuid, p_promocao uuid)
returns numeric language plpgsql security definer set search_path = public as $$
begin
  perform public.pegar_comanda(p_comanda);
  update public.comandas set promo_recusadas = array_remove(promo_recusadas, p_promocao) where id = p_comanda;
  return public.promo_aplicar_interna(p_comanda, p_promocao);
end $$;

create or replace function public.promo_usar_premio_interna(p_premio uuid, p_comanda uuid)
 RETURNS numeric
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare c public.comandas; x public.promocao_premios; pr public.promocoes; v_ap jsonb; v_v numeric(12,2); v_antigo numeric;
begin
  select * into c from public.comandas where id = p_comanda for update;
  select * into x from public.promocao_premios where id = p_premio and barbearia_id = c.barbearia_id for update;
  if x.id is null then raise exception 'Prêmio não encontrado'; end if;
  if x.status = 'usado' and x.comanda_uso_id = c.id then return public.promo_soma(x.aplicacao); end if;
  if x.status = 'usado' then raise exception 'Este prêmio já foi usado'; end if;
  if x.status <> 'disponivel' or x.expira_em <= now() then raise exception 'Este prêmio expirou ou foi cancelado'; end if;
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  if c.cliente_id is distinct from x.cliente_id then raise exception 'Este prêmio é de outro cliente'; end if;
  if x.tipo = 'pontos' then raise exception 'Pontos ainda não têm troca na comanda'; end if;
  select * into pr from public.promocoes where id = x.promocao_id;
  v_antigo := public.promo_retirar_conflitos(c.id, pr.id);
  v_ap := public.promo_calcular_desconto(c.id, pr.regra);
  v_v := public.promo_soma(v_ap);
  if v_antigo > 0 and v_v <= v_antigo then raise exception 'A comanda já tem uma promoção melhor, e elas não acumulam'; end if;
  if v_v <= 0 then raise exception 'Adicione na comanda o item do prêmio antes de usar'; end if;
  perform public.promo_gravar_desconto(c.id, pr.id, v_ap);
  update public.promocao_premios set status = 'usado', comanda_uso_id = c.id, aplicacao = v_ap, usado_em = now() where id = x.id;
  return v_v;
end $$;

create or replace function public.usar_premio(p_premio uuid, p_comanda uuid)
returns numeric language plpgsql security definer set search_path = public as $$
begin
  perform public.pegar_comanda(p_comanda);
  return public.promo_usar_premio_interna(p_premio, p_comanda);
end $$;

create or replace function public.retirar_promocao(p_comanda uuid, p_promocao uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare c public.comandas; r record;
begin
  c := public.pegar_comanda(p_comanda);
  if c.status <> 'aberta' then raise exception 'A comanda não está aberta'; end if;
  for r in select id from public.promocao_premios where comanda_uso_id = c.id and promocao_id = p_promocao and status = 'usado' loop
    perform public.promo_desfazer_uso(r.id);
  end loop;
  -- quem tirou não quer: ela não volta sozinha nesta comanda
  update public.comandas set promo_recusadas = array_append(array_remove(promo_recusadas, p_promocao), p_promocao) where id = c.id;
  perform public.recalcular_comanda(c.id);
end $$;

-- ===== 2) e 3) a melhor promoção entra sozinha =====

-- põe na comanda o que o cliente tem direito. Só o que não depende de forma de pagamento e que ninguém tirou.
create or replace function public.promo_melhor_interna(p_comanda uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.comandas; r record; v_hoje date; v_premio boolean;
begin
  select * into c from public.comandas where id = p_comanda;
  if c.cliente_id is null or c.status <> 'aberta' then return; end if;
  v_hoje := public.promo_hoje(c.barbearia_id);
  for r in
    select pr.id, coalesce((pr.regra->'limite'->>'acumula')::boolean, false) as acumula,
           public.promo_soma(public.promo_calcular_desconto(c.id, pr.regra)) as v
    from public.promocoes pr
    where pr.barbearia_id = c.barbearia_id
      and ((pr.status = 'ativa' and (pr.inicio is null or pr.inicio <= v_hoje) and (pr.fim is null or pr.fim >= v_hoje))
        or exists (select 1 from public.agendamentos a where a.id = c.agendamento_id
             and a.promo_prevista->'itens' @> jsonb_build_array(jsonb_build_object('promocao_id', pr.id))))
      and public.promo_quando(pr.regra) = 'na_hora' and pr.regra->'gatilho'->>'tipo' not in ('indicacao','compra_vale')
      and not coalesce(pr.regra->'condicoes' ? 'formas_pagamento', false)
      and not pr.id = any (c.promo_recusadas)
      and public.promo_qualifica(pr.regra, c.id)
    order by 3 desc, 1
  loop
    continue when r.v <= 0;
    -- prêmio já escolhido não sai para dar lugar a desconto
    v_premio := exists (select 1 from public.promocao_premios u where u.comanda_uso_id = c.id and u.status = 'usado' and not u.na_hora);
    continue when v_premio and not r.acumula;
    begin
      perform public.promo_aplicar_interna(c.id, r.id);
    exception when raise_exception then null;  -- limite atingido ou já há uma melhor
    end;
  end loop;
end $$;

-- refaz os descontos automáticos quando os itens ou o cliente mudam
create or replace function public.promo_automatica_interna(p_comanda uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare c public.comandas; v_chave text; r record;
begin
  select * into c from public.comandas where id = p_comanda for update;
  if c.id is null or c.status <> 'aberta' or not public.config_ligado(c.barbearia_id, 'promo_automatica', true) then return false; end if;
  select md5(coalesce(c.cliente_id::text, '') || coalesce(string_agg(i.id::text || i.qtd || ':' || i.preco_unit, ',' order by i.id), ''))
    into v_chave from public.comanda_itens i where i.comanda_id = c.id;
  if v_chave = c.promo_chave then return false; end if;
  for r in select id from public.promocao_premios where comanda_uso_id = c.id and na_hora and status = 'usado' loop
    perform public.promo_desfazer_uso(r.id);
  end loop;
  perform public.promo_melhor_interna(c.id);
  perform public.recalcular_comanda(c.id);
  update public.comandas set promo_chave = v_chave where id = c.id;
  return true;
end $$;

-- a tela da comanda chama ao abrir e a cada mudança de item; devolve se mudou o total
create or replace function public.promo_automatica(p_comanda uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare c public.comandas; v_antes numeric;
begin
  c := public.pegar_comanda(p_comanda);
  v_antes := c.total;
  perform public.promo_automatica_interna(c.id);
  return (select total from public.comandas where id = c.id) is distinct from v_antes;
end $$;

-- ===== previsão: abre uma comanda de ensaio, aplica as regras de verdade e desfaz tudo =====
-- p_itens: [{"servico_id": uuid, "preco": 45}]. Sem cliente e p_novo = true, trata como cliente novo.
create or replace function public.promo_prever_interna(
  p_barbearia uuid, p_unidade uuid, p_cliente uuid, p_barbeiro uuid, p_itens jsonb, p_inicio timestamptz,
  p_origem text default 'painel', p_agendamento uuid default null, p_premio uuid default null, p_novo boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_cmd uuid := gen_random_uuid(); v_cli uuid := p_cliente; v jsonb; c public.comandas; v_hoje date; v_msg text;
  v_cheio numeric(12,2); v_itens jsonb; v_cond jsonb; v_premios jsonb;
begin
  if p_inicio is null or coalesce(jsonb_array_length(p_itens), 0) = 0 or (v_cli is null and not p_novo) then return null; end if;
  if not exists (select 1 from public.promocoes where barbearia_id = p_barbearia and status = 'ativa')
     and not exists (select 1 from public.promocao_premios where cliente_id = v_cli and status = 'disponivel')
     and not exists (select 1 from public.agendamentos where id = p_agendamento and promo_prevista is not null) then return null; end if;
  v_hoje := public.promo_hoje(p_barbearia);
  begin
    if v_cli is null then
      v_cli := gen_random_uuid();
      insert into public.clientes (id, barbearia_id, nome) values (v_cli, p_barbearia, 'Cliente novo');
    end if;
    insert into public.comandas (id, barbearia_id, unidade_id, numero, cliente_id, barbeiro_id, agendamento_id, criado_em)
    values (v_cmd, p_barbearia, p_unidade, -1 - floor(random() * 2000000000)::int, v_cli, p_barbeiro, p_agendamento, p_inicio);
    perform set_config('fran.promo_previsao', jsonb_build_object('comanda', v_cmd, 'inicio', p_inicio, 'origem', p_origem)::text, true);
    insert into public.comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome, barbeiro_id, qtd, preco_unit, total)
    select p_barbearia, p_unidade, v_cmd, 'servico', s.id, s.nome, p_barbeiro, 1, (e->>'preco')::numeric, (e->>'preco')::numeric
    from jsonb_array_elements(p_itens) e join public.servicos s on s.id = (e->>'servico_id')::uuid and s.barbearia_id = p_barbearia;
    perform public.recalcular_comanda(v_cmd);
    select total into v_cheio from public.comandas where id = v_cmd;
    -- só pagando de um jeito: conta sobre o preço cheio, antes dos outros descontos
    select coalesce(jsonb_agg(jsonb_build_object('promocao_id', x.id, 'nome', x.nome, 'formas', x.formas, 'total', v_cheio - x.v) order by x.v desc), '[]')
      into v_cond
    from (select pr.id, pr.nome, pr.regra->'condicoes'->'formas_pagamento' as formas,
                 public.promo_soma(public.promo_calcular_desconto(v_cmd, pr.regra)) as v
          from public.promocoes pr where pr.barbearia_id = p_barbearia and pr.status = 'ativa'
            and (pr.inicio is null or pr.inicio <= v_hoje) and (pr.fim is null or pr.fim >= v_hoje)
            and public.promo_quando(pr.regra) = 'na_hora' and pr.regra->'condicoes' ? 'formas_pagamento'
            and public.promo_qualifica(pr.regra, v_cmd)) x where x.v > 0;
    if p_premio is not null then
      begin perform public.promo_usar_premio_interna(p_premio, v_cmd); exception when raise_exception then null; end;
    end if;
    perform public.promo_melhor_interna(v_cmd);
    perform public.recalcular_comanda(v_cmd);
    select * into c from public.comandas where id = v_cmd;
    select coalesce(jsonb_agg(jsonb_build_object('promocao_id', q.id, 'nome', q.nome, 'desconto', public.promo_soma(u.aplicacao),
             'premio', not u.na_hora) order by public.promo_soma(u.aplicacao) desc), '[]') into v_itens
    from public.promocao_premios u join public.promocoes q on q.id = u.promocao_id where u.comanda_uso_id = v_cmd and u.status = 'usado';
    select coalesce(jsonb_agg(jsonb_build_object('premio_id', u.id, 'nome', q.nome, 'ganha', public.promo_premio_frase(q.regra, p_barbearia),
             'expira_em', u.expira_em) order by u.expira_em nulls last), '[]') into v_premios
    from public.promocao_premios u join public.promocoes q on q.id = u.promocao_id
    where u.cliente_id = v_cli and u.status = 'disponivel' and u.tipo <> 'pontos' and (u.expira_em is null or u.expira_em > p_inicio);
    -- condição de pagamento só interessa se ficar mais barato do que já ficou
    select coalesce(jsonb_agg(e), '[]') into v_cond from jsonb_array_elements(v_cond) e where (e->>'total')::numeric < c.total;
    v := jsonb_build_object('cheio', v_cheio, 'desconto', v_cheio - c.total, 'total', c.total, 'itens', v_itens,
                            'condicionais', v_cond, 'premios', v_premios);
    raise exception using errcode = 'FRPRE', message = v::text;
  exception when sqlstate 'FRPRE' then
    get stacked diagnostics v_msg = message_text;
    v := v_msg::jsonb;
  end;
  if v->'itens' = '[]'::jsonb and v->'condicionais' = '[]'::jsonb and v->'premios' = '[]'::jsonb then return null; end if;
  return v;
end $$;

create or replace function public.promo_rever_agendamento(p_agendamento uuid)
returns void language plpgsql security definer set search_path = public as $$
declare a public.agendamentos; v_itens jsonb; v jsonb;
begin
  select * into a from public.agendamentos where id = p_agendamento;
  if a.id is null or a.status not in ('agendado','confirmado') then return; end if;
  select coalesce(jsonb_agg(jsonb_build_object('servico_id', g.servico_id, 'preco', g.preco)), '[]') into v_itens
  from public.agendamento_servicos g where g.agendamento_id = a.id;
  v := public.promo_prever_interna(a.barbearia_id, a.unidade_id, a.cliente_id, a.barbeiro_id, v_itens, a.inicio, a.origem, a.id, a.premio_id);
  if v is distinct from a.promo_prevista then
    update public.agendamentos set promo_prevista = v where id = a.id;
  end if;
end $$;

create or replace function public.promo_rever_agenda(p_barbearia uuid, p_cliente uuid default null)
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from public.agendamentos where barbearia_id = p_barbearia and (p_cliente is null or cliente_id = p_cliente)
             and status in ('agendado','confirmado') and inicio > now() - interval '12 hours' order by inicio limit 500 loop
    perform public.promo_rever_agendamento(r.id); n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.promo_ao_marcar()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if tg_table_name = 'agendamento_servicos' then
    for r in select distinct agendamento_id from novos loop perform public.promo_rever_agendamento(r.agendamento_id); end loop;
  else
    perform public.promo_rever_agendamento(new.id);
  end if;
  return null;
end $$;
drop trigger if exists promo_prever on public.agendamento_servicos;
create trigger promo_prever after insert on public.agendamento_servicos
  referencing new table as novos for each statement execute function public.promo_ao_marcar();
drop trigger if exists promo_prever_troca on public.agendamento_servicos;
create trigger promo_prever_troca after update on public.agendamento_servicos
  referencing new table as novos for each statement execute function public.promo_ao_marcar();
drop trigger if exists promo_prever on public.agendamentos;
create trigger promo_prever after update of inicio, barbeiro_id, cliente_id, premio_id on public.agendamentos for each row
  when (old.inicio is distinct from new.inicio or old.barbeiro_id is distinct from new.barbeiro_id
        or old.cliente_id is distinct from new.cliente_id or old.premio_id is distinct from new.premio_id)
  execute function public.promo_ao_marcar();

-- a visita muda o que o cliente tem direito nas próximas: primeira visita, retorno, prêmio novo ou usado
create or replace function public.promo_ao_concluir()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.cliente_id is null then return null; end if;
  -- "deixe o próximo marcado": o prêmio já fica no horário que ele deixou marcado
  if new.status = 'fechada' then
    update public.agendamentos a set premio_id = u.id
    from public.promocao_premios u join public.promocoes q on q.id = u.promocao_id
    where u.comanda_origem_id = new.id and u.cliente_id = new.cliente_id and u.status = 'disponivel' and not u.na_hora
      and q.regra->'condicoes' ? 'proximo_marcado' and a.premio_id is null
      and a.id = (select n.id from public.agendamentos n where n.cliente_id = new.cliente_id and n.status in ('agendado','confirmado')
                    and n.inicio > now() order by n.inicio limit 1);
  end if;
  perform public.promo_rever_agenda(new.barbearia_id, new.cliente_id);
  return null;
end $$;
drop trigger if exists zz_promo_rever on public.comandas;
create trigger zz_promo_rever after update of status on public.comandas for each row
  when (old.status is distinct from new.status) execute function public.promo_ao_concluir();

-- previsão para a tela, antes de marcar
create or replace function public.prever_preco(p_barbearia uuid, p_unidade uuid, p_cliente uuid, p_barbeiro uuid, p_servicos uuid[],
  p_inicio timestamptz, p_novo boolean default false, p_premio uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.exigir_papel(p_barbearia, array['dono','gerente','recepcao','barbeiro']);
  if p_cliente is not null and not exists (select 1 from public.clientes where id = p_cliente and barbearia_id = p_barbearia) then
    raise exception 'Cliente não encontrado'; end if;
  return public.srv_prever_preco(p_barbearia, p_unidade, p_cliente, p_barbeiro, p_servicos, p_inicio, 'painel', p_novo, p_premio);
end $$;

-- "qualquer um": o mesmo barbeiro que a agenda vai escolher, para o preço mostrado ser o dele
create or replace function public.agenda_barbeiro_provavel(p_barbearia uuid, p_unidade uuid, p_servicos uuid[], p_inicio timestamptz)
returns uuid language sql stable security definer set search_path = public as $$
  select br.id from public.barbeiros br join public.barbearias b on b.id = br.barbearia_id
  cross join lateral (select p_inicio + make_interval(mins => public.duracao_servicos(p_barbearia, p_servicos, br.id)) as fim) d
  where br.barbearia_id = p_barbearia and br.ativo and d.fim is not null and public.cabe_na_jornada(p_unidade, br.id, p_inicio, d.fim)
    and not exists (select 1 from public.agendamentos a where a.barbeiro_id = br.id and a.status not in ('cancelado','faltou')
                    and a.inicio < d.fim and a.fim > p_inicio)
  order by (select count(*) from public.agendamentos a where a.barbeiro_id = br.id and a.status not in ('cancelado','faltou')
              and (a.inicio at time zone b.fuso)::date = (p_inicio at time zone b.fuso)::date), br.ordem_rodizio, br.id
  limit 1;
$$;

-- a mesma previsão para o link e para a Fran (só servidor)
create or replace function public.srv_prever_preco(p_barbearia uuid, p_unidade uuid, p_cliente uuid, p_barbeiro uuid, p_servicos uuid[],
  p_inicio timestamptz, p_origem text default 'ia', p_novo boolean default false, p_premio uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_itens jsonb; v_cheio numeric(12,2); v jsonb; v_barb uuid;
begin
  if not exists (select 1 from public.unidades where id = p_unidade and barbearia_id = p_barbearia) then raise exception 'Unidade não encontrada'; end if;
  if coalesce(cardinality(p_servicos), 0) not between 1 and 20 then raise exception 'Escolha o serviço'; end if;
  v_barb := coalesce(p_barbeiro, public.agenda_barbeiro_provavel(p_barbearia, p_unidade, p_servicos, p_inicio));
  select jsonb_agg(jsonb_build_object('servico_id', s.id, 'preco', coalesce(sb.preco, s.preco)) order by x.o), sum(coalesce(sb.preco, s.preco))
    into v_itens, v_cheio
  from unnest(p_servicos) with ordinality x(id, o) join public.servicos s on s.id = x.id and s.barbearia_id = p_barbearia and s.ativo
  left join public.servico_barbeiro sb on sb.servico_id = s.id and sb.barbeiro_id = v_barb;
  if v_itens is null then raise exception 'Serviço não encontrado'; end if;
  v := public.promo_prever_interna(p_barbearia, p_unidade, p_cliente, v_barb, v_itens, p_inicio, p_origem, null, p_premio, p_novo);
  return coalesce(v, jsonb_build_object('cheio', v_cheio, 'desconto', 0, 'total', v_cheio, 'itens', '[]'::jsonb,
                                        'condicionais', '[]'::jsonb, 'premios', '[]'::jsonb));
end $$;

-- o preço no link: com o telefone confirmado, vale o cadastro inteiro; sem confirmar, o preço é o certo mas os prêmios não aparecem
create or replace function public.srv_link_preco(p_barbearia uuid, p_unidade uuid, p_servicos uuid[], p_barbeiro uuid, p_inicio timestamptz,
  p_telefone text default null, p_sessao_hash text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_tel text := public.normalizar_telefone(p_telefone); v_cli uuid; v jsonb; v_certo boolean;
begin
  v_certo := v_tel is not null and public.srv_sessao_telefone(p_barbearia, p_sessao_hash) is not distinct from v_tel;
  if v_tel is not null and (v_certo or not public.srv_link_exige_codigo(p_barbearia)) then
    select id into v_cli from public.clientes where barbearia_id = p_barbearia and telefone = v_tel;
  end if;
  v := public.srv_prever_preco(p_barbearia, p_unidade, v_cli, p_barbeiro, p_servicos, p_inicio, 'link', v_cli is null);
  return case when v_certo then v else v - 'premios' end;
end $$;

-- o cliente quer usar (ou guardar) um prêmio neste horário
create or replace function public.agendamento_usar_premio(p_agendamento uuid, p_premio uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare a public.agendamentos;
begin
  a := public.pegar_agendamento(p_agendamento);
  return public.srv_usar_premio(a.barbearia_id, a.cliente_id, a.id, p_premio);
end $$;
create or replace function public.srv_usar_premio(p_barbearia uuid, p_cliente uuid, p_agendamento uuid, p_premio uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_premio is not null and not exists (select 1 from public.promocao_premios where id = p_premio and barbearia_id = p_barbearia
       and cliente_id = p_cliente and status = 'disponivel' and tipo <> 'pontos' and (expira_em is null or expira_em > now())) then
    raise exception 'Prêmio não encontrado ou já usado'; end if;
  if exists (select 1 from public.agendamentos where premio_id = p_premio and id <> p_agendamento and status in ('agendado','confirmado')) then
    raise exception 'Este prêmio já está reservado para outro horário'; end if;
  update public.agendamentos set premio_id = p_premio
  where id = p_agendamento and barbearia_id = p_barbearia and cliente_id = p_cliente and status in ('agendado','confirmado');
  if not found then raise exception 'Horário não encontrado'; end if;
  return (select promo_prevista from public.agendamentos where id = p_agendamento);
end $$;

-- bônus no vale-presente: o melhor entre as promoções ativas
create or replace function public.promo_bonus_vale(p_barbearia uuid, p_valor numeric)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(max(coalesce((regra->'premio'->>'valor')::numeric, round(p_valor * (regra->'premio'->>'pct')::numeric / 100, 2))), 0)::numeric(12,2)
  from public.promocoes where barbearia_id = p_barbearia and status = 'ativa' and regra->'gatilho'->>'tipo' = 'compra_vale'
    and p_valor >= (regra->'gatilho'->>'valor')::numeric
    and (inicio is null or inicio <= public.promo_hoje(p_barbearia)) and (fim is null or fim >= public.promo_hoje(p_barbearia));
$$;
create or replace function public.vale_somar_bonus()
returns trigger language plpgsql security definer set search_path = public as $$
begin new.saldo := new.saldo + new.bonus; return new; end $$;
drop trigger if exists somar_bonus on public.vales_presente;
create trigger somar_bonus before update of status on public.vales_presente for each row
  when (old.status = 'pendente' and new.status = 'ativo' and new.bonus > 0) execute function public.vale_somar_bonus();

create or replace function public.iniciar_atendimento(p_agendamento uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare a public.agendamentos; v_comanda uuid;
begin
  a := public.pegar_agendamento(p_agendamento);
  if a.status = 'em_atendimento' then return a.comanda_id; end if;
  if a.status not in ('agendado','confirmado') then
    raise exception 'Este horário não pode ser iniciado (status: %)', a.status;
  end if;
  insert into public.comandas (barbearia_id, unidade_id, numero, cliente_id, barbeiro_id, agendamento_id)
  values (a.barbearia_id, a.unidade_id, public.proximo_numero_comanda(a.barbearia_id),
          a.cliente_id, a.barbeiro_id, a.id)
  returning id into v_comanda;
  insert into public.comanda_itens (barbearia_id, unidade_id, comanda_id, tipo, ref_id, nome,
                                    barbeiro_id, qtd, preco_unit, total)
  select a.barbearia_id, a.unidade_id, v_comanda, 'servico', g.servico_id, s.nome,
         a.barbeiro_id, 1, g.preco, g.preco
  from public.agendamento_servicos g join public.servicos s on s.id = g.servico_id
  where g.agendamento_id = a.id;
  update public.comandas c set subtotal = t.v, total = t.v
  from (select coalesce(sum(total), 0) v from public.comanda_itens where comanda_id = v_comanda) t
  where c.id = v_comanda;
  update public.agendamentos set status = 'em_atendimento', comanda_id = v_comanda where id = a.id;
  -- o prêmio que o cliente escolheu usar e a promoção prometida entram sozinhos
  if a.premio_id is not null then
    begin perform public.promo_usar_premio_interna(a.premio_id, v_comanda); exception when raise_exception then null; end;
  end if;
  perform public.promo_automatica_interna(v_comanda);
  return v_comanda;
end $$;

create or replace function public.criar_vale_presente(p_barbearia uuid, p_valor numeric, p_comprador text DEFAULT NULL::text, p_presenteado text DEFAULT NULL::text, p_validade_dias integer DEFAULT 180, p_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v public.vales_presente; v_cob uuid;
begin
  perform public.exigir_equipe_ou_servidor(p_barbearia, array['dono','gerente','recepcao']);
  if p_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(p_id::text, 23));
    select * into v from public.vales_presente where id = p_id and barbearia_id = p_barbearia;
  end if;
  if v.id is null then
    if p_valor is null or p_valor <= 0 or p_valor <> round(p_valor, 2) then raise exception 'Valor inválido'; end if;
    if p_validade_dias is null or p_validade_dias < 1 then raise exception 'Validade inválida'; end if;
    insert into public.vales_presente (id, barbearia_id, codigo, valor, comprador, presenteado, validade_dias, bonus)
    values (coalesce(p_id, gen_random_uuid()), p_barbearia, upper(encode(extensions.gen_random_bytes(5), 'hex')),
            p_valor, p_comprador, p_presenteado, p_validade_dias, public.promo_bonus_vale(p_barbearia, p_valor))
    returning * into v;
    v_cob := public.criar_cobranca(p_barbearia, 'vale_presente', v.id);
  else
    select id into v_cob from public.cobrancas where vale_id = v.id and tipo = 'vale_presente' limit 1;
  end if;
  return jsonb_build_object('vale_id', v.id, 'cobranca_id', v_cob, 'codigo', v.codigo, 'bonus', v.bonus);
end $$;

create or replace function public.srv_link_consultar(p_barbearia uuid, p_codigo_hash text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
  select jsonb_build_object(
    'inicio', a.inicio, 'fim', a.fim, 'status', a.status, 'valor', a.valor_previsto, 'promo', a.promo_prevista,
    'barbeiro', b.nome, 'unidade', u.nome, 'endereco', u.endereco,
    'servicos', (select coalesce(jsonb_agg(s.nome order by s.ordem, s.nome), '[]')
                 from public.agendamento_servicos g join public.servicos s on s.id = g.servico_id
                 where g.agendamento_id = a.id),
    'pode_cancelar', a.status in ('agendado','confirmado') and a.inicio > now()
      and a.inicio >= now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int))
  from public.link_codigos c
  join public.agendamentos a on a.id = c.agendamento_id and a.barbearia_id = c.barbearia_id
  join public.barbeiros b on b.id = a.barbeiro_id
  join public.unidades u on u.id = a.unidade_id
  where c.barbearia_id = p_barbearia and c.codigo_hash = p_codigo_hash;
$$;

create or replace function public.srv_meus_horarios(p_barbearia uuid, p_sessao_hash text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare v_tel text := public.srv_sessao_telefone(p_barbearia, p_sessao_hash); v_min timestamptz;
begin
  if v_tel is null then return null; end if;
  v_min := now() + make_interval(mins => public.config_numero(p_barbearia, 'agenda_antecedencia_min', 0)::int);
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'inicio', a.inicio, 'fim', a.fim, 'status', a.status, 'valor', a.valor_previsto, 'promo', a.promo_prevista,
      'barbeiro', b.nome, 'unidade', u.nome, 'endereco', u.endereco,
      'servicos', (select coalesce(jsonb_agg(s.nome order by s.ordem, s.nome), '[]')
                   from public.agendamento_servicos g join public.servicos s on s.id = g.servico_id
                   where g.agendamento_id = a.id),
      'pode_mudar', a.inicio >= v_min) order by a.inicio), '[]')
    from public.agendamentos a
    join public.clientes c on c.id = a.cliente_id and c.barbearia_id = a.barbearia_id and c.telefone = v_tel
    join public.barbeiros b on b.id = a.barbeiro_id
    join public.unidades u on u.id = a.unidade_id
    where a.barbearia_id = p_barbearia and a.status in ('agendado','confirmado') and a.inicio > now());
end $$;

create or replace function public.enfileirar_pos_corte(p_agora timestamp with time zone DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
declare c record; v_n int := 0; v_conexao uuid; v_res jsonb;
begin
  for c in
    select x.*, k.nome as cliente, k.telefone, b.nome as barbearia
    from public.comandas x
    join public.clientes k on k.id = x.cliente_id
    join public.barbearias b on b.id = x.barbearia_id
    where x.status = 'fechada' and x.fechada_em <= p_agora - interval '2 hours'
      and x.primeira_fechada_em > p_agora - interval '24 hours' and k.telefone is not null
      and exists (select 1 from public.comanda_itens i where i.comanda_id = x.id and i.tipo = 'servico')
      and not exists (select 1 from public.pesquisas p where p.comanda_id = x.id)
    order by x.fechada_em, x.id
  loop
    v_conexao := public.escolher_conexao(c.barbearia_id, c.unidade_id, c.barbeiro_id);
    continue when v_conexao is null;
    v_res := public.enfileirar_mensagem(c.barbearia_id, v_conexao, c.telefone,
      format('Valeu pela visita, %s! De 1 a 5, que nota você dá para o atendimento na %s?',
             split_part(c.cliente, ' ', 1), c.barbearia) || public.promo_novidade(c.id),
      'pesquisa', c.cliente_id, p_agora, 'pesquisa:' || c.id);
    continue when v_res->>'id' is null;
    insert into public.pesquisas (barbearia_id, unidade_id, agendamento_id, comanda_id, cliente_id, barbeiro_id)
    values (c.barbearia_id, c.unidade_id, c.agendamento_id, c.id, c.cliente_id, c.barbeiro_id)
    on conflict (comanda_id) do nothing;
    if found then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end $$;

-- ===== a promoção em português, montada só a partir da regra =====
create or replace function public.promo_lista_texto(p text[])
returns text language sql immutable set search_path = public as $$
  select case when cardinality(p) <= 1 then coalesce(p[1], '') else array_to_string(p[1:cardinality(p) - 1], ', ') || ' e ' || p[cardinality(p)] end;
$$;
create or replace function public.promo_reais(p numeric)
returns text language sql immutable set search_path = public as $$
  select 'R$ ' || translate(case when p = trunc(p) then to_char(p, 'FM999,999,990') else to_char(p, 'FM999,999,990.00') end, ',.', '.,');
$$;
create or replace function public.promo_nomes(p_barbearia uuid, p_ids jsonb)
returns text language sql stable security definer set search_path = public as $$
  select public.promo_lista_texto(array(select nome from (
    select s.nome, s.id::text i from public.servicos s where s.barbearia_id = p_barbearia
    union all select p.nome, p.id::text from public.produtos p where p.barbearia_id = p_barbearia
    union all select b.nome, b.id::text from public.barbeiros b where b.barbearia_id = p_barbearia) x
    where coalesce(p_ids, '[]') ? i order by nome));
$$;

create or replace function public.promo_premio_frase(p_regra jsonb, p_barbearia uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare p jsonb := p_regra->'premio'; v_no text; v_serv text; v_num text;
begin
  v_no := case p->>'alvo' when 'servico' then ' nos serviços' when 'produto' then ' nos produtos' when 'mais_barato' then ' no serviço mais barato' else '' end;
  v_serv := nullif(public.promo_nomes(p_barbearia, case when p ? 'servico_id' then jsonb_build_array(p->'servico_id') end), '');
  v_num := replace(p->>'pct', '.', ',');
  return case p->>'tipo'
    when 'servico_gratis' then coalesce(v_serv, '1 serviço') || ' grátis'
    when 'servico_extra' then coalesce(v_serv, 'o serviço mais barato') || ' de brinde'
    when 'desconto_pct' then case when p ? 'escala'
      then 'desconto que cresce: ' || public.promo_lista_texto(array(select replace(e->>'pct', '.', ',') || '% com ' || (e->>'servicos') || ' serviços'
             from jsonb_array_elements(p->'escala') e order by (e->>'servicos')::int))
      else v_num || '% de desconto' || v_no end
    when 'desconto_valor' then public.promo_reais((p->>'valor')::numeric) || ' de desconto' || v_no
    when 'preco_fixo' then coalesce(v_serv || ' por ', 'preço especial de ') || public.promo_reais((p->>'valor')::numeric)
    when 'cashback' then coalesce(v_num || '% do valor', public.promo_reais((p->>'valor')::numeric)) || ' de volta em saldo'
    when 'brinde' then coalesce(p->>'qtd', '1') || ' ' || coalesce(nullif(public.promo_nomes(p_barbearia, case when p ? 'produto_id' then jsonb_build_array(p->'produto_id') end), ''),
      case p->>'categoria' when 'bebida' then 'bebida' else 'produto' end) || ' de brinde'
    when 'bonus_vale' then coalesce(v_num || '%', public.promo_reais((p->>'valor')::numeric)) || ' a mais no vale'
    when 'pontos' then (p->>'pontos') || ' pontos' else 'um prêmio' end;
end $$;

create or replace function public.promo_frase(p_regra jsonb, p_barbearia uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare g jsonb := p_regra->'gatilho'; x jsonb := coalesce(p_regra->'condicoes', '{}'); v text; v_dias text[]; v_cond text[] := '{}';
  d constant text[] := array['aos domingos','às segundas','às terças','às quartas','às quintas','às sextas','aos sábados'];
begin
  v := case g->>'tipo'
    when 'a_cada_n_servicos' then case when g->>'n' = '1' then 'em todo atendimento' else 'a cada ' || (g->>'n') || ' ' ||
      coalesce('de ' || nullif(public.promo_nomes(p_barbearia, g->'servicos'), ''), 'serviços') end
    when 'valor_gasto' then case when (p_regra->'aviso'->>'em_pontos')::boolean then 'cada real vale 1 ponto; com ' || (g->>'valor') || ' pontos'
      else 'a cada ' || public.promo_reais((g->>'valor')::numeric) || ' gastos' end
    when 'indicacao' then 'quando um amigo indicado vem pela primeira vez'
    when 'aniversario' then case g->>'periodo' when 'dia' then 'no dia' when 'semana' then 'na semana' else 'no mês' end || ' do aniversário'
    when 'dia_semana' then case when jsonb_array_length(g->'dias') = 7 then 'todos os dias' else public.promo_lista_texto(array(select d[i::int + 1] from jsonb_array_elements_text(g->'dias') i order by i::int)) end
    when 'faixa_horario' then 'das ' || (g->>'inicio') || ' às ' || (g->>'fim')
    when 'primeira_visita' then 'na primeira visita'
    when 'voltou_em_dias' then 'para quem volta em até ' || (g->>'dias') || ' dias'
    when 'sem_vir_dias' then 'para quem está há ' || (g->>'dias') || ' dias ou mais sem vir'
    when 'compra_produto' then 'levando ' || coalesce(g->>'quantidade', '1') || ' ' || coalesce(nullif(public.promo_nomes(p_barbearia, g->'produtos'), ''),
      case g->>'categoria' when 'bebida' then 'bebidas' when 'cosmetico' then 'cosméticos' else 'produtos' end)
    when 'servicos_juntos' then case when g ? 'servicos' then 'fazendo ' || public.promo_nomes(p_barbearia, g->'servicos') || ' juntos'
      when (g->>'mesmo_servico')::boolean then 'fazendo ' || (g->>'quantidade') || ' do mesmo serviço na visita (pai e filho, amigos)'
      when g->>'quantidade' = '1' then 'em qualquer atendimento'
      else 'fazendo ' || (g->>'quantidade') || ' serviços na mesma visita' end
    when 'assinante_clube' then 'para assinante do clube'
    when 'data_especial' then 'de ' || right(g->>'de', 2) || '/' || left(g->>'de', 2) || ' a ' || right(g->>'ate', 2) || '/' || left(g->>'ate', 2)
    when 'horario_vago' then 'marcando com até ' || coalesce(g->>'horas', '2') || ' horas de antecedência'
    when 'compra_vale' then 'na compra de vale-presente a partir de ' || public.promo_reais((g->>'valor')::numeric) end;
  if x ? 'servicos' then v_cond := v_cond || ('em ' || public.promo_nomes(p_barbearia, x->'servicos')); end if;
  if x ? 'barbeiros' then v_cond := v_cond || ('com ' || public.promo_nomes(p_barbearia, x->'barbeiros')); end if;
  if x ? 'dias_semana' then v_cond := v_cond || ('só ' || public.promo_lista_texto(array(select d[i::int + 1] from jsonb_array_elements_text(x->'dias_semana') i order by i::int))); end if;
  if x ? 'horario' then v_cond := v_cond || ('das ' || (x->'horario'->>'inicio') || ' às ' || (x->'horario'->>'fim')); end if;
  if x ? 'valor_minimo' then v_cond := v_cond || ('a partir de ' || public.promo_reais((x->>'valor_minimo')::numeric)); end if;
  if x ? 'formas_pagamento' then v_cond := v_cond || ('pagando com ' || replace(replace(array_to_string(array(select jsonb_array_elements_text(x->'formas_pagamento')), ' ou '), 'credito', 'crédito'), 'debito', 'débito')); end if;
  if x ? 'tipo_cliente' then v_cond := v_cond || case x->>'tipo_cliente' when 'novo' then 'para cliente novo' when 'recorrente' then 'para quem já é cliente' else 'para assinante do clube' end; end if;
  if x ? 'marcador' then v_cond := v_cond || ('para ' || (x->>'marcador')); end if;
  if x ? 'origem' then v_cond := v_cond || ('marcando ' || case when x->'origem' ? 'link' or x->'origem' ? 'ia' then 'pelo link ou pelo WhatsApp' else 'por ' || (x->'origem'->>0) end); end if;
  if x ? 'antecedencia_dias' then v_cond := v_cond || ('marcando com ' || (x->>'antecedencia_dias') || ' dias de antecedência'); end if;
  if x ? 'no_horario' then v_cond := v_cond || 'chegando no horário'::text; end if;
  if x ? 'proximo_marcado' then v_cond := v_cond || 'deixando o próximo horário marcado'::text; end if;
  return public.promo_premio_frase(p_regra, p_barbearia) || ' ' || v || case when cardinality(v_cond) > 0 then ', ' || array_to_string(v_cond, ', ') else '' end;
end $$;

-- o que a Fran e o link podem contar: promoção ativa e, com cliente, os prêmios, o saldo e quanto falta
create or replace function public.srv_promocoes(p_barbearia uuid, p_cliente uuid default null)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ativas', (select coalesce(jsonb_agg(jsonb_build_object('nome', p.nome, 'como_funciona', public.promo_frase(p.regra, p_barbearia), 'ate', p.fim) order by p.criado_em, p.id), '[]')
      from public.promocoes p where p.barbearia_id = p_barbearia and p.status = 'ativa' and (p.inicio is null or p.inicio <= public.promo_hoje(p_barbearia))
        and (p.fim is null or p.fim >= public.promo_hoje(p_barbearia)) and p.regra->'gatilho'->>'tipo' <> 'sem_vir_dias'),
    'premios_do_cliente', (select coalesce(jsonb_agg(jsonb_build_object('premio_id', u.id, 'ganhou', public.promo_premio_frase(q.regra, p_barbearia), 'promocao', q.nome, 'vale_ate', u.expira_em::date) order by u.expira_em nulls last), '[]')
      from public.promocao_premios u join public.promocoes q on q.id = u.promocao_id where u.barbearia_id = p_barbearia and u.cliente_id = p_cliente
        and u.status = 'disponivel' and u.tipo <> 'pontos' and (u.expira_em is null or u.expira_em > now())),
    'falta_para_ganhar', (select coalesce(jsonb_agg(jsonb_build_object('promocao', q.nome, 'tem', g.contador, 'precisa', coalesce((q.regra->'gatilho'->>'n')::numeric, (q.regra->'gatilho'->>'valor')::numeric))), '[]')
      from public.promocao_progresso g join public.promocoes q on q.id = g.promocao_id where g.barbearia_id = p_barbearia and g.cliente_id = p_cliente and q.status = 'ativa' and g.contador > 0),
    'saldo_cashback', (select coalesce(sum(restante), 0) from public.cashback_movimentos where barbearia_id = p_barbearia and cliente_id = p_cliente
        and tipo = 'ganho' and not cancelado and (expira_em is null or expira_em > now())));
$$;

-- ===== 4) avisos =====
-- a novidade entra na própria mensagem do pós-corte: o cliente recebe uma mensagem só
create or replace function public.promo_novidade(p_comanda uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare c public.comandas; r record; v text;
begin
  select * into c from public.comandas where id = p_comanda;
  select q.regra, u.expira_em into r from public.promocao_premios u join public.promocoes q on q.id = u.promocao_id
  where u.comanda_origem_id = c.id and u.cliente_id = c.cliente_id and not u.na_hora and u.status = 'disponivel' and u.tipo <> 'pontos'
    and coalesce((q.regra->'aviso'->>'ganhou')::boolean, true) order by u.valor desc, u.id limit 1;
  if found then
    return format(' E você ganhou %s%s. É só usar na próxima visita.', public.promo_premio_frase(r.regra, c.barbearia_id),
      case when r.expira_em is not null then ', vale até ' || to_char(r.expira_em, 'DD/MM') else '' end);
  end if;
  select sum(valor), min(expira_em) as expira_em into r from public.cashback_movimentos m join public.promocoes q on q.id = m.promocao_id
  where m.comanda_id = c.id and m.cliente_id = c.cliente_id and m.tipo = 'ganho' and not m.cancelado and coalesce((q.regra->'aviso'->>'ganhou')::boolean, true);
  if r.sum > 0 then
    return format(' Você ganhou %s de saldo%s.', public.promo_reais(r.sum), case when r.expira_em is not null then ' para usar até ' || to_char(r.expira_em, 'DD/MM') else ' para a próxima visita' end);
  end if;
  select q.regra into r from public.promocao_progresso g join public.promocoes q on q.id = g.promocao_id
  where g.cliente_id = c.cliente_id and q.status = 'ativa' and q.regra->'gatilho'->>'tipo' = 'a_cada_n_servicos' and g.contador = (q.regra->'gatilho'->>'n')::numeric - 1
    and g.contador > 0 and coalesce((q.regra->'aviso'->>'falta_1')::boolean, true) limit 1;
  if found then return format(' Falta só 1 para você ganhar %s.', public.promo_premio_frase(r.regra, c.barbearia_id)); end if;
  return '';
end $$;

-- a cada meia hora: vence o que passou do prazo e avisa uma vez quem tem prêmio ou saldo perto de vencer
create or replace function public.enfileirar_promocoes(p_agora timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare b record; r record; v_conexao uuid; v_res jsonb; n int := 0;
begin
  for b in select distinct barbearia_id from public.promocoes order by 1 loop
    perform public.promocoes_rotina(b.barbearia_id);
  end loop;
  for r in
    select x.*, k.nome, k.telefone, br.nome as barbearia, k.barbeiro_preferido_id from (
      select u.barbearia_id, u.cliente_id, 'premio:' || u.id as chave, u.expira_em, public.promo_premio_frase(q.regra, u.barbearia_id) as oque, q.regra
      from public.promocao_premios u join public.promocoes q on q.id = u.promocao_id
      where u.status = 'disponivel' and u.tipo <> 'pontos'
      union all
      select m.barbearia_id, m.cliente_id, 'saldo:' || m.id, m.expira_em, public.promo_reais(m.restante) || ' de saldo', q.regra
      from public.cashback_movimentos m join public.promocoes q on q.id = m.promocao_id where m.tipo = 'ganho' and not m.cancelado and m.restante > 0) x
    join public.clientes k on k.id = x.cliente_id join public.barbearias br on br.id = x.barbearia_id
    where x.expira_em > p_agora and x.expira_em <= p_agora + make_interval(days => coalesce((x.regra->'aviso'->>'antes_de_expirar_dias')::int, 5))
      and k.telefone is not null and k.aceita_mensagens and not k.contato_pessoal and not k.lista_negra
      -- já tem horário antes de vencer: não precisa de aviso
      and not exists (select 1 from public.agendamentos a where a.cliente_id = k.id and a.status in ('agendado','confirmado') and a.inicio between p_agora and x.expira_em)
      and not exists (select 1 from public.fila_envio f where f.barbearia_id = x.barbearia_id and f.chave = 'vence:' || x.chave)
    order by x.expira_em limit 200
  loop
    v_conexao := public.escolher_conexao(r.barbearia_id, null, r.barbeiro_preferido_id);
    continue when v_conexao is null;
    v_res := public.enfileirar_mensagem(r.barbearia_id, v_conexao, r.telefone,
      format('Oi, %s! Você tem %s aqui na %s, vale até %s. Quer que eu veja um horário?', split_part(r.nome, ' ', 1), r.oque, r.barbearia, to_char(r.expira_em, 'DD/MM')),
      'promocao', r.cliente_id, p_agora, 'vence:' || r.chave, null, r.expira_em);
    if v_res->>'id' is not null then n := n + 1; end if;
  end loop;
  return n;
end $$;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('fran_promocoes', '*/30 * * * *', $c$select public.chamar_rotina('promocoes')$c$);
  end if;
end $$;

-- ===== permissões =====
do $$
declare f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
    'promo_aplicar_interna','promo_usar_premio_interna','promo_melhor_interna','promo_automatica_interna','promo_prever_interna',
    'promo_rever_agendamento','promo_rever_agenda','promo_ao_marcar','promo_ao_concluir','promo_bonus_vale','vale_somar_bonus','promo_lista_texto',
    'promo_reais','promo_nomes','promo_premio_frase','promo_frase','promo_novidade','enfileirar_promocoes','srv_prever_preco','srv_link_preco','agenda_barbeiro_provavel','srv_usar_premio','srv_promocoes',
    'prever_preco','promo_automatica','agendamento_usar_premio') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
grant execute on function public.prever_preco(uuid, uuid, uuid, uuid, uuid[], timestamptz, boolean, uuid), public.promo_automatica(uuid),
  public.agendamento_usar_premio(uuid, uuid) to authenticated;
grant insert (marcadores), update (marcadores) on public.clientes to authenticated;

-- ===== 5) biblioteca =====
-- os números são sugestão de partida: o dono ajusta antes de ativar
insert into public.promocao_modelos (numero, nome, descricao, regra, categoria, pede, destino, disponivel, motivo_indisponivel)
select m.numero, m.nome, m.descricao, m.regra::jsonb, m.categoria, m.pede::jsonb, m.destino, true, null from (values
 (1, 'Fidelidade: a cada 5, ganha 1', 'A cada 5 serviços, o próximo sai grátis', '{"gatilho":{"tipo":"a_cada_n_servicos","n":5},"premio":{"tipo":"servico_gratis"},"aviso":{"na_tela":true,"falta_1":true}}', 'Fidelidade', '[]', null),
 (2, 'Fidelidade: a cada 10, ganha 1', 'A cada 10 serviços, o próximo sai grátis', '{"gatilho":{"tipo":"a_cada_n_servicos","n":10},"premio":{"tipo":"servico_gratis"},"aviso":{"na_tela":true,"falta_1":true}}', 'Fidelidade', '[]', null),
 (18, 'Junte pontos e troque', 'Cada real vale 1 ponto; com 300 pontos, um serviço sai grátis', '{"gatilho":{"tipo":"valor_gasto","valor":300},"premio":{"tipo":"servico_gratis"},"aviso":{"na_tela":true,"em_pontos":true}}', 'Fidelidade', '[]', null),
 (26, 'Serviço de brinde no terceiro corte', 'Depois de 2 atendimentos, a sobrancelha (ou outro serviço) do próximo é por conta da casa', '{"gatilho":{"tipo":"a_cada_n_servicos","n":2},"premio":{"tipo":"servico_extra"}}', 'Fidelidade', '["premio.servico_id"]', null),
 (30, 'Pontualidade premiada', 'Chegou no horário em 5 visitas, ganha um serviço de brinde', '{"gatilho":{"tipo":"a_cada_n_servicos","n":5},"condicoes":{"no_horario":true},"premio":{"tipo":"servico_extra"}}', 'Fidelidade', '[]', null),
 (31, 'Cartão da barba', 'A cada 4 barbas, a próxima sai grátis', '{"gatilho":{"tipo":"a_cada_n_servicos","n":4},"premio":{"tipo":"servico_gratis"},"aviso":{"na_tela":true,"falta_1":true}}', 'Fidelidade', '["gatilho.servicos"]', null),
 (32, 'Cliente de R$ 500', 'A cada R$ 500 gastos, R$ 50 de desconto', '{"gatilho":{"tipo":"valor_gasto","valor":500},"premio":{"tipo":"desconto_valor","valor":50,"alvo":"comanda"}}', 'Fidelidade', '[]', null),
 (33, 'Deixe o próximo marcado', 'Saiu com o próximo horário marcado, ganha 10% nele', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"condicoes":{"proximo_marcado":true},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico","quando":"proxima"},"limite":{"validade_dias":45}}', 'Fidelidade', '[]', null),
 (3, 'Cashback em todo corte', 'Parte do valor volta como saldo', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"premio":{"tipo":"cashback","pct":10},"limite":{"validade_dias":90}}', 'Cashback', '[]', null),
 (34, 'Cashback de boas-vindas', 'Na primeira visita, R$ 10 de saldo para voltar', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"cashback","valor":10},"limite":{"validade_dias":45,"por_cliente":1}}', 'Cashback', '[]', null),
 (35, 'Cashback em dobro no dia fraco', 'Terça e quarta, 20% voltam como saldo', '{"gatilho":{"tipo":"dia_semana","dias":[2,3]},"premio":{"tipo":"cashback","pct":20},"limite":{"validade_dias":60}}', 'Cashback', '[]', null),
 (36, 'Cashback acima de um valor', 'Gastou R$ 100 ou mais, R$ 15 voltam', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"condicoes":{"valor_minimo":100},"premio":{"tipo":"cashback","valor":15},"limite":{"validade_dias":60}}', 'Cashback', '[]', null),
 (4, 'Indique e ganhe', 'Quem indica e quem chega ganham desconto', '{"gatilho":{"tipo":"indicacao"},"premio":{"tipo":"desconto_valor","valor":10,"para":"os_dois"},"limite":{"validade_dias":90}}', 'Trazer gente nova', '[]', null),
 (11, 'Traga um amigo', 'Seu amigo veio, você ganha um serviço grátis', '{"gatilho":{"tipo":"indicacao"},"premio":{"tipo":"servico_gratis","para":"indicador"},"limite":{"validade_dias":60}}', 'Trazer gente nova', '[]', null),
 (6, 'Primeira visita', 'Desconto para quem vem pela primeira vez', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"},"limite":{"por_cliente":1}}', 'Trazer gente nova', '[]', null),
 (37, 'Primeira vez com preço especial', 'O serviço de entrada por um preço de experimentar', '{"gatilho":{"tipo":"primeira_visita"},"premio":{"tipo":"preco_fixo","valor":30},"limite":{"por_cliente":1}}', 'Trazer gente nova', '["premio.servico_id","premio.valor"]', null),
 (38, 'Marcou sozinho, pagou menos', 'Desconto para quem marca pelo link ou pelo WhatsApp', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"condicoes":{"origem":["link","ia"]},"premio":{"tipo":"desconto_pct","pct":5,"alvo":"servico"}}', 'Trazer gente nova', '[]', null),
 (39, 'Conheça o barbeiro novo', 'Desconto para encher a agenda de quem acabou de chegar', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"condicoes":{"barbeiros":[]},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', 'Trazer gente nova', '["condicoes.barbeiros"]', null),
 (40, 'Lançamento de serviço', 'Desconto para experimentar um serviço novo', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"condicoes":{"servicos":[]},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', 'Trazer gente nova', '["condicoes.servicos"]', null),
 (9, 'Dia fraco', 'Desconto nos dias de menos movimento', '{"gatilho":{"tipo":"dia_semana","dias":[2,3]},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', 'Encher a agenda', '[]', null),
 (41, 'Terça do corte', 'Um serviço por preço fixo no dia fraco', '{"gatilho":{"tipo":"dia_semana","dias":[2]},"premio":{"tipo":"preco_fixo","valor":35}}', 'Encher a agenda', '["premio.servico_id","premio.valor"]', null),
 (42, 'Happy hour', 'Desconto nas horas paradas da tarde, de segunda a quinta', '{"gatilho":{"tipo":"faixa_horario","inicio":"14:00","fim":"17:00"},"condicoes":{"dias_semana":[1,2,3,4]},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', 'Encher a agenda', '[]', null),
 (43, 'Manhã mais barata', 'Desconto para quem vem cedo', '{"gatilho":{"tipo":"faixa_horario","inicio":"08:00","fim":"11:00"},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Encher a agenda', '[]', null),
 (10, 'Horário vago', 'Desconto para encaixe em cima da hora', '{"gatilho":{"tipo":"horario_vago","horas":2},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', 'Encher a agenda', '[]', null),
 (44, 'Marque com antecedência', 'Quem marca 7 dias antes paga menos', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"condicoes":{"antecedencia_dias":7},"premio":{"tipo":"desconto_pct","pct":5,"alvo":"servico"}}', 'Encher a agenda', '[]', null),
 (45, 'Cerveja na terça', 'Bebida de brinde no dia fraco', '{"gatilho":{"tipo":"dia_semana","dias":[2]},"premio":{"tipo":"brinde","categoria":"bebida","qtd":1}}', 'Encher a agenda', '[]', null),
 (12, 'Voltou em até 20 dias', 'Desconto para quem mantém o corte em dia', '{"gatilho":{"tipo":"voltou_em_dias","dias":20},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Trazer de volta', '[]', null),
 (13, 'Sumido volta', 'Desconto para quem está há 60 dias sem vir', '{"gatilho":{"tipo":"sem_vir_dias","dias":60},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', 'Trazer de volta', '[]', null),
 (46, 'Sumido volta com brinde', 'Quem ficou 45 dias sem vir ganha um serviço extra', '{"gatilho":{"tipo":"sem_vir_dias","dias":45},"premio":{"tipo":"servico_extra"}}', 'Trazer de volta', '["premio.servico_id"]', null),
 (47, 'Retoque em 10 dias', 'Voltou em até 10 dias para acertar o pezinho ou a barba, metade do preço', '{"gatilho":{"tipo":"voltou_em_dias","dias":10},"premio":{"tipo":"desconto_pct","pct":50,"alvo":"servico"},"condicoes":{"servicos":[]}}', 'Trazer de volta', '["condicoes.servicos"]', null),
 (8, 'Combo corte e barba', 'Dois serviços juntos com desconto', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2},"premio":{"tipo":"desconto_valor","valor":10,"alvo":"servico"}}', 'Vender mais', '[]', null),
 (48, 'Combo com preço fechado', 'Os serviços escolhidos, juntos, por um preço só', '{"gatilho":{"tipo":"servicos_juntos","servicos":[]},"premio":{"tipo":"preco_fixo","valor":70}}', 'Vender mais', '["gatilho.servicos","premio.valor"]', null),
 (49, 'Segundo serviço pela metade', 'No segundo serviço, o mais barato sai com 50%', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2},"premio":{"tipo":"desconto_pct","pct":50,"alvo":"mais_barato"}}', 'Vender mais', '[]', null),
 (17, 'Desconto progressivo por serviço', 'Quanto mais serviços na visita, maior o desconto', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2},"premio":{"tipo":"desconto_pct","alvo":"servico","escala":[{"servicos":2,"pct":5},{"servicos":3,"pct":10}]}}', 'Vender mais', '[]', null),
 (7, 'Pai e filho', 'Dois cortes iguais na mesma visita, desconto nos dois', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2,"mesmo_servico":true},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Vender mais', '[]', null),
 (50, 'Turma de amigos', 'Três ou mais cortes na mesma comanda, um com 50%', '{"gatilho":{"tipo":"servicos_juntos","quantidade":3,"mesmo_servico":true},"premio":{"tipo":"desconto_pct","pct":50,"alvo":"mais_barato"}}', 'Vender mais', '[]', null),
 (24, 'Dia do noivo', 'Três ou mais serviços no grande dia', '{"gatilho":{"tipo":"servicos_juntos","quantidade":3},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Vender mais', '[]', null),
 (15, 'Cerveja no combo', 'Fez o combo, a bebida é por conta da casa', '{"gatilho":{"tipo":"servicos_juntos","quantidade":2},"premio":{"tipo":"brinde","categoria":"bebida","qtd":1}}', 'Vender mais', '[]', null),
 (51, 'Acima de R$ 100, bebida da casa', 'A conta passou do valor, a bebida sai de graça', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"condicoes":{"valor_minimo":100},"premio":{"tipo":"brinde","categoria":"bebida","qtd":1}}', 'Vender mais', '[]', null),
 (16, 'Produto com desconto no dia do corte', 'Cortou, leva produto mais barato', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"produto","quando":"na_hora"}}', 'Produtos', '[]', null),
 (28, 'Leve 3, pague 2 em produtos', 'O terceiro produto sai grátis', '{"gatilho":{"tipo":"compra_produto","quantidade":3},"premio":{"tipo":"brinde","categoria":"produto","qtd":1}}', 'Produtos', '[]', null),
 (52, 'Kit barba em dia', 'Dois cosméticos juntos com 15%', '{"gatilho":{"tipo":"compra_produto","categoria":"cosmetico","quantidade":2},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"produto"}}', 'Produtos', '[]', null),
 (53, 'Balde de cerveja', 'A cada 4 bebidas, uma sai grátis', '{"gatilho":{"tipo":"compra_produto","categoria":"bebida","quantidade":4},"premio":{"tipo":"brinde","categoria":"bebida","qtd":1}}', 'Produtos', '[]', null),
 (54, 'Comprou pomada, ganhou serviço', 'Levou o produto, a sobrancelha sai de brinde', '{"gatilho":{"tipo":"compra_produto","categoria":"cosmetico","quantidade":1},"premio":{"tipo":"servico_extra"}}', 'Produtos', '["premio.servico_id"]', null),
 (25, 'Assinante paga menos em produto', 'Desconto em produto para quem é do clube', '{"gatilho":{"tipo":"assinante_clube"},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"produto"}}', 'Clube e vales', '[]', null),
 (55, 'Assinante com desconto no que o plano não cobre', 'Quem é do clube paga menos nos outros serviços', '{"gatilho":{"tipo":"assinante_clube"},"condicoes":{"servicos":[]},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', 'Clube e vales', '["condicoes.servicos"]', null),
 (29, 'Vale-presente com bônus', 'Vale a partir de R$ 100 ganha R$ 10 a mais', '{"gatilho":{"tipo":"compra_vale","valor":100},"premio":{"tipo":"bonus_vale","valor":10}}', 'Clube e vales', '[]', null),
 (14, 'Pacote de 4 cortes', 'O cliente paga o pacote adiantado e usa aos poucos', '{"gatilho":{"tipo":"a_cada_n_servicos","n":4},"premio":{"tipo":"servico_gratis"}}', 'Clube e vales', '[]', '/mais/clube'),
 (19, 'Estudante', 'Desconto de segunda a quinta para quem está marcado como estudante', '{"gatilho":{"tipo":"dia_semana","dias":[1,2,3,4]},"condicoes":{"marcador":"Estudante"},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Grupos', '[]', null),
 (20, 'Convênio com empresa', 'Funcionário da empresa parceira paga menos', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"condicoes":{"marcador":"Convênio"},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Grupos', '[]', null),
 (56, 'Melhor idade', 'Desconto para quem está marcado como 60+', '{"gatilho":{"tipo":"dia_semana","dias":[1,2,3,4]},"condicoes":{"marcador":"60+"},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', 'Grupos', '[]', null),
 (57, 'Quem cuida da gente', 'Policial, bombeiro, professor ou saúde com desconto', '{"gatilho":{"tipo":"servicos_juntos","quantidade":1},"condicoes":{"marcador":"Parceiro"},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Grupos', '[]', null),
 (27, 'Desconto no Pix', 'Pagou no Pix, paga menos', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"condicoes":{"formas_pagamento":["pix"]},"premio":{"tipo":"desconto_pct","pct":5,"quando":"na_hora"}}', 'Pagamento', '[]', null),
 (58, 'Sem maquininha', 'Desconto em dinheiro ou Pix, que não pagam taxa', '{"gatilho":{"tipo":"a_cada_n_servicos","n":1},"condicoes":{"formas_pagamento":["dinheiro","pix"]},"premio":{"tipo":"desconto_valor","valor":5,"alvo":"comanda","quando":"na_hora"}}', 'Pagamento', '[]', null),
 (5, 'Aniversariante do mês', 'Desconto no mês do aniversário', '{"gatilho":{"tipo":"aniversario","periodo":"mes"},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"},"limite":{"por_cliente":1}}', 'Datas', '[]', null),
 (59, 'Corte grátis no aniversário', 'No dia do aniversário, um serviço por conta da casa', '{"gatilho":{"tipo":"aniversario","periodo":"dia"},"premio":{"tipo":"servico_gratis"},"limite":{"por_cliente":1}}', 'Datas', '[]', null),
 (60, 'Bebida na semana do aniversário', 'Aniversariante da semana ganha a bebida', '{"gatilho":{"tipo":"aniversario","periodo":"semana"},"premio":{"tipo":"brinde","categoria":"bebida","qtd":1}}', 'Datas', '[]', null),
 (61, 'Aniversário da barbearia', 'Uma semana de desconto para comemorar a casa', '{"gatilho":{"tipo":"data_especial","de":"03-01","ate":"03-07"},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', 'Datas', '["gatilho.de"]', null),
 (62, 'Volta às aulas', 'Desconto antes de as aulas começarem', '{"gatilho":{"tipo":"data_especial","de":"01-20","ate":"02-10"},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Datas', '[]', null),
 (63, 'Dia dos Namorados', 'Visual em dia para o 12 de junho', '{"gatilho":{"tipo":"data_especial","de":"06-05","ate":"06-12"},"premio":{"tipo":"desconto_pct","pct":10,"alvo":"servico"}}', 'Datas', '[]', null),
 (64, 'Dia do Homem', 'Semana do 15 de julho', '{"gatilho":{"tipo":"data_especial","de":"07-10","ate":"07-16"},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', 'Datas', '[]', null),
 (21, 'Dia dos Pais', 'Primeira quinzena de agosto', '{"gatilho":{"tipo":"data_especial","de":"08-01","ate":"08-15"},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', 'Datas', '[]', null),
 (65, 'Semana do Cliente', 'De 10 a 20 de setembro', '{"gatilho":{"tipo":"data_especial","de":"09-10","ate":"09-20"},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', 'Datas', '[]', null),
 (66, 'Dia das Crianças', 'Primeiros 12 dias de outubro', '{"gatilho":{"tipo":"data_especial","de":"10-01","ate":"10-12"},"premio":{"tipo":"desconto_pct","pct":15,"alvo":"servico"}}', 'Datas', '[]', null),
 (22, 'Black Friday', 'Últimos dias de novembro', '{"gatilho":{"tipo":"data_especial","de":"11-20","ate":"11-30"},"premio":{"tipo":"desconto_pct","pct":20,"alvo":"servico"}}', 'Datas', '[]', null),
 (23, 'Natal e fim de ano', 'Bebida por conta da casa em dezembro', '{"gatilho":{"tipo":"data_especial","de":"12-15","ate":"12-31"},"premio":{"tipo":"brinde","categoria":"bebida","qtd":1}}', 'Datas', '[]', null)
) m(numero, nome, descricao, regra, categoria, pede, destino)
on conflict (numero) do update set nome = excluded.nome, descricao = excluded.descricao, regra = excluded.regra, categoria = excluded.categoria,
  pede = excluded.pede, destino = excluded.destino, disponivel = excluded.disponivel, motivo_indisponivel = excluded.motivo_indisponivel;

-- a Fran que monta promoção conhece as peças novas
update public.ia_prompts set texto = replace(replace(replace(replace(texto,
  '- servicos_juntos: servicos (2 ou mais ids) ou quantidade (a partir de 2)', '- servicos_juntos: servicos (2 ou mais ids) ou quantidade (a partir de 1; 1 = em qualquer atendimento); mesmo_servico verdadeiro quando for o mesmo serviço repetido (pai e filho, amigos)
- assinante_clube: quem tem assinatura do clube em dia
- compra_vale: valor (mínimo do vale-presente); só combina com o prêmio bonus_vale'),
  'tipo_cliente (novo, recorrente).', 'tipo_cliente (novo, recorrente, assinante), marcador (texto: grupo anotado na ficha do cliente, como Estudante), origem (lista: link, ia, painel, totem, tapa_furo), antecedencia_dias (marcou com tantos dias antes), no_horario (verdadeiro: chegou na hora), proximo_marcado (verdadeiro: já deixou o próximo horário marcado).'),
  '- desconto_pct: pct (até 100), alvo (comanda, servico, produto)', '- desconto_pct: pct (até 100), alvo (comanda, servico, produto, mais_barato = só o serviço mais barato)
- preco_fixo: valor, servico_id (opcional). O serviço, ou o conjunto de servicos_juntos, sai por esse preço
- bonus_vale: valor ou pct, só com compra_vale'),
  'Ainda não existem: pontos, assinante do clube, e qualquer peça fora desta lista.', 'Pontos: use valor_gasto com o valor igual à quantidade de pontos (1 real = 1 ponto) e diga isso no resumo. Não existe peça fora desta lista.')
where chave = 'promo_ia' and barbearia_id is null;
