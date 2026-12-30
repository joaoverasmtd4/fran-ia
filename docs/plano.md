# Fran IA — Plano de implementação

28 de dez. de 2026 · @Joao

## Como usar este plano

Este plano leva a Fran IA do zero até todas as funções ativas, em 13 etapas (0 a 12). Cada etapa entrega algo que funciona e termina com uma conferência. Quem executa é o Claude; o João aprova o que envolve dinheiro, contas e termos.

Regras para o Claude que executa:

1. **Ler antes de agir.** No início de cada sessão, ler este documento e a nota de memória da Fran IA. Depois, ler o “Diário de execução” no fim, para saber onde parou.
2. **Seguir a ordem.** Não começar uma etapa antes de a anterior passar na conferência dela.
3. **Marcar o que fez.** Cada tarefa tem uma caixa. Marcar ao concluir e anotar no diário o que foi feito, o que ficou pendente e qualquer decisão tomada.
4. **Jesse e Disparei são intocáveis.** Só leitura, para copiar padrões de código. Nenhuma tabela, função, domínio ou arquivo deles pode ser alterado. A Fran não depende de nada hospedado neles.
5. **Trabalhar por conectores.** Supabase, Vercel, Hostinger, Resend, Ticto e Zapier. Nunca usar o navegador do João. Passo no PC dele vai para o Jarvis Test.
6. **Publicar direto, com conferência própria.** Antes de cada publicação: testar a função, abrir a tela publicada e rodar o roteiro de teste da etapa. Depois que houver barbearias reais usando, toda mudança de banco é só de acréscimo (nunca apagar coluna ou tabela com dado).
7. **Economia.** Tarefas pequenas o Claude faz direto. Telas grandes e funções longas vão para um agente de modelo mais barato, com o Claude principal planejando e revisando.
8. **Nada de enxerto.** Toda função nova se liga à agenda, aos clientes, às comandas e ao mentor. Antes de criar, olhar o sistema inteiro.
9. **Tudo visual.** O usuário vê o processo acontecendo: barra de progresso, contagem, a IA trabalhando na tela.
10. **Nenhum número inventado.** O mentor só mostra referência com fonte e data. Sem dado, ele diz que ainda não tem.
11. **Parar quando depender do João.** Custo novo, conta nova, aceite de termos ou acesso que falta: parar, mandar o link da página e explicar o que ele precisa fazer.
12. **Segredos fora do navegador.** Chaves ficam nos segredos do Supabase. O código da tela só recebe a chave pública.
13. **Português em tudo.** Telas, mensagens e respostas ao João em português, curtas e diretas.

## Produto

A Fran IA é um sistema de gestão para barbearias que age sozinho para encher a cadeira e aumentar o ticket. O diferencial não é a lista de funções: é a Fran trabalhar sem o barbeiro pedir (tapa-furo, retorno, mentor) e provar em reais quanto trouxe.

### Princípios

- **Celular primeiro.** O barbeiro usa no celular, com a mão ocupada. Toda tela funciona bem em 380 px de largura. Computador e tablet são bônus.
- **Três toques.** Abrir comanda, marcar horário e fechar venda em no máximo três toques.
- **A Fran fala como o barbeiro.** Mensagens orgânicas, nunca com cara de robô ou de disparo.
- **Proteger o número.** Limite diário de mensagens proativas, intervalos aleatórios e horário de silêncio. Nada de disparo em massa.
- **Dado desde o primeiro dia.** Toda comanda registra cliente, barbeiro, serviço, produto e bebida. Sem isso o mentor não funciona.
- **Produto separado.** A Fran reaproveita ideias e padrões da Jesse, mas tem banco, funções, WhatsApp e domínio próprios.

### Todas as funções, por origem

| Origem | Funções | Etapa |
| --- | --- | --- |
| Ideia do João | Agenda com lembrete no WhatsApp e Google Agenda | 1 e 2 |
| Ideia do João | Comandas, caixa, metas, comissão por serviço e por venda | 1 e 4 |
| Ideia do João | IA no WhatsApp: agenda, desmarca, remarca, confirma | 2 |
| Ideia do João | IA só responde assunto de barbearia; conversa pessoal ela ignora | 2 |
| Ideia do João | Ciclo de corte de cada cliente e tapa-furo | 3 |
| Ideia do João | Chamar quem está na hora de voltar e quem saiu sem marcar | 3 |
| Ideia do João | Pesquisa de satisfação e lista negra de faltosos | 3 |
| Ideia do João | Promoções que a IA monta a partir da descrição do dono | 5 |
| Ideia do João | Mentor: nota de saúde, furos, preço da região, missões | 6 |
| Concorrentes do Brasil | Clube de assinatura, sinal antecipado, pacotes, vale-presente | 7 |
| Concorrentes do Brasil | Vales do barbeiro, estoque | 4 |
| Concorrentes do Brasil | Fila de quem chega sem hora, rodízio, totem | 8 |
| Concorrentes do Brasil | Agendamento por link, Instagram e Google | 8 |
| Concorrentes do Brasil | Várias unidades, nota fiscal, divisão de pagamento, app com a marca | 11 |
| Fora do Brasil | Agenda que se reorganiza, preço que muda com o movimento | 10 |
| Fora do Brasil | Taxa de falta automática, gorjeta no app, saque do barbeiro | 7 |
| Fora do Brasil | Pergunte ao seu negócio, simulador de corte por selfie | 10 |
| Fora do Brasil | Atender áudio e ligação, agendar por assistentes de IA | 9 e 11 |
| Ideia do Claude | Tapa-furo com desconto limitado, memória do corte, dinheiro recuperado | 3 e 10 |
| Padrões da Jesse | Dono conversa com a Fran no WhatsApp, falar ao vivo | 9 |
| Padrões da Jesse | Aprender o jeito do barbeiro, ler histórico, botão Otimização | 9 |
| Padrões da Jesse | Barbearia visual (cadeiras ao vivo), aulas em cada tela | 9 e 12 |
| Padrões da Jesse | Login, teste grátis, cobrança pela Ticto, bloqueio, painel admin | 12 |

Ficam de fora, por decisão: maturação de chip, disparo em massa e gestão de grupos.

## Ambiente

A Fran fica nas mesmas contas da Jesse (mesma Supabase, mesma Vercel, mesma VPS da Hostinger), com recursos próprios dentro de cada uma. Situação conferida pelos conectores em 28/12/2026.

### O que existe hoje

| Onde | O que há | Observação |
| --- | --- | --- |
| Supabase, organização “Lince Growt” | Projetos “Disparei 2.0” (Jesse, id `atkjjpwefvjspuyzhuax`, São Paulo) e “Lince growt” | Plano gratuito, já com 2 projetos |
| Vercel, time `sejaproias-projects` | `disparei-2` (app da Jesse), `jesse-site` e mais 12 projetos | Plano Hobby |
| Hostinger, VPS KVM 4 (id `2212702`, IP 187.77.228.73) | Evolution API da Jesse nas portas 80 e 8080, com Postgres e Redis; robôs de trading nas portas 8095 e 8096 | 4 CPUs, 16 GB de memória, Ubuntu 24.04 com Docker |
| Hostinger, VPS KVM 8 (id `1113014`) | Fora do escopo | Não mexer |
| GitHub, conta `joaoverasmtd4` | Conectada, com permissão de envio | Ainda sem repositório da Fran |
| Domínio | `frania.com.br` está livre; `afran.com.br` e `frania.com` estão ocupados | Registro .com.br pede CPF ou CNPJ |

### O que criar

| Recurso | Nome | Detalhe |
| --- | --- | --- |
| Projeto Supabase | `Fran IA` | Mesma organização, região São Paulo (`sa-east-1`) |
| Projeto Vercel (app) | `fran-app` | Responde em `app.frania.com.br` |
| Projeto Vercel (site) | `fran-site` | Responde em `frania.com.br` (Etapa 12) |
| Pilha Docker na KVM 4 | `fran-evolution` | Evolution API própria na porta 8090, com Postgres, Redis e chave próprios; versão da imagem fixada, nunca `latest` |
| Proxy HTTPS na KVM 4 | `fran-proxy` (Caddy) | `wa.frania.com.br` na porta 443, apontando para a 8090 |
| Repositório GitHub | `joaoverasmtd4/fran-ia` | Privado; guarda app, funções e migrações |
| Resend | Domínio `frania.com.br` verificado | E-mails de acesso e de senha |
| Google Cloud | Cliente OAuth “Fran IA” | Google Agenda, com retorno em `app.frania.com.br` |
| Ticto | Produto “Fran IA” | Etapa 12 |

A Evolution da Jesse não é compartilhada: um problema num produto não pode derrubar o WhatsApp do outro. A KVM 4 tem folga para as duas pilhas.

### Três decisões de custo, do João

