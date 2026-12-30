import { Botao, Etiqueta, Linha, type StatusAgendamento } from '../../componentes/kit';
import { somarDias } from '../../lib/dados/util';
import { ocupacaoDoDia, ocupaHorario, vagasDoDia, type Bloqueio, type Jornada } from './ocupacao';
import { dataDeYmd, duracaoTexto, hora, type Vago } from './tempo';
import type { Agendamento, Barbeiro } from './tipos';
import { SANGRAR } from './useLargo';

const curta = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric' });
const mes = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const semPonto = (t: string) => t.replace(/\./g, '');

type Props = {
  inicio: string; // segunda-feira
  hoje: string;
  agora: number;
  fuso: string;
  unidadeId: string;
  largo: boolean;
  barbeiros: Barbeiro[];
  jornadas: Jornada[];
  bloqueios: Bloqueio[];
  itens: Agendamento[];
  /** Menor serviço: espaço menor que isso não é vaga. */
  minimoMin: number;
  podeAgendar: boolean;
  onSemana: (inicio: string) => void;
  onDia: (dia: string) => void;
  onItem: (id: string) => void;
  onVago: (vago: Vago, dia: string) => void;
  diaDe: (instante: string) => string;
};

export default function Semana(p: Props) {
  const { inicio, hoje, agora, fuso, largo, barbeiros, itens } = p;
  const barbeiroIds = barbeiros.map((b) => b.id);
  const dias = Array.from({ length: 7 }, (_, i) => somarDias(inicio, i)).map((dia) => {
    const doDia = itens.filter((a) => p.diaDe(a.inicio) === dia);
    const entrada = {
      dia,
      fuso,
      unidadeId: p.unidadeId,
      barbeiroIds,
      jornadas: p.jornadas,
      bloqueios: p.bloqueios,
      agendamentos: doDia,
    };
    return {
      dia,
      horarios: doDia.filter(ocupaHorario),
      ocupacao: ocupacaoDoDia(entrada),
      vagas: p.podeAgendar ? vagasDoDia(entrada, hoje, agora, p.minimoMin) : [],
    };
  });

  const cabecalho = (
    <div className="flex items-center justify-between gap-2">
      <Botao variante="texto" onClick={() => p.onSemana(somarDias(inicio, -7))}>
        Anterior
      </Botao>
      <p className="text-center font-placa text-corpo font-semibold">
        {semPonto(mes.format(dataDeYmd(inicio)))} a {semPonto(mes.format(dataDeYmd(somarDias(inicio, 6))))}
      </p>
      <Botao variante="texto" onClick={() => p.onSemana(somarDias(inicio, 7))}>
        Próxima
      </Botao>
    </div>
  );

  const textoVagas = (vagas: Vago[]) => {
    if (vagas.length === 0) return 'sem vaga';
    const min = vagas.reduce((t, v) => t + Math.round((v.fim - v.inicio) / 60_000), 0);
    return `${vagas.length} ${vagas.length === 1 ? 'vaga' : 'vagas'}, ${duracaoTexto(min)} livres`;
  };

  if (!largo) {
    return (
      <div className="flex flex-col gap-2">
        {cabecalho}
        <ul className="divide-y divide-linha border-y border-linha">
          {dias.map((d) => (
            <li key={d.dia}>
              <Linha
                onClick={() => p.onDia(d.dia)}
                titulo={
                  <span className="first-letter:uppercase">
                    {semPonto(curta.format(dataDeYmd(d.dia)))}
                    {d.dia === hoje ? ' (hoje)' : ''}
                  </span>
                }
                apoio={
                  <>
                    {d.horarios.length} {d.horarios.length === 1 ? 'horário' : 'horários'}
                    {d.ocupacao === null ? ', ninguém na jornada' : d.dia >= hoje && p.podeAgendar ? `, ${textoVagas(d.vagas)}` : ''}
                    {d.ocupacao !== null && (
                      <span aria-hidden="true" className="mt-1 block h-2 w-full overflow-hidden rounded-sm bg-linha">
                        <span className="block h-full bg-azul-poste" style={{ width: `${d.ocupacao}%` }} />
                      </span>
                    )}
                  </>
                }
                valor={d.ocupacao === null ? null : <span className="font-placa text-titulo font-semibold">{d.ocupacao}%</span>}
              />
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {cabecalho}
      <div className={`${SANGRAR} grid grid-cols-7 border-l border-t border-linha`}>
        {dias.map((d) => {
          const entradas = [
            ...d.horarios.map((item) => ({ ms: Date.parse(item.inicio), item, vago: null })),
            ...d.vagas.map((vago) => ({ ms: vago.inicio, item: null, vago })),
          ].sort((a, b) => a.ms - b.ms);
          return (
            <div key={d.dia} className="flex min-w-0 flex-col gap-1 border-b border-r border-linha p-1">
              <button
                type="button"
                onClick={() => p.onDia(d.dia)}
                className={`min-h-12 rounded px-2 py-1 text-left ${d.dia === hoje ? 'bg-escolhido text-sobre-escolhido' : ''}`}
              >
                <span className="block font-placa text-corpo font-semibold first-letter:uppercase">
                  {semPonto(curta.format(dataDeYmd(d.dia)))}
                </span>
                <span className="block text-apoio">{d.ocupacao === null ? 'Sem jornada' : `${d.ocupacao}% ocupado`}</span>
              </button>
              {entradas.map((e) =>
                e.item ? (
                  <button
                    key={e.item.id}
                    type="button"
                    onClick={() => p.onItem(e.item.id)}
                    className="min-h-12 w-full border-l-4 bg-branco px-2 py-1 text-left text-apoio"
                    style={{ borderColor: e.item.barbeiro?.cor ?? '#8A93A6' }}
                  >
                    <span className="block font-semibold">{hora(e.item.inicio, fuso)}</span>
                    <span className="block truncate">{e.item.cliente?.nome ?? 'Sem cliente'}</span>
                    <span className="block truncate text-aco-forte">{e.item.barbeiro?.nome}</span>
                    {e.item.status === 'em_atendimento' && <Etiqueta status={e.item.status as StatusAgendamento} />}
                  </button>
                ) : (
                  <button
                    key={`${e.vago.barbeiroId}-${e.ms}`}
                    type="button"
                    onClick={() => p.onVago(e.vago, d.dia)}
                    className="min-h-12 w-full rounded border border-dashed border-aco px-2 py-1 text-left text-apoio"
                  >
                    <span className="block font-semibold text-azul-poste">{hora(e.ms, fuso)} vago</span>
                    <span className="block truncate text-aco-forte">{barbeiros.find((b) => b.id === e.vago.barbeiroId)?.nome}</span>
                  </button>
                ),
              )}
              {entradas.length === 0 && <p className="px-2 text-apoio text-aco-forte">Nada</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
