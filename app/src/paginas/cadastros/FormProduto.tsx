import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Selecao } from '../../componentes/kit';
import { criarProduto, definirProdutoAtivo, editarProduto, type CategoriaProduto, type listarProdutos } from '../../lib/dados/produtos';
import { centavosParaReais, paraCentavos, useAcao } from '../../lib/dados/util';
import CampoCentavos from './CampoCentavos';
import { ERRO_PCT, lerInteiro, lerPct } from './campos';

export type Produto = Awaited<ReturnType<typeof listarProdutos>>[number];

export const CATEGORIAS: { valor: CategoriaProduto; rotulo: string }[] = [
  { valor: 'cosmetico', rotulo: 'Cosmético' },
  { valor: 'bebida', rotulo: 'Bebida' },
  { valor: 'outro', rotulo: 'Outro' },
];

const centavosOuNulo = (v: number | null | undefined) => (v == null ? null : paraCentavos(v));

export default function FormProduto({ barbeariaId, produto, onSalvo }: {
  barbeariaId: string;
  produto: Produto | null;
  onSalvo: () => void;
}) {
  const [nome, setNome] = useState(produto?.nome ?? '');
  const [categoria, setCategoria] = useState<string>(produto?.categoria ?? 'outro');
  const [preco, setPreco] = useState<number | null>(centavosOuNulo(produto?.preco));
  const [custo, setCusto] = useState<number | null>(centavosOuNulo(produto?.custo));
  const [estoque, setEstoque] = useState(produto ? String(produto.estoque_atual) : '');
  const [minimo, setMinimo] = useState(produto ? String(produto.estoque_minimo) : '');
  const [comissao, setComissao] = useState(produto?.comissao_pct == null ? '' : String(produto.comissao_pct).replace('.', ','));
  const [tentou, setTentou] = useState(false);

  const qtd = lerInteiro(estoque);
  const min = lerInteiro(minimo);
  const minInvalido = min === undefined || (min !== null && min < 0);
  const pct = lerPct(comissao);

  const salvar = useAcao(async () => {
    if (!nome.trim() || preco === null || qtd === undefined || minInvalido || pct === undefined) return;
    const dados = {
      nome,
      categoria: categoria as CategoriaProduto,
      preco: centavosParaReais(preco),
      custo: custo === null ? null : centavosParaReais(custo),
      estoque_minimo: min ?? 0,
      comissao_pct: pct,
    };
    if (produto) {
      // Estoque só vai se foi mexido: senão apagaria vendas feitas com a tela aberta.
      const mudou = (qtd ?? 0) !== produto.estoque_atual;
      await editarProduto(produto.id, mudou ? { ...dados, estoque_atual: qtd ?? 0 } : dados);
    } else {
      await criarProduto(barbeariaId, { ...dados, estoque_atual: qtd ?? 0 });
    }
    onSalvo();
  });
  const ativar = useAcao(async () => {
    if (!produto) return;
    await definirProdutoAtivo(produto.id, !produto.ativo);
    onSalvo();
  });
  const ocupado = salvar.executando || ativar.executando;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} erro={tentou && !nome.trim() ? 'Escreva o nome do produto.' : null} disabled={ocupado} />
      <Selecao rotulo="Categoria" opcoes={CATEGORIAS} value={categoria} onChange={(e) => setCategoria(e.target.value)} disabled={ocupado} />
      <div className="grid grid-cols-2 gap-4">
        <CampoCentavos rotulo="Preço" centavos={preco} onCentavos={setPreco} erro={tentou && preco === null ? 'Digite o preço.' : null} disabled={ocupado} />
        <CampoCentavos rotulo="Custo (opcional)" centavos={custo} onCentavos={setCusto} disabled={ocupado} />
        <Campo rotulo="Estoque" inputMode="numeric" value={estoque} onChange={(e) => setEstoque(e.target.value)} erro={tentou && qtd === undefined ? 'Use um número inteiro.' : null} disabled={ocupado} />
        <Campo rotulo="Estoque mínimo" inputMode="numeric" value={minimo} onChange={(e) => setMinimo(e.target.value)} erro={tentou && minInvalido ? 'Use um número inteiro, sem sinal.' : null} disabled={ocupado} />
      </div>
      <Campo rotulo="Comissão % (opcional)" inputMode="decimal" value={comissao} onChange={(e) => setComissao(e.target.value)} erro={tentou && pct === undefined ? ERRO_PCT : null} ajuda="Em branco, vale a comissão do barbeiro." disabled={ocupado} />
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando} disabled={ativar.executando}>
        {salvar.executando ? 'Salvando…' : produto ? 'Salvar produto' : 'Cadastrar produto'}
      </Botao>
      {produto && (
        <>
          {ativar.erro && <Aviso tipo="erro">{ativar.erro}</Aviso>}
          <Botao variante="secundario" largo carregando={ativar.executando} disabled={salvar.executando} onClick={() => void ativar.executar()}>
            {ativar.executando ? 'Salvando…' : produto.ativo ? 'Desativar produto' : 'Ativar produto'}
          </Botao>
        </>
      )}
    </form>
  );
}