1. **Supabase.** O plano gratuito limita a 2 projetos e a organização já tem 2. Caminho recomendado: passar a organização para o plano pago, que também traz backup diário (o gratuito não tem, e a Fran guarda o financeiro das barbearias). Alternativa sem custo: pausar o projeto “Lince growt”, se ele não estiver em uso. O conector mostra o valor exato antes de criar; conferir em [supabase.com/pricing](https://supabase.com/pricing).
2. **Domínio.** Registrar `frania.com.br` na Hostinger, no CNPJ do João.
3. **Vercel.** O plano Hobby é para uso não comercial. Dá para construir nele; antes de vender, passar para o Pro. Conferir em [vercel.com/pricing](https://vercel.com/pricing).

## Arquitetura

A Fran tem quatro partes: a tela (Vercel), o banco com as funções (Supabase), o WhatsApp (Evolution na VPS) e os serviços de fora (IA, pagamento, Google, Ticto, Resend). Toda regra importante mora no banco, e tela, IA, link público e totem passam pelas mesmas funções.

*Diagram: Tudo passa pelas mesmas regras do banco (arquitetura · 4 camadas)*

Supabase\
Dono e barbeiro · painel no celular e no computador\
Cliente · WhatsApp, link e totem\
Tela na Vercel · app.frania.com.br\
WhatsApp na VPS · Evolution própria da Fran\
Banco · regras, dados e permissões\
Funções · IA, rotinas e avisos\
Serviços de fora · IA, pagamento, Google Agenda, Ticto e Resend

O painel fala com o banco pela Vercel; o WhatsApp entra pelas funções; só as funções falam com os serviços de fora.

### Tecnologias

| Camada | Tecnologia | Papel |
| --- | --- | --- |
| Tela | React, Vite, TypeScript e Tailwind, instalável no celular (PWA) | Painel do dono e do barbeiro, totem, página pública de agendamento |
| Banco | Postgres do Supabase, com segurança por linha (RLS) | Dados e regras críticas |
| Funções | Edge Functions do Supabase (TypeScript) | IA, WhatsApp, pagamentos, rotinas |
| Tempo real | Supabase Realtime | Agenda, fila e barbearia visual ao vivo |
| Arquivos | Supabase Storage | Logos, fotos de corte, selfies |
| Agendador | `pg_cron` com `pg_net` | Chama a função `tick` a cada minuto e as rotinas diárias |
| WhatsApp | Evolution API própria na VPS | Conexão por QR code, envio e recebimento |
| IA | Modelos por API, com chave da plataforma | Conversa, triagem, voz e imagem |
| E-mail | Resend | Acesso, senha e avisos |
| Assinatura da Fran | Ticto | Cobrança dos assinantes |
| Pagamentos da barbearia | Mercado Pago primeiro, atrás de uma camada trocável | Sinal, clube, pacotes, gorjeta |

### Padrões que valem para tudo

- **Um assinante por linha.** Toda tabela tem `barbearia_id`. A RLS só libera quem está em `membros` daquela barbearia. Papéis: dono, gerente, barbeiro e recepção. O barbeiro vê só a própria agenda e a própria comissão, salvo se o dono liberar mais.
- **Unidades desde o primeiro dia.** Tabelas operacionais têm `unidade_id`, mesmo com uma unidade só. Isso evita refazer o banco na Etapa 11.
- **Regras no banco.** Marcar horário, fechar comanda e reservar a vaga do tapa-furo são funções do Postgres, cada uma numa transação. Uma trava do banco impede dois agendamentos no mesmo barbeiro e horário.
- **A IA usa ferramentas.** Ela nunca grava direto no banco. Chama ferramentas (ver horários, marcar, remarcar, cancelar) que passam pelas mesmas funções da tela.
- **Uma fila de envio.** Toda mensagem proativa passa por `fila_envio`, que aplica limite diário, intervalo aleatório de 20 a 90 segundos, horário de silêncio e o teto de 1 mensagem proativa por cliente a cada 7 dias.
- **Eventos sem repetição.** Avisos da Evolution, do pagamento e da Ticto gravam o id do evento; repetidos são ignorados.
- **Horário.** Datas em `timestamptz`, no fuso da barbearia (padrão `America/Sao_Paulo`). Grade interna de 5 minutos.
- **Telefone.** Sempre 55 + DDD + 9 + número. Uma função do banco normaliza na entrada.
- **Dinheiro.** `numeric(12,2)`, nunca número de ponto flutuante.
- **Segredos.** Nos segredos do Supabase. Chaves de terceiros de cada barbearia ficam cifradas no banco.
- **Prompts com versão.** Tabela `ia_prompts` guarda cada versão e quem mudou.
- **Erros.** Toda função grava em `logs_erro`; o painel admin lista.
- **Nomes.** Tabelas e colunas em português, minúsculas, com sublinhado.

### Código

O código fica no repositório `joaoverasmtd4/fran-ia`, com quatro pastas: `app/` (tela), `supabase/functions/` (funções), `supabase/migrations/` (banco) e `docs/` (este plano exportado e o diário). Cada publicação corresponde a um commit, com mensagem em português dizendo a etapa e a tarefa.

### Modelos de IA

Os modelos ficam em `config`, um por uso: `ia_modelo_conversa`, `ia_modelo_triagem` (barato), `ia_modelo_voz` e `ia_modelo_imagem`. Começar pelos mesmos que a Jesse usa hoje e registrar a escolha no diário.

## Banco de dados

O banco tem cerca de 80 tabelas em 9 grupos. Cada grupo nasce na etapa indicada, numa migração própria. Toda tabela tem `id` (uuid), `barbearia_id`, `criado_em` e RLS ligada; os campos abaixo são os que definem a regra de negócio.

### Conta e equipe (Etapa 1)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `barbearias` | O assinante | nome, slug, cidade, uf, bairro, fuso, logo, cor, plano\_id, status, teste\_ate, vence\_em |
| `unidades` | Cada loja | nome, endereço, telefone, horário de funcionamento |
| `membros` | Quem acessa | user\_id, papel (dono, gerente, barbeiro, recepcao), barbeiro\_id |
| `barbeiros` | Profissionais | nome, foto, telefone, cor, modelo (comissao, aluguel, salario), comissao\_servico\_pct, comissao\_produto\_pct, ordem\_rodizio, aparencia, ativo |
| `horarios_trabalho` | Jornada | barbeiro\_id, dia\_semana, inicio, fim, pausa\_inicio, pausa\_fim |
| `bloqueios` | Folgas e ausências | barbeiro\_id, inicio, fim, motivo |
| `config` | Ajustes da barbearia | chave, valor (json) |
| `auditoria` | Quem fez o quê | user\_id, acao, tabela, registro\_id, antes, depois |
| `logs_erro` | Falhas das funções | funcao, mensagem, contexto |

### Catálogo e clientes (Etapa 1)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `servicos` | Serviços e combos | nome, categoria, tipo (simples, combo), duracao\_min, preco, comissao\_pct, conta\_no\_ciclo, ativo, ordem |
| `combo_itens` | Do que o combo é feito | combo\_id, servico\_id |
| `servico_barbeiro` | Exceção por barbeiro | servico\_id, barbeiro\_id, preco, duracao\_min |
| `produtos` | Cosméticos, bebidas e outros | nome, categoria (cosmetico, bebida, outro), preco, custo, estoque\_atual, estoque\_minimo, comissao\_pct, ativo |
| `clientes` | Cadastro e inteligência | nome, telefone, nascimento, barbeiro\_preferido\_id, indicado\_por\_id, ciclo\_dias, ciclo\_confianca, proxima\_data\_prevista, ultimo\_atendimento\_em, total\_atendimentos, total\_gasto, saldo\_cashback, faltas, lista\_negra, aceita\_mensagens, contato\_pessoal |

### Agenda, comanda e caixa (Etapa 1)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `agendamentos` | Cada horário | cliente\_id, barbeiro\_id, inicio, fim, status (agendado, confirmado, em\_atendimento, concluido, cancelado, faltou), origem (painel, ia, link, totem, fila, tapa\_furo, retorno, recorrente), barbeiro\_escolhido, valor\_previsto, sinal\_pago, google\_event\_id, comanda\_id |
| `agendamento_servicos` | Serviços do horário | agendamento\_id, servico\_id, preco, duracao\_min |
| `comandas` | A conta do cliente | numero, cliente\_id, agendamento\_id, status (aberta, fechada, cancelada), subtotal, desconto, gorjeta, total, caixa\_id |
| `comanda_itens` | Cada linha da conta | tipo (servico, produto, bebida, pacote, assinatura, vale\_presente), ref\_id, barbeiro\_id, qtd, preco\_unit, desconto, total, comissao\_pct, comissao\_valor, promocao\_id |
| `pagamentos` | Como foi pago | comanda\_id, forma (dinheiro, pix, credito, debito, cashback, vale\_presente, assinatura, pacote), valor, taxa, cobranca\_id |
| `caixas` | Abertura e fechamento | unidade\_id, aberto\_por, valor\_inicial, valor\_contado, diferenca, fechado\_em |
| `caixa_movimentos` | Sangria e suprimento | caixa\_id, tipo, valor, motivo |

### WhatsApp e IA (Etapa 2)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `conexoes_whatsapp` | Números conectados | instancia, numero, barbeiro\_id, status, modo\_ia (tudo, so\_barbearia, desligada), limite\_proativo\_dia |
| `conversas` | Cada contato | conexao\_id, cliente\_id, telefone, classificacao (barbearia, pessoal, indefinido), ia\_pausada\_ate, aguardando\_humano |
| `mensagens` | Histórico | conversa\_id, direcao, autor (cliente, ia, humano), tipo, texto, midia\_url, wa\_id |
| `fila_envio` | Tudo que vai sair | conexao\_id, telefone, texto, motivo (lembrete, confirmacao, tapa\_furo, retorno, pos\_corte, pesquisa, promocao, aniversario), agendar\_para, status, tentativas |
| `ia_config` | Personalidade | nome\_atendente, tom, jeito\_de\_falar (json), regras (json), silencio\_inicio, silencio\_fim |
| `ia_prompts` | Prompts com versão | chave, versao, texto, ativo |
| `ia_uso` | Custo por barbearia | dia, tipo, tokens\_entrada, tokens\_saida, custo |
| `eventos_webhook` | Avisos recebidos | origem, evento\_id, corpo, processado |
| `calendario_conexoes` | Google Agenda | barbeiro\_id, conta, tokens cifrados, calendario\_id |
| `dono_chat` | Conversa do dono com a Fran | papel, texto, acao\_executada |

### Ciclo, tapa-furo e retorno (Etapa 3)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `tapa_furos` | Cada tentativa de encaixe | agendamento\_cancelado\_id, barbeiro\_id, inicio, fim, status (buscando, preenchido, expirado, desistiu), desconto\_max\_pct, agendamento\_novo\_id |
| `tapa_furo_convites` | Quem foi chamado | tapa\_furo\_id, cliente\_id, onda, enviado\_em, resposta (aceitou, recusou, sem\_resposta) |
| `retorno_contatos` | Chamadas de retorno | cliente\_id, motivo (ciclo\_vencido, saiu\_sem\_marcar, sumido), enviado\_em, resultado |
| `pesquisas` | Satisfação | agendamento\_id, nota, comentario |
| `dinheiro_recuperado` | O que a Fran trouxe | origem (tapa\_furo, retorno, pos\_corte), agendamento\_id, valor, confirmado |

### Financeiro e estoque (Etapa 4)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `comissoes` | Comissão por item | barbeiro\_id, comanda\_item\_id, valor, fechamento\_id |
| `fechamentos_comissao` | Acerto do período | barbeiro\_id, inicio, fim, comissao, gorjetas, vales, liquido, pago\_em |
| `vales` | Adiantamentos | barbeiro\_id, valor, data, motivo, fechamento\_id |
| `metas` | Metas | escopo (barbearia, barbeiro), tipo (faturamento, produtos, bebidas, ticket, servico), alvo, inicio, fim, premio |
| `despesas` | Contas da casa | categoria, descricao, valor, data, recorrente |
| `estoque_movimentos` | Entradas e saídas | produto\_id, tipo (entrada, venda, uso\_interno, ajuste, perda), qtd, custo |

### Promoções (Etapa 5)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `promocao_modelos` | Biblioteca pronta | nome, descricao, regra (json) |
| `promocoes` | Promoções da barbearia | nome, texto\_do\_dono, regra (json), status (rascunho, ativa, pausada, encerrada), inicio, fim |
| `promocao_progresso` | Contagem por cliente | promocao\_id, cliente\_id, contador |
| `promocao_premios` | Prêmios ganhos | cliente\_id, tipo, valor, status (disponivel, usado, expirado), expira\_em |
| `cashback_movimentos` | Extrato de cashback | cliente\_id, tipo, valor, comanda\_id, expira\_em |
| `indicacoes` | Quem indicou quem | indicador\_id, indicado\_id, status |
| `promo_pecas_pedidas` | Peça que faltou | texto\_do\_dono, peca\_sugerida, resolvido |

### Mentor (Etapa 6)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `mentor_referencias` | Números de mercado | indicador, escopo (brasil, uf, cidade, grupo\_fran), local, valor, faixa\_min, faixa\_max, amostra, fonte, url, coletado\_em, forca |
| `precos_regiao` | Preços pesquisados | cidade, uf, bairro, barbearia\_nome, servico\_padrao, preco, fonte\_url, coletado\_em |
| `concorrentes` | Os que o dono cadastra | nome, bairro, precos (json) |
| `mentor_indicadores` | Foto diária | data, janela (7, 30), ticket\_medio, ocupacao, produtos\_por\_100, bebidas\_por\_100, combos\_pct, retorno\_pct, saiu\_agendado\_pct, faltas\_pct, novos, faturamento |
| `mentor_notas` | Nota de saúde | data, nota, maior\_furo, perda\_estimada, detalhes (json) |
| `mentor_missoes` | Missão da semana | semana, titulo, indicador, base, meta, resultado, status |

### Pagamentos, clube, fila e totem (Etapas 7 e 8)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `pag_conexoes` | Conta de pagamento | provedor, tokens cifrados, status |
| `cobrancas` | Cada cobrança | tipo (sinal, assinatura, pacote, vale\_presente, comanda, gorjeta, taxa\_falta), valor, status, provedor\_id, pix\_copia\_cola, link, pago\_em |
| `politicas` | Regras de sinal e falta | exigir\_sinal\_quando, sinal\_pct, taxa\_falta, antecedencia\_cancelamento\_h |
| `planos_clube` | Planos do clube | nome, preco, periodicidade, beneficios (json), repasse\_barbeiro (json) |
| `assinaturas_clube` | Assinantes do clube | cliente\_id, plano\_id, status, proxima\_cobranca, usos\_no\_ciclo |
| `assinatura_usos` | Cada uso do plano | assinatura\_id, agendamento\_id |
| `pacotes` e `pacotes_cliente` | Pacotes e saldos | servicos, qtd, preco, validade; saldo, expira\_em |
| `vales_presente` | Vale-presente | codigo, valor, saldo, comprador, presenteado, expira\_em |
| `fila` | Quem chegou sem hora | nome, telefone, servico\_id, barbeiro\_preferido\_id, entrou\_em, status, previsao |
| `rodizio` | A vez de cada barbeiro | barbeiro\_id, posicao, ultima\_vez |
| `totens` | Aparelhos de autoatendimento | unidade\_id, token, nome |

### Inteligência e venda (Etapas 9 a 12)

| Tabela | Guarda | Campos principais |
| --- | --- | --- |
| `historico_jobs` | Leitura de conversas antigas | conexao\_id, progresso, encontrados |
| `ia_auditorias` | Botão Otimização | achados (json), aplicados, proxima\_em |
| `voz_sessoes` | Falar ao vivo | duracao, custo |
| `cortes_ficha` | Memória do corte | cliente\_id, agendamento\_id, fotos, maquina, degrade, laterais, topo, barba, produtos, obs |
| `simulacoes_corte` | Simulador por selfie | telefone, selfie\_url, estilo, resultado\_url, apagar\_em |
| `precos_dinamicos` | Regras de preço | regra (json), limite\_alta\_pct, limite\_baixa\_pct, ativo |
| `reatribuicoes` | Trocas de barbeiro | agendamento\_id, de, para, motivo |
| `planos` | Planos da Fran | nome, preco, limites (json) |
| `ticto_eventos` | Avisos da Ticto | evento\_id, tipo, corpo |
| `aulas` | Vídeo de cada tela | tela, titulo, url |

## Etapa 0: preparação do ambiente

Ao fim desta etapa existe um endereço no ar com login funcionando, banco vazio pronto, WhatsApp próprio de pé e o agendador batendo a cada minuto. Nada de função de barbearia ainda.

### Antes de tudo: quatro respostas do João

- [ ] Supabase: plano pago ou pausar o “Lince growt”
- [ ] Registrar `frania.com.br` (ou escolher outro nome livre)
- [ ] IA: de qual conta sai a chave da plataforma (ver “Decisões” no fim)
- [ ] Confirmar o nome “Fran IA” e se a atendente se chama “Fran”

### Tarefas

- [ ] **0.1 Repositório.** Criar `joaoverasmtd4/fran-ia`, privado, com `gh repo create`. Se o comando for negado, pedir ao Jarvis Test. Anexar à sessão e criar as pastas `app/`, `supabase/functions/`, `supabase/migrations/` e `docs/`.
- [ ] **0.2 Ler a Jesse, sem alterar.** Baixar e ler as funções `evo`, `hook`, `tick`, `gcal`, `pay`, `voz`, `hist`, `learn`, `optimize`, `senha`, `trial` e `admin` do projeto `atkjjpwefvjspuyzhuax`. Anotar em `docs/padroes-jesse.md` o que reaproveitar e o que não repetir: código carregado do Storage por limite de tamanho, cópias `_bak` de prompt, funções `zz-` e `-tmp` esquecidas, Evolution sem HTTPS.
- [ ] **0.3 Projeto Supabase.** Criar “Fran IA” em `sa-east-1` pelo conector (ver custo, confirmar, criar). Ligar as extensões `pg_cron`, `pg_net`, `pgcrypto`, `btree_gist`, `unaccent` e `pg_trgm`.
- [ ] **0.4 Storage.** Criar os depósitos `logos` (público), `cortes` (privado), `selfies` (privado) e `materiais` (privado).
- [ ] **0.5 Login.** Autenticação por e-mail e senha. Cadastro público desligado: conta nova só pela função `teste` ou pelo aviso da Ticto. Endereço do site: `https://app.frania.com.br`. E-mails pelo Resend.
- [ ] **0.6 Foto da VPS.** Antes de mexer na KVM 4, anotar quais instâncias da Jesse estão conectadas e criar um snapshot pela Hostinger (ele substitui o snapshot anterior; avisar o João se já houver um que importa).
- [ ] **0.7 Evolution da Fran.** Criar a pilha `fran-evolution` com `vps_docker_create`: Evolution API na mesma versão que roda hoje na Jesse (ler a versão real e fixar a tag), `postgres:16`, `redis:7-alpine`, porta 8090, chave de API nova e aviso global apontando para a função `hook` da Fran, com segredo. Conferir com `vps_docker_containers`: lista vazia significa falha.
- [ ] **0.8 DNS.** `app` como CNAME para a Vercel; `wa` como A para 187.77.228.73; raiz para a Vercel (site); registros SPF e DKIM do Resend.
- [ ] **0.9 HTTPS do WhatsApp.** Criar a pilha `fran-proxy` com Caddy escutando só a porta 443 (a 80 é da Jesse) e encaminhando `wa.frania.com.br` para a 8090. Se o certificado não sair, usar HTTP na 8090 como a Jesse faz e registrar a pendência no diário.
- [ ] **0.10 Segredos.** Gravar no Supabase: `EVO_URL`, `EVO_KEY`, `EVO_HOOK_SECRET`, `CRON_SECRET`, `ENC_KEY`, `IA_KEY`, `RESEND_API_KEY` e `APP_URL`. Gerar os valores; nunca escrevê-los no chat nem no repositório.
- [ ] **0.11 Projeto Vercel.** Criar `fran-app` ligado ao repositório, pasta `app/`. Variáveis: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`. Domínio `app.frania.com.br`.
- [ ] **0.12 Esqueleto da tela.** Projeto React com Vite, TypeScript e Tailwind. Tela de login, “esqueci a senha”, layout com menu inferior no celular e lateral no computador, tema claro e escuro, ícone e manifesto de PWA. Definir a identidade (cores, fonte, logo provisória) com a skill de design e mostrar ao João antes de seguir.
- [ ] **0.13 Agendador.** `pg_cron` chamando `tick` a cada minuto com `CRON_SECRET`. Rotinas diárias às 03:00 reservadas para `ciclo` e `mentor`. A `tick` grava uma batida em `logs_erro` (tipo “batida”) a cada hora, para provar que está viva.
- [ ] **0.14 Backup.** No plano pago, conferir o backup diário do Supabase. No gratuito, criar na KVM 4 um contêiner com `pg_dump` diário, guardando 14 dias.
- [ ] **0.15 Memória.** Gravar na memória onde fica cada peça da Fran (ids dos projetos, nomes das pilhas, repositório).

### Conferência

1. `app.frania.com.br` abre no celular e o usuário de teste entra e sai.
2. “Esqueci a senha” entrega o e-mail e a troca funciona.
3. A Evolution da Fran responde em `wa.frania.com.br` e cria e apaga uma instância de teste.
4. A batida da `tick` aparece de hora em hora.
5. As instâncias da Jesse continuam conectadas, iguais à anotação da tarefa 0.6.

## Etapa 1: base

Ao fim desta etapa uma barbearia opera o dia inteiro sem WhatsApp: cadastra, marca, atende, fecha comanda e fecha o caixa. Tudo o que vem depois se apoia nestes dados.

### Banco

- [ ] **1.1 Migração.** Criar os grupos “Conta e equipe”, “Catálogo e clientes” e “Agenda, comanda e caixa”, com RLS, índices e as funções `eh_membro` e `papel_atual`.
- [ ] **1.2 Trava de horário.** Restrição de exclusão em `agendamentos`: mesmo `barbeiro_id` com intervalos que se cruzam é recusado, exceto status cancelado ou faltou.
- [ ] **1.3 Horários livres.** Função `horarios_livres(unidade, servicos, barbeiro, dia)`. Considera jornada, pausa, bloqueios, horários ocupados, duração somada dos serviços (com a exceção por barbeiro) e antecedência mínima. Mostra inícios a cada 15 minutos (ajustável: 10, 15, 20 ou 30).
- [ ] **1.4 Agenda.** Funções `criar_agendamento`, `remarcar_agendamento`, `cancelar_agendamento` (com motivo e autor), `marcar_falta`, `iniciar_atendimento` (abre a comanda) e `concluir_atendimento`.
- [ ] **1.5 Comanda.** Funções `abrir_comanda`, `adicionar_item`, `remover_item` e `fechar_comanda`. O fechamento confere que os pagamentos somam o total, grava a comissão de cada item com o percentual do momento, baixa o estoque, atualiza o cliente (atendimentos, gasto, última visita) e conclui o agendamento, tudo numa transação. `reabrir_comanda` só para o dono, com registro em `auditoria`.
- [ ] **1.6 Caixa.** Funções `abrir_caixa`, `movimento_caixa` e `fechar_caixa`.
- [ ] **1.7 Testes do banco.** Roteiro SQL em `supabase/tests/`: conflito de horário, comanda com soma errada, estoque negativo, acesso cruzado entre barbearias.

### Telas

- [ ] **1.8 Primeira configuração.** Assistente em 5 passos com barra de progresso: dados da barbearia (nome, cidade, bairro, logo, cor); barbeiros e jornada (modelo pronto “segunda a sábado, 9h às 19h”); serviços (lista pronta para marcar, com duração sugerida; o preço ele digita); produtos e bebidas (lista pronta, opcional); clientes (planilha, lista colada ou pular).
- [ ] **1.9 Início.** Próximos horários de hoje, botões grandes “Novo horário” e “Nova comanda”, resumo do dia (faturado, atendidos, cadeiras ocupadas).
- [ ] **1.10 Agenda.** Visão do dia por barbeiro: colunas no computador; no celular, um barbeiro por vez, com deslize. Visão da semana. Toque num espaço vazio cria o horário. Arrastar remarca (computador). Cores por status, linha do “agora” e atualização em tempo real.
- [ ] **1.11 Novo horário.** Cliente (busca por nome ou telefone; cria na hora), um ou mais serviços, barbeiro ou “sem preferência” (grava `barbeiro_escolhido = false`), dia e horários livres. Opção de repetir a cada N dias ou semanas.
- [ ] **1.12 Detalhe do horário.** Confirmar, iniciar atendimento, remarcar, cancelar (com motivo) e “faltou”.
- [ ] **1.13 Clientes.** Lista com busca e filtros. Ficha com dados, histórico, gasto total, observações e próximos horários.
- [ ] **1.14 Comanda.** Itens em botões grandes por categoria (serviços, produtos, bebidas). Barbeiro por item: o padrão é o do atendimento, mas um produto pode ser vendido por outro. Desconto em valor ou percentual, com limite por papel. Gorjeta. Pagamento dividido em várias formas, com troco. Venda de balcão sem agendamento: pede o telefone do cliente e aceita “pular”.
- [ ] **1.15 Caixa.** Abrir com valor inicial, lançar sangria e suprimento, fechar conferindo cada forma de pagamento e mostrando a diferença.
- [ ] **1.16 Equipe.** Barbeiros, jornada, folgas e convite de acesso por link.
- [ ] **1.17 Serviços e produtos.** Cadastro, ordem na tela, ativo ou inativo.
- [ ] **1.18 Relatório simples.** Faturamento por dia, por barbeiro e por forma de pagamento; atendimentos; ticket médio.
- [ ] **1.19 Permissões.** Dono e gerente veem tudo; recepção vê agenda, clientes, comanda e caixa; barbeiro vê a própria agenda, as próprias comandas e a própria comissão.
- [ ] **1.20 Dados de exemplo.** Botão “ver com dados de exemplo” carrega uma barbearia fictícia, para o teste grátis e para os vídeos.
- [ ] **1.21 Acabamento.** Estado vazio, carregando e erro em toda tela; aviso de “sem conexão”; tudo utilizável em 380 px.

### Conferência

1. Criar uma barbearia de teste com 2 barbeiros pelo assistente.
2. Marcar 5 horários; tentar marcar em cima de um deles e ver a recusa.
3. Remarcar um, cancelar outro e marcar falta num terceiro.
4. Iniciar um atendimento e fechar a comanda com corte, pomada e cerveja, pagos parte em Pix e parte em dinheiro.
5. Conferir no banco: comissão por item, estoque baixado, cliente atualizado, agendamento concluído.
6. Fechar o caixa e bater com o relatório.
7. Entrar como barbeiro e ver só o que é dele.
8. Entrar com usuário de outra barbearia e não enxergar nada desta.
9. Repetir os passos 2 a 4 no celular.

## Etapa 2: WhatsApp e atendente de IA

Ao fim desta etapa o cliente marca, remarca, cancela e confirma pelo WhatsApp sem o barbeiro pegar o celular. Lembretes saem sozinhos e o Google Agenda acompanha.

### Conexão

- [ ] **2.1 Migração** do grupo “WhatsApp e IA”.
- [ ] **2.2 Função `evo`.** Cria a instância (`fran_<slug>_<n>`), devolve o QR code, consulta o status e desconecta. Deixa a presença como “ausente”, para o celular do barbeiro continuar notificando. Ignora grupos.
- [ ] **2.3 Tela “Conectar WhatsApp”.** QR code com contagem regressiva, status ao vivo e passo a passo ilustrado. A conexão pode ser da barbearia ou de um barbeiro.
- [ ] **2.4 Função `hook`.** Valida o segredo e grava o evento sem repetição. Para cada mensagem: normaliza o telefone, acha ou cria a conversa e grava. Espera 8 segundos para juntar mensagens seguidas e então chama a `atendente`.
- [ ] **2.5 Humano assumiu.** Mensagem enviada pelo celular do barbeiro (não pela Fran) pausa a IA naquela conversa por 30 minutos (ajustável).
- [ ] **2.6 Áudio, foto e ligação.** Áudio é transcrito e tratado como texto. Foto de referência de corte vai para a ficha do cliente. Ligação é recusada com a mensagem “por aqui não consigo atender ligação; me manda áudio ou texto que eu resolvo agora” (pode desligar).

### Triagem: só assunto de barbearia

- [ ] **2.7 Classificador.** Um modelo barato lê as últimas 10 mensagens e devolve `barbearia`, `pessoal` ou `indefinido`.
- [ ] **2.8 Regras por modo.**

| Situação | Modo “tudo” | Modo “só barbearia” |
| --- | --- | --- |
| Contato marcado como pessoal | Silêncio | Silêncio |
| Assunto de barbearia | Responde | Responde |
| Assunto pessoal | Responde com cuidado | Silêncio, sem marcar nada |
| Indefinido (“e aí, beleza?”) | Responde | Espera 3 minutos por outra mensagem; se continuar indefinido, não responde e marca “aguardando você” no painel |

- [ ] **2.9 Correção pelo barbeiro.** Botões “isso era pessoal” e “isso era da barbearia” na conversa. Cada correção vira exemplo para aquela barbearia.

### Atendente

- [ ] **2.10 Função `atendente`.** Contexto: personalidade, serviços e preços, barbeiros, políticas, ficha do cliente (nome, último corte, barbeiro preferido, prêmio disponível) e as últimas 20 mensagens.
- [ ] **2.11 Ferramentas.** `ver_horarios`, `marcar`, `remarcar`, `cancelar`, `confirmar`, `meus_horarios`, `precos`, `endereco_e_horario`, `registrar_observacao` e `chamar_humano` (marca a conversa e avisa o barbeiro).
- [ ] **2.12 Regras de conversa.** Mensagens curtas, uma pergunta por vez. Oferece no máximo 3 horários. Repete serviço, barbeiro, dia e hora antes de marcar. Nunca inventa preço nem horário. Cliente novo: pede o nome. Reclamação ou negociação de preço: `chamar_humano`. Se perguntarem se é uma pessoa, diz que é a assistente virtual da barbearia.
- [ ] **2.13 Tela “Atendente”.** Nome, tom (3 prontos ou livre), modo (tudo, só barbearia, desligada), horário de silêncio, o que ela pode fazer sozinha e um simulador “converse com a Fran” que não envia nada pelo WhatsApp.
- [ ] **2.14 Tela “Conversas”.** Lista com filtros (aguardando você, Fran atendendo), balões, botões “assumir” e “devolver para a Fran”, marcar contato como pessoal e ficha do cliente ao lado.

### Mensagens automáticas

- [ ] **2.15 Fila de envio na `tick`.** Limite proativo por conexão (começa em 30 por dia e sobe até 80 com o tempo de conexão), intervalo aleatório, “digitando” antes de enviar, 3 tentativas. Silêncio padrão das 21h às 8h; resposta a quem escreveu sai a qualquer hora.
- [ ] **2.16 Confirmação na hora.** Ao marcar pelo painel, o cliente recebe dia, hora, barbeiro e endereço (pode desligar).
- [ ] **2.17 Lembretes.** 24 horas e 2 horas antes (ajustável). Marcado com menos de 24 horas: só o de 2 horas.
- [ ] **2.18 Confirmação de horário antigo.** Horário marcado há mais de 3 dias: 24 horas antes a Fran pergunta se pode confirmar. “Sim” confirma; “não” abre a remarcação; sem resposta até 3 horas antes, avisa o barbeiro no painel.
- [ ] **2.19 Saída.** “Sair” ou “não quero receber” desliga `aceita_mensagens` daquele cliente.

### Google Agenda

- [ ] **2.20 Função `gcal`.** Cada barbeiro conecta a própria conta. Todo horário criado, mudado ou cancelado na Fran reflete no Google. Compromissos do Google entram na Fran como bloqueio, lidos a cada 10 minutos. Depende do cliente OAuth no Google Cloud (ver “O que depende do João”).

### Custo e qualidade

- [ ] **2.21 Medição.** Gravar o uso em `ia_uso`. Com 80% do limite do plano, avisar o admin. Com 100%, a Fran continua só marcando, remarcando e cancelando.
- [ ] **2.22 Roteiros de teste.** 25 conversas automáticas rodadas no simulador antes de toda publicação que mexa no prompt: marcar simples, dois serviços, dia sem vaga, remarcar, cancelar, preço, áudio, cliente novo, conversa pessoal, indefinida, fora do escopo, lista negra e dois clientes disputando o mesmo horário.

### Conferência

1. Conectar um número de teste pelo QR code.
2. De outro celular, marcar um corte por texto e outro por áudio; conferir na agenda e no Google.
3. Remarcar e cancelar pelo WhatsApp.
4. Receber o lembrete e a pergunta de confirmação.
5. Mandar uma mensagem pessoal no modo “só barbearia”: a Fran fica quieta.
6. Responder pelo celular do barbeiro: a Fran pausa naquela conversa.
7. Ligar: a chamada é recusada e a mensagem chega.
8. Os 25 roteiros passam e o custo aparece em `ia_uso`.

## Etapa 3: ciclo de corte e tapa-furo

Ao fim desta etapa a Fran conhece o ritmo de cada cliente, preenche sozinha o horário que vagou e chama quem está na hora de voltar. É o coração do produto.

### Ciclo de corte

- [ ] **3.1 Migração** do grupo “Ciclo, tapa-furo e retorno”.
- [ ] **3.2 Função `ciclo`.** Roda às 03:00 e sempre que uma comanda fecha. Regras:
  - Conta só atendimento concluído com serviço marcado `conta_no_ciclo` (corte conta; barba avulsa não, por padrão).
  - Precisa de 3 cortes, ou seja, 2 intervalos.
  - Com 4 intervalos ou mais, descarta o intervalo maior que 2,5 vezes a mediana: é sumiço, não hábito.
  - Usa os últimos 6 intervalos, com peso maior para os recentes (1; 0,8; 0,64 e assim por diante). O ciclo é a média ponderada, em dias inteiros.
  - Confiança alta: 5 intervalos ou mais e variação de até 25%. Baixa: só 2 intervalos ou variação acima de 50%. O resto é média.
  - `proxima_data_prevista` = último corte + ciclo.
- [ ] **3.3 Estados do cliente.** “Na época”: faltam 20% do ciclo ou menos (mínimo de 2 dias). “Atrasado”: passou da data. “Sumido”: passou de 2 ciclos.
- [ ] **3.4 Cliente novo.** Com menos de 3 cortes, usa a mediana da barbearia (30 dias enquanto não houver dado), marcada como estimativa.
- [ ] **3.5 Na tela.** Ficha do cliente mostra “Corta a cada 15 dias, confiança alta. Próximo: 12/01” e uma linha do tempo das visitas. Em Clientes, a lista “Na hora de voltar”.

### Tapa-furo

*Diagram: O primeiro sim leva a vaga (fluxo do tapa-furo · 2 decisões, 1 volta)*

Horário vagou · cliente cancelou ou faltou\
Tentar encaixe?\
Fica vago · nada é enviado\
Fran escolhe quem chamar · na época do corte, sem horário\
Chama 3 clientes · espera até 10 minutos\
Alguém aceitou?\
Próxima onda · no máximo 3 ondas\
Vaga preenchida · agendamento criado na hora\
Tentativa expira · a Fran avisa o barbeiro\
não\
sim\
não\
sim\
ainda há onda\
sem ondas

Cada onda chama 3 clientes; quem responde depois de a vaga ser preenchida recebe outros horários.

- [ ] **3.6 Gatilho.** Cancelamento ou falta de um horário que começa entre 30 minutos e 48 horas à frente. Aparece o aviso “Deseja tentativa de encaixe?” com três botões: “Sim”, “Agora não” e “Sempre tentar sozinha”.
- [ ] **3.7 Quem pode ser chamado.** Aceita mensagens, não é contato pessoal, está fora da lista negra, não tem horário futuro, não recebeu mensagem proativa nos últimos 7 dias, está “na época” ou “atrasado” e o serviço habitual cabe na vaga.
- [ ] **3.8 Ordem de chamada.** Pontuação: atraso em relação ao ciclo (40%), mesmo barbeiro da vaga (20%), costuma vir nesse dia e turno (15%), já aceitou encaixe antes (15%), confiança do ciclo (10%).
- [ ] **3.9 Ondas.** 3 clientes por onda. Espera de 10 minutos entre ondas, ou 5 se a vaga começa em menos de 3 horas. No máximo 3 ondas, 9 convites.
- [ ] **3.10 Mensagem.** Escrita pela IA no jeito do barbeiro, diferente para cada cliente, citando o hábito dele. Exemplo: “Fala, Pedro! Lembrei de você: faz uns 15 dias do teu corte. Tive uma desistência hoje às 11h, quer que eu te encaixe?”
- [ ] **3.11 Vaga garantida.** O primeiro “sim” leva. A função `reservar_tapa_furo` muda o status e cria o agendamento na mesma transação. Quem responder depois recebe “acabou de preencher, mas tenho estes horários”, com 3 opções.
- [ ] **3.12 Paradas.** Vaga preenchida, menos de 30 minutos para o horário, 9 convites enviados, horário de silêncio ou o barbeiro tocou em “parar”.
- [ ] **3.13 Rodada com desconto.** Desligada por padrão. Se ninguém aceitar e o dono definiu um teto, a onda seguinte recebe o desconto. Ele entra na comanda como promoção “tapa-furo”.
- [ ] **3.14 Ao vivo na agenda.** Sobre a vaga aparece um cartão: “Fran chamando: João (enviado), Pedro (respondendo), Lucas (não pode)” e, no fim, “Pedro aceitou. Vaga preenchida.”
- [ ] **3.15 Histórico.** Tela com cada tentativa, quem foi chamado e a taxa de sucesso.

### Retorno e pós-corte

- [ ] **3.16 Retorno diário.** Entre 9h e 11h, a Fran chama quem está atrasado há 2 dias ou mais e sem horário marcado, primeiro os de confiança alta. A mensagem propõe 2 horários no dia e turno em que o cliente costuma vir.
- [ ] **3.17 Sumidos.** Uma mensagem ao passar de 2 ciclos e outra 30 dias depois. Depois disso, para.
- [ ] **3.18 Pós-corte.** 2 horas depois da comanda fechada: agradecimento e pesquisa de 1 a 5. Nota 4 ou 5: agradece e, se não há próximo horário, propõe a data do ciclo (“te deixo marcado dia 12, mesmo horário?”). Nota 1 a 3: pede desculpa, pergunta o que houve e avisa o dono na hora.
- [ ] **3.19 Avaliação no Google.** Para todos que respondem à pesquisa, com texto neutro e sem brinde: o Google proíbe tanto a avaliação incentivada quanto pedir só a quem gostou.

### Lista negra

- [ ] **3.20 Regra.** 2 faltas em 90 dias (ajustável) colocam o cliente na lista. O dono escolhe o efeito: exigir sinal (Etapa 7), não marcar por WhatsApp nem link, ou só mostrar o aviso na ficha. Sai da lista por decisão do dono ou depois de 3 comparecimentos.
- [ ] **3.21 Tela “Lista negra”**, com o histórico de faltas de cada um.

### Dinheiro recuperado

- [ ] **3.22 Cartão no Início.** “A Fran trouxe R$ X este mês”, somando três origens: tapa-furo preenchido, retorno que marcou em até 72 horas depois da mensagem e próximo corte marcado no pós-corte. Só conta o que virou comanda fechada.

### Conferência

1. Criar um cliente com 5 cortes em datas conhecidas e conferir o ciclo com a conta feita à mão.
2. Cancelar um horário de amanhã: o aviso aparece e 3 números de teste recebem mensagens diferentes.
3. Dois números respondem “sim” quase juntos: um leva a vaga, o outro recebe alternativas.
4. Ninguém responde: a segunda onda sai no tempo certo e a tentativa expira no limite.
5. Rodada com desconto ligada: a comanda sai com o desconto certo.
6. Retorno diário com o relógio simulado: ninguém recebe duas mensagens proativas em 7 dias.
7. Pesquisa com nota 2 avisa o dono e não pede avaliação.
8. Duas faltas colocam o cliente na lista negra e o efeito escolhido vale no WhatsApp.

## Etapa 4: financeiro completo

Ao fim desta etapa o dono fecha o acerto de cada barbeiro em um toque, acompanha metas, controla estoque e despesas e vê o lucro do mês.

### Comissão

- [ ] **4.1 Migração** do grupo “Financeiro e estoque”.
- [ ] **4.2 Qual percentual vale.** Serviço: exceção do barbeiro naquele serviço, depois o percentual do serviço, depois o padrão do barbeiro. Produto e bebida: percentual do produto, depois o padrão do barbeiro para vendas.
- [ ] **4.3 Sobre qual valor.** O dono escolhe: valor cheio, valor depois do desconto (padrão) ou valor depois do desconto e da taxa do cartão.
- [ ] **4.4 Casos especiais.** Gorjeta é 100% do barbeiro e fica fora da comissão. Item de cortesia (prêmio de promoção) paga comissão sobre o preço cheio por padrão; o dono pode zerar.
- [ ] **4.5 Modelos de contrato.** Comissão por percentual; aluguel de cadeira (o barbeiro fica com tudo e paga um valor fixo por semana ou mês); salário fixo, com comissão opcional.
- [ ] **4.6 Fechamento.** Semanal, quinzenal ou mensal, por barbeiro. A tela mostra itens, comissão, gorjetas, vales e o líquido. “Pagar” trava os itens e grava a data. Recibo em PDF, enviado ao barbeiro pelo WhatsApp.
- [ ] **4.7 Relatório de cota-parte.** Separa a parte do salão e a do profissional, no formato pedido pela Lei do Salão Parceiro, para o contador.
- [ ] **4.8 Vales.** Lançar adiantamento; ele desconta no próximo fechamento. Limite ajustável.

### Metas

- [ ] **4.9 Tipos.** Faturamento, produtos, bebidas, ticket médio ou um serviço específico; da barbearia ou de cada barbeiro; por semana ou mês.
- [ ] **4.10 Na tela.** Barra de progresso no Início de cada barbeiro, com “faltam R$ 320 para a meta”. Prêmio opcional entra sozinho no fechamento. Ranking da equipe, se o dono ligar.

### Estoque e despesas

- [ ] **4.11 Estoque.** Entrada com custo, baixa automática na venda, uso interno (pomada da bancada, lâminas), ajuste e perda. Custo médio por produto. Contagem rápida de inventário.
- [ ] **4.12 Alerta de mínimo.** No Início e no WhatsApp do dono, com lista de compras sugerida.
- [ ] **4.13 Despesas.** Categorias prontas (aluguel, energia, água, internet, produtos, marketing, taxas, impostos, outros). Despesa recorrente se lança sozinha todo mês. Contas a pagar com lembrete.
- [ ] **4.14 Taxas.** Cadastro da taxa de débito, crédito e Pix, para calcular o líquido.

### Visão do dono e do barbeiro

- [ ] **4.15 Resultado do mês.** Faturamento menos comissões, custo dos produtos, despesas e taxas. Mostra lucro, margem e a comparação com o mês anterior.
- [ ] **4.16 Relatórios.** Por barbeiro, serviço, produto, forma de pagamento, hora do dia e dia da semana. Exporta em CSV e PDF.
- [ ] **4.17 “Meu dia” do barbeiro.** Agenda, comandas, comissão acumulada, gorjetas e meta.
- [ ] **4.18 Resumo diário.** Às 20h o dono recebe no WhatsApp: faturado, atendimentos, ticket, destaque do dia e os horários vagos de amanhã.

### Conferência

1. Três cenários de comissão (padrão, exceção por serviço, exceção por barbeiro) batem com a conta feita à mão.
2. Fechamento com vale e gorjeta dá o líquido certo e trava os itens.
3. Barbeiro em aluguel de cadeira não gera comissão e gera a cobrança do aluguel.
4. Meta batida lança o prêmio no fechamento.
5. Entrada, venda e uso interno movem o estoque; o alerta de mínimo dispara.
6. O resultado do mês confere com a soma manual das comandas e despesas.
7. Um barbeiro não enxerga a comissão do outro.

## Etapa 5: promoções montadas pela IA

Ao fim desta etapa o dono descreve a promoção com as próprias palavras e a Fran configura, simula e põe para rodar. Ela não programa: monta uma regra com peças prontas, e avisa quando falta uma peça.

### As peças

| Peça | Opções |
| --- | --- |
| Gatilho | A cada N serviços; valor gasto acumulado; indicação; aniversário; dia da semana; faixa de horário; primeira visita; voltou em até X dias; ficou X dias sem vir; compra de produto; serviços juntos (combo); assinante do clube; data especial; horário vago de última hora |
| Condição | Serviço; barbeiro; dia e horário; valor mínimo; forma de pagamento; tipo de cliente (novo, recorrente, assinante); unidade |
| Prêmio | Serviço grátis; desconto em percentual; desconto em reais; cashback; produto ou bebida de brinde; serviço extra; pontos |
| Aviso | Na tela ao abrir a comanda ou marcar; WhatsApp quando ganha; WhatsApp quando falta 1; lembrete antes de expirar |
| Limite | Por cliente; total; validade do prêmio; acumula ou não com outras; início e fim |

### Tarefas

- [ ] **5.1 Migração** do grupo “Promoções”, com o formato da regra descrito em `docs/regra-promocao.json` e a função `validar_regra`.
- [ ] **5.2 Motor.** Função `promo_avaliar`, chamada em três momentos: ao fechar a comanda (soma o progresso e gera o prêmio), ao abrir a comanda ou marcar horário (mostra prêmios e promoções que valem) e na rotina diária (aniversário, tempo sem vir, expiração).
- [ ] **5.3 Prêmio na comanda.** Entra como item com desconto e o `promocao_id`. Cashback vira forma de pagamento. Quando duas promoções não acumulam, vale a melhor para o cliente e a tela mostra qual.
- [ ] **5.4 Função `promo_ia`.** Recebe texto ou áudio do dono. Devolve a regra, um resumo em português simples e no máximo 2 perguntas se faltar informação.
- [ ] **5.5 Quando falta peça.** A Fran explica o mais próximo que consegue fazer, grava o pedido em `promo_pecas_pedidas` e não inventa. O Claude revisa esses pedidos a cada sessão e cria a peça se fizer sentido.
- [ ] **5.6 Simulação antes de ativar.** A regra roda sobre as comandas dos últimos 90 dias: “14 clientes teriam ganho 1 corte, com custo de R$ 700 em cortesias; 31 clientes estão a 1 corte do prêmio.” Mostra 3 clientes reais como exemplo. O dono aprova ou ajusta.
- [ ] **5.7 Tela “Promoções”.** Ativas, pausadas e encerradas, cada uma com participantes, prêmios dados e faturamento. Dois botões: “Criar com a Fran” (conversa) e “Escolher modelo”.
- [ ] **5.8 Avisos.** Aviso na tela ao abrir a comanda (“este cliente ganhou 1 corte”). A atendente do WhatsApp conhece os prêmios do cliente e oferece o uso.
- [ ] **5.9 Indicação.** Cada cliente tem um código. A atendente pergunta ao cliente novo quem indicou. O prêmio libera quando o indicado conclui o primeiro atendimento.
- [ ] **5.10 Cashback.** Saldo na ficha, validade, uso parcial e extrato.
- [ ] **5.11 Biblioteca.** Carregar os 30 modelos abaixo em `promocao_modelos`; ativar leva 2 toques.

### Os 30 modelos prontos

1. Fidelidade: a cada 5, ganha 1
2. Fidelidade: a cada 10, ganha 1
3. Cashback em todo corte
4. Indique e ganhe (os dois ganham)
5. Aniversariante do mês
6. Primeira visita
7. Pai e filho
8. Combo corte e barba
9. Dia fraco (terça ou quarta)
10. Horário vago
11. Traga um amigo
12. Voltou em até 20 dias
13. Sumido volta
14. Pacote de 4 cortes (usa a Etapa 7)
15. Cerveja no combo
16. Produto com desconto no dia do corte
17. Desconto progressivo por serviço
18. Cartela de pontos
19. Estudante
20. Convênio com empresa
21. Dia dos Pais
22. Black Friday
23. Natal e fim de ano
24. Dia do noivo
25. Assinante paga menos em produto
26. Sobrancelha grátis no terceiro corte
27. Desconto no Pix
28. Leve 3, pague 2 em produtos
29. Vale-presente com bônus
30. Pontualidade: chegou no horário 5 vezes

Dois tipos ficam de fora de propósito: sorteio (exige autorização do governo) e brinde em troca de avaliação no Google (proibido pelo Google).

### Conferência

1. Escrever “a cada 5 cortes o cliente ganha 1”: a regra sai certa, a simulação aparece e a promoção ativa.
2. Fechar 5 comandas do mesmo cliente: na sexta, o aviso aparece e o corte sai grátis.
3. Cashback de 10%: o saldo entra, é usado em parte e expira na data.
4. Indicação completa: os dois ganham depois do primeiro atendimento do indicado.
5. Duas promoções que não acumulam: vale a melhor.
6. Pedir “sorteio de uma moto”: a Fran explica que não faz e registra o pedido.
7. Dez descrições diferentes, por texto e por áudio, viram regras válidas no teste automático.

## Etapa 6: mentor

Ao fim desta etapa cada barbearia tem uma nota de saúde, vê o maior furo em reais, sabe se o preço está abaixo da própria cidade e recebe uma missão por semana. O mentor é o que segura a assinatura.

### Indicadores

Calculados todo dia às 03:00 para duas janelas: 7 dias (alerta) e 30 dias (diagnóstico).

| Indicador | Conta |
| --- | --- |
| Ticket médio | Faturamento sem gorjeta ÷ comandas fechadas |
| Ticket sobre o corte | Ticket médio ÷ preço do corte principal. Abaixo de 1,15 está “colado no corte” |
| Produtos por 100 clientes | Cosméticos vendidos ÷ comandas × 100 |
| Bebidas por 100 clientes | Bebidas vendidas ÷ comandas × 100 |
| Combos | Comandas com 2 serviços ou mais ÷ comandas |
| Ocupação | Minutos atendidos ÷ minutos de jornada, sem os bloqueios |
| Retorno | Dos clientes atendidos entre 31 e 60 dias atrás, quantos voltaram dentro do próprio ciclo mais 50% |
| Saiu com horário marcado | Atendimentos com próximo horário criado em até 24 horas ÷ atendimentos |
| Faltas | Faltas ÷ horários que chegaram ao dia |
| Clientes novos | Primeira comanda no período |
| Preço contra a região | Preço do serviço ÷ preço do meio da cidade |

### Referências de partida

Não existe base brasileira confiável para tudo. Estes números entram em `mentor_referencias` com fonte, data e força, e aparecem na tela como “referência de mercado”.

| Indicador | Referência | Fonte | Força |
| --- | --- | --- | --- |
| Preço do corte, capitais | R$ 40 no meio, de 64 barbearias em 6 capitais (set/2026) | [Irrivio](https://irrivio.com/blog/tabela-de-precos-barbearia-brasil) | Média |
| Preço em Itajaí | Corte R$ 50, barba R$ 45, combo R$ 95, de 13 barbearias (dez/2026) | Levantamento próprio no Booksy e no AppBarber | Média |
| Ticket médio | R$ 45 a R$ 90 | [Faculdade do Empreendedor](https://faculdadedoempreendedor.com.br/blog/vale-a-pena-abrir-barbearia/) | Fraca |
| Ocupação | 62% na média dos EUA; mediana de 56%, com as melhores perto de 75% | [SQUIRE](https://getsquire.com/barbershop-trends-insights-report) e [Zenoti](https://www.zenoti.com/thecheckin/salon-and-barbershop-metrics-guide) | Boa, mas dos EUA |
| Saiu com horário marcado | Abaixo de 50% é sinal de alerta | [SQUIRE](https://getsquire.com/business-edge/mid-year-financial-review) | Média, dos EUA |
| Faltas | 4% de faltas e 4% de cancelamentos | [Zenoti](https://www.zenoti.com/thecheckin/barbershop/barbershop-trends-2026) | Boa, da América do Norte |
| Intervalo entre visitas | 48,5 dias | [SQUIRE](https://getsquire.com/barbershop-trends-insights-report) | Boa, dos EUA |
| Produtos | 8 a 12 em cada 100 clientes | [PulseRevOps](https://pulserevops.com/industry-kpis/ik0408) | Fraca |
| Margem líquida | 20% a 35% | [Faculdade do Empreendedor](https://faculdadedoempreendedor.com.br/blog/vale-a-pena-abrir-barbearia/) | Fraca |
| Bebidas | Sem dado confiável |  | Nenhuma |

- [ ] **6.1 Conferir antes de carregar.** Abrir de novo cada fonte, confirmar o número e a data, e só então gravar. O que não confirmar não entra.

### De onde vem a comparação

1. **No começo:** as referências acima e o preço pesquisado na cidade.
2. **Depois de 30 dias de uso:** a barbearia contra ela mesma (este mês contra o anterior).
3. **Com base de assinantes:** mediana anônima das barbearias Fran parecidas. Só liga com pelo menos 10 barbearias na cidade ou 30 no estado, no mesmo nível de preço. Nenhuma barbearia é identificada.

Até a fase 3, a Fran nunca diz “seu concorrente vende mais”. Ela diz “a referência de mercado é” e mostra a fonte.

### Preço da região

- [ ] **6.2 Função `precos_regiao`.** Entrada: cidade, estado e bairro. Se já existe coleta da cidade com menos de 30 dias, usa. Senão, um modelo com busca na web procura tabelas de preço públicas de barbearias da cidade e extrai nome, bairro, serviço, preço e endereço da página.
- [ ] **6.3 Limpeza.** Padronizar o serviço em `corte`, `barba`, `corte_barba`, `sobrancelha`, `pezinho` e `pigmentacao`. Usar o preço do corte comum (não o infantil, o “só máquina” nem o “com fulano”). Uma linha por barbearia. Quando a mesma barbearia aparece com dois preços, fica o da página mais recente.
- [ ] **6.4 Cálculo.** Preço do meio e faixa onde está a metade das barbearias. Mínimo de 5 barbearias para mostrar. Com menos, juntar as cidades vizinhas e dizer quais entraram.
- [ ] **6.5 Parecidas.** Comparar também por nível (popular, intermediária, premium, definido pela faixa de preço) e por bairro quando houver 5 ou mais no bairro.
- [ ] **6.6 Na tela.** A pesquisa aparece acontecendo: “Procurando barbearias em Itajaí… 13 encontradas… calculando.” Refaz sozinha todo mês.
- [ ] **6.7 Concorrentes do dono.** Ele cadastra nome e preços dos que conhece; entram na comparação.
- [ ] **6.8 Aviso ao definir preço.** Ao cadastrar ou mudar um serviço: “Em Itajaí o preço do meio é R$ 50 (13 barbearias, dez/2026). Você está 30% abaixo.” Mostra quanto entra a mais por mês subindo R$ 5 e sugere subir em degraus. Nunca bloqueia.

### Nota de saúde

- [ ] **6.9 Cálculo.** Nota de 0 a 100. Cada indicador pontua entre um piso (zero) e um alvo (pontuação cheia):

| Indicador | Peso | Piso | Alvo |
| --- | --- | --- | --- |
| Ocupação | 25 | 40% | 75% |
| Ticket sobre o corte | 20 | 1,0 | 1,5 |
| Retorno | 20 | 40% | 70% |
| Saiu com horário marcado | 10 | 20% | 60% |
| Produtos por 100 clientes | 10 | 3 | 20 |
| Faltas | 10 | 12% | 4% |
| Preço contra a região | 5 | 30% abaixo | No preço do meio |

Pisos e alvos são o ponto de partida do plano. Revisar com dados reais depois de 60 dias de uso.

- [ ] **6.10 Maior furo em reais.** Para cada indicador abaixo do alvo, estimar o que falta por mês. Exemplo: “Você vendeu 10 produtos para 100 clientes. Chegando a 20, com produto de R$ 45, entram mais R$ 450.” Mostrar o maior, sempre com a palavra “estimativa”.
- [ ] **6.11 Tela “Mentor”.** Nota grande com cor e tendência; um cartão por indicador com “você”, “referência”, fonte e data; o furo em reais; a missão da semana; histórico da nota.

### Missões e correção

- [ ] **6.12 Missão da semana.** Uma por vez, escolhida pelo maior furo, de uma biblioteca de 5 missões por indicador. Exemplos: “ofereça sobrancelha em todo corte”, “marque o próximo horário antes de o cliente levantar”, “ofereça pomada a todo cliente de corte”. No fim da semana a Fran mostra a base, a meta e o resultado.
- [ ] **6.13 Botão “Corrigir”.** Abre a ação pronta: criar o combo, criar a promoção (Etapa 5), criar a meta do barbeiro (Etapa 4) ou ligar a automação que falta.
- [ ] **6.14 Mentor no WhatsApp.** Segunda-feira às 8h, o dono recebe a nota, o furo da semana e a missão.
- [ ] **6.15 Base de assinantes.** Rotina mensal que calcula as medianas anônimas por cidade, estado e nível, e só grava quando a amostra mínima existe.

### Conferência

1. Com a barbearia de exemplo, cada indicador bate com a conta feita à mão.
2. `precos_regiao` para Itajaí devolve valores próximos de R$ 50, R$ 45 e R$ 95, com os endereços das páginas.
3. Uma cidade pequena, com menos de 5 barbearias, usa as vizinhas e avisa.
4. Cadastrar corte a R$ 35 em Itajaí mostra o aviso de 30% abaixo.
5. A nota muda ao simular melhora de um indicador; o maior furo troca de lugar.
6. A missão da semana fecha com resultado medido.
7. Nenhuma tela mostra número de referência sem fonte e data.

## Etapa 7: pagamentos

Ao fim desta etapa a barbearia recebe pelo sistema: sinal por Pix, clube de assinatura com cobrança recorrente, pacotes, vale-presente e gorjeta. O dinheiro cai direto na conta da barbearia; a Fran nunca segura dinheiro de ninguém.

### Camada de pagamento

- [ ] **7.1 Migração** do grupo “Pagamentos e clube”.
- [ ] **7.2 Ler a documentação atual.** Antes de programar, abrir a documentação do Mercado Pago para Pix, assinaturas e autorização de contas de terceiros. Registrar no diário o que existe hoje. Não programar de memória.
- [ ] **7.3 Interface única.** Cinco operações: criar cobrança Pix, criar link de cartão, criar assinatura, estornar e receber aviso. O Mercado Pago é o primeiro adaptador, no padrão da função `pay` da Jesse. Trocar de provedor depois não mexe no resto do sistema.
- [ ] **7.4 Funções `pay` e `pay_hook`.** Criam a cobrança e recebem o aviso, sem repetição. Uma rotina a cada 10 minutos confere as cobranças pendentes.
- [ ] **7.5 Tela “Conectar pagamento”.** A barbearia autoriza a própria conta, com passo a passo.

### Sinal e falta

- [ ] **7.6 Quando exigir sinal.** O dono escolhe: sempre, só cliente novo, só lista negra, só horário de pico ou nunca. Valor em percentual ou fixo.
- [ ] **7.7 Fluxo.** Ao marcar (pela Fran, pelo link ou pelo painel), o horário fica “aguardando sinal” por 15 minutos. O cliente recebe o Pix copia e cola no WhatsApp. Pagou: confirma. Não pagou: a vaga é liberada e ele é avisado.
- [ ] **7.8 Destino do sinal.** Abate na comanda. Cancelou com a antecedência mínima (padrão de 12 horas): devolve ou vira crédito, à escolha do dono. Cancelou em cima da hora ou faltou: fica como taxa.
- [ ] **7.9 Exceções.** O dono pode isentar clientes antigos, um a um.

### Clube de assinatura

- [ ] **7.10 Planos.** Nome, preço e benefícios: serviços incluídos (ilimitado, 4 cortes, corte e barba), limite por semana ou mês, dias e horários permitidos, desconto em produtos e prioridade no tapa-furo.
- [ ] **7.11 Adesão.** Link de assinatura com cartão recorrente. Para Pix, a Fran envia a cobrança 3 dias antes do vencimento.
- [ ] **7.12 Uso.** A agenda e a atendente sabem que o cliente é assinante e não cobram o serviço incluído. A comanda lança a forma “assinatura” e soma o uso.
- [ ] **7.13 Atraso.** Cobrança falhou: 3 tentativas em 7 dias, com aviso da Fran. Depois, benefícios suspensos até regularizar.
- [ ] **7.14 Repasse ao barbeiro.** O dono escolhe: valor fixo por atendimento de assinante, ou um “pote” (percentual da receita do clube dividido pelos atendimentos de assinantes no mês).
- [ ] **7.15 Proteção da agenda.** Limite de assinantes por horário de pico, para o clube não tomar as vagas de quem paga avulso.
- [ ] **7.16 Painel do clube.** Assinantes ativos, receita recorrente, cancelamentos, uso médio e assinantes que não estão usando (a Fran chama antes de cancelarem).
- [ ] **7.17 Gestão.** Pausar, cancelar, trocar de plano e importar os assinantes atuais por planilha.

### Pacotes, vale-presente e gorjeta

- [ ] **7.18 Pacotes.** N serviços com validade. Saldo na ficha, uso na comanda, aviso quando resta 1 e antes de vencer.
- [ ] **7.19 Vale-presente.** Compra por link com Pix, código único, envio ao presenteado pelo WhatsApp, uso parcial e validade.
- [ ] **7.20 Pix na comanda.** QR code na tela; a comanda fecha sozinha quando o pagamento cai.
- [ ] **7.21 Gorjeta.** Botões de 5%, 10%, 15% e “outro” na tela de pagamento. Gorjeta por link no pós-corte, desligada por padrão.
- [ ] **7.22 “A receber” do barbeiro.** Tela com o que ele tem a receber e botão “pedir adiantamento”, que vira um vale para o dono aprovar.

### Conferência

Tudo na conta de teste do provedor:

1. Sinal pago confirma o horário; não pago libera em 15 minutos.
2. Assinatura criada, renovada, com falha e suspensa.
3. Uso do plano respeita limite e dias permitidos.
4. Repasse ao barbeiro certo nos dois modelos.
5. Pacote e vale-presente usados em parte.
6. Gorjeta inteira para o barbeiro.
7. Aviso repetido do provedor não duplica o pagamento.

## Etapa 8: fila, totem e agendamento público

Ao fim desta etapa o cliente marca sozinho por um link, quem chega sem hora entra numa fila justa e um tablet na recepção faz o check-in.

### Agendamento por link

- [ ] **8.1 Migração** do grupo “Fila e totem”.
- [ ] **8.2 Página pública.** Endereço `frania.com.br/b/<slug>`, com logo e cores da barbearia. Fluxo: serviço, barbeiro ou “qualquer um”, dia e horário. Mostra preço e duração.
- [ ] **8.3 Identificação.** Telefone com código de 4 dígitos enviado pelo WhatsApp, para evitar agendamento falso. Cliente novo informa o nome.
- [ ] **8.4 Depois de marcar.** Página “meus horários” para remarcar e cancelar, e botão para salvar na agenda do celular. Se a política exigir, pede o sinal.
- [ ] **8.5 Proteção.** Limite de tentativas por telefone e por endereço de rede. O horário fica reservado por 5 minutos durante o fluxo.
- [ ] **8.6 Divulgação.** Link para a bio do Instagram, passo a passo para o botão “Agendar” do Perfil da Empresa no Google e um QR code em PDF com a marca, para imprimir.
- [ ] **8.7 Dados para o Google.** A página publica os dados estruturados da barbearia (nome, endereço, serviços, preços), para aparecer melhor na busca.

### Fila e rodízio

- [ ] **8.8 Entrar na fila.** Pela recepção, pelo totem, por QR code na porta ou pelo WhatsApp (a atendente informa a espera e coloca na fila).
- [ ] **8.9 Previsão de espera.** Soma das durações à frente dividida pelos barbeiros livres, respeitando quem tem horário marcado. A fila só ocupa o buraco que não atrasa o próximo agendado.
- [ ] **8.10 Avisos.** WhatsApp com “você é o próximo” e “pode vir”.
- [ ] **8.11 Tela de TV.** Endereço `/tv/<token>` com a fila e o próximo em letras grandes.
- [ ] **8.12 Rodízio.** A vez entre barbeiros para cliente sem preferência. Quem atendeu vai para o fim. Quem está ocupado ou em pausa é pulado sem perder a vez (ajustável). O barbeiro pode passar a vez. Histórico visível à equipe, para não haver discussão.

### Totem

- [ ] **8.13 Tela do totem.** Endereço `/totem/<token>`, em tablet e tela cheia. Quatro botões: “Tenho horário” (check-in pelo telefone, avisa o barbeiro), “Entrar na fila”, “Clube” (assinar ou consultar) e “Pagar” (Pix da comanda).
- [ ] **8.14 Segurança do totem.** Não mostra dados de outros clientes. Volta ao início depois de 30 segundos parado. O token pode ser revogado pelo dono.
- [ ] **8.15 Check-in.** Grava a hora de chegada no agendamento. Mede pontualidade (usada na promoção 30) e o tempo real de espera, que vira indicador informativo no mentor.

### Conferência

1. Marcar pelo link como cliente novo e como cliente antigo; remarcar e cancelar em “meus horários”.
2. Código errado 5 vezes bloqueia o telefone por um tempo.
3. Três pessoas na fila com 2 barbeiros: a previsão bate e o rodízio segue a ordem.
4. Um agendado chega: a fila não passa na frente dele.
5. Check-in pelo totem avisa o barbeiro; pagamento por Pix fecha a comanda.
6. A tela de TV atualiza sozinha.

## Etapa 9: inteligência

Ao fim desta etapa o dono comanda a barbearia falando com a Fran, ela aprende o jeito de cada barbeiro, aproveita o histórico do WhatsApp e mostra a barbearia ao vivo. São ideias que deram certo na Jesse, refeitas dentro da Fran, sem ligação entre os dois sistemas.

### Dono fala com a Fran

- [ ] **9.1 Função `dono`.** Mensagem do número do dono ou do gerente entra no modo dono. Lembra as últimas 50 mensagens. Aceita texto e áudio; responde em texto ou áudio, à escolha. Não se apresenta a cada resposta.
- [ ] **9.2 Manual interno.** O prompt `fran_manual` descreve o sistema inteiro: o que dá e o que não dá para fazer pelo WhatsApp. Regra fixa: toda função nova atualiza o manual na mesma publicação.
- [ ] **9.3 Ordens.**

| Tipo | Exemplos |
| --- | --- |
| Agenda | “Fecha minha sexta à tarde”; “encaixa o Pedro amanhã às 10”; “cancela o das 15h” |
| Consulta | “Quanto vendi hoje?”; “quem falta confirmar amanhã?”; “quem está na hora de voltar?” |
| Financeiro | “Lança R$ 200 de vale para o Lucas”; “lança a conta de luz, R$ 380” |
| Vendas | “Cria uma promoção de terça”; “tenta encaixe no horário das 11” |
| Ajuste da atendente | “Fala mais informal”; “não ofereça horário antes das 9” (muda o prompt de verdade, com versão) |
| Mentor | “Como estou este mês?” |

- [ ] **9.4 Confirmação.** Ação que afeta mais de 3 clientes ou mexe em preço pede “confirma?” antes de executar.
- [ ] **9.5 Barbeiro também fala.** Com alcance só dele: minha agenda, minha comissão, bloquear meu horário.

### Voz

- [ ] **9.6 Falar ao vivo.** Botão de microfone no painel e modo mãos livres em “Meu dia”: “Fran, quem é o próximo?”, “abre a comanda do Pedro”, “lança uma pomada”. É opcional; mostra o custo estimado antes de ligar e mede o uso em `voz_sessoes`.
- [ ] **9.7 Áudio para o cliente.** A Fran pode responder em áudio quando o cliente manda áudio. Desligado por padrão.

### Aprender e aproveitar o histórico

- [ ] **9.8 Testar o histórico.** Verificar se a Evolution, na versão fixada, entrega as conversas antigas ao conectar. Se não entregar, importar por arquivo de conversa exportada ou planilha, e registrar a limitação no diário e na tela.
- [ ] **9.9 Função `historico`.** Lê de 30 a 60 dias de conversas classificadas como barbearia. Cria os clientes (nome e telefone). Estima cortes passados a partir das mensagens de agendamento e calcula um primeiro ciclo, marcado como “estimado pelo histórico”, com confiança baixa.
- [ ] **9.10 Oportunidades.** Lista de quem sumiu e de quem pediu horário e ficou sem resposta, com botão para a Fran retomar.
- [ ] **9.11 Função `aprender`.** Extrai o jeito de falar do barbeiro (saudação, gírias, emojis, tamanho das frases, como confirma horário) e as respostas às perguntas mais comuns. Se já existe configuração, compara e pergunta: “Encontrei 4 melhorias. Atualizar?”, com os botões “Sim, atualizar” e “Manter como está”.
- [ ] **9.12 Visual.** A leitura aparece na tela: grade de conversas sendo lidas, contador e o bloco “Jeito de falar” se formando.

### Barbearia visual

- [ ] **9.13 Tela ao vivo.** Cada cadeira com o avatar do barbeiro (aparência escolhida no cadastro), o cliente atual, o cronômetro do atendimento e o próximo. Cadeira vazia pulsa. Tapa-furo em andamento aparece sobre a cadeira. A fila fica ao lado. Tocar na cadeira abre a comanda.

### Melhoria contínua

- [ ] **9.14 Botão “Otimização”.** Disponível a cada 3 dias: aceso quando pode, apagado quando não. Faz uma auditoria crítica das conversas da Fran (agendamento perdido, resposta longa, cliente sem resposta, horário mal oferecido) e lista melhorias com caixas de seleção. As escolhidas entram no prompt, com versão.
- [ ] **9.15 Materiais.** Fotos de cortes, tabela de preços e localização. A atendente envia quando o cliente pede (“manda foto de degradê”).
- [ ] **9.16 Recepção e Fran no mesmo número.** “Quero falar com o Pedro” marca a conversa como aguardando aquele barbeiro e avisa.

### Conferência

1. Doze ordens do dono, metade por áudio, executadas certo.
2. “Cancela todos de amanhã” pede confirmação.
3. O barbeiro não consegue consultar o faturamento da casa.
4. Falar ao vivo abre uma comanda e lança um item.
5. Depois de `aprender`, as mensagens ficam com o jeito do barbeiro (comparar antes e depois).
6. O histórico cria clientes e oportunidades, ou a limitação está registrada.
7. A barbearia visual reflete uma mudança em até 2 segundos.
8. A Otimização aplica as melhorias escolhidas e grava a versão.

## Etapa 10: funções de fora do Brasil

Ao fim desta etapa a Fran tem o que os melhores sistemas dos Estados Unidos e da Europa oferecem e que não apareceu nos sistemas brasileiros pesquisados: agenda que se reorganiza, preço que acompanha o movimento, memória do corte, simulador e perguntas sobre o negócio.

### Agenda inteligente

- [ ] **10.1 Horários que colam.** Ao sugerir horários, a Fran prefere os que encostam em outro agendamento, para não sobrar buraco de 15 minutos. Vale para a atendente, o link e o painel. Sempre ligado.
- [ ] **10.2 Agenda que se reorganiza.** Desligada por padrão. O cliente quer o barbeiro A num horário cheio: a função `reatribuir` procura ali um agendamento sem barbeiro escolhido que possa ir para um barbeiro B livre e que faça o serviço.
- [ ] **10.3 Limites da reorganização.** Nunca move quem escolheu o barbeiro. Só com mais de 2 horas de antecedência. No máximo 1 troca por agendamento. O cliente movido é avisado (“seu horário das 15h continua, agora com o Lucas”) ou consultado antes, à escolha do dono. Toda troca fica em `reatribuicoes`.
- [ ] **10.4 Risco de falta.** Horário de cliente com histórico de falta, marcado há muito tempo e ainda sem confirmar ganha um aviso na agenda, e a Fran confirma duas vezes.

### Preço que acompanha o movimento

- [ ] **10.5 Regras do dono.** Desligado por padrão. Três regras possíveis: pico (por exemplo, sexta das 17h às 20h) com acréscimo; horário vago que começa em menos de 3 horas com desconto; fora do expediente com acréscimo.
- [ ] **10.6 Travas.** O sistema limita a 20% de acréscimo e 30% de desconto. O preço aparece claro antes de confirmar. Horário já marcado não muda de preço. Assinante do clube não é afetado.
- [ ] **10.7 Tapa-furo com preço.** A rodada com desconto da Etapa 3 passa a usar estas regras.
- [ ] **10.8 Efeito.** Relatório com horários vendidos e valor a mais ou a menos por regra.

### Memória do corte

- [ ] **10.9 Registro em 10 segundos.** Ao concluir: fotos (frente, lado, nuca), pente das laterais, degradê (baixo, médio, alto), topo, barba, produtos usados e observação. Botão “igual ao último”.
- [ ] **10.10 Uso.** Galeria por data na ficha. A atendente entende “igual da última vez” e avisa o barbeiro, que vê a ficha ao abrir a comanda. Qualquer barbeiro consegue repetir.
- [ ] **10.11 Permissão.** Foto só é guardada com o “sim” do cliente. Usar no portfólio público pede um segundo “sim”.

### Simulador de corte

- [ ] **10.12 Escolher o modelo.** Testar 2 modelos de edição de imagem com 10 selfies de teste. Medir custo e qualidade, escolher e registrar no diário.
- [ ] **10.13 Fluxo.** O cliente manda a selfie pelo WhatsApp ou pela página (QR code na barbearia) e escolhe entre 20 estilos. A função `simular_corte` devolve a prévia em até 1 minuto. “Quero esse” marca o horário e anexa a referência na ficha.
- [ ] **10.14 Cuidados.** Aviso de consentimento antes do envio e a frase “é uma simulação; o resultado real depende do cabelo”. Limite por plano e de 3 por cliente por dia. Selfie e resultado são apagados em 7 dias, salvo se o cliente guardar na ficha.

### Pergunte ao seu negócio

- [ ] **10.15 Perguntas em português.** No painel e no WhatsApp do dono: “qual barbeiro vendeu mais produto este mês?”, “qual é meu melhor dia da semana?”, “quantos clientes novos em dezembro?”.
- [ ] **10.16 Como funciona.** Cerca de 25 consultas seguras e com parâmetros, que a IA escolhe e combina. Não existe consulta livre ao banco. A resposta traz o número, a comparação com o período anterior e, quando ajuda, um gráfico pequeno.
- [ ] **10.17 Quando não sabe.** Diz que ainda não tem essa resposta e registra a pergunta, que vira candidata a nova consulta.

### Dinheiro recuperado, versão completa

- [ ] **10.18 Tela própria.** Mês a mês, por origem, com a lista de cada caso (cliente, data, valor). Mostra quantas vezes a Fran se pagou no mês. “Faltas evitadas” aparece à parte, marcada como estimativa.

### Conferência

1. Com a agenda do barbeiro A cheia, o pedido reorganiza um cliente sem preferência para o barbeiro B e avisa.
2. Cliente que escolheu o barbeiro nunca é movido.
3. Horário de pico mostra o preço maior antes de confirmar; horário já marcado não muda.
4. Ficha do corte registrada em menos de 15 segundos no celular.
5. Simulador devolve a prévia e a selfie some em 7 dias.
6. Dez perguntas ao negócio respondidas com o número certo; uma pergunta fora da lista é recusada com educação.
7. O total de dinheiro recuperado bate com a soma das comandas ligadas.

## Etapa 11: unidades, nota fiscal, divisão de pagamento e app

Esta etapa junta o que depende de empresas de fora: provedor de nota fiscal, provedor de pagamento com divisão e lojas de aplicativo. Duas partes o Claude faz sozinho (várias unidades e app com a marca); as outras começam com pesquisa e esperam contratação ou aprovação.

### O Claude faz sozinho

- [ ] **11.1 Várias unidades.** Seletor de unidade no topo. Agenda, caixa, estoque e fila por unidade. Clientes e clube compartilhados entre as unidades (ajustável). Barbeiro pode atender em mais de uma. Gerente com acesso a uma unidade só.
- [ ] **11.2 Painel da rede.** Faturamento, ocupação e nota do mentor por unidade, lado a lado. Transferência de estoque entre unidades.
- [ ] **11.3 App com a marca (PWA).** Endereço `<slug>.frania.com.br`, com ícone, nome e cores da barbearia. O cliente instala pelo “Adicionar à tela inicial”. Dentro: agendar, meus horários, clube, prêmios e cashback, simulador. Aviso no celular onde o aparelho permitir.
- [ ] **11.4 DNS curinga.** `*.frania.com.br` apontando para a Vercel. Domínio próprio da barbearia como opcional.
- [ ] **11.5 Preparar para assistentes de IA.** Dados estruturados e um arquivo de descrição na página pública, para buscadores e assistentes entenderem serviços, preços e o link de agendamento.

### Começa com pesquisa e depende de terceiros

| Função | Primeiro passo do Claude | Depende de |
| --- | --- | --- |
| Nota fiscal de serviço e de produto | Comparar 3 provedores de emissão por API (candidatos: Focus NFe, NFE.io, PlugNotas): preço por nota, municípios atendidos, modelo Salão-Parceiro | João contratar o provedor; cada barbearia informar CNPJ, inscrição municipal e certificado; um contador validar a regra |
| Divisão de pagamento | Comparar provedores com divisão e subcontas (candidatos: Asaas, Pagar.me, Mercado Pago) e criar o segundo adaptador da camada da Etapa 7 | Conta da barbearia e de cada barbeiro no provedor |
| Saque do barbeiro | Ligar o “a receber” à subconta do barbeiro | Divisão de pagamento ativa |
| Maquininha integrada | Pesquisar a integração da comanda com a maquininha do provedor escolhido | Provedor e aparelho da barbearia |
| App nas lojas | Empacotar o PWA; no iPhone, compilar em nuvem (o João não tem Mac) | Contas de desenvolvedor na Apple e no Google |
| Agendar pelo Google e por assistentes | Levantar os requisitos atuais dos programas de parceria | Aprovação do parceiro; faz sentido só com base de clientes |
| Atendimento por telefone | Estimar o custo por minuto de um número com IA de voz que usa as mesmas ferramentas da atendente | Decisão do João de oferecer como adicional pago |
| Direct do Instagram | Reaproveitar o desenho da Jesse | Aprovação do aplicativo na Meta |

- [ ] **11.6 Nota fiscal.** Depois de contratado: emissão ao fechar a comanda ou em lote; serviço separado de produto; no modelo Salão-Parceiro, nota do salão só sobre a cota-parte dele. Liberar para as barbearias só depois da validação do contador.
- [ ] **11.7 Divisão de pagamento.** Depois de contratado: a parte do barbeiro vai para a conta dele no ato; o fechamento de comissão mostra o que já foi pago pela divisão.
- [ ] **11.8 App nas lojas.** Começar com um único app “Fran”, em que o cliente escolhe a barbearia. App separado por barbearia só se houver pedido que pague a conta.
- [ ] **11.9 Registro das pesquisas.** Cada pesquisa vira uma página em `docs/pesquisas/`, com data, fontes abertas e recomendação.

### Conferência

1. Rede de teste com 2 unidades: caixa, estoque e fila separados; cliente e clube valem nas duas.
2. Gerente de uma unidade não vê a outra.
3. App com a marca instalado num Android e num iPhone, marcando horário.
4. Cada pesquisa entregue com recomendação e custo para o João decidir.
5. Nota fiscal e divisão testadas no ambiente de teste do provedor antes de qualquer barbearia real.

## Etapa 12: venda

Ao fim desta etapa um barbeiro desconhecido entra no site, testa de graça, assina pela Ticto, recebe o acesso e é bloqueado se não renovar, sem o João tocar em nada. As tarefas 12.1 a 12.3 podem ser antecipadas para logo depois da Etapa 3, para colocar barbearias piloto usando.

### Administração

- [ ] **12.1 Painel admin.** Endereço `/admin`, só para os e-mails de administrador (começando por `joaomtd4@gmail.com`). Lista de assinantes com status, plano, vencimento, uso de IA, nota do mentor e último acesso.
- [ ] **12.2 Ações do admin.** Criar barbearia e enviar convite, liberar, bloquear, mudar plano e vencimento, redefinir senha e “entrar como” (modo suporte, com registro em `auditoria`).
- [ ] **12.3 Saúde do sistema.** Erros recentes, fila de envio, conexões caídas, batida da `tick`, custo de IA por barbearia e receita.
- [ ] **12.4 Alarmes.** O João recebe WhatsApp se a `tick` parar, a Evolution cair, a fila travar por mais de 15 minutos, os erros dispararem ou o banco e o disco chegarem perto do limite.

### Planos e cobrança

- [ ] **12.5 Planos.** Estrutura proposta, por tamanho: Solo (1 barbeiro), Equipe (até 5), Casa cheia (até 15) e Rede (várias unidades). Cada plano limita barbeiros, conexões de WhatsApp, uso de IA, simulações de corte e unidades. Os preços são decisão do João.
- [ ] **12.6 Ticto.** Criar o produto “Fran IA” e uma oferta por plano. A função `ticto` recebe todos os eventos, sem repetição.

| Evento da Ticto | O que a Fran faz |
| --- | --- |
| Compra aprovada | Cria a barbearia e o dono, com senha inicial única; envia o acesso por e-mail e por WhatsApp |
| Renovação paga | Estende o vencimento |
| Cobrança atrasada | Avisa o dono e mantém o acesso por 3 dias |
| Cancelamento ou estorno | Bloqueia na data |

- [ ] **12.7 Bloqueio.** Tela com dois botões: renovar e falar com o suporte. Bloqueada, a Fran para as mensagens proativas, mas os lembretes dos próximos 2 dias ainda saem, para não prejudicar o cliente final. Os dados ficam guardados por 90 dias.
- [ ] **12.8 Teste grátis.** 7 dias, sem cartão. Cadastro com nome, WhatsApp, e-mail e cidade. Durante o teste a Fran acompanha o dono pelo WhatsApp: boas-vindas com vídeo no dia 0, “já conectou o WhatsApp?” no dia 1, o que ela já fez no dia 3 e o aviso de fim no dia 6, com o link.

Preços dos concorrentes, para referência: AppBarber a R$ 79,90 para 1 profissional, Trinks a R$ 110 para 1 a 2, BarbeiroApp com IA a R$ 99,90 e BestBarbers a partir de R$ 299, segundo o [comparativo da Hackceleration](https://hackceleration.com/pt/labs/melhor/sistema-para-barbearia) (2026, com posições patrocinadas).

### Ensinar e vender

- [ ] **12.9 Aulas.** O Claude escreve o roteiro de uma aula de 2 a 4 minutos por tela. O João grava. Os links do YouTube entram em `aulas` e o botão “Tutorial” de cada tela abre o vídeo.
- [ ] **12.10 Site de vendas.** Projeto `fran-site`, visual, com bastante foto e cara de feito por web designer. A primeira dobra não tem preço nem botão de compra: ela mostra o dinheiro que escapa pelo furo da agenda. Depois: tapa-furo em ação (animação), atendente no WhatsApp, mentor, promoções, financeiro, depoimentos dos pilotos, planos, teste grátis e perguntas frequentes.
- [ ] **12.11 Rastreio.** Pixel próprio da Fran no site e na Ticto, com UTMs.
- [ ] **12.12 Termos e privacidade.** Rascunho do Claude para os termos de uso e a política de privacidade, incluindo o uso de dados agregados e anônimos pelo mentor. Revisão por advogado antes da venda aberta.
- [ ] **12.13 Suporte.** Um número de suporte em que a própria Fran responde dúvidas de uso com o manual interno e passa para o João o que não souber.

### Piloto e lançamento

- [ ] **12.14 Piloto.** 2 ou 3 barbearias reais, de preferência em Balneário Camboriú ou Itajaí, usando de graça por 30 dias em troca de retorno semanal e depoimento. Implantação acompanhada e correções antes da venda aberta.
- [ ] **12.15 Lista final.** Segurança e LGPD conferidas, backup restaurado em teste, Vercel no plano comercial, limites de cada plano ativos e alarmes testados.

### Conferência

1. Compra de teste na Ticto cria o acesso e entrega e-mail e WhatsApp.
2. Renovação estende; atraso avisa; cancelamento bloqueia.
3. Teste grátis completo, do cadastro ao bloqueio no oitavo dia.
4. O admin executa todas as ações e “entrar como” fica registrado.
5. Parar a `tick` de propósito dispara o alarme no WhatsApp do João.
6. Um backup é restaurado num projeto de teste e os dados conferem.

## Conferência, segurança e LGPD

Nada é publicado sem passar pela lista abaixo, e segurança e privacidade valem desde a Etapa 1, não só no lançamento.

### Antes de cada publicação

1. Os testes do banco passam.
2. A função nova foi chamada com dado válido, inválido e repetido.
3. A tela foi aberta em 380 px e em 1280 px, nos estados vazio, carregando e erro.
4. O consultor de segurança do Supabase não mostra alerta novo.
5. Se o prompt mudou, os roteiros de conversa passam.
6. Nenhuma escrita foi feita no projeto da Jesse.
7. Commit feito e diário atualizado.

### Segurança

- RLS em todas as tabelas. Um teste automático falha se existir tabela sem RLS.
- Funções abertas para fora (`hook`, `pay_hook`, `ticto`, página pública, totem) validam segredo, assinatura ou token, e têm limite de chamadas.
- A chave de serviço do Supabase existe só dentro das funções.
- Tokens de terceiros (Google, pagamento) ficam cifrados.
- O barbeiro não acessa o financeiro da casa nem os dados dos colegas.
- A porta 8090 da VPS fica fechada para fora quando o proxy HTTPS estiver ativo. A chave da Evolution é trocada a cada 90 dias.
- Ambiente de teste não recebe dado real de cliente.

### LGPD

- **Papéis.** A barbearia decide sobre os dados dos clientes dela; a Fran trata esses dados em nome da barbearia. Isso vai escrito nos termos.
- **Dado mínimo.** Nome, telefone e histórico de atendimento. Nenhum documento.
- **Conversa pessoal.** Mensagem classificada como pessoal não tem o texto guardado: fica só o registro de que existiu.
- **Saída.** Toda mensagem proativa pode ser recusada com “sair”, e a recusa vale na hora.
- **Fotos e selfies.** Só com consentimento. Selfie do simulador some em 7 dias.
- **Pedidos do cliente.** Tela para exportar e apagar os dados de um cliente quando ele pedir.
- **Mentor em grupo.** Só números agregados, com amostra mínima e previsão nos termos.
- **Fim da assinatura.** Dados apagados 90 dias depois do cancelamento.
- **Crianças.** Cadastro em nome do responsável.
- **Incidente.** Procedimento escrito em `docs/incidente.md`.

O Claude não é advogado: os termos e a política passam por um advogado antes da venda aberta.

## O que depende do João

São 14 pontos em que o Claude para e espera. Os três primeiros travam o início.

| Quando | O que | Onde |
| --- | --- | --- |
| Etapa 0 | Decidir o Supabase: plano pago ou pausar o “Lince growt” | [Cobrança da organização](https://supabase.com/dashboard/org/somxeechxjpzgiyygeum/billing) |
| Etapa 0 | Autorizar o registro de `frania.com.br` (o Claude registra pelo conector depois do “sim”) | [Domínios na Hostinger](https://hpanel.hostinger.com/domains) |
| Etapa 0 | Criar a chave de IA da plataforma e salvar como segredo no projeto novo | Link enviado quando o projeto existir |
| Etapa 0 | Aprovar a identidade visual (cores, fonte, logo provisória) | No chat |
| Etapa 2 | Criar o cliente OAuth do Google Agenda (o Jarvis Test pode fazer) | [Credenciais do Google Cloud](https://console.cloud.google.com/apis/credentials) |
| Etapa 2 | Um chip de WhatsApp para teste e um segundo celular para fazer o papel de cliente | Conectar pelo QR code |
| Depois da Etapa 3 | Indicar 2 ou 3 barbearias para o piloto | No chat |
| Etapa 7 | Criar a aplicação e a conta de teste no Mercado Pago | [Painel de desenvolvedor](https://www.mercadopago.com.br/developers/panel/app) |
| Etapa 11 | Contratar o provedor de nota fiscal e o de divisão de pagamento, depois da pesquisa | Recomendação em `docs/pesquisas/` |
| Etapa 11 | Contas de desenvolvedor na Apple e no Google, se quiser app nas lojas | Opcional |
| Antes da Etapa 12 | Definir os preços dos planos | No chat |
| Etapa 12 | Gravar as aulas com os roteiros do Claude | YouTube |
| Antes de vender | Passar a Vercel para o plano comercial | [Cobrança da Vercel](https://vercel.com/sejaproias-projects/~/settings/billing) |
| Antes de vender | Revisão dos termos por advogado e da regra fiscal por contador | Fora do sistema |

## Decisões, riscos e ordem

O plano já traz 9 decisões tomadas pelo Claude, que o João pode mudar, e 10 riscos com a proteção de cada um. A ordem das etapas coloca uma barbearia piloto usando depois da Etapa 3.

### Decisões já tomadas

| Decisão | Motivo |
| --- | --- |
| Projeto Supabase próprio, na mesma organização da Jesse | Um produto não pode travar o outro; mesmo ambiente, recursos separados |
| Evolution própria, na mesma VPS | Queda ou bloqueio num produto não derruba o WhatsApp do outro |
| IA incluída no plano, com chave da plataforma | Barbeiro não vai criar chave de API. O custo é controlado por limite por plano. Na Jesse cada assinante usa a própria chave; aqui isso mataria a adesão |
| Tela em React, instalável no celular | O barbeiro usa no celular; um código só serve painel, totem, TV e página pública |
| Código em repositório no GitHub | A Jesse não tem repositório; num projeto de várias semanas isso custaria retrabalho |
| Mercado Pago como primeiro provedor | Padrão já existe na Jesse e é comum entre barbearias; a camada permite trocar |
| Preço dinâmico e agenda que se reorganiza desligados por padrão | Mexem com preço e com o horário do cliente; o dono liga quando quiser |
| Teste grátis de 7 dias | Tempo para conectar, importar e ver o primeiro tapa-furo; a Jesse usa 3 |
| Sorteio e brinde por avaliação fora das promoções | Um exige autorização do governo; o outro é proibido pelo Google |

### Riscos

| Risco | Proteção |
| --- | --- |
| Bloqueio do número no WhatsApp, por ser conexão não oficial | Limite diário, intervalos, mensagens sempre diferentes, só clientes da casa, saída fácil, aviso nos termos |
| Custo de IA acima do que o plano paga | Modelo barato na triagem, limite por plano, medição diária no admin |
| Histórico do WhatsApp não chegar ao conectar | Importação por arquivo e ciclo padrão; o ciclo real aparece com cerca de 2 meses de uso |
| Preço da região com amostra pequena ou velha | Mínimo de 5 barbearias, fonte e data na tela, cidades vizinhas, correção pelo dono |
| Plano gratuito do Supabase sem backup | Plano pago ou cópia diária na VPS; restauração testada antes de vender |
| Jesse e Fran na mesma VPS | Pilhas separadas, limite de memória por contêiner, snapshot antes de mexer, alarme |
| Escopo grande demais para lançar de uma vez | Cada etapa entrega algo usável; piloto depois da Etapa 3 |
| Dependência de terceiros (nota, divisão, lojas, Meta) | Tudo isolado na Etapa 11; o resto não espera |
| Regra fiscal e legal errada | Contador valida a nota; advogado revisa os termos |
| Claude perder o fio entre sessões | Este plano, o diário, o repositório e a nota de memória |

### Ordem e tamanho

| Etapa | Tamanho | Depende de |
| --- | --- | --- |
| 0. Ambiente | Pequena | Respostas do João |
| 1. Base | Grande | 0 |
| 2. WhatsApp e atendente | Grande | 1 |
| 3. Ciclo e tapa-furo | Média | 2 |
| Piloto com 2 ou 3 barbearias |  | 3 e admin básico (12.1 a 12.3) |
| 4. Financeiro | Média | 1 |
| 5. Promoções | Média | 1 e 2 |
| 6. Mentor | Média | 1 e 4; melhora com 5 |
| 7. Pagamentos | Grande | 1 e 2 |
| 8. Fila, totem e link | Média | 1 e 2 |
| 9. Inteligência | Grande | 2 e 3 |
| 10. Funções de fora | Média | 3, 7 e 9 |
| 11. Unidades, nota, divisão, app | Grande | 7 e terceiros |
| 12. Venda | Média | Pode correr em paralelo a partir da 3 |

Estimativa, não promessa: as etapas 0 a 3 cabem em cerca de 2 semanas de trabalho contínuo; as etapas 4 a 6, em mais 2; as etapas 7 a 10, em cerca de 3. A Etapa 11 anda no ritmo dos terceiros. O prazo real depende de quantas sessões rodam por dia e da rapidez das respostas do João.

### Diário de execução

| Data | Etapa | Feito | Pendente |
| --- | --- | --- | --- |
| 28/12/2026 | Plano | Plano escrito; ambiente conferido pelos conectores; `frania.com.br` livre; preços de Itajaí levantados | As quatro respostas do João no início da Etapa 0 |
