# Fran IA

Sistema de gestão para barbearias com IA. O plano completo está em `docs/plano.md`; o que já foi feito está em `docs/diario.md`. Leia os dois antes de agir.

## Regras que valem sempre

1. **Jesse e Disparei são intocáveis.** Nunca escreva no projeto Supabase `atkjjpwefvjspuyzhuax`, no projeto Vercel `disparei-2` ou `jesse-site`, nem na pilha Docker `evolution`. Só leitura, para copiar padrões.
2. **Siga a ordem das etapas** de `docs/plano.md` e marque no diário o que fez.
3. **Regras de negócio moram no banco.** Tela, IA, link público e totem chamam as mesmas funções do Postgres.
4. **Toda tabela tem `barbearia_id` e RLS ligada.**
5. **Celular primeiro.** Toda tela funciona em 380 px.
6. **Tudo visual.** O usuário vê o processo acontecendo.
7. **Nada de enxerto.** Função nova se liga à agenda, aos clientes, às comandas e ao mentor.
8. **Nenhum número inventado.** Referência só com fonte e data.
9. **Segredos fora do código.** Nunca escreva chave em arquivo, commit ou resposta.
10. **Português** em telas, mensagens, nomes de tabelas e colunas. Telefone sempre 55 + DDD + 9 + número. Dinheiro em `numeric(12,2)`.

## Quem faz o quê

O time está descrito em `docs/agentes.md`. Resumo:

- **Claude principal** planeja, divide a etapa em tarefas, revisa o que os agentes entregam e é o único que publica (Supabase, Vercel, VPS, GitHub).
- **Agentes baratos** escrevem código e documentos na pasta do projeto. Eles não têm acesso aos conectores e não publicam nada.

## Pastas

- `app/` tela (React, Vite, TypeScript, Tailwind, PWA)
- `supabase/migrations/` banco
- `supabase/functions/` funções
- `supabase/tests/` testes do banco
- `docs/` plano, diário, padrões e pesquisas

## Antes de cada publicação

Testes do banco passam; função chamada com dado válido, inválido e repetido; tela aberta em 380 px e 1280 px; consultor de segurança do Supabase sem alerta novo; commit feito e diário atualizado.
