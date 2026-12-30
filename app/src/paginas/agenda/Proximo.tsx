import type { Agendamento } from './tipos';
import { duracaoTexto, hora } from './tempo';

type Props = { item: Agendamento; fuso: string; agora: number; onAbrir: () => void };

/** O que manda na agenda de hoje: a hora e o próximo cliente. */
export default function Proximo({ item, fuso, agora, onAbrir }: Props) {
  const faltam = Math.ceil((Date.parse(item.inicio) - agora) / 60_000);
  const quando =
    faltam > 0 ? `em ${duracaoTexto(faltam)}` : faltam === 0 ? 'agora' : `atrasado ${duracaoTexto(-faltam)}`;
  const servicos = item.itens.map((i) => i.servico?.nome).filter(Boolean).join(', ');
  return (
    <button id="proximo" type="button" onClick={onAbrir} className="na-placa bloco-placa block w-full rounded p-4 text-left">
      <span className="flex items-baseline justify-between gap-4 text-apoio">
        <span>Próximo</span>
        <span className="font-semibold">{quando}</span>
      </span>
      <span className="block font-placa text-numero font-semibold">{hora(item.inicio, fuso)}</span>
      <span className="block break-words font-placa text-titulo font-semibold">{item.cliente?.nome ?? 'Sem cliente'}</span>
      <span className="block break-words text-apoio">
        {servicos}
        {item.barbeiro ? `, com ${item.barbeiro.nome}` : ''}
      </span>
    </button>
  );
}
