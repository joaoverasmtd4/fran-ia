# Padrões da Jesse para reaproveitar na Fran IA

Resumo técnico fiel do código copiado em `/home/claude/ref-jesse/` (somente leitura). Tudo abaixo vem dos arquivos lidos inteiros. Onde o código não traz a informação, está escrito "não encontrado". Caminhos são relativos a `/home/claude/ref-jesse/`. Números de linha referem-se aos arquivos como estão.

Arquivos lidos (13): `evo/index.ts`, `evo/media.ts`, `evo/origem.ts`, `tick/index.ts`, `gcal/gcal_lib.ts`, `gcal/index.ts`, `gcal/slots.ts`, `pay/index.ts`, `senha/index.ts`, `trial/index.ts`, `admin/index.ts`, `hook/index.ts`, `hook/adapt.ts`.

Observação geral: a Jesse chama a Evolution API por `app_config` (`evo_url`, `evo_key`). O envio de mensagens do agente de IA (`seller`), a função `grupos`, a função `jarvis_do_celular`, as rotas `/api/google/*` (Vercel) e o agendador externo do cron **não estão** na cópia: tudo que depende deles aparece como "não encontrado" ou como "chamada externa".

---

## 1. WhatsApp (evo)

### 1a) Rotas da Evolution API

Todas as chamadas usam a URL base de `app_config.evo_url` e o cabeçalho `apikey: <app_config.evo_key>`, com `Content-Type: application/json` (`tick/index.ts` linhas 12 e 15; `pay/index.ts` linha 97).

| Ação | Método e caminho | Corpo principal | Onde está |
|---|---|---|---|
| Criar instância | não encontrado | não encontrado | não encontrado |
| Obter QR code | não encontrado | não encontrado | não encontrado |
| Consultar status | `GET /instance/fetchInstances` (sem corpo) | lê `connectionStatus`, `instance.state` ou `state`; `open` vira `connected`, `connecting` vira `connecting`, o resto vira `disconnected` | `tick/index.ts` 47–61 |
| Desconectar | não encontrado (só marca `instances.status = 'disconnected'` local: `markDown`, `tick/index.ts` 62) | não encontrado | `tick/index.ts` 62 |
| Enviar texto | `POST /message/sendText/{evo_instance}` | `{ number, text, delay }`; `delay` = `rnd(1200, 3500)` em campanha (`tick` 15) e `800` na confirmação de pagamento (`pay` 97) | `tick/index.ts` 15; `pay/index.ts` 97 |
| Enviar áudio | `POST /message/sendWhatsAppAudio/{evo_instance}` | `{ number, audio: <URL assinada> }` | `tick/index.ts` 21 |
| Enviar imagem, vídeo ou documento | `POST /message/sendMedia/{evo_instance}` | `{ number, mediatype: 'image'\|'video'\|'document', media: <URL assinada>, fileName }` | `tick/index.ts` 22 |
| Baixar mídia recebida | `POST /chat/getBase64FromMediaMessage/{evo_instance}` | `{ message: { key }, convertToMp4: false }`; devolve `base64` e `mimetype` | `evo/media.ts` 6–9 |
| "Digitando" / presença | não encontrado (não há `sendPresence` nem `composing`; só o campo `delay` acima) | — | — |
| Configurar webhook | `POST /webhook/set/{evo_instance}` | `{ webhook: { enabled: true, url: <SUPABASE_URL>/functions/v1/evo?s=<evo_hook_secret>, byEvents: false, base64: false, events: ['MESSAGES_UPSERT'] } }` | `tick/index.ts` 195–204 |

Detalhes:
- As URLs de mídia são assinadas do Supabase Storage com validade de 3600 s (`tick/index.ts` 19).
- A função `hooks()` (`tick/index.ts` 195–204) roda a cada execução do tick: pega até 20 instâncias `connected` com `hook_ok = false`, chama `webhook/set` e marca `hook_ok = true` se a resposta for `ok`. Se falhar, só faz `console.log`.
- O `id` devolvido pelo `sendText` (`j.key.id`) é gravado em `messages.evo_message_id` (tick 107 e 189; pay 123).

### 1b) Validação aviso de mensagem recebida (webhook)

- Entrada: `POST` da Evolution para `…/functions/v1/evo?s=<segredo>` (`evo/index.ts` 26–28).
- Validação: o parâmetro `s` da URL deve ser igual a `app_config.evo_hook_secret`. Se diferente, responde `403 forbidden`. **Não há assinatura HMAC nem cabeçalho.**
- Evento: `event` vem em minúsculas com `_` trocado por `.` (linha 30). Só `messages.upsert` é processado (linha 42). Os demais viram `ok` sem gravar.
- Campos lidos:
  - `b.instance` → busca em `instances.evo_instance` (linha 51). Instância desconhecida = `ok` sem ação.
  - `d.key.remoteJid` (linha 45). Se terminar em `@lid`, usa `d.key.senderPn`, `d.key.remoteJidAlt` ou `d.key.participantPn` (linha 46).
  - Só segue se o JID terminar em `@s.whatsapp.net` (linha 47). Grupo (`@g.us`) é tratado à parte (ver 1c).
  - `d.key.fromMe` (linhas 53, 108, 113).
  - `d.key.id` (id da mensagem), `d.pushName` (nome), `d.messageTimestamp` (em `origem.ts`).
  - Texto: `textOf()` (linhas 14–16) lê, nesta ordem: `conversation`, `extendedTextMessage.text`, `buttonsResponseMessage.selectedDisplayText`, `listResponseMessage.title`, `templateButtonReplyMessage.selectedDisplayText`, `imageMessage.caption`, `videoMessage.caption`, `ephemeralMessage.message.extendedTextMessage.text`.
  - Tipo de mídia (linha 50): `imageMessage` → "imagem"; `stickerMessage` → "figurinha"; `audioMessage` → "áudio"; `videoMessage` → "vídeo"; `documentMessage` ou `documentWithCaptionMessage` → "documento".
