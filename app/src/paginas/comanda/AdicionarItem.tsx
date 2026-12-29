import { useRef, useState } from 'react';
import { Aviso, Botao, Campo, Dinheiro, Linha, ListraPoste, Selecao } from '../../componentes/kit';
import {
  dobrarTexto,
  novoIdTentativa,
  useAcoesComanda,
  useExcecoesServico,
  useProdutos,
  useServicos,
  type TipoItem,
} from '../../lib/dados';

type Props = {
  comandaId: string;
  barbeariaId: string;
  barbeiros: { id: string; nome: string }[];
  barbeiroDaComanda: string | null;
  meuBarbeiroId: string | null;
  onAdicionado: (nome: string) => void;
};

type Opcao = { id: string; nome: string; preco: number; apoio?: string };

const ABAS: { tipo: TipoItem; rotulo: string }[] = [
  { tipo: 'servico', rotulo: 'Serviço' },
  { tipo: 'produto', rotulo: 'Produto' },
  { tipo: 'bebida', rotulo: 'Bebida' },
];

export default function AdicionarItem({ comandaId, barbeariaId, barbeiros, barbeiroDaComanda, meuBarbeiroId, onAdicionado }: Props) {
  const [tipo, setTipo] = useState<TipoItem>('servico');
  const [termo, setTermo] = useState('');
  const [item, setItem] = useState<Opcao | null>(null);
  const [qtd, setQtd] = useState(1);
  const [barbeiro, setBarbeiro] = useState(barbeiroDaComanda ?? meuBarbeiroId ?? '');
  const servicos = useServicos(barbeariaId, false);
  const produtos = useProdutos(barbeariaId, false);
  const excecoes = useExcecoesServico(barbeariaId);
  const { adicionarItem } = useAcoesComanda();
  // Mesmo pedido repetido reenvia o mesmo id; mudou o pedido, id novo.
  const tentativa = useRef({ chave: '', id: '' });

  // Preço próprio do barbeiro, como o banco calcula.
  const precoDe = (o: Opcao) =>
    tipo === 'servico'
      ? (excecoes.dados?.find((x) => x.servico_id === o.id && x.barbeiro_id === barbeiro)?.preco ?? o.preco)
      : o.preco;

  const todas: Opcao[] =
    tipo === 'servico'
      ? (servicos.dados ?? []).map((s) => ({ id: s.id, nome: s.nome, preco: s.preco }))
      : (produtos.dados ?? [])
          .filter((p) => (p.categoria === 'bebida') === (tipo === 'bebida'))
          .map((p) => ({ id: p.id, nome: p.nome, preco: p.preco, apoio: `Estoque: ${p.estoque_atual}` }));
  const opcoes = todas.filter((o) => dobrarTexto(o.nome).includes(dobrarTexto(termo)));
  const fonte = tipo === 'servico' ? servicos : produtos;
  const faltaBarbeiro = tipo === 'servico' && !barbeiro;

  async function adicionar() {
    if (!item) return;
    const chave = [tipo, item.id, qtd, barbeiro].join('|');
    if (tentativa.current.chave !== chave) tentativa.current = { chave, id: novoIdTentativa() };
    const id = await adicionarItem.executar(
      comandaId,
      { tipo, refId: item.id, qtd, barbeiroId: barbeiro || null },
      tentativa.current.id,
    );
    if (id) onAdicionado(item.nome);
  }

  if (item) {
    return (
      <div className="flex flex-col gap-3">
        <p className="break-words font-placa text-titulo font-semibold">{item.nome}</p>
        <div>
          <p className="text-apoio font-medium">Quantidade</p>
          <div className="mt-1 flex items-center gap-3">
            <Botao variante="secundario" aria-label="Diminuir quantidade" disabled={qtd <= 1} onClick={() => setQtd(qtd - 1)} className="min-w-[56px]">
              −
            </Botao>
            <span aria-live="polite" className="min-w-[2ch] text-center font-placa text-titulo font-semibold">
              {qtd}
            </span>
            <Botao variante="secundario" aria-label="Aumentar quantidade" disabled={qtd >= 99} onClick={() => setQtd(qtd + 1)} className="min-w-[56px]">
              +
            </Botao>
            <Dinheiro valor={(Math.round(precoDe(item) * 100) * qtd) / 100} tamanho="g" className="ml-auto" />
          </div>
        </div>
        <Selecao
          rotulo={tipo === 'servico' ? 'Barbeiro que fez' : 'Barbeiro que vendeu'}
          vazio={tipo === 'servico' ? 'Escolha o barbeiro' : barbeiroDaComanda ? undefined : 'Ninguém'}
          value={barbeiro}
          onChange={(e) => setBarbeiro(e.target.value)}
          opcoes={barbeiros.map((b) => ({ valor: b.id, rotulo: b.nome }))}
        />
        {adicionarItem.erro && <Aviso tipo="erro">{adicionarItem.erro}</Aviso>}
        <Botao largo disabled={faltaBarbeiro} carregando={adicionarItem.executando} onClick={() => void adicionar()}>
          {adicionarItem.executando ? 'Adicionando…' : 'Adicionar na comanda'}
        </Botao>
        <Botao variante="texto" disabled={adicionarItem.executando} onClick={() => setItem(null)}>
          Escolher outro item
        </Botao>
      </div>
    );
  }

  return (
    <div className="flex min-h-[55dvh] flex-col gap-3">
      <div role="group" aria-label="Tipo de item" className="grid grid-cols-3 gap-2">
        {ABAS.map((a) => (
          <button
            key={a.tipo}
            type="button"
            aria-pressed={tipo === a.tipo}
            onClick={() => setTipo(a.tipo)}
            className={`min-h-[44px] rounded border font-semibold ${tipo === a.tipo ? 'border-placa bg-placa text-sobre-placa' : 'border-aco bg-branco'}`}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      <Campo rotulo="Buscar" type="search" value={termo} onChange={(e) => setTermo(e.target.value)} />
      {fonte.carregando && <ListraPoste andando rotulo="Carregando itens" />}
      {fonte.erro && <Aviso tipo="erro" onTentar={fonte.recarregar}>{fonte.erro}</Aviso>}
      {!fonte.carregando && !fonte.erro && opcoes.length === 0 && (
        <p className="text-aco-forte">
          {todas.length === 0 ? 'Nada cadastrado aqui. O cadastro fica em Mais.' : 'Nada com esse nome.'}
        </p>
      )}
      <ul className="divide-y divide-linha">
        {opcoes.map((o) => (
          <li key={o.id}>
            <Linha
              titulo={o.nome}
              apoio={o.apoio}
              valor={<Dinheiro valor={precoDe(o)} />}
              onClick={() => {
                adicionarItem.limparErro();
                setQtd(1);
                setItem(o);
              }}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
