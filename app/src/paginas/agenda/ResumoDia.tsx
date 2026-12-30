import { useEffect } from 'react';
import { Aviso, formatarDinheiro } from '../../componentes/kit';
import { useVendasDoDia } from '../../lib/dados/agendaSemana';
import { paraCentavos } from '../../lib/dados/util';

type Props = {
  barbeariaId: string;
  unidadeId: string;
  fuso: string;
  dia: string;
  hoje: string;
  ocupacao: number | null;
  /** Muda quando a agenda é recarregada. */
  versao: number;
};

/** Faturado, atendidos e ocupação do dia. Quem chama só mostra para dono e gerente. */
export default function ResumoDia({ barbeariaId, unidadeId, fuso, dia, hoje, ocupacao, versao }: Props) {
  const temVenda = dia <= hoje;
  const vendas = useVendasDoDia(barbeariaId, unidadeId, dia, fuso, temVenda);
  const { recarregar } = vendas;
  useEffect(() => {
    if (versao) recarregar();
  }, [versao, recarregar]);
  if (vendas.erro) return <Aviso tipo="erro" onTentar={vendas.recarregar}>{vendas.erro}</Aviso>;

  const lista = vendas.dados;
  // sem gorjeta: ela é do barbeiro
  const faturado = lista?.reduce((t, c) => t + paraCentavos(c.subtotal) - paraCentavos(c.desconto), 0);
  const atendidos = lista?.filter((c) => c.itens.some((i) => i.tipo === 'servico')).length;
  const itens = [
    ...(temVenda
      ? [
          { rotulo: 'Faturado', valor: faturado === undefined ? '…' : formatarDinheiro(faturado / 100) },
          { rotulo: 'Atendidos', valor: atendidos === undefined ? '…' : String(atendidos) },
        ]
      : []),
    { rotulo: 'Ocupação', valor: ocupacao === null ? 'Sem jornada' : `${ocupacao}%` },
  ];

  return (
    <dl aria-label="Resumo do dia" className="flex gap-4 border-b border-linha pb-2">
      {itens.map((i) => (
        <div key={i.rotulo} className="min-w-0 flex-1">
          <dt className="text-apoio text-aco-forte">{i.rotulo}</dt>
          <dd className="break-words font-placa text-corpo font-semibold">{i.valor}</dd>
        </div>
      ))}
    </dl>
  );
}
