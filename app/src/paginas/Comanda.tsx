import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Aviso,
  Bilhete,
  Botao,
  Campo,
  Dinheiro,
  Etiqueta,
  Folha,
  formatarDinheiro,
  ListraPoste,
  type StatusComanda,
} from '../componentes/kit';
import {
  cancelarComanda,
  paraCentavos,
  reabrirComanda,
  removerItem,
  useAcao,
  useBarbeiros,
  useCaixaAberto,
  useDetalheComanda,
} from '../lib/dados';
import { useUnidadeAtual } from '../lib/unidade';
import AdicionarItem from './comanda/AdicionarItem';
import Ajustes from './comanda/Ajustes';
import BilheteAberto from './comanda/BilheteAberto';
import { SO_ETAPA_1 } from '../lib/etapas';
import PromocoesComanda from './comanda/PromocoesComanda';
import Concluido from './comanda/Concluido';
import { hora, reais, rotuloForma } from './comanda/dados';
import Pagamento, { type Fechamento } from './comanda/Pagamento';

export default function Comanda() {
  const { id } = useParams();
  return <Tela key={id} id={id ?? ''} />;
}

type FolhaAberta = 'item' | 'ajustes' | 'pagamento' | 'cancelar' | 'reabrir' | null;

function Tela({ id }: { id: string }) {
  const { barbeariaId, unidadeId, fuso, papel, barbeiroId, ehDono } = useUnidadeAtual();
  const detalhe = useDetalheComanda(id);
  const barbeiros = useBarbeiros(barbeariaId);
  // Barbeiro não enxerga caixa: sem aviso prévio para ele.
  const veCaixa = papel !== null && papel !== 'barbeiro';
  const caixa = useCaixaAberto(veCaixa ? unidadeId : null);
  const semCaixa = veCaixa && unidadeId !== null && !caixa.carregando && !caixa.erro && caixa.dados === null;
  const navegar = useNavigate();

  const [folha, setFolha] = useState<FolhaAberta>(null);
  const [remover, setRemover] = useState<{ id: string; nome: string } | null>(null);
  const [fechamento, setFechamento] = useState<Fechamento | null>(null);
  const [ocupadoFechando, setOcupadoFechando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [cashback, setCashback] = useState(0); // centavos
  const [avisos, setAvisos] = useState<string[]>([]);

  const remocao = useAcao(async (itemId: string) => {
    await removerItem(itemId);
    return true;
  });
  const cancelamento = useAcao(async () => {
    await cancelarComanda(id);
    return true;
  });
  const reabertura = useAcao(async (texto: string) => {
    const r = (await reabrirComanda(id, texto)) as { avisos?: string[] } | null;
    return r?.avisos ?? [];
  });

  const fechar = () => setFolha(null);

  if (!detalhe.dados) {
    if (detalhe.erro) {
      return (
        <div className="flex flex-col gap-4">
          <Aviso tipo="erro" onTentar={detalhe.recarregar}>{detalhe.erro}</Aviso>
          <Botao variante="texto" para="/comandas">Voltar às comandas</Botao>
        </div>
      );
    }
    return (
      <div>
        <p role="status" className="mb-1 text-apoio text-aco-forte">Carregando a comanda…</p>
        <ListraPoste andando rotulo="Carregando a comanda" />
      </div>
    );
  }

  const { comanda, itens, pagamentos } = detalhe.dados;
  const status = comanda.status as StatusComanda;
  const titulo = comanda.cliente?.nome ?? 'Balcão';
  const apoio = `Comanda ${comanda.numero}, ${comanda.barbeiro?.nome ?? 'sem barbeiro'}, aberta às ${hora(comanda.criado_em, fuso)}`;
  const nomeBarbeiro = (b: string | null) => barbeiros.dados?.find((x) => x.id === b)?.nome;

  const linhas = itens.map((i) => {
    const quem = nomeBarbeiro(i.barbeiro_id);
    const partes = [
      i.tipo === 'servico' ? 'Serviço' : i.tipo === 'bebida' ? 'Bebida' : 'Produto',
      quem && (i.tipo === 'servico' ? quem : `vendido por ${quem}`),
      i.qtd > 1 && `${i.qtd} x ${formatarDinheiro(reais(i.preco_unit))}`,
      Number(i.desconto) > 0 && `desconto ${formatarDinheiro(reais(i.desconto))}`,
    ];
    return { id: i.id, nome: i.nome, apoio: partes.filter(Boolean).join(', '), valor: reais(i.total) };
  });
  const ajustes = [
    ...(Number(comanda.desconto) > 0
      ? [{ rotulo: comanda.desconto_pct !== null ? `Desconto (${String(comanda.desconto_pct).replace('.', ',')}%)` : 'Desconto', valor: -reais(comanda.desconto) }]
      : []),
    ...(Number(comanda.gorjeta) > 0 ? [{ rotulo: 'Gorjeta', valor: reais(comanda.gorjeta) }] : []),
  ];

  if (fechamento) {
    return (
      <Concluido
        fechamento={fechamento}
        titulo={`${titulo}, comanda ${comanda.numero}`}
        onVer={() => setFechamento(null)}
      />
    );
  }

  async function confirmarRemocao() {
    if (!remover) return;
    if (await remocao.executar(remover.id)) {
      setRemover(null);
      detalhe.recarregar();
    }
  }

  async function confirmarCancelamento() {
    if (await cancelamento.executar()) navegar('/comandas');
  }

  async function confirmarReabertura(e: FormEvent) {
    e.preventDefault();
    if (!motivo.trim()) return;
    const r = await reabertura.executar(motivo.trim());
    if (!r) return;
    setAvisos(r);
    setMotivo('');
    fechar();
    detalhe.recarregar();
  }

  return (
    <div className="flex flex-col gap-4">
      {detalhe.carregando && <ListraPoste andando rotulo="Atualizando a comanda" />}
      {detalhe.erro && <Aviso tipo="erro" onTentar={detalhe.recarregar}>{detalhe.erro}</Aviso>}
      {barbeiros.erro && <Aviso tipo="erro" onTentar={barbeiros.recarregar}>{barbeiros.erro}</Aviso>}
      {avisos.map((a) => (
        <Aviso key={a}>{a}</Aviso>
      ))}

      {status === 'aberta' && semCaixa && (
        <Aviso>
          Não há caixa aberto. Se fechar agora, a venda não entra em nenhum caixa.
          <div>
            <Botao variante="texto" para="/caixa">Abrir o caixa</Botao>
          </div>
        </Aviso>
      )}

      {!SO_ETAPA_1 && status === 'aberta' && (
        <PromocoesComanda
          comandaId={id}
          clienteId={comanda.cliente_id}
          total={paraCentavos(comanda.total)}
          chave={`${comanda.total}|${itens.length}|${comanda.cliente_id}`}
          onMudou={detalhe.recarregar}
          cashback={cashback}
          onCashback={setCashback}
        />
      )}

      {status === 'aberta' ? (
        <BilheteAberto
          titulo={titulo}
          apoio={apoio}
          itens={linhas}
          ajustes={ajustes}
          total={reais(comanda.total)}
          onRemover={(item) => {
            remocao.limparErro();
            setRemover(item);
          }}
        >
          <Botao variante="secundario" largo onClick={() => setFolha('item')}>Adicionar item</Botao>
          <Botao variante="secundario" largo disabled={itens.length === 0} onClick={() => setFolha('ajustes')}>
            Desconto e gorjeta
          </Botao>
          <Botao largo disabled={itens.length === 0 || detalhe.carregando} onClick={() => setFolha('pagamento')}>
            Fechar comanda
          </Botao>
          <Botao
            variante="texto"
            onClick={() => {
              cancelamento.limparErro();
              setFolha('cancelar');
            }}
          >
            Cancelar comanda
          </Botao>
        </BilheteAberto>
      ) : (
        <Bilhete
          titulo={titulo}
          apoio={apoio}
          etiqueta={<Etiqueta status={status} />}
          itens={linhas}
          ajustes={ajustes}
          total={reais(comanda.total)}
        >
          {pagamentos.length > 0 && (
            <ul className="border-t border-dashed border-aco pt-2">
              {pagamentos.map((p) => (
                <li key={p.id} className="flex justify-between gap-4 py-1">
                  <span>Pago: {rotuloForma(p.forma)}</span>
                  <Dinheiro valor={paraCentavos(p.valor) / 100} tamanho="p" />
                </li>
              ))}
            </ul>
          )}
          {status === 'fechada' && ehDono && (
            <Botao
              variante="secundario"
              largo
              onClick={() => {
                reabertura.limparErro();
                setFolha('reabrir');
              }}
            >
              Reabrir comanda
            </Botao>
          )}
          <Botao variante="texto" para="/comandas">Voltar às comandas</Botao>
        </Bilhete>
      )}

      <Folha aberta={folha === 'item'} titulo="Adicionar item" onFechar={fechar}>
        {barbeariaId && (
          <AdicionarItem
            comandaId={id}
            barbeariaId={barbeariaId}
            barbeiros={(barbeiros.dados ?? []).filter((b) => b.ativo)}
            barbeiroDaComanda={comanda.barbeiro_id}
            meuBarbeiroId={papel === 'barbeiro' ? barbeiroId : null}
            onAdicionado={() => {
              fechar();
              setAvisos([]);
              detalhe.recarregar();
            }}
          />
        )}
      </Folha>

      <Folha aberta={folha === 'ajustes'} titulo="Desconto e gorjeta" onFechar={fechar}>
        <Ajustes
          comandaId={id}
          subtotal={reais(comanda.subtotal)}
          desconto={reais(comanda.desconto)}
          descontoPct={comanda.desconto_pct === null ? null : Number(comanda.desconto_pct)}
          gorjeta={reais(comanda.gorjeta)}
          onSalvo={() => {
            fechar();
            detalhe.recarregar();
          }}
        />
      </Folha>

      <Folha aberta={folha === 'pagamento'} titulo="Pagamento" onFechar={() => !ocupadoFechando && fechar()}>
        <Pagamento
          comandaId={id}
          total={paraCentavos(comanda.total)}
          cashback={cashback}
          clienteId={SO_ETAPA_1 ? null : comanda.cliente_id}
          onOcupado={setOcupadoFechando}
          onFalha={detalhe.recarregar}
          onFechada={(f) => {
            fechar();
            setFechamento(f);
            detalhe.recarregar();
          }}
        />
      </Folha>

      <Folha aberta={remover !== null} titulo="Remover item" onFechar={() => !remocao.executando && setRemover(null)}>
        <div className="flex flex-col gap-4">
          <p>Tirar "{remover?.nome}" desta comanda?</p>
          {remocao.erro && <Aviso tipo="erro">{remocao.erro}</Aviso>}
          <Botao variante="perigo" largo carregando={remocao.executando} onClick={() => void confirmarRemocao()}>
            {remocao.executando ? 'Removendo…' : 'Remover item'}
          </Botao>
          <Botao variante="secundario" largo disabled={remocao.executando} onClick={() => setRemover(null)}>Manter</Botao>
        </div>
      </Folha>

      <Folha aberta={folha === 'cancelar'} titulo="Cancelar comanda" onFechar={() => !cancelamento.executando && fechar()}>
        <div className="flex flex-col gap-4">
          <p>A comanda {comanda.numero} será cancelada e não poderá receber pagamento.</p>
          {cancelamento.erro && <Aviso tipo="erro">{cancelamento.erro}</Aviso>}
          <Botao variante="perigo" largo carregando={cancelamento.executando} onClick={() => void confirmarCancelamento()}>
            {cancelamento.executando ? 'Cancelando…' : 'Cancelar comanda'}
          </Botao>
          <Botao variante="secundario" largo disabled={cancelamento.executando} onClick={fechar}>Manter aberta</Botao>
        </div>
      </Folha>

      <Folha aberta={folha === 'reabrir'} titulo="Reabrir comanda" onFechar={() => !reabertura.executando && fechar()}>
        <form onSubmit={confirmarReabertura} className="flex flex-col gap-4">
          <p>Os pagamentos serão apagados e o estoque volta.</p>
          <Campo rotulo="Motivo" required value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          {reabertura.erro && <Aviso tipo="erro">{reabertura.erro}</Aviso>}
          <Botao type="submit" largo disabled={!motivo.trim()} carregando={reabertura.executando}>
            {reabertura.executando ? 'Reabrindo…' : 'Reabrir'}
          </Botao>
        </form>
      </Folha>
    </div>
  );
}
