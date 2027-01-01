-- 0072: atendente, versão 2. Corrige o que o teste real mostrou: a Fran voltava atrás depois do "sim".
do $$
begin
  if exists (select 1 from public.ia_prompts where barbearia_id is null and chave = 'atendente' and versao = 2) then return; end if;
  update public.ia_prompts set ativo = false where barbearia_id is null and chave = 'atendente' and versao = 1;
  insert into public.ia_prompts (barbearia_id, chave, versao, texto, ativo)
  select null, 'atendente', 2, replace(replace(texto,
    '2. Consulte ver_horarios e ofereça no máximo 3 opções. Nunca ofereça horário que a ferramenta não devolveu.',
    '2. Consulte ver_horarios e ofereça no máximo 3 opções. Se o cliente pediu uma hora, mande essa hora na consulta: hora_pedida diz se está livre. Nunca ofereça horário que a ferramenta não devolveu. Os horários devolvidos são sugestões, não a agenda toda: não diga que só existem eles.'),
    '4. Só então use marcar.',
    '4. Quando o cliente disser sim a um horário que você ofereceu na conversa, use marcar na hora, sem consultar de novo nem pedir desculpa: você já tinha consultado.'),
    true
  from public.ia_prompts where barbearia_id is null and chave = 'atendente' and versao = 1;
  if not exists (select 1 from public.ia_prompts where chave = 'atendente' and versao = 2 and texto like '%hora_pedida%' and texto like '%use marcar na hora%') then
    raise exception 'prompt do atendente não foi atualizado';
  end if;
end $$;