- Telefone: `digits` = JID sem o `@` e sem não-dígitos (linha 48). Variantes com e sem o 9 de celular são comparadas (`variants()`, linhas 8–13).

### 1c) Grupos

- Se o JID do evento é `@g.us` e o evento é `messages.upsert` ou `group.participants.update` (linhas 33–35), a função procura `wa_groups` com `jid` igual, `is_admin = true` e a instância certa (`instances.evo_instance`). Se achar, repassa o corpo inteiro por `POST` para `<SUPABASE_URL>/functions/v1/grupos?hook=1&s=<evo_hook_secret>` (linha 38). Se não achar, responde `ok` e ignora.
- Conversas individuais não são afetadas (comentário das linhas 31–32).
- A função `grupos` não está na cópia: a lógica de grupo dentro dela, não encontrado.

### 1d) Detecção de resposta humana pelo celular (`fromMe`)

- Mensagem enviada pelo próprio número (`fromMe` e não é o número do agente) cai no bloco das linhas 113–153.
- Antes de gravar, espera `6000 ms` se o id começa com `3EB0`, senão `2500 ms` (linha 118).
- Ignora se o id já existe em `messages.evo_message_id` ou em `bot_msgs.id`, ou se há uma saída do sistema nos últimos 90 s sem id (linhas 121–126).
- Se for áudio e houver chave OpenAI, transcreve (linhas 127–137).
- Grava uma linha `direction = 'out'` em `messages` (linha 140). Se não houve saída recente do sistema nos últimos 25 s (linha 139) e o remetente não é dono do agente, faz `contacts.ai_paused_until = agora + human_pause_min` (padrão 120 min; mínimo 1; linhas 142–150).
- Ou seja: a IA fica pausada **só naquele contato**, não na instância.

### 1e) Espera para juntar mensagens seguidas (debounce)

- Não há debounce por tempo de espera no `evo`. O mecanismo é a tabela `ai_tasks`: ao chegar mensagem do cliente com oportunidade aberta (linhas 196–211):
  - tarefas `pending` de outros tipos que não `reply` são canceladas (`result = 'cliente respondeu'`, linha 204);
  - se já existe tarefa `reply` pendente, o `due_at` dela vai para `agora + 20 s` (linha 206–208);
  - se não existe, cria uma tarefa `reply` com `due_at = agora + 20 s` (linha 209).
- Quem executa essas tarefas não está na cópia (é a função do agente).
- Cliente que pede para parar (regex `STOP`, linha 198, ou palavras soltas "sair", "pare", "stop" etc., linha 199) vira `opt_out = true`, a oportunidade vai para `nao_contatar` e as tarefas pendentes são canceladas (linha 200–201).

### 1f) Áudio e imagem recebidos viram texto (`evo/media.ts`)

- Nada é armazenado: a mídia é baixada, processada em memória e descartada (comentário, linha 1).
- Download: `getMedia()` (linhas 5–14), via `getBase64FromMediaMessage`.
- Áudio (`transcribeAudio`, linhas 16–28):
  - limite de 20 MB (`MAX_AUDIO`, linha 2; comentário cita o limite da OpenAI de 25 MB);
  - modelo `gpt-4o-mini-transcribe`, idioma `pt` (linhas 22–23);
  - chamada para `https://api.openai.com/v1/audio/transcriptions`;
  - usa só a chave OpenAI (`ws_secrets.openai_key`); sem chave, não transcreve (`evo/index.ts` 170).
- Imagem (`describeImage`, linhas 32–57):
  - limite de 7 MB em base64 (`MAX_IMG_B64`, linha 3);
  - MIME aceito: jpeg, png, gif, webp; senão assume `image/jpeg` (linha 35);
  - usa Claude (`claude-haiku-5-5`, `max_tokens` 400) se houver chave Anthropic e (não houver chave OpenAI ou `ai_pref = 'anthropic'`) (linha 36, 42);
  - senão usa OpenAI `gpt-4o-mini`, `max_tokens` 400 (linha 49–52).
  - Prompt (linha 30): descrever em até 5 frases curtas, transcrever textos legíveis, não inventar.
- Imagem do **dono** (`readOwnerImage`, linhas 70–103): Claude `claude-sonnet-5-5` com `max_tokens` 900 (linha 80); senão OpenAI tenta `gpt-6.2-sol` com `max_completion_tokens` 3000 e depois cai para `gpt-4o-mini` (linha 88). Saída limitada a 2000 caracteres e sem telefones em lista (`semLista`, linhas 63–68).
- Erro em mídia: só `console.log`; a mensagem é gravada mesmo assim, com o rótulo `[áudio]` ou `[imagem]` (`evo/index.ts` 177; 179).

### 1g) Presença "ausente/offline"

- não encontrado. Nenhuma chamada de presença (`unavailable`, `available`, `composing`, `paused`) existe nos arquivos.

### 1h) Origem do anúncio (`evo/origem.ts`)

- Lê `externalAdReply` do `contextInfo` (mensagem em `d.message`, até 3 níveis). Ignora anúncio encaminhado (`isForwarded` ou `forwardingScore > 0`).
- Só aceita `sourceType = 'ad'` e `sourceId` com 8–25 dígitos (linhas 28–33).
- Grava via RPC `rast_do_whatsapp`, com timeout de 4 s; erro só vai para o log (linhas 39–50).

