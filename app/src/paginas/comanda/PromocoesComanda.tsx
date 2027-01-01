// Promoções, prêmios e cashback do cliente na comanda aberta. Regras e contas vêm do banco.
import { useEffect, useRef, useState } from 'react';
import { Aviso, Botao, Campo, ListraPoste, formatarDinheiro } from '../../componentes/kit';
import { aplicarPromocao, avaliarComanda, retirarPromocao, usarPremio } from '../../lib/dados/promocoes';
import { paraCentavos, useAcao, useConsulta } from '../../lib/dados/util';

export type PromocoesComandaProps = {
  comandaId: string;
  clienteId: string | null;
  /** Total da comanda, em centavos. */
  total: number;
  /** Muda quando itens, total ou cliente mudam, para conferir de novo. */
  chave: string;
  /** Chamado depois de aplicar ou tirar: recarregue a comanda. */
  onMudou: () => void;
  /** Cashback escolhido para pagar, em centavos (estado da tela da comanda). */
  cashback: number;
  onCashback: (centavos: number) => void;
};

export default function PromocoesComanda({ comandaId, clienteId, total, chave, onMudou, cashback, onCashback }: PromocoesComandaProps) {
  const consulta = useConsulta(() => avaliarComanda(comandaId), [comandaId, chave]);
  const [digitado, setDigitado] = useState<number | null>(null);
  const acao = useAcao(async (fazer: () => Promise<void>) => {
    try {
      await fazer();
    } finally {
      consulta.recarregar();
      onMudou();
    }
  });
  const d = consulta.dados;
  const avisar = useRef(onMudou);
  avisar.current = onMudou;
  useEffect(() => {
    if (d?.mudouTotal) avisar.current();
  }, [d]);

  if (!d) {
    return consulta.erro
      ? <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso>
      : <ListraPoste andando rotulo="Conferindo promoções" />;
  }
  const saldo = paraCentavos(d.saldo_cashback);
  const maximo = Math.min(saldo, total);
  const escolhido = Math.min(cashback, maximo);
  const valor = digitado === null ? maximo : paraCentavos(digitado);
  const temAlgo = d.premios_disponiveis.length + d.premiosUsados.length + d.promocoes.length + d.progresso.length > 0 || saldo > 0;
  if (!temAlgo) {
    return clienteId ? null : <p className="text-apoio text-aco-forte">Coloque o cliente na comanda para contar pontos e usar prêmios.</p>;
  }
  const ocupado = acao.executando || consulta.carregando;
  const linha = (chaveLinha: string, nome: string, apoio: string, botao: string, fazer: (() => Promise<void>) | null) => (
    <li key={chaveLinha} className="flex items-center justify-between gap-4 py-2">
      <span className="min-w-0">
        <span className="block break-words font-semibold">{nome}</span>
        <span className="block text-apoio text-aco-forte">{apoio}</span>
      </span>
      {fazer && <Botao variante="secundario" className="shrink-0" disabled={ocupado} onClick={() => void acao.executar(fazer)}>{botao}</Botao>}
    </li>
  );

  return (
    <section aria-label="Promoções do cliente" className="border-y border-linha py-2">
      <h2 className="font-placa text-corpo font-semibold">Promoções e prêmios</h2>
      {ocupado && <ListraPoste andando rotulo="Conferindo promoções" />}
      {acao.erro && <Aviso tipo="erro">{acao.erro}</Aviso>}
      {consulta.erro && <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso>}
      <ul className="divide-y divide-linha">
        {d.premiosUsados.map((p) =>
          linha(p.id, p.nome, `Prêmio usado nesta comanda: ${formatarDinheiro(p.valor)}`, 'Tirar', () => retirarPromocao(comandaId, p.promocao_id)))}
        {d.premios_disponiveis.map((p) =>
          linha(p.premio_id, `Prêmio: ${p.nome}`,
            p.expira_em ? `Vale até ${new Date(p.expira_em).toLocaleDateString('pt-BR')}` : 'Sem prazo',
            'Usar', () => usarPremio(comandaId, p.premio_id)))}
        {d.promocoes.map((p) => {
          const pag = p.formas_pagamento ? `. Só pagando com ${p.formas_pagamento.join(' ou ')}` : '';
          const vale = formatarDinheiro(Number(p.valor_estimado));
          if (p.quando === 'fechamento' && p.tipo === 'cashback' && !p.acumula && d.temDescontoExclusivo) {
            return linha(p.promocao_id, p.nome, 'Sem cashback nesta comanda: não soma com o desconto aplicado', '', null);
          }
          if (p.quando === 'fechamento') return linha(p.promocao_id, p.nome, `Ao fechar, o cliente recebe ${p.tipo === 'cashback' ? `${vale} de cashback` : 'o prêmio'}${pag}`, '', null);
          // com outra melhor já aplicada, esta não daria nada a mais
          if (!p.aplicada && total > 0 && Number(p.valor_estimado) <= 0) return null;
          if (p.aplicada) return linha(p.promocao_id, p.nome, `Aplicada: ${vale} de desconto${pag}`, 'Tirar', () => retirarPromocao(comandaId, p.promocao_id));
          return linha(p.promocao_id, p.nome, `${p.melhor && d.promocoes.length > 1 ? 'Melhor para o cliente. ' : ''}Desconto de ${vale}${pag}`,
            'Aplicar', clienteId ? () => aplicarPromocao(comandaId, p.promocao_id) : null);
        })}
        {d.progresso.map((p) =>
          linha(`g${p.promocao_id}`, p.nome, p.falta <= 0 ? 'Já completou' : `Tem ${Number(p.contador)} de ${Number(p.meta)}, falta ${Number(p.falta)}`, '', null))}
      </ul>

      {saldo > 0 && (
        <div className="mt-2 border-t border-dashed border-aco pt-2">
          <p><strong>Cashback do cliente: {formatarDinheiro(saldo / 100)}</strong></p>
          {escolhido > 0 ? (
            <div className="flex items-center justify-between gap-4">
              <p className="text-verde-caixa">{formatarDinheiro(escolhido / 100)} entram como pagamento ao fechar.</p>
              <Botao variante="texto" onClick={() => onCashback(0)}>Não usar</Botao>
            </div>
          ) : maximo > 0 ? (
            <div className="flex flex-col gap-2">
              <Campo tipo="dinheiro" rotulo="Quanto usar agora" valor={valor / 100} onValor={(v) => setDigitado(v ?? 0)}
                erro={valor > maximo ? `No máximo ${formatarDinheiro(maximo / 100)}.` : null} />
              <Botao variante="secundario" largo disabled={valor <= 0 || valor > maximo} onClick={() => onCashback(valor)}>Usar cashback</Botao>
            </div>
          ) : (
            <p className="text-apoio text-aco-forte">Adicione itens para usar.</p>
          )}
        </div>
      )}
      {!clienteId && <p className="text-apoio text-aco-forte">Coloque o cliente na comanda para aplicar promoção.</p>}
    </section>
  );
}
