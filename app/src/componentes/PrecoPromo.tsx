import { formatarDinheiro } from './kit';
import { nomesFormas, type Previsao } from '../lib/precoPromo';

/** Valor de um horário, com a promoção que vai entrar na comanda. */
export default function PrecoPromo({ preco, cheio, rotulo = 'Valor' }: { preco: Previsao | null; cheio: number; rotulo?: string }) {
  const total = preco ? Number(preco.total) : cheio;
  const comDesconto = preco !== null && Number(preco.desconto) > 0;
  return (
    <div>
      <p className="flex items-baseline justify-between gap-4">
        <span className="font-semibold">{rotulo}</span>
        <span className="text-right">
          {comDesconto && (
            <s className="mr-2 text-apoio text-aco-forte">
              <span className="sr-only">Era </span>
              {formatarDinheiro(Number(preco.cheio))}
            </s>
          )}
          <span className="font-placa text-titulo font-semibold">{formatarDinheiro(total)}</span>
        </span>
      </p>
      {comDesconto && (
        <ul className="text-apoio text-verde-caixa">
          {preco.itens.map((i) => (
            <li key={`${i.promocao_id}${i.premio}`} className="flex justify-between gap-4">
              <span className="min-w-0 break-words font-semibold">{i.premio ? `Prêmio: ${i.nome}` : i.nome}</span>
              <span className="shrink-0">menos {formatarDinheiro(Number(i.desconto))}</span>
            </li>
          ))}
        </ul>
      )}
      {preco?.condicionais.map((c) => (
        <p key={c.promocao_id} className="text-apoio text-aco-forte">
          Pagando com {nomesFormas(c.formas)}, sai por <strong>{formatarDinheiro(Number(c.total))}</strong> ({c.nome}).
        </p>
      ))}
    </div>
  );
}