---

## 2. Rotina (tick)

**Chamada:** `POST`/`GET` sem corpo exigido; a autenticação é o cabeçalho `x-cron` igual a `app_config.cron_secret` (`tick/index.ts` 206–208). Quem dispara a rotina (agendador externo) **não encontrado** na cópia.

**Ordem em cada execução** (linhas 206–214):
1. `syncStates` (consulta de status das instâncias), `hooks` (registra webhook) e `campaigns`. As duas últimas não estão em `try/catch`.
2. `purgeDoneMedia` (em `try`).
3. `scheduled` (em `try`).
4. `timeouts` e `journeys` (sem `try`).

**Campanhas (`campaigns`, linhas 88–111):**
- Muda `scheduled` para `running` quando `scheduled_at` chega.
- Só roda se `inWindow(window_start, window_end)` (linha 92). `inWindow` usa `agora − 3 h` em texto `HH:MM`, sem fuso de verdade (linhas 5–8).
- Instâncias disponíveis (`ready`, linha 34): `status = 'connected'`, `next_send_at <= agora`, e `sent_today < daily_limit` (ou dia novo).
- Fila: contatos com a tag da campanha, até 5000 por execução (linha 98), sem `ig:` e sem os que já têm mensagem daquela campanha (linhas 96–99). Fila vazia = campanha `done`.
- Cada instância disponível pega **um** contato por execução. Texto sorteado de `cp.messages` e `{nome}`/`{telefone}` preenchidos (linhas 103–104). Mídia de `cp.media_ids`.
- Depois do envio, `bump()` (linha 108) põe `next_send_at = agora + rnd(pause_min || 200, pause_max || 600)` segundos, e soma `sent_today` (linhas 29–33).
- Se o erro for de conexão (regex `CONN_ERR`, linha 46), marca a instância como `disconnected` e devolve o contato ao início da fila (linha 106).
- Outro erro: grava `messages.status = 'failed'`; não há nova tentativa.

**Jornadas (`journeys`, linhas 128–173):**
- Lê até 200 `journey_runs` com `status = 'running'` e `next_at` vencido.
- Nós: `start`, `timer` (com `delay` e `unit`; `pausa` soma aleatório entre `pmin` e `pmax`, padrão 200–600), `reply` (espera resposta; `timeout` e `tval`/`tunit`, padrão 24 horas) e `whatsapp`.
- Nó `whatsapp`: só dentro de `inWindow()` (08:00–21:00 fixo, linha 157). Escolhe instância conectada e `ready`; prefere a última usada (`last_instance_id`). Envia. Depois `bump(inst, 20, 60)`, ou seja, 20–60 s de intervalo por instância (linha 168).
- Se o envio falhar com erro de conexão, a execução continua no mesmo nó e tenta de novo na próxima rodada (linha 165). Outro erro: `journey_runs.status = 'failed'` (linha 169).

**Agendadas (`scheduled`, linhas 175–193):** até 50 por execução, `status = 'pendente'` e `send_at` vencido. Se `cancel_if_reply`, cancela quando o contato respondeu depois da criação (linhas 179–182). Escolhe instância conectada do workspace (preferência pela instância indicada e, depois, a última usada). **Não chama `bump`**, então não tem intervalo. Erro de conexão: marca desconectada e segue. Sucesso: `contacts.conv_status = 'aguardando_lead'`.

**Limpeza de mídia (`purgeDoneMedia`, linhas 64–86):** para campanhas `done` com `media_ids`, apaga do Storage e da tabela `media` só o que não é usado por outra campanha ainda não concluída nem por nó de jornada.

**Tentativas:** não há contador de tentativas. Só existe o reenvio do contato para o início da fila (campanha) ou a repetição no mesmo nó (jornada).

**Evitar execução dupla:** **não encontrado.** Não há lock, `advisory lock`, nem atualização condicional para "reivindicar" o item antes de enviar. A lista de quem já recebeu é calculada no início de cada campanha (linhas 96–97). Duas execuções ao mesmo tempo podem enviar a mesma mensagem.

**Limites de horário:** `inWindow()` usa horário fixo de UTC−3 (linha 6); `ready()` zera o contador diário pela data UTC (`toISOString().slice(0,10)`, linha 30).

---

## 3. Google Agenda (gcal)

### 3a) Fluxo OAuth

- Escopos pedidos ao Google: **não encontrado** (a tela de conexão fica na Vercel, `/api/google/connect`, fora da cópia).
- Verificação no backend: o campo `scope` devolvido precisa conter `calendar.events` (`gcal/index.ts` 44), senão erro "permissão de agenda não concedida".
- Endereço de retorno: **não encontrado** no código. O comentário cita `/api/google/callback` na Vercel (linha 36); o `store` é chamado por ela.
- Início (`action: 'state'`, linhas 55–61): gera `nonce` de 32 bytes em hex (64 caracteres), grava em `oauth_states` com `nonce`, `workspace_id` e `user_id`, e devolve `url = /api/google/connect?s=<nonce>`. Limpa estados com `expires_at` vencido antes.
- `expires_at` do estado não é preenchido pelo código: o valor vem de padrão do banco (**não encontrado** no código).
- Retorno (`action: 'store'`, linhas 37–51): aceita o `nonce` só se bater com `^[a-f0-9]{64}$`, existir e não tiver expirado. Apaga o estado (uso único). Exige `refresh_token` e `access_token`. Faz `upsert` em `calendar_connections` (chave `workspace_id`) com `calendar_id = 'primary'`, `status = 'active'`, `scopes`, `connected_by`. Depois `completarConta()` preenche `google_email` (id da agenda principal) e `calendar_name`.
- Esta rota não exige login: a proteção é só o nonce.
- Desconectar (`disconnect`, linhas 80–84): revoga o refresh token em `oauth2.googleapis.com/revoke` (erro ignorado) e apaga a linha.

