import { useRef, useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Dinheiro, Folha, Linha, ListraPoste } from '../../componentes/kit';
import {
  chamar, cliente as banco, formatarHora, novoIdTentativa, paraCentavos, useAcoesCaixa, useConsulta, useTotaisCaixa,
  ymdDoInstante, hojeNoFuso, type ResumoFechamento, type TipoMovimento,
} from '../../lib/dados';
import { Carregando } from '../cliente/comum';
import { Diferenca, FORMAS } from './partes';

type Props = {
  caixa: { id: string; criado_em: string; valor_inicial: number };
  fuso: string;
  onFechado: (resumo: ResumoFechamento) => void;
  /** Relê o caixa (ex.: alguém já fechou em outro aparelho). */
  onRecarregar: () => void;
};

export default function Aberto({ caixa, fuso, onFechado, onRecarregar }: Props) {
  const totais = useTotaisCaixa(caixa.id);
  const movimentos = useConsulta(
    () => chamar(banco().from('caixa_movimentos').select('id, tipo, valor, motivo, criado_em').eq('caixa_id', caixa.id).order('criado_em')),
    [caixa.id],
  );
  const { movimentar, fechar } = useAcoesCaixa();

  const [tipo, setTipo] = useState<TipoMovimento | null>(null);
  const [valor, setValor] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');
  const [erroCampo, setErroCampo] = useState<{ valor?: string; motivo?: string }>({});
  // Mesmos dados reenviados = mesmo id, para o banco não lançar duas vezes.
  const tentativa = useRef<{ chave: string; id: string } | null>(null);

  const [fechando, setFechando] = useState<'contar' | 'conferir' | null>(null);
  const [contado, setContado] = useState<number | null>(null);

  const t = totais.dados;
  // Mesma conta do banco (fechar_caixa). O banco refaz a conta ao fechar.
  const esperado = t ? paraCentavos(caixa.valor_inicial) + t.formas.dinheiro + t.suprimentosCentavos - t.sangriasCentavos : 0;
  const diaAberto = ymdDoInstante(caixa.criado_em, fuso);
  const desde =
    diaAberto === hojeNoFuso(fuso)
      ? formatarHora(caixa.criado_em, fuso)
      : `${diaAberto.split('-').reverse().slice(0, 2).join('/')} às ${formatarHora(caixa.criado_em, fuso)}`;

  function abrirMovimento(novo: TipoMovimento) {
    movimentar.limparErro();
    setValor(null);
    setMotivo('');
    setErroCampo({});
    tentativa.current = null;
    setTipo(novo);
  }

  async function lancar(evento: FormEvent) {
    evento.preventDefault();
    if (!tipo) return;
    const erros = {
      valor: valor ? undefined : 'Informe um valor maior que zero.',
      motivo: motivo.trim() ? undefined : 'Informe o motivo.',
    };
    setErroCampo(erros);
    if (erros.valor || erros.motivo) return;
    const centavos = paraCentavos(valor);
    const chave = `${tipo}|${centavos}|${motivo.trim()}`;
    if (tentativa.current?.chave !== chave) tentativa.current = { chave, id: novoIdTentativa() };
    const id = await movimentar.executar(caixa.id, { tipo, valorCentavos: centavos, motivo: motivo.trim() }, tentativa.current.id);
    if (id) {
      setTipo(null);
      totais.recarregar();
      movimentos.recarregar();
    }
  }

  function abrirFechamento() {
    fechar.limparErro();
    setContado(null);
    setFechando('contar');
    totais.recarregar();
    movimentos.recarregar();
  }

  function sairDoFechamento() {
    if (fechar.executando) return;
    setFechando(null);
    if (fechar.erro) onRecarregar();
  }

  async function confirmar() {
    const resumo = await fechar.executar(caixa.id, paraCentavos(contado));
    if (resumo) {
      setFechando(null);
      onFechado(resumo);
    }
  }

  const falha = totais.erro ?? movimentos.erro;
  const entradas = t ? Object.values(t.formas).reduce((s, v) => s + v, 0) : 0;
  const diferenca = t && contado !== null ? paraCentavos(contado) - esperado : 0;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-placa text-titulo font-semibold">Aberto desde {desde}</h2>
        <p className="text-aco-forte">
          Troco inicial: <Dinheiro valor={Number(caixa.valor_inicial)} tamanho="p" />
        </p>
      </div>

      {falha && (
        <Aviso tipo="erro" onTentar={() => { totais.recarregar(); movimentos.recarregar(); }}>
          {falha}
        </Aviso>
      )}
      {!t && !totais.erro && <Carregando texto="Somando o caixa…" />}
      {t && (totais.carregando || movimentos.carregando) && <ListraPoste andando rotulo="Atualizando o caixa" />}

      {t && (
        <>
          <section aria-label="Entradas">
            <div className="flex items-end justify-between border-b-2 border-tinta pb-1">
              <h3 className="font-semibold">Entradas</h3>
              <Dinheiro valor={entradas / 100} tamanho="g" tom="verde" />
            </div>
            <ul className="divide-y divide-linha border-b border-linha">
              {FORMAS.map(([chave, rotulo]) => (
                <li key={chave}>
                  <Linha titulo={rotulo} valor={<Dinheiro valor={t.formas[chave] / 100} />} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-label="Sangria e suprimento">
            <h3 className="border-b-2 border-tinta pb-1 font-semibold">Sangria e suprimento</h3>
            {movimentos.dados?.length ? (
              <ul className="divide-y divide-linha border-b border-linha">
                {movimentos.dados.map((m) => (
                  <li key={m.id}>
                    <Linha
                      titulo={m.motivo || 'Sem motivo'}
                      apoio={`${m.tipo === 'sangria' ? 'Sangria' : 'Suprimento'} às ${formatarHora(m.criado_em, fuso)}`}
                      valor={<Dinheiro valor={m.tipo === 'sangria' ? -Number(m.valor) : Number(m.valor)} />}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-b border-linha py-3 text-aco-forte">Nenhuma retirada ou reforço neste caixa.</p>
            )}
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Botao variante="secundario" className="!px-2" onClick={() => abrirMovimento('sangria')}>
                Fazer sangria
              </Botao>
              <Botao variante="secundario" className="!px-2" onClick={() => abrirMovimento('suprimento')}>
                Pôr suprimento
              </Botao>
            </div>
          </section>

          <div className="bg-placa p-4 text-sobre-placa">
            <p className="opacity-80">Dinheiro esperado na gaveta</p>
            <Dinheiro valor={esperado / 100} tamanho="gg" className="!text-sobre-placa" />
            <p className="text-apoio opacity-80">Troco + dinheiro recebido + suprimento − sangria</p>
          </div>

          <Botao largo onClick={abrirFechamento}>
            Fechar caixa
          </Botao>
        </>
      )}

      <Folha aberta={tipo !== null} titulo={tipo === 'suprimento' ? 'Suprimento' : 'Sangria'} onFechar={() => !movimentar.executando && setTipo(null)}>
        <form onSubmit={lancar} noValidate className="flex flex-col gap-3">
          <p className="text-aco-forte">{tipo === 'suprimento' ? 'Dinheiro que entra na gaveta sem ser venda.' : 'Dinheiro que sai da gaveta.'}</p>
          <Campo tipo="dinheiro" rotulo="Valor" valor={valor} onValor={setValor} erro={erroCampo.valor} />
          <Campo rotulo="Motivo" value={motivo} erro={erroCampo.motivo} autoComplete="off" onChange={(e) => setMotivo(e.target.value)} />
          {movimentar.erro && <Aviso tipo="erro">{movimentar.erro}</Aviso>}
          <Botao type="submit" largo carregando={movimentar.executando}>
            {movimentar.executando ? 'Lançando…' : tipo === 'suprimento' ? 'Lançar suprimento' : 'Lançar sangria'}
          </Botao>
        </form>
      </Folha>

      <Folha aberta={fechando !== null} titulo="Fechar caixa" onFechar={sairDoFechamento}>
        {fechando === 'contar' ? (
          <form
            noValidate
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (contado !== null && t && !totais.carregando) setFechando('conferir');
            }}
          >
            <Campo tipo="dinheiro" rotulo="Dinheiro contado na gaveta" valor={contado} onValor={setContado} ajuda="Conte as notas e moedas. Gaveta vazia: digite 0." />
            {totais.erro && <Aviso tipo="erro" onTentar={totais.recarregar}>{totais.erro}</Aviso>}
            <Botao type="submit" largo disabled={contado === null} carregando={totais.carregando}>
              {totais.carregando ? 'Somando…' : 'Conferir'}
            </Botao>
          </form>
        ) : fechando === 'conferir' && t && contado !== null ? (
          <div className="flex flex-col gap-3">
            <div className="divide-y divide-linha border-y border-linha">
              <Linha titulo="Esperado" valor={<Dinheiro valor={esperado / 100} />} />
              <Linha titulo="Contado" valor={<Dinheiro valor={contado} />} />
              <Linha titulo="Diferença" valor={<Diferenca centavos={diferenca} tamanho="g" />} />
            </div>
            <p className="text-aco-forte">Depois de fechado, o caixa não reabre.</p>
            {fechar.erro && <Aviso tipo="erro">{fechar.erro}</Aviso>}
            <Botao largo carregando={fechar.executando} onClick={confirmar}>
              {fechar.executando ? 'Fechando…' : 'Confirmar fechamento'}
            </Botao>
            <Botao variante="texto" disabled={fechar.executando} onClick={() => { fechar.limparErro(); setFechando('contar'); }}>
              Contar de novo
            </Botao>
          </div>
        ) : null}
      </Folha>
    </div>
  );
}
