import { useEffect, useRef } from 'react';

type Props = {
  selecionado: Date;
  onSelecionar: (dia: Date) => void;
  /** Primeiro dia da tira. Padrão: hoje. */
  inicio?: Date;
  quantidade?: number;
  /** Para marcar "Hoje". Padrão: a data atual. */
  hoje?: Date;
};

const semana = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' });
const completo = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export default function TiraDias({ selecionado, onSelecionar, inicio, quantidade = 14, hoje = new Date() }: Props) {
  const tira = useRef<HTMLDivElement>(null);
  const primeiro = inicio ?? hoje;
  const dias = Array.from(
    { length: quantidade },
    (_, i) => new Date(primeiro.getFullYear(), primeiro.getMonth(), primeiro.getDate() + i),
  );
  const chave = selecionado.toDateString();

  // Traz o dia escolhido para a vista sem rolar a página.
  useEffect(() => {
    const caixa = tira.current;
    const botao = caixa?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (caixa && botao) caixa.scrollLeft = botao.offsetLeft - (caixa.clientWidth - botao.offsetWidth) / 2;
  }, [chave]);

  return (
    <div ref={tira} role="group" aria-label="Escolher o dia" className="sem-barra relative flex gap-1 overflow-x-auto p-1">
      {dias.map((dia) => {
        const marcado = mesmoDia(dia, selecionado);
        const ehHoje = mesmoDia(dia, hoje);
        return (
          <button
            key={dia.toISOString()}
            type="button"
            onClick={() => onSelecionar(dia)}
            aria-pressed={marcado}
            aria-label={`${completo.format(dia)}${ehHoje ? ', hoje' : ''}`}
            className={`flex min-h-16 min-w-12 flex-1 flex-col items-center justify-center rounded ${
              marcado ? 'bg-escolhido text-sobre-escolhido' : 'text-tinta'
            }`}
          >
            <span className={`text-apoio ${marcado ? '' : ehHoje ? 'font-semibold text-azul-poste' : 'text-aco-forte'}`}>
              {ehHoje ? 'Hoje' : semana.format(dia).replace('.', '')}
            </span>
            <span className="font-placa text-titulo font-semibold">{dia.getDate()}</span>
          </button>
        );
      })}
    </div>
  );
}