### 3b) Cifra dos tokens

- Algoritmo: **AES-GCM**, IV aleatório de 12 bytes por valor (`gcal_lib.ts` 21–24).
- Formato gravado: `base64(iv) + "." + base64(ciphertext)` (linha 24). Decifra o mesmo formato (linhas 26–29).
- Chave: `app_config.gcal_enc_key` (base64, carregada do **banco**, não de variável de ambiente), importada como `raw` (linhas 10–18). Fica em cache na memória do processo.
- O código não confere o tamanho da chave.
- O refresh token cifrado vai em `calendar_connections.refresh_token_enc`.
- **O access token é gravado em texto puro** em `calendar_connections.access_token` (`gcal/index.ts` 45; `gcal_lib.ts` 46).

### 3c) Renovação do token

- `accessToken(conn)` (linhas 35–49): se o token guardado vale mais de 90 s, usa; senão decifra o refresh token e faz `POST` para `<gcal_base>/api/google/refresh` com `{ op: 'refresh', refresh_token }`. `gcal_base` vem de `app_config`, padrão `https://ajesse.com.br` (linha 32), sem checagem de HTTPS.
- Sucesso: grava novo `access_token`, `token_expiry = agora + expires_in` (padrão 3600 s) e `status = 'active'`, limpando `last_error`.
- Revogado (`j.revoked`): `status = 'revoked'` e mensagem "Acesso revogado no Google. Reconecte." Outro erro: grava `last_error`.
- `gfetch()` (linhas 50–56): se a resposta for 401, zera `access_token` e `token_expiry`, mas **não repete** a chamada.

### 3d) Criar, atualizar e apagar evento

Todas com `sendUpdates=all` (convite para os participantes). Base `https://www.googleapis.com/calendar/v3`.

- **Criar** (`agendar`, `gcal_lib.ts` 136–161): `POST /calendars/{calendar_id}/events?sendUpdates=all&conferenceDataVersion=1`. Campos: `summary` (título com `{nome}`, até 200 caracteres), `description`, `start`/`end` (`dateTime` em ISO UTC com `timeZone`), `reminders.useDefault`, `attendees` (só se houver e-mail válido) e `conferenceData.createRequest` (`hangoutsMeet`) se `create_meet`. Se o Meet falhar, tenta de novo sem ele e avisa. Grava `appointments` com `google_event_id`, `calendar_id`, `start_at`, `end_at`, `status = 'agendado'`, `meet_link`, `html_link`. Antes, confere se o horário ainda está livre e se o contato não tem reunião futura. Adiciona a etiqueta "Reunião agendada".
- **Remarcar** (`remarcar`, linhas 162–175): `PATCH /calendars/{cal}/events/{id}?sendUpdates=all` com novo `start`/`end`. Atualiza `appointments` com `status = 'remarcado'`.
- **Cancelar** (`cancelar`, linhas 176–185): `DELETE` no mesmo caminho. Aceita 404 e 410 como sucesso. Marca `appointments.status = 'cancelado'` e tira a etiqueta se não houver outra reunião ativa.
- Modo simulação (`dry`): não chama o Google e não grava nada.
- Ocupação: `busyList()` faz `POST /freeBusy` com janela de `agora − 1 h` até `agora + (max_days_ahead + 2) dias` (linhas 74–83). Erro se o calendário vier com `errors`.

### 3e) `slots.ts` (lógica pura, sem dependências)

Funções exportadas (todas): `type Rules`, `type Busy`, `localParts`, `zonedToMs`, `hmToMin`, `ymd`, `DIAS`, `fmtLocal`, `validateRules`, `computeSlots`, `pickOptions`. `gcal_lib.ts` usa `computeSlots`, `pickOptions`, `fmtLocal`, `zonedToMs`, `validateRules`. O `index.ts` reexporta `computeSlots`, `pickOptions`, `fmtLocal` e `validateRules`.

Tipo `Rules` (linha 2):
- `days`: lista de 0 a 6 (0 = domingo);
- `start_time` e `end_time`: "HH:MM";
- `duration_min`, `buffer_min`, `min_notice_hours`, `max_days_ahead`;
- `timezone`: fuso IANA.

Tipo `Busy`: `{ start: string; end: string }` (ISO).

Regras:
- `validateRules` (linhas 34–41): erro se `days` vazio ou fora de 0–6; se `end_time` não for maior que `start_time`; se a janela for menor que `duration_min`; se o fuso for inválido.
- `computeSlots` (linhas 43–76):
  - passo da grade: 30 min se `duration_min` for múltiplo de 30; senão 15 min;
  - inicio não antes de `agora + min_notice_hours` e não depois de `agora + max_days_ahead`;
  - percorre os dias locais de hoje até `max_days_ahead + 1`, só nos dias da semana de `days`;
  - filtro `onlyDate` (data exata, `AAAA-MM-DD`);
  - `period`: `manha` = hora menor que 12; `tarde` = de 12 até antes de 18; `noite` = 18 em diante;
  - conflito com ocupado considera o `buffer_min` dos dois lados: conflita se `s < fim_ocupado + buffer` e `s + duração + buffer > início_ocupado`.
