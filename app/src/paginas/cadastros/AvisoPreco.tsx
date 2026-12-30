import { useEffect, useState } from 'react';
import { Aviso, formatarDinheiro } from '../../componentes/kit';
import { SERVICOS_PADRAO, compararPreco, tipoDoServico } from '../../lib/dados/precos';
import { useConsulta } from '../../lib/dados/util';
import { SO_ETAPA_1 } from '../../lib/etapas';

type Props = { barbeariaId: string; nome: string; centavos: number | null };

// Informa a posição contra a cidade enquanto o preço é digitado. Nunca bloqueia; sem dado (ou com erro), não aparece.
export default function AvisoPreco(props: Props) {
  return SO_ETAPA_1 ? null : <Comparacao {...props} />;
}

function Comparacao({ barbeariaId, nome, centavos }: Props) {
  const [parado, setParado] = useState(nome.trim());
  useEffect(() => {
    const t = window.setTimeout(() => setParado(nome.trim()), 500);
    return () => window.clearTimeout(t);
  }, [nome]);
  const { dados } = useConsulta(
    parado
      ? async () => {
          const tipo = await tipoDoServico(parado);
          return tipo ? { tipo, p: await compararPreco(barbeariaId, tipo) } : null;
        }
      : null,
    [barbeariaId, parado],
  );
  if (!dados || dados.p.situacao !== 'ok' || !centavos) return null;
  const { p, tipo } = dados;
  const meio = p.preco_do_meio!;
  const pct = Math.round((centavos / 100 / meio - 1) * 100);
  const onde = `${p.cidade}${p.vizinhas?.length ? ` e vizinhas (${p.vizinhas.join(', ')})` : ''}`;
  const quando = p.coletado_ate ? `coletas até ${p.coletado_ate.split('-').reverse().join('/')}` : 'informadas por você';
  return (
    <Aviso>
      <p>
        Em {onde} o preço do meio de {SERVICOS_PADRAO[tipo]} é {formatarDinheiro(meio)} ({p.amostra} barbearias, {quando}).{' '}
        <strong>{pct === 0 ? 'Você está no preço do meio.' : `Você está ${Math.abs(pct)}% ${pct < 0 ? 'abaixo' : 'acima'}.`}</strong>
      </p>
      {pct < 0 && Boolean(p.estimativa_mais_5_reais_mes) && (
        <p className="mt-2 text-apoio">
          Subindo R$ 5: cerca de {formatarDinheiro(p.estimativa_mais_5_reais_mes!)} a mais por mês (estimativa pelos últimos 30 dias, se ninguém deixar de vir). Dá para subir em degraus.
        </p>
      )}
    </Aviso>
  );
}
