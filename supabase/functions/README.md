# Edge Functions da Fran IA

| Função | Para quê | verify_jwt | Como se protege |
| --- | --- | --- | --- |
| `whatsapp-conexao` | tela: criar, qrcode, estado, desconectar | **ligado** | JWT do usuário + papel dono/gerente em `membros` |
| `whatsapp-entrada` | webhook da Evolution | desligado | cabeçalho `x-fran-segredo` (HMAC por instância) |
| `rotina` | cron | desligado | cabeçalho `x-rotina-segredo` |
| `precos-regiao` | tela do Mentor: pesquisar preços da cidade (busca na web da Anthropic; usa `ANTHROPIC_API_KEY`, opcional `IA_MODELO_BUSCA`) | **ligado** | JWT do usuário + papel dono/gerente; 1 coleta por cidade, 3 pesquisas por barbearia em 30 dias |
| `atendente` | reprocessar uma conversa (interno) e simulador da tela (`simulacao`) | desligado | interno: `x-rotina-segredo`; simulador: JWT do usuário + papel dono/gerente |
| `promo-ia` | tela Promoções: "Criar com a Fran" (nunca cria nem ativa) | **ligado** | JWT do usuário + papel dono/gerente |

`_comum/` e `_testes/` não são publicados como função. Cada função inclui os arquivos que importa
(`whatsapp-entrada` usa `../atendente/logica.ts` e `ferramentas.ts`).

## Segredos

| Nome | Obrigatório | O que é |
| --- | --- | --- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` | o Supabase já fornece | |
| `EVOLUTION_URL` | sim | endereço HTTPS da Evolution da Fran |
| `EVOLUTION_CHAVE` | sim | chave de API da Evolution |
| `WHATSAPP_WEBHOOK_SEGREDO` (opcional: vem do Vault, migração 0070) | sim | texto aleatório longo; dele sai o segredo de cada instância. Trocar exige reconfigurar o webhook das instâncias |
| `ROTINA_SEGREDO` (opcional: vem do Vault, migração 0070) | sim | texto aleatório longo, o mesmo guardado no Vault como `rotina_segredo` |
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | ao menos uma | a OpenAI é necessária para transcrever áudio |
| `IA_PRECOS` | não | JSON `{"modelo":{"entrada":0,"saida":0}}` em US$ por milhão de tokens. Os modelos da OpenAI já têm preço oficial no código (30/12/2026); os outros ficam com custo 0 |
| `EVOLUTION_PERMITIR_HTTP` | não | `1` libera Evolution sem HTTPS (só durante a instalação) |

Configuração por barbearia (tabela `config`): `ia_provedor` (`anthropic` ou `openai`),
`ia_modelo_conversa`, `ia_modelo_triagem`, `ia_modelo_voz`, `ia_modelo_imagem`. Só entram os modelos da lista em `_comum/ia.ts`.

## Testes

```sh
cd supabase/tests && npm i && node rodar.mjs
cd ../functions && deno check _comum/*.ts */*.ts && deno test --allow-read _testes/
```

Banco real (PGlite) com as migrações; Evolution e IA simuladas.

## Agendamento (aplicar depois de publicar)

Antes, guardar no Vault (pelo painel, sem escrever em arquivo): `rotina_segredo` e `funcoes_url`
(`https://<projeto>.supabase.co/functions/v1`).

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.chamar_rotina(p_tarefa text)
returns bigint language sql security definer set search_path = public as $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'funcoes_url') || '/rotina',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-rotina-segredo',
      (select decrypted_secret from vault.decrypted_secrets where name = 'rotina_segredo')),
    body := jsonb_build_object('tarefa', p_tarefa),
    timeout_milliseconds := 60000);
$$;
revoke all on function public.chamar_rotina(text) from public, anon, authenticated;

-- horários em UTC
select cron.schedule('fran_enviar_fila',  '* * * * *',    $$select public.chamar_rotina('enviar_fila')$$);
select cron.schedule('fran_tapa_furo',    '* * * * *',    $$select public.chamar_rotina('tapa_furo')$$);
select cron.schedule('fran_indefinidos',  '* * * * *',    $$select public.chamar_rotina('indefinidos')$$);
select cron.schedule('fran_lembretes',    '*/5 * * * *',  $$select public.chamar_rotina('lembretes')$$);
select cron.schedule('fran_pos_corte',    '*/10 * * * *', $$select public.chamar_rotina('pos_corte')$$);
select cron.schedule('fran_retornos',     '*/15 * * * *', $$select public.chamar_rotina('retornos')$$); -- o banco só age das 9h às 11h
select cron.schedule('fran_ciclos',       '0 6 * * *',    $$select public.chamar_rotina('ciclos')$$);   -- 03:00 em Brasília
```

## Como testar no ar

- `whatsapp-conexao`: `POST` com `Authorization: Bearer <JWT>` e `{"acao":"criar","barbearia_id":"..."}`; depois `qrcode`, `estado`, `desconectar` (com `conexao_id`). Sem JWT: 401; recepção: 403; repetir `criar`: mesma conexão.
- `whatsapp-entrada`: sem cabeçalho: 401. Com o número conectado, mandar mensagem, repetir o mesmo evento, mandar em grupo e responder pelo aparelho.
- `rotina`: `POST {"tarefa":"enviar_fila"}` com o segredo; sem ele 401; tarefa inexistente 400.
- `atendente`: `POST {"barbearia_id":"...","conversa_id":"..."}` com o segredo; repetir devolve `repetido`.

A migração 0061 agenda `fran_resumos` (a cada 10 minutos, tarefa `resumos`) quando o `pg_cron` existe: resumo do dia a partir das 20h e do mentor na segunda das 8h ao meio-dia, no fuso da barbearia.

## Publicação

Cada envio para `main` do repositório `fran-ia` publica as migrações novas e as funções pela integração GitHub do Supabase (projeto Fran IA, ligada em 30/12/2026).

Para trocar o repositório no painel, é preciso salvar e confirmar em "Change repository".