- `pickOptions` (linhas 78–96): agrupa por dia; em cada dia pega o horário mais perto das 10:00, depois o mais perto das 15:00 com pelo menos 2 h de diferença. Só usa o segundo horário se for o único dia ou se faltar opção. Devolve até `n` (padrão 3), em ordem crescente.
- `fmtLocal`: texto "dia da semana, DD/MM às HH:MM" em português.
- `zonedToMs`: converte data e hora "de parede" para epoch ms no fuso, corrigindo o deslocamento duas vezes (linhas 20–25).

### 3f) Ações da função `gcal` (`index.ts`)

- Sem login: `store` (vem da Vercel, protegido pelo nonce).
- Com login (Bearer do Supabase Auth e vínculo com o workspace, linhas 6–15): `state`, `status`, `calendars` (lista agendas com permissão de escrita), `select_calendar`, `disconnect`, `preview` (2 a 3 horários livres de um agente).
- Sem login, só responde `OPTIONS` e `POST`.

---

## 4. Pagamento (pay)

- **Conexão do assinante:** token colado no painel (não há OAuth). `action: 'save'` (linhas 219–226): o token precisa casar com `^(APP_USR|TEST)-[A-Za-z0-9_-]{20,}$` (linha 221); o código chama `GET /users/me` para validar (linha 222). Se for o primeiro cadastro e o modo não vier, usa `test` se o token começar com `TEST-`, senão `prod`.
- Guardado: `pay_connections.token_enc` (AES-GCM, mesmo formato do gcal, chave em `app_config.pay_enc_key`, linhas 21–31). `token_hint` (últimos 4 caracteres) e `account_label` (apelido ou e-mail) ficam em claro. O painel nunca recebe o token (`pub()`, linhas 205–208).
- Base: `https://api.mercadopago.com`, com `Authorization: Bearer <token>` (linha 36–39).

**Pix** (`providerCreate`, linhas 56–63): `POST /v1/orders` com:
- `type: 'online'`, `total_amount`, `external_reference` = id da cobrança, `processing_mode: 'automatic'`, `description` (até 120 caracteres);
- `transactions.payments[0]`: `payment_method: { id: 'pix', type: 'bank_transfer' }` e `expiration_time` no formato ISO 8601 de duração (`P…T…`, de 30 min a 30 dias; padrão 1440 min);
- `payer`: e-mail e primeiro nome;
- cabeçalho `X-Idempotency-Key` = id da cobrança.
- Devolve `payment_method.qr_code` (código copia e cola) e `ticket_url`.

**Link** (linhas 65–71): `POST /checkout/preferences` com `items` (título, quantidade 1, preço, `BRL`), `external_reference`, `notification_url` = URL do aviso com a chave do workspace, `expires: true`, `expiration_date_to` = agora + 3 dias. Usa `sandbox_init_point` se o ambiente for `test`, senão `init_point`.

**Regras de cobrança** (`createCharge`, linhas 152–192):
- Só cobra na conversa (`source = 'agent'`) se `enabled` e ambiente `prod` e não for simulado (linha 155).
- Método `pix` ou `link`; valor mínimo R$ 1,00; máximo `max_amount` (padrão 5000) (linhas 156–160).
- Se houver oportunidade: reaproveita cobrança `pending` com mesmo método e valor e mais de 15 min de validade (linha 169); máximo de 5 cobranças por lead em 24 h (linha 172).
- E-mail do cliente: usa o do contato; se não houver, `lead-<12 caracteres>@cliente.ajesse.com.br` (linha 176).
- Depois de criar, a oportunidade vai para `aguardando_pagamento` (linha 190).

**Aviso do Mercado Pago** (`hook`, linhas 265–284):
- A URL é `…/functions/v1/pay?hook=<hook_key>`. A chave tem que ser 32 caracteres hexadecimais e existir em `pay_connections` com token (linhas 267–269).
- Tipo e id vêm da query (`type`/`topic` e `data.id`/`id`) ou do corpo; o id é limpo para `[A-Za-z0-9_-]` (linhas 271–273).
- Não confia no corpo: consulta `/v1/orders/{id}` ou `/v1/payments/{id}` e usa o `external_reference` (linhas 276–278).
- O `external_reference` precisa ser um UUID (linha 279) e a cobrança precisa ser do mesmo workspace e estar `pending` (linhas 280–281).
- Validação por assinatura (`x-signature`): **não encontrado**.

**Evitar pagamento processado duas vezes:**
- `markPaid` faz `UPDATE … WHERE status = 'pending'` e só age se houver linha alterada (linhas 102–103). Chamadas repetidas viram `already`.
- Ao confirmar, cancela as outras cobranças pendentes do mesmo lead (linha 111) e move a oportunidade para `recuperada` só se ainda não estiver nesse estágio (linha 107).
- Aviso ao cliente só em produção e só pelo WhatsApp conectado (linhas 114–126), com `confirm_msg` (padrão: "Pagamento de {valor} confirmado!…").

**Consulta periódica (`poll`, linhas 252–263):** até 60 cobranças pendentes por execução. Intervalo: 50 s na primeira meia hora, 5 min até 6 h, 20 min depois (linha 257). Cobrança vira `expired` quando o provedor diz expirada ou depois de `expires_at + 1 h` (linha 139).

**Modo de teste:** cobrança simulada só em workspaces listados em `app_config.pay_mock_ws`; nunca cobra (linhas 34–35, 48–51).

---

## 5. Senha (senha)

- Entrada: `POST { email }`, público. Campo-isca `website`: se vier preenchido, responde ok sem fazer nada (linha 69).
- Validação: e-mail com até 200 caracteres e formato simples (linha 71).
- IP: primeiro valor de `x-forwarded-for`, ou `sem_ip` se faltar (linha 72).
- Limites (linhas 73–81), contados na tabela `senha_pedidos`:
  - por e-mail: 1 pedido por minuto e 3 por hora;
  - por IP: 10 por hora.
  - Quando passa do limite: `429` com "Muitos pedidos".
