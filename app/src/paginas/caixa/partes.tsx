import { Dinheiro, Linha } from '../../componentes/kit';
import { paraCentavos, type ResumoFechamento } from '../../lib/dados';

export const FORMAS = [
  ['dinheiro', 'Dinheiro'],
  ['pix', 'Pix'],
  ['credito', 'Crédito'],
  ['debito', 'Débito'],
] as const;

export function textoDiferenca(centavos: number): string {
  return centavos === 0 ? 'Confere' : centavos > 0 ? 'Sobrou' : 'Faltou';
}

export function Diferenca({ centavos, tamanho = 'm' }: { centavos: number; tamanho?: 'm' | 'g' }) {
  const tom = centavos === 0 ? 'verde' : centavos < 0 ? 'vermelho' : 'tinta';
  const cor = { verde: 'text-verde-caixa', vermelho: 'text-vermelho-poste', tinta: 'text-tinta' }[tom];
  return (
    <span className="inline-flex flex-col items-end">
      <span className={`font-semibold ${cor}`}>{textoDiferenca(centavos)}</span>
      {centavos !== 0 && <Dinheiro valor={Math.abs(centavos) / 100} tamanho={tamanho} tom={tom} />}
    </span>
  );
}

// Valores exatamente como o banco gravou no fechamento.
export function Resumo({ resumo }: { resumo: ResumoFechamento }) {
  const linhas: [string, number][] = [
    ['Troco inicial', resumo.valor_inicial],
    ...FORMAS.map(([chave, rotulo]): [string, number] => [rotulo, resumo.formas[chave]]),
    ['Suprimentos', resumo.suprimentos],
    ['Sangrias', resumo.sangrias],
    ['Dinheiro esperado', resumo.dinheiro_esperado],
    ['Dinheiro contado', resumo.valor_contado],
  ];
  return (
    <div className="border-b border-linha">
      <dl className="divide-y divide-linha">
        {linhas.map(([rotulo, valor]) => (
          <div key={rotulo} className="flex items-center justify-between gap-3 py-1.5">
            <dt>{rotulo}</dt>
            <dd>
              <Dinheiro valor={Number(valor)} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="border-t-2 border-tinta">
        <Linha titulo="Diferença" valor={<Diferenca centavos={paraCentavos(resumo.diferenca)} tamanho="g" />} />
      </div>
    </div>
  );
}
