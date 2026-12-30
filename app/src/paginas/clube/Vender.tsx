import { useRef, useState } from 'react';
import { Aviso, Botao, Campo, Dinheiro, Linha, Passos, Selecao, type Passo } from '../../componentes/kit';
import { criarCliente, buscarClientes, novoIdTentativa, paraCentavos, useAcao, useConsulta } from '../../lib/dados';
import {
  criarCobrancaDaVenda, FORMAS_BALCAO, receberNoBalcao, type Catalogo, type FormaBalcao, type Venda,
} from '../../lib/dados/clube';

export type Pedido =
  | { tipo: 'pacote' | 'plano' | 'vale' }
  | { tipo: 'mensalidade'; assinaturaId: string; nome: string; valorCentavos: number }
  | { tipo: 'vale-pendente'; valeId: string; nome: string; valorCentavos: number };

type Props = {
  pedido: Pedido;
  barbeariaId: string;
  unidadeId: string;
  catalogo: Catalogo;
  onVendido: () => void;
  onOcupado: (o: boolean) => void;
};

function EscolherCliente({ barbeariaId, escolhido, onEscolher }: {
  barbeariaId: string; escolhido: { id: string; nome: string } | null; onEscolher: (c: { id: string; nome: string } | null) => void;
}) {
  const [termo, setTermo] = useState('');
  const [telefone, setTelefone] = useState('');
  const busca = useConsulta(termo.trim().length >= 2 ? () => buscarClientes(barbeariaId, termo, 6) : null, [barbeariaId, termo]);
  const novo = useAcao(async () => {
    const id = await criarCliente(barbeariaId, { nome: termo, telefone: telefone || null });
    onEscolher({ id, nome: termo.trim() });
  });
  if (escolhido) {
    return (
      <div className="border-y border-linha">
        <Linha titulo={escolhido.nome} apoio="Cliente" valor={<Botao variante="texto" onClick={() => onEscolher(null)}>Trocar</Botao>} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <Campo rotulo="Cliente" ajuda="Nome ou telefone" autoComplete="off" value={termo} onChange={(e) => setTermo(e.target.value)} />
      {busca.erro && <Aviso tipo="erro">{busca.erro}</Aviso>}
      {busca.dados && busca.dados.length > 0 && (
        <ul className="divide-y divide-linha border-y border-linha">
          {busca.dados.map((c) => (
            <li key={c.id}><Linha titulo={c.nome} apoio={c.telefone ?? undefined} onClick={() => onEscolher({ id: c.id, nome: c.nome })} /></li>
          ))}
        </ul>
      )}
      {busca.dados && busca.dados.length === 0 && (
        <>
          <p className="text-aco-forte">Ninguém com esse nome. Cadastre agora:</p>
          <Campo tipo="telefone" rotulo="Telefone (opcional)" valor={telefone} onValor={setTelefone} />
          {novo.erro && <Aviso tipo="erro">{novo.erro}</Aviso>}
          <Botao variante="secundario" largo carregando={novo.executando} onClick={() => void novo.executar()}>Cadastrar cliente</Botao>
        </>
      )}
    </div>
  );
}

export default function Vender({ pedido, barbeariaId, unidadeId, catalogo, onVendido, onOcupado }: Props) {
  const [cli, setCli] = useState<{ id: string; nome: string } | null>(null);
  const [itemId, setItemId] = useState('');
  const [valorVale, setValorVale] = useState<number | null>(null);
  const [comprador, setComprador] = useState('');
  const [presenteado, setPresenteado] = useState('');
  const [forma, setForma] = useState<FormaBalcao>('dinheiro');
  const [passo, setPasso] = useState<0 | 1 | 2>(0);
  const [ajustado, setAjustado] = useState<number | null>(null);
  const [feito, setFeito] = useState<{ valor: number; codigo: string | null } | null>(null);
  const tentativa = useRef<{ chave: string; id: string } | null>(null);

  const itens = pedido.tipo === 'pacote' ? catalogo.pacotes.filter((p) => p.ativo)
    : pedido.tipo === 'plano' ? catalogo.planos.filter((p) => p.ativo) : [];
  const item = itens.find((i) => i.id === itemId);
  const tabela = pedido.tipo === 'vale' ? (valorVale ? paraCentavos(valorVale) : 0)
    : 'valorCentavos' in pedido ? pedido.valorCentavos : item ? paraCentavos(item.preco) : 0;
  const valor = ajustado ?? tabela;

  let venda: Venda | null = null;
  if (pedido.tipo === 'vale') venda = valor > 0 ? { tipo: 'vale', valorCentavos: valor, comprador: comprador.trim(), presenteado: presenteado.trim() } : null;
  else if (pedido.tipo === 'pacote' || pedido.tipo === 'plano') venda = cli && item ? { tipo: pedido.tipo, itemId: item.id, clienteId: cli.id } : null;
  else if (pedido.tipo === 'mensalidade') venda = { tipo: 'mensalidade', assinaturaId: pedido.assinaturaId };
  else if (pedido.tipo === 'vale-pendente') venda = { tipo: 'vale-pendente', valeId: pedido.valeId };

  const receber = useAcao(async (v: Venda) => {
    onOcupado(true);
    try {
      const chave = JSON.stringify(v);
      if (tentativa.current?.chave !== chave) tentativa.current = { chave, id: novoIdTentativa() };
      setPasso(1);
      const cob = await criarCobrancaDaVenda(barbeariaId, v, tentativa.current.id);
      if (cob.valorCentavos !== valor) {
        setAjustado(cob.valorCentavos);
        throw new Error('valor');
      }
      setPasso(2);
      await receberNoBalcao(cob.cobrancaId, forma, cob.valorCentavos, unidadeId);
      setFeito({ valor: cob.valorCentavos, codigo: cob.codigo });
      onVendido();
    } finally {
      onOcupado(false);
    }
  });

  if (feito) {
    return (
      <div className="flex flex-col gap-4">
        <Aviso tipo="sucesso">Recebido e lançado no caixa.</Aviso>
        <Dinheiro valor={feito.valor / 100} tamanho="gg" tom="verde" />
        {feito.codigo && (
          <p>Código do vale: <strong className="font-placa text-titulo">{feito.codigo}</strong>. Anote ou mande ao presenteado.</p>
        )}
      </div>
    );
  }

  const passos: Passo[] = [
    { rotulo: 'Criando a cobrança', estado: passo > 1 ? 'feito' : receber.executando ? 'fazendo' : 'erro' },
    { rotulo: 'Recebendo no caixa', estado: passo < 2 ? 'aguardando' : receber.executando ? 'fazendo' : 'erro' },
  ];

  return (
    <div className="flex flex-col gap-4">
      {(pedido.tipo === 'pacote' || pedido.tipo === 'plano') && (
        <>
          <EscolherCliente barbeariaId={barbeariaId} escolhido={cli} onEscolher={setCli} />
          {itens.length === 0 ? (
            <Aviso>Nenhum {pedido.tipo} ativo. Crie em Catálogo.</Aviso>
          ) : (
            <Selecao rotulo={pedido.tipo === 'pacote' ? 'Pacote' : 'Plano'} vazio="Escolha" value={itemId}
              opcoes={itens.map((i) => ({ valor: i.id, rotulo: i.nome }))}
              onChange={(e) => { setItemId(e.target.value); setAjustado(null); }} />
          )}
        </>
      )}
      {pedido.tipo === 'vale' && (
        <>
          <Campo tipo="dinheiro" rotulo="Valor do vale" valor={valorVale} onValor={(v) => { setValorVale(v); setAjustado(null); }} />
          <Campo rotulo="Quem comprou (opcional)" value={comprador} onChange={(e) => setComprador(e.target.value)} />
          <Campo rotulo="Para quem é (opcional)" value={presenteado} onChange={(e) => setPresenteado(e.target.value)} />
        </>
      )}
      {'nome' in pedido && <p className="font-semibold">{pedido.nome}</p>}

      <div className="flex items-end justify-between gap-4 border-t border-dashed border-aco pt-2">
        <span className="pb-1 font-placa text-titulo font-semibold">Receber</span>
        <Dinheiro valor={valor / 100} tamanho="gg" />
      </div>
      <div role="group" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2">
        {FORMAS_BALCAO.map(([f, rotulo]) => (
          <button key={f} type="button" aria-pressed={forma === f} onClick={() => setForma(f)}
            className={`min-h-14 rounded border font-semibold ${forma === f ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'}`}>
            {rotulo}
          </button>
        ))}
      </div>
      {passo > 0 && <Passos passos={passos} rotulo="Venda" />}
      {receber.erro && (
        <Aviso tipo="erro">
          {ajustado !== null && ajustado !== tabela
            ? 'Já havia uma cobrança pendente com outro valor. Confira o valor acima e toque de novo para receber.'
            : receber.erro}
        </Aviso>
      )}
      <Botao largo disabled={!venda || valor <= 0} carregando={receber.executando} onClick={() => venda && void receber.executar(venda)}>
        {receber.executando ? 'Recebendo…' : 'Receber'}
      </Botao>
    </div>
  );
}