- Pedido gravado (linha 82). A resposta é igual para conta existente ou não (`MSG`, linha 9).
- O envio roda depois da resposta com `EdgeRuntime.waitUntil` (linha 86).
- Envio (`enviar`, linhas 40–63):
  - se existe usuário (`rpc jesse_user_by_email`);
  - se não há `RESEND_API_KEY`, status `sem_provedor`;
  - gera o link com `auth.admin.generateLink({ type: 'recovery' })` e usa o `hashed_token`;
  - link: `https://app.ajesse.com.br/nova-senha/?t=<token>` (linha 52);
  - remetente: `app_config.jesse_email_from` ou `Jesse <acesso@ajesse.com.br>` (linhas 53–54);
  - `POST https://api.resend.com/emails` com `Authorization: Bearer <RESEND_API_KEY>`, assunto "Crie uma nova senha da Jesse", HTML e texto;
  - atualiza o status do pedido e apaga pedidos com mais de 30 dias.
- Erros: `falhou` com a mensagem gravada.

---

## 6. Teste grátis e admin (trial, admin)

### Teste grátis (`trial`)

- Entrada: `POST { name, email, password, website }`. Campo-isca `website` (linha 9).
- Validação: e-mail com regex simples; senha com pelo menos 6 caracteres (linhas 13–14).
- Cria o usuário com `auth.admin.createUser` e `email_confirm: true` (linha 15); `user_metadata.company` = nome ou parte do e-mail.
- E-mail já cadastrado: `409` com `code: 'EXISTS'` (linhas 17–18).
- Conta (workspace): é criada pelo gatilho `handle_new_user` do banco (comentário em `admin/index.ts` 57–58; a criação em si não está na cópia). A função procura o workspace do membro (linha 21) e grava `plan_status = 'trial'`, `acesso_cortesia = false`, `trial_started_at = agora`, `trial_ends_at = agora + 3 dias` (linhas 23–25).
- Devolve `trial_ends_at`.
- Limite de criação, CAPTCHA ou IP: **não encontrado** (só o campo-isca).

### Admin (`admin`)

- Reconhecimento: o JWT (`Authorization: Bearer`) é validado com `auth.getUser`; o e-mail do usuário precisa ser igual à constante `ADMIN` (linhas 2, 24–26). Não há tabela de papéis.
- Ações (`action`):
  - `list`: todos os workspaces, com dono (e-mail e telefone via `auth.admin.listUsers`, até 10 páginas de 1000), `estado` (cortesia, teste, teste vencido, sem plano, assinante), `dias_restantes`;
  - `create`: cria usuário com nome, telefone, senha e plano; reaproveita o workspace criado pelo gatilho (linhas 59–64) ou cria um novo com dono (linhas 65–69);
  - `edit`: nome, `access_until` (data), `trial_ends_at` (se for teste), bloqueio ou desbloqueio, nome e telefone no usuário;
  - `set_plan` (planos `cortesia`, `teste`, `assinante`, `sem`), `cortesia` (liga e desliga), `extend_trial` (1 a 365 dias a partir do maior entre agora e o fim atual), `block`, `unblock`, `set_due`;
  - `reset_password`: `resetPasswordForEmail` com cliente anon, redirecionando para `https://app.ajesse.com.br/` (linhas 112–115);
  - `delete`: apaga o workspace e o usuário, se não tiver outra conta e não for o admin (linhas 116–124).
- Datas: `dateEnd()` fixa o fuso em `-03:00` (linha 7).
- O campo `ticto_subscription_id` aparece em `workspaces` e serve para classificar o estado (linhas 31, 42).

---

## 7. Avisos de plataformas (hook)

### Só o que é Ticto

- O código **não tem** tratamento específico para Ticto. A palavra aparece só em dois lugares: no nome do campo `ticto_subscription_id` (`admin/index.ts` 31 e 42) e no comentário de `adapt.ts` linha 3: "Ticto, Cakto, Hotmart (resto) e 'Outro' saem iguais à v9", ou seja, passam pelo caminho genérico.
- Formato lido: JSON ou formulário (`hook/index.ts` 94). O formato real do aviso da Ticto **não está descrito** no código.
- Como identifica o evento: `extract()` (`index.ts` 61–75) pega o primeiro campo existente entre `event`, `webhook_event_type`, `type`, `event_type`, `data.status`, `status`, `order_status`, `sale_status`, `trans_status`, `currentStatus`. Depois `normEvent()` (linhas 26–52) converte por palavra-chave (ex.: "paid/approved" vira `compra_aprovada`; "refund" vira `reembolso`; "chargeback" vira `chargeback`; "trial" vira `periodo_teste`). Se o texto tiver "waiting/pending/gerado" e o método for Pix, vira `pix_gerado`. Se não casar, usa o próprio texto normalizado.
- Status: o mesmo campo lido acima; não há tabela de status própria.
- Telefone: `data.customer.phone`, `customer.phone` e outros caminhos (linha 69), normalizado com DDI 55 e 9 no celular (`phoneOf`, linhas 17–25).
- Valor: `Commissions.charge_amount`, `order.paid_amount` ou `data.amount_cents` (em centavos, divididos por 100); senão `data.purchase.price.value`, `amount`, `total` etc. (linhas 53–60).

### Resto (uma linha por plataforma)

