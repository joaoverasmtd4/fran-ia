# Fran IA: identidade visual e kit

Manual para quem for construir as próximas telas. Ver ao vivo: `/vitrine` (pública, `noindex`, dados de exemplo); uma tela só: `/vitrine?tela=agenda|comanda|pagamento|caixa`.

## Conceito

Barbearia clássica de rua: placa esmaltada, tabela de preços, poste de barbeiro. Não é painel de software. Celular primeiro (380 px), usado entre um cliente e outro.

## Cores

Variáveis em `app/src/index.css`, nomes no Tailwind (`bg-porcelana`, `text-azul-poste`...).

| Nome | Claro | Uso |
| --- | --- | --- |
| porcelana | #F6F7F9 | fundo |
| branco | #FFFFFF | superfície |
| tinta | #131A2A | texto |
| placa / sobre-placa | #131A2A / #F6F7F9 | faixa do topo, item escolhido (escura nos dois temas) |
| azul-poste | #2146C7 | ação principal e links |
| sobre-acao | #FFFFFF | texto sobre azul e vermelho |
| vermelho-poste | #D5322D | listra, faltou, cancelado, erro, ação destrutiva. Nada mais |
| aco | #8A93A6 | traços e contornos. **Nunca em texto** (contraste baixo) |
| aco-forte | #555E72 | texto secundário |
| verde-caixa | #17704A | dinheiro que entrou e concluído (o #1F8A5B original não passava AA em texto pequeno) |
| linha | #DADEE6 | divisórias finas |

Tema escuro: classe `escuro` no `<html>` (chave em Mais, "Tema escuro"). O claro é o padrão e o foco; o escuro ainda não passou por revisão visual.

Cores de barbeiro vêm do banco (`barbeiros.cor`). Nos exemplos: #C9861A, #14808C, #7A4FB0. Evitar vermelho e o azul da ação.

## Tipografia

Servidas pelo app (`@fontsource`). `font-texto` = Barlow 400/500/600. `font-placa` = Barlow Condensed 600, para todo número e título. Números tabulares (já ligado no `body`).

| Classe | Tamanho | Uso |
| --- | --- | --- |
| `text-apoio` | 14 | apoio, rótulos |
| `text-corpo` | 16 | texto |
| `text-hora`, `text-preco` | 22 | horas e preços em listas |
| `text-titulo` | 28 | título de tela e de seção, nome da barbearia |
| `text-total` | 48 | total, falta, esperado |
| `text-marca` | 72 | só "Fran IA" nas telas de entrada |

Sem caixa-alta em rótulos, sem fonte monoespaçada.

## Listra do poste

Faixa de 6 px, diagonais vermelho/branco/azul. É o único enfeite.
- Parada: assinatura, sob o `Topo` e a placa de entrada.
- Andando: "está acontecendo" (carregando, salvando, enviando). Com `prefers-reduced-motion`, não se move; por isso sempre acompanhe com texto.
- Não usar como divisória ou decoração em outros lugares.

## Bilhete (comanda)

Topo picotado, itens separados por tracejado, total grande. **Só para comanda.**

## Layout e regras

- `Topo` + listra + conteúdo (`max-w-conteudo`, 640 px, `p-4`) + `BarraInferior` (Agenda `/`, Clientes, Comandas, Caixa, Mais). O `Layout` já monta tudo: a tela nova devolve só o conteúdo.
- Listas com linhas finas (`divide-y divide-linha`), não cartões empilhados. Seções separadas por `border-t`.
- Raio 6 px (`rounded`). Pílula só em filtro de barbeiro. Sombra só na `Folha`.
- Alvo de toque mínimo 44 px. Sem rolagem lateral na página (tiras como `TiraDias` rolam por dentro).
- Alinhado à esquerda. Botão fixo de ação acima da barra inferior.
- Na agenda, o que já passou (concluído, faltou, cancelado) ocupa uma linha; horário vago é um botão tracejado azul "Encaixar"; linha do "agora" em tinta (não em vermelho). Ao ligar a agenda de verdade, rolar até o "agora" ao abrir o dia de hoje.

## Texto

Verbo claro ("Agendar", "Fechar comanda", "Abrir caixa"). Tela vazia convida a agir. Erro diz o que houve e o que fazer.

## Evitar

Gradiente decorativo, emoji, seta em botão, animação de entrada, cartão flutuante, vermelho fora das regras, cinza `aco` em texto.

## Kit

`import { ... } from '../componentes/kit'`. Ícones do menu em `componentes/Icones.tsx`; telas de fora do app usam `componentes/TelaEntrada.tsx` (`titulo`, `children`).

