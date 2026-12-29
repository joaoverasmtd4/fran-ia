import { useState } from 'react';
import { Aviso, Botao, Campo, Dinheiro } from '../../componentes/kit';
import { chamar, cliente, paraCentavos, useAcao, type FormaPagamento } from '../../lib/dados';
import BeneficiosCliente, { type BeneficioUsado } from './BeneficiosCliente';
import { lerResultado, ROTULO_FORMA, type ResultadoFechamento } from './dados';

export type Lancamento = { forma: FormaPagamento | 'cashback' | 'beneficio'; valor: number; troco: number; rotulo?: string }; // centavos
export type Fechamento = ResultadoFechamento & { pagamentos: Lancamento[] };

type Props = {
  comandaId: string;
  total: number; // centavos
  onFechada: (f: Fechamento) => void;
  onFalha: () => void;
  onOcupado: (ocupado: boolean) => void;
  cashback?: number; // centavos
  clienteId?: string | null;
};

const COMO: Record<FormaPagamento, string> = {
  dinheiro: 'em dinheiro',
  pix: 'no Pix',
  credito: 'no crédito',
  debito: 'no débito',
};

export function rotuloLancamento(l: Lancamento) {
  if (l.forma === 'cashback') return 'Cashback';
  return l.forma === 'beneficio' ? (l.rotulo ?? 'Benefício') : ROTULO_FORMA[l.forma];
}

export default function Pagamento({ comandaId, total, onFechada, onFalha, onOcupado, cashback = 0, clienteId }: Props) {
  const [lancados, setLancados] = useState<Lancamento[]>(() =>
    Math.min(cashback, total) > 0 ? [{ forma: 'cashback', valor: Math.min(cashback, total), troco: 0 }] : []);
  // pacote, clube e vale-presente
  const [usados, setUsados] = useState<BeneficioUsado[]>([]);
  const [forma, setForma] = useState<FormaPagamento>('dinheiro');
  /** null = o que falta. */
  const [digitado, setDigitado] = useState<number | null>(null);
  const [recebido, setRecebido] = useState<number | null>(null);

  const pago = lancados.reduce((s, l) => s + l.valor, 0) + usados.reduce((s, u) => s + u.centavos, 0);
  const falta = total - pago;
  const valor = digitado === null ? Math.max(0, falta) : paraCentavos(digitado);
  const recebidoCent = forma === 'dinheiro' && recebido !== null ? paraCentavos(recebido) : null;
  const troco = recebidoCent === null ? 0 : Math.max(0, recebidoCent - valor);
  const erroValor = valor > falta ? 'Passa do que falta.' : null;
  const erroRecebido = recebidoCent !== null && recebidoCent < valor ? 'Recebido menor que o valor em dinheiro.' : null;

  const fechar = useAcao(async () => {
    onOcupado(true);
    try {
      const bruto = await chamar(
        cliente().rpc('fechar_comanda', {
          p_comanda_id: comandaId,
          p_pagamentos: [...lancados.map((l) => ({ forma: l.forma, valor: l.valor / 100 })), ...usados.map((u) => u.linha)],
        }),
      );
      return lerResultado(bruto);
    } catch (falha) {
      onFalha();
      throw falha;
    } finally {
      onOcupado(false);
    }
  });

  function lancar() {
    setLancados([...lancados, { forma, valor, troco }]);
    setDigitado(null);
    setRecebido(null);
    fechar.limparErro();
  }

  async function concluir() {
    const resultado = await fechar.executar();
    if (resultado) onFechada({ ...resultado, pagamentos: [...lancados, ...usados.map((u) => ({ forma: 'beneficio' as const, valor: u.centavos, troco: 0, rotulo: u.rotulo }))] });
  }

  return (
    <div className="flex flex-col gap-3">
      <dl>
        <div className="flex justify-between gap-3 text-aco-forte">
          <dt>Total da comanda</dt>
          <dd>
            <Dinheiro valor={total / 100} tamanho="p" />
          </dd>
        </div>
        <div className="mt-1 flex items-end justify-between gap-3 border-t border-dashed border-aco pt-2">
          <dt className="pb-1 font-placa text-titulo font-semibold">Falta</dt>
          <dd aria-live="polite">
            <Dinheiro valor={falta / 100} tamanho="gg" tom={falta === 0 ? 'verde' : 'tinta'} />
          </dd>
        </div>
      </dl>

      {lancados.length > 0 && (
        <ul className="divide-y divide-linha border-y border-linha">
          {lancados.map((l, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-1">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{rotuloLancamento(l)}</span>
                {l.troco > 0 && (
                  <span className="block text-apoio font-semibold text-verde-caixa">Troco {(l.troco / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                )}
              </span>
              <Dinheiro valor={l.valor / 100} />
              <Botao variante="texto" disabled={fechar.executando} onClick={() => setLancados(lancados.filter((_, j) => j !== i))}>
                Tirar
              </Botao>
            </li>
          ))}
        </ul>
      )}

      {clienteId && total > 0 && (
        <BeneficiosCliente comandaId={comandaId} clienteId={clienteId} falta={falta} usados={usados} onMudar={setUsados} />
      )}

      {falta > 0 && (
        <>
          <div role="group" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-2">
            {(Object.keys(ROTULO_FORMA) as FormaPagamento[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={forma === f}
                onClick={() => {
                  setForma(f);
                  setRecebido(null);
                }}
                className={`min-h-[52px] rounded border font-semibold ${forma === f ? 'border-placa bg-placa text-sobre-placa' : 'border-aco bg-branco'}`}
              >
                {ROTULO_FORMA[f]}
              </button>
            ))}
          </div>
          <Campo
            tipo="dinheiro"
            rotulo={`Valor ${COMO[forma]}`}
            ajuda="Para dividir, digite só uma parte."
            erro={erroValor}
            valor={valor / 100}
            onValor={(v) => setDigitado(v ?? 0)}
          />
          {forma === 'dinheiro' && (
            <>
              <Campo tipo="dinheiro" rotulo="Recebido (para o troco)" erro={erroRecebido} valor={recebido} onValor={setRecebido} />
              {troco > 0 && (
                <div role="status" className="flex items-end justify-between gap-3">
                  <span className="pb-1 font-placa text-titulo font-semibold">Troco</span>
                  <Dinheiro valor={troco / 100} tamanho="gg" tom="verde" />
                </div>
              )}
            </>
          )}
          <Botao variante="secundario" largo disabled={valor <= 0 || Boolean(erroValor) || Boolean(erroRecebido)} onClick={lancar}>
            Lançar {COMO[forma]}
          </Botao>
        </>
      )}

      {falta < 0 && <Aviso tipo="erro">Os pagamentos passam do total. Tire um e lance de novo.</Aviso>}
      {total === 0 && <p>Nada a pagar nesta comanda.</p>}
      {fechar.erro && <Aviso tipo="erro">{fechar.erro}</Aviso>}
      <Botao largo disabled={falta !== 0} carregando={fechar.executando} onClick={() => void concluir()}>
        {fechar.executando ? 'Fechando…' : total === 0 ? 'Fechar sem pagamento' : 'Fechar comanda'}
      </Botao>
    </div>
  );
}