- Eduzz (novo e antigo), Greenn, Perfect Pay e Braip têm leitura própria em `adapt.ts`; Kiwify só trata a recusa (`order_rejected`, linha 19); Hotmart trata o Pix pelo tipo em `data.purchase.payment.type` (linha 22).
- Recebimento: `?i=<token da integração>` (`integrations.token`, precisa estar ativo) ou `?t=<webhook_token do workspace>` (legado, linha 86–89). Sem nenhum dos dois, `400`.

---

## 8. Variáveis e tabelas

### Variáveis de ambiente (`Deno.env.get`)

- `SUPABASE_URL` (15 usos em todas as funções);
- `SUPABASE_SERVICE_ROLE_KEY` (9 usos: evo, tick, gcal, pay, senha, trial, admin, hook);
- `SUPABASE_ANON_KEY` (só `admin`, linha 112);
- `RESEND_API_KEY` (só `senha`, linha 45).

### Configuração no banco (`app_config`, lida pelo código)

`evo_url`, `evo_key`, `evo_hook_secret`, `cron_secret`, `human_pause_min`, `gcal_enc_key`, `gcal_base`, `pay_enc_key`, `pay_mock_ws`, `jesse_email_from`.

Segredo no banco: `ws_secrets` guarda `openai_key`, `anthropic_key` e `ai_pref` por workspace (`evo`).

### Tabelas e RPCs por função

- **evo:** `app_config`, `instances`, `wa_groups`, `bot_msgs`, `ws_secrets`, `ai_agents`, `messages`, `contacts`, `ai_opps`, `ai_tasks`, `journeys`, `journey_runs`, `contact_tags`. RPCs: `funil_entrada`, `jarvis_do_celular`, `rast_do_whatsapp`. Storage: não usa.
- **tick:** `app_config`, `instances`, `campaigns`, `contact_tags`, `contacts`, `messages`, `media`, `journeys`, `journey_runs`, `scheduled_messages`. Storage: bucket `media` (URLs assinadas e remoção).
- **gcal:** `app_config`, `calendar_connections`, `oauth_states`, `agent_scheduling_settings`, `appointments`, `tags`, `contact_tags`, `contacts`, `workspace_members`. Auth: `auth.getUser`.
- **pay:** `app_config`, `pay_connections`, `pay_charges`, `ai_opps`, `ai_agents`, `contacts`, `instances`, `messages`, `workspace_members`, `workspaces`.
- **senha:** `senha_pedidos`, `app_config`. RPC: `jesse_user_by_email`. Auth admin: `generateLink`.
- **trial:** `workspaces`, `workspace_members`. Auth admin: `createUser`.
- **admin:** `workspaces`, `workspace_members`. Auth admin: `listUsers`, `getUserById`, `updateUserById`, `createUser`, `deleteUser`.
- **hook:** `integrations`, `workspaces`, `contacts`, `tags`, `contact_tags`, `ws_pixel`, `ai_opps`, `journeys`, `journey_runs`, `webhook_events`, `app_config` (`evo_hook_secret`).

---

## 9. O que reaproveitar na Fran

1. **Validação do webhook por segredo no caminho** (`evo/index.ts` 26–28): útil, mas trocar por cabeçalho e comparação em tempo constante. Ver 10.
2. **Ignorar grupo sem cadastro e conversa individual separada** (`evo/index.ts` 33–41).
3. **Normalização de telefone com e sem o 9** (`variants()` e `phoneOf()`, `evo/index.ts` 8–13; `hook/index.ts` 17–25). Vale para o formato 55 + DDD + 9 + número pedido nas preferências.
4. **Texto da mensagem a partir de vários tipos** (`textOf()`, `evo/index.ts` 14–16).
5. **Detecção de resposta humana pelo celular, com pausa por contato** (`evo/index.ts` 113–150). Usar `fromMe`, dedupe por id e janela de 25 s para saídas do sistema.
6. **Debounce por `ai_tasks.due_at`** (`evo/index.ts` 196–211): reagendar a mesma tarefa em +20 s em vez de criar outra.
7. **Mídia em memória, sem guardar** (`evo/media.ts` 1). Limites de 20 MB para áudio e 7 MB em base64 para imagem.
8. **Escolha de provedor de IA por preferência e chave** (`evo/media.ts` 36, 76).
9. **Intervalo aleatório por instância e limite diário** (`tick/index.ts` 29–34 e 108).
10. **Reconferir pela API, nunca confiar no corpo do aviso** (`pay/index.ts` 276–281).
11. **Atualização condicional para evitar cobrança dupla** (`pay/index.ts` 102–103).
12. **Chave de idempotência na criação da cobrança** (`pay/index.ts` 59).
13. **Reaproveitar cobrança pendente igual** (`pay/index.ts` 169) e limite por lead (172).
14. **Token do provedor cifrado com AES-GCM** (`pay/index.ts` 21–31; `gcal/gcal_lib.ts` 9–29). Ver 10 sobre onde fica a chave.
15. **Validar token colado chamando a API antes de salvar** (`pay/index.ts` 221–223).
16. **Fluxo OAuth com nonce de uso único e prazo** (`gcal/index.ts` 37–42, 55–61).
17. **Renovação de token com margem de 90 s** (`gcal/gcal_lib.ts` 35–49).
18. **Slots puros, testáveis, com buffer e grade** (`gcal/slots.ts`).
19. **Recuperação de senha com resposta igual e limites por e-mail e IP** (`senha/index.ts` 69–87), com o envio depois da resposta (86).
20. **Campo-isca anti-robô** (`senha/index.ts` 69; `trial/index.ts` 9).
21. **Filtro de origem do anúncio** (`evo/origem.ts` 15–36): ignorar anúncio encaminhado.
22. **Normalização de eventos por palavra-chave com lista de caminhos alternativos** (`hook/index.ts` 8–75).

---

## 10. O que não repetir

