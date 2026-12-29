# Time de agentes da Fran IA

O objetivo é gastar o mínimo: o modelo caro só planeja, revisa e publica; o volume fica com os modelos baratos.

| Agente | Modelo | Faz | Acesso |
| --- | --- | --- | --- |
| Claude principal | o da conversa | Divide a etapa em tarefas fechadas, revisa, publica e fala com o João | Conectores (Supabase, Vercel, Hostinger, GitHub) |
| `fran-construtor` | Haiku | Telas, componentes e cadastros em `app/` | Só a pasta do projeto |
| `fran-leitor` | Haiku | Lê código de referência e documentação e resume | Pasta do projeto e busca na web |
| `fran-conferente` | Haiku | Confere cada entrega contra o roteiro e relata | Só leitura e comandos |
| `fran-banco` | Sonnet | Migrações, funções do Postgres, RLS e testes SQL | Só a pasta do projeto |
| `fran-funcoes` | Sonnet | Funções do Supabase e prompts da IA | Só a pasta do projeto |

## Por que dois agentes não são o mais barato

Agenda, comanda, comissão, pagamento e a conversa da atendente são onde um erro custa dinheiro da barbearia. Nessas partes o modelo intermediário sai mais barato que refazer. Todo o resto (cerca de dois terços do trabalho) fica no modelo mais barato.

## Como o trabalho anda

1. O Claude principal escreve a tarefa: o que fazer, em quais arquivos, o que não tocar e como saber que terminou.
2. O agente certo executa e entrega um relatório.
3. O `fran-conferente` confere.
4. O Claude principal lê o relatório e o que mudou, corrige o rumo se precisar e publica.
5. O diário é atualizado.

## Trava de segurança

Nenhum agente barato tem acesso a Supabase, Vercel ou à VPS. Eles só escrevem arquivos. Assim nenhum deles consegue mexer na Jesse nem publicar algo sem revisão.

## Tarefas em paralelo

Tarefas que não mexem nos mesmos arquivos rodam ao mesmo tempo (por exemplo: telas da agenda, telas de clientes e migração do financeiro). Tarefas que dependem uma da outra rodam em sequência.
