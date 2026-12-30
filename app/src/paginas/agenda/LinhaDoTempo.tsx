import { Fragment, type Ref } from 'react';
import { Etiqueta, type StatusAgendamento } from '../../componentes/kit';
import type { Agendamento, Barbeiro } from './tipos';
import { chegadaDe } from '../../lib/dados/agenda';
import { duracaoTexto, hora, type Vago } from './tempo';

const ENCERRADOS: StatusAgendamento[] = ['concluido', 'cancelado', 'faltou'];

type Entrada = { ms: number; item: Agendamento; vago?: undefined } | { ms: number; vago: Vago; item?: undefined };

type Props = {
  itens: Agendamento[];
  vagos: Vago[];
  barbeiros: Barbeiro[];
  fuso: string;
  /** Faixa de horas da grade; null = só a lista (dia passado). */
  horas: [number, number] | null;
  /** Instante atual quando o dia é hoje. */
  agora: number | null;
  refAgora: Ref<HTMLDivElement>;
  onItem: (id: string) => void;
  onVago: (vago: Vago) => void;
};

export default function LinhaDoTempo({ itens, vagos, barbeiros, fuso, horas, agora, refAgora, onItem, onVago }: Props) {
  const entradas: Entrada[] = [
    ...itens.map((item) => ({ ms: Date.parse(item.inicio), item })),
    ...vagos.map((vago) => ({ ms: vago.inicio, vago })),
  ].sort((a, b) => a.ms - b.ms);

  const barbeiroDe = (id: string) => barbeiros.find((b) => b.id === id);

  const desenhar = (e: Entrada, compacto: boolean) => {
    if (e.vago) {
      const b = barbeiroDe(e.vago.barbeiroId);
      return (
        <button
          type="button"
          onClick={() => onVago(e.vago)}
          className="my-1 flex min-h-14 w-full items-center justify-between gap-2 rounded border border-dashed border-aco px-4 py-2 text-left"
        >
          <span className="min-w-0">
            <span className="block font-semibold">
              <span className="mr-2 font-placa">{hora(e.vago.inicio, fuso)}</span>
              <span className="font-medium text-aco-forte">Vago</span>
            </span>
            <span className="block break-words text-apoio text-aco-forte">
              {duracaoTexto(Math.round((e.vago.fim - e.vago.inicio) / 60_000))} livres com {b?.nome}
            </span>
          </span>
          <span className="shrink-0 font-semibold text-azul-poste">Encaixar</span>
        </button>
      );
    }
    const a = e.item;
    const status = a.status as StatusAgendamento;
    const cor = a.barbeiro?.cor ?? '#8A93A6';
    const nome = a.cliente?.nome ?? 'Sem cliente';
    const servicos = a.itens.map((i) => i.servico?.nome).filter(Boolean).join(', ');
    const apagado = status === 'cancelado' || status === 'faltou';
    if (compacto || ENCERRADOS.includes(status)) {
      return (
        <button
          type="button"
          onClick={() => onItem(a.id)}
          className="my-1 flex min-h-12 w-full items-center gap-2 border-l-8 bg-branco py-1 pl-4 pr-2 text-left"
          style={{ borderColor: cor }}
        >
          <span className="font-placa text-corpo text-aco-forte">{hora(a.inicio, fuso)}</span>
          <span className={`min-w-0 flex-1 truncate text-aco-forte ${apagado ? 'line-through' : 'font-medium'}`}>
            {nome}
            <span className="sr-only">
              , {servicos}, com {a.barbeiro?.nome}
            </span>
          </span>
          <Etiqueta status={status} />
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => onItem(a.id)}
        className="my-1 block w-full border-l-8 bg-branco py-2 pl-4 pr-2 text-left"
        style={{ borderColor: cor }}
      >
        <span className="block break-words font-semibold">
          <span className="mr-2 font-placa text-corpo">{hora(a.inicio, fuso)}</span>
          {nome}
        </span>
        <span className="mt-1 flex items-center justify-between gap-2">
          <span className="min-w-0 break-words text-apoio text-aco-forte">
            {servicos}, com {a.barbeiro?.nome}
            {chegadaDe(a) && <strong className="block text-verde-caixa">Chegou às {hora(chegadaDe(a)!, fuso)}</strong>}
          </span>
          <Etiqueta status={status} />
        </span>
      </button>
    );
  };

  if (!horas) {
    return (
      <ul>
        {entradas.map((e) => (
          <li key={e.item?.id}>{desenhar(e, true)}</li>
        ))}
      </ul>
    );
  }

  const horaDe = (ms: number) => Number(hora(ms, fuso).slice(0, 2));
  const linhaAgora = agora !== null && (
    <div ref={refAgora} className="flex items-center gap-2 py-1" aria-label={`Agora são ${hora(agora, fuso)}`}>
      <span className="rounded-sm bg-tinta px-2 font-placa text-corpo font-semibold text-porcelana">{hora(agora, fuso)}</span>
      <span className="h-0.5 flex-1 bg-tinta" />
    </div>
  );

  return (
    <ol>
      {Array.from({ length: horas[1] - horas[0] + 1 }, (_, i) => horas[0] + i).map((h) => {
        const daHora = entradas.filter((e) => horaDe(e.ms) === h);
        const agoraAqui = agora !== null && horaDe(agora) === h;
        const antes = agoraAqui ? daHora.filter((e) => e.ms <= agora).length : -1;
        return (
          <li key={h} className="grid min-h-12 grid-cols-[3rem_minmax(0,1fr)] border-t border-linha">
            <span className="pt-4 font-placa font-semibold text-aco-forte">{h}h</span>
            <div className="flex min-w-0 flex-col py-1">
              {daHora.map((e, i) => (
                <Fragment key={e.item?.id ?? `${e.vago?.barbeiroId}-${e.ms}`}>
                  {antes === i && linhaAgora}
                  {desenhar(e, false)}
                </Fragment>
              ))}
              {antes === daHora.length && linhaAgora}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