Cada item traz o arquivo, a linha e um trecho curto (até 15 linhas, na prática uma linha).

1. **E-mail fixo de administrador no código.** `admin/index.ts` linha 2: `const ADMIN = '<e-mail fixo>'`. Valor omitido de propósito. Além disso, o controle de acesso é só essa comparação (linha 26).
2. **Função de teste grátis pública sem limite.** `trial/index.ts` 9–15: só campo-isca e `createUser` com `email_confirm: true`. Não há limite por IP, CAPTCHA nem prova de posse do e-mail.
3. **Conta criada e não desfeita quando algo falha.** `trial/index.ts` 25–26: se o update do workspace falha, responde erro e deixa o usuário criado. Também 21–22.
4. **IP do limite vem de cabeçalho controlável.** `senha/index.ts` 72: `x-forwarded-for` pega o primeiro valor; quem chama pode forjar. Sem IP, tudo cai em `sem_ip` (72).
5. **Segredo em URL.** `evo/index.ts` 28 (`?s=`), `tick/index.ts` 199 (`url: …/evo?s=${c.evo_hook_secret}`), `evo/index.ts` 38 e `hook/index.ts` 119 (`…&s=` no repasse). A URL fica em logs de quem recebe e de quem faz a chamada.
6. **Comparação que pode deixar passar sem segredo.** `evo/index.ts` 28 e `tick/index.ts` 208: se o valor no banco for `null`, `null !== null` é falso e a checagem passa sem `s` ou `x-cron`. Só acontece se a linha existir com valor nulo.
7. **Aviso sem assinatura.** `hook/index.ts` 76–95 e 91: quem tiver o token da integração pode enviar eventos; o GET responde só uma mensagem fixa, mas não valida nada.
8. **Corpo quebrado vira evento vazio sem aviso.** `hook/index.ts` 94: `catch { p = {} }`. Um JSON inválido vira `evento` e segue como se fosse válido.
9. **Exceção sem `try` aborta a rotina inteira.** `tick/index.ts` 209: `await campaigns(c)` não está em `try`. Um erro ali impede `timeouts()` e `journeys()` (linha 212).
10. **Janela de campanha pode quebrar com valor nulo.** `tick/index.ts` 5 e 92: `inWindow(start = '08:00', …)` só usa o padrão para `undefined`; com `null`, `start.slice(0, 5)` lança erro (linha 7).
11. **Envio duplicado possível.** `tick/index.ts` 88–109 e 175–193: não há lock nem reivindicação do item antes de enviar. Duas execuções sobrepostas podem mandar a mesma mensagem.
12. **Access token em texto puro.** `gcal/index.ts` 45: `access_token: String(b.access_token)`; `gcal/gcal_lib.ts` 46: grava `access_token: j.access_token`.
13. **Chave de cifra guardada no mesmo banco que os tokens cifrados.** `gcal/gcal_lib.ts` 13 (`gcal_enc_key`) e `pay/index.ts` 24 (`pay_enc_key`). Quem lê a tabela de conexões e a de configuração tem tudo.
14. **Endereço configurável sem checagem de HTTPS.** `gcal/gcal_lib.ts` 32: `(data?.value || 'https://ajesse.com.br')`. Se o valor do banco for `http://`, o refresh token (decifrado) é enviado em HTTP simples. O mesmo serve para `evo_url` (`tick/index.ts` 15 e `pay/index.ts` 97).
15. **Renovação de token sem nova tentativa.** `gcal/gcal_lib.ts` 50–56: em 401 só zera o token; a operação falha e fica para o usuário.
16. **Erros engolidos com `catch` vazio.** `evo/index.ts` 79 (`.catch(() => {})` no envio ao seller), 101 e 105; `gcal/gcal_lib.ts` 28 e `gcal/index.ts` 81. Falha silenciosa.
17. **Asserção que quebra sem a linha.** `evo/index.ts` 101 e 105: `cfgRows![0].value`; `hook/index.ts` 117: `cf!.value`. Se não houver linha, dá erro de tempo de execução.
18. **IDs fixos no código.** `evo/index.ts` 7: `const JARVIS_INST = '<uuid>'`; `evo/index.ts` 61 liga um fluxo a essa instância. Não é segredo, mas prende o código a um cliente.
19. **Modelos de IA fixos no código.** `evo/media.ts` 42, 80 e 88 (`claude-haiku-5-5`, `claude-sonnet-5-5`, `gpt-6.2-sol`). Sem configuração no banco.
20. **Conta de teste sem verificação do e-mail antes do login.** `trial/index.ts` 15 (`email_confirm: true`). Combinada com a checagem de admin só por e-mail (`admin/index.ts` 26), um e-mail de admin ainda não cadastrado poderia ser criado por outra pessoa. Risco por dedução, não confirmado no banco.
21. **Sem contador de tentativas.** `tick/index.ts` 106, 165, 169 e 188: falha de envio vira `failed` ou volta para a fila sem limite de tentativas.

---

## Anexo: pontos que dependem de código fora da cópia

- Função `seller` (envio do agente de IA, pedidos `cmd=1`, `pixel=1`).
- Função `grupos`.
- Função `jarvis_do_celular` (RPC).
- Rotas `/api/google/connect`, `/api/google/callback` e `/api/google/refresh` (Vercel).
- Agendador que chama `tick` com `x-cron`.
- Função que executa `ai_tasks` (agente) e as RPCs `funil_entrada`, `rast_do_whatsapp`, `jesse_user_by_email`.
- Gatilho `handle_new_user` e tabela `oauth_states` (valor padrão de `expires_at`).
- Criação de instância, QR code e desconexão na Evolution API.