### Botao
`variante` principal | secundario | texto | perigo; `largo`; `carregando` (listra e bloqueio); `para` (rota) ou `href` (externo); demais props de `button`.
```tsx
<Botao largo carregando={salvando} onClick={agendar}>{salvando ? 'Agendando…' : 'Agendar'}</Botao>
<Botao variante="texto" para="/entrar">Voltar para entrar</Botao>
```

### Campo
`rotulo`, `erro`, `ajuda`, `acao`; `tipo` texto (padrão, com `type`, `value`, `onChange`) | telefone (`valor`, `onValor(texto)`) | dinheiro (`valor: number | null`, `onValor(reais)`). O telefone só é mascarado: quem valida é `normalizar_telefone` no banco.
```tsx
<Campo tipo="telefone" rotulo="Telefone" valor={tel} onValor={setTel} />
<Campo tipo="dinheiro" rotulo="Preço" valor={preco} onValor={setPreco} erro={erroPreco} />
```

### Selecao
`rotulo`, `opcoes: {valor, rotulo}[]`, `vazio`, `erro`, props de `select`.
```tsx
<Selecao rotulo="Serviço" vazio="Escolha" opcoes={opcoes} value={id} onChange={(e) => setId(e.target.value)} />
```

### Caixinha
`rotulo` e props de checkbox.
```tsx
<Caixinha rotulo="Avisar no WhatsApp" checked={avisar} onChange={(e) => setAvisar(e.target.checked)} />
```

### Folha
`aberta`, `titulo`, `onFechar`, `children`, `contida` (só vitrine). Fecha no Esc, no fundo e em "Fechar".
```tsx
<Folha aberta={aberta} titulo="Novo horário" onFechar={() => setAberta(false)}>{formulario}</Folha>
```

### Linha
`titulo`, `apoio`, `valor`, `inicio`, `para` ou `onClick`. Não coloque botão em `valor` se a linha já for clicável.
```tsx
<ul className="divide-y divide-linha border-y border-linha">
  <li><Linha inicio={<Bolinha nome="Rafael" cor={cor} />} titulo="Rafael" apoio="6 horários" para="/x" /></li>
</ul>
```

### Etiqueta
`status`: agendado, confirmado, em_atendimento, concluido, cancelado, faltou, aberta, fechada, cancelada (os do banco).
```tsx
<Etiqueta status={agendamento.status as StatusAgendamento} />
```

### Bolinha
`nome`, `cor` (#RRGGBB), `tamanho` p | m.
```tsx
<Bolinha nome={barbeiro.nome} cor={barbeiro.cor} />
```

### ListraPoste
`andando`, `rotulo` (leitor de tela), `className`.
```tsx
{carregando && <ListraPoste andando rotulo="Carregando a agenda" />}
```

### Passos
`passos: {rotulo, estado: aguardando | fazendo | feito | erro}[]`, `rotulo`.
```tsx
<Passos passos={[{ rotulo: 'Salvando', estado: 'feito' }, { rotulo: 'Avisando o cliente', estado: 'fazendo' }]} />
```

### Vazio
`titulo`, `texto`, `acao`.
```tsx
<Vazio titulo="Nenhum horário hoje" acao={<Botao onClick={novo}>Agendar o primeiro</Botao>} />
```

### Aviso
`tipo` erro | sucesso | informacao; `onTentar`.
```tsx
<Aviso tipo="erro" onTentar={recarregar}>Sem internet. O horário não foi salvo.</Aviso>
```

### TiraDias
`selecionado`, `onSelecionar`, `inicio`, `quantidade` (14), `hoje`.
```tsx
<TiraDias selecionado={dia} onSelecionar={setDia} />
```

### Bilhete
`titulo` (cliente), `apoio`, `etiqueta`, `itens: {id, nome, apoio?, valor}[]`, `ajustes: {rotulo, valor}[]`, `total`, `children` (botões). O total vem do banco; não some na tela.
```tsx
<Bilhete titulo={cliente} itens={itens} total={comanda.total} etiqueta={<Etiqueta status="aberta" />}>
  <Botao largo>Fechar comanda</Botao>
</Bilhete>
```

### Dinheiro
`valor`, `tamanho` p | m | g | gg, `tom` tinta | verde | vermelho. `formatarDinheiro(n)` para texto corrido.
```tsx
<Dinheiro valor={920} tamanho="g" tom="verde" />
```

### Topo
`nome`, `tela`, `acao`, `ocupado` (listra anda), `fixo`.
```tsx
<Topo nome={barbearia.nome} tela="Agenda" ocupado={salvando} />
```

### BarraInferior
Sem props no app; `demonstracao="Agenda"` na vitrine. `ITENS_MENU` é a lista de rotas.
```tsx
<BarraInferior />
```
