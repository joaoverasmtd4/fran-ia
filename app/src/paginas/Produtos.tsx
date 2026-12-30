import { useState } from 'react';
import { Botao, Dinheiro, Folha, Linha, ListraPoste, Vazio } from '../componentes/kit';
import { useBarbearia } from '../lib/barbearia';
import { useProdutos } from '../lib/dados/produtos';
import { Carregando, Falha, SemAcesso } from './cadastros/comum';
import FormProduto, { CATEGORIAS, type Produto } from './cadastros/FormProduto';

function Estoque({ produto }: { produto: Produto }) {
  const { estoque_atual: atual, estoque_minimo: minimo } = produto;
  const categoria = CATEGORIAS.find((c) => c.valor === produto.categoria)?.rotulo;
  return (
    <span className="flex flex-wrap items-center gap-x-2">
      <span>{categoria}</span>
      {atual < 0 ? (
        <span className="rounded-sm bg-vermelho-poste px-2 font-semibold text-sobre-acao">Estoque negativo: {atual}</span>
      ) : atual <= minimo ? (
        <span className="rounded-sm bg-escolhido px-2 font-semibold text-sobre-escolhido">No mínimo: {atual}</span>
      ) : (
        <span>Estoque: {atual}</span>
      )}
    </span>
  );
}

export default function Produtos() {
  const { atual, ehGestor } = useBarbearia();
  if (!ehGestor || !atual) return <SemAcesso />;
  return <Tela key={atual.barbearia_id} barbeariaId={atual.barbearia_id} />;
}

function Tela({ barbeariaId }: { barbeariaId: string }) {
  const produtos = useProdutos(barbeariaId);
  const [folha, setFolha] = useState<Produto | 'novo' | null>(null);
  const lista = produtos.dados;

  if (!lista) {
    return produtos.erro ? <Falha erro={produtos.erro} onTentar={produtos.recarregar} /> : <Carregando texto="Carregando os produtos…" />;
  }

  const ativos = lista.filter((p) => p.ativo);
  const inativos = lista.filter((p) => !p.ativo);
  const emEdicao = folha === 'novo' ? null : folha;

  function tabela(itens: Produto[]) {
    return (
      <ul className="divide-y divide-linha border-y border-linha">
        {itens.map((p) => (
          <li key={p.id}>
            <Linha titulo={p.nome} apoio={<Estoque produto={p} />} valor={<Dinheiro valor={p.preco} />} onClick={() => setFolha(p)} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {produtos.erro && <Falha erro={produtos.erro} onTentar={produtos.recarregar} />}
      {produtos.carregando && <ListraPoste andando rotulo="Atualizando os produtos" />}
      {lista.length === 0 ? (
        <Vazio
          titulo="Nenhum produto ainda"
          texto="Cadastre pomada, cerveja, refrigerante: o que se vende na comanda."
          acao={<Botao onClick={() => setFolha('novo')}>Cadastrar o primeiro produto</Botao>}
        />
      ) : (
        <>
          <Botao largo onClick={() => setFolha('novo')}>
            Novo produto
          </Botao>
          {ativos.length > 0 && tabela(ativos)}
          {inativos.length > 0 && (
            <section aria-labelledby="titulo-desativados">
              <h2 id="titulo-desativados" className="mb-1 font-placa text-corpo font-semibold text-aco-forte">
                Desativados
              </h2>
              {tabela(inativos)}
            </section>
          )}
        </>
      )}

      <Folha aberta={folha !== null} titulo={emEdicao ? emEdicao.nome : 'Novo produto'} onFechar={() => setFolha(null)}>
        <FormProduto
          key={emEdicao?.id ?? 'novo'}
          barbeariaId={barbeariaId}
          produto={emEdicao}
          onSalvo={() => { setFolha(null); produtos.recarregar(); }}
        />
      </Folha>
    </div>
  );
}
