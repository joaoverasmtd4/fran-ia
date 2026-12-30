import { Aviso, ListraPoste, TiraDias } from '../../componentes/kit';
import { cliente, chamar, useConsulta } from '../../lib/dados/util';
import { dataDeYmd, diaPorExtenso, hora, ymdDeData } from './tempo';

// Horários livres. barbeiroId null = qualquer um (a função do banco aceita null).
export function useLivres(unidadeId: string | null, barbeiroId: string | null, servicoIds: string[], dia: string) {
  return useConsulta(
    unidadeId && servicoIds.length > 0
      ? async () => {
          const linhas = await chamar(
            cliente().rpc('horarios_livres', {
              p_unidade: unidadeId,
              p_barbeiro: barbeiroId as string,
              p_servicos: servicoIds,
              p_dia: dia,
            }),
          );
          // Hora repetida (vários barbeiros) aparece uma vez.
          return [...new Set(linhas.map((l) => Date.parse(l.inicio)))].sort((a, b) => a - b);
        }
      : null,
    [unidadeId, barbeiroId, servicoIds.join(','), dia],
  );
}

type Props = {
  livres: ReturnType<typeof useLivres>;
  dia: string;
  hoje: string;
  fuso: string;
  escolhido: number | null;
  onDia: (dia: string) => void;
  onHora: (ms: number) => void;
};

export default function GradeHorarios({ livres, dia, hoje, fuso, escolhido, onDia, onHora }: Props) {
  return (
    <div>
      <TiraDias selecionado={dataDeYmd(dia)} onSelecionar={(d) => onDia(ymdDeData(d))} hoje={dataDeYmd(hoje)} quantidade={45} />
      <p className="mb-2 mt-2 font-semibold first-letter:uppercase">{diaPorExtenso(dia)}</p>
      {livres.carregando ? (
        <div>
          <p role="status" className="mb-1 text-apoio text-aco-forte">Procurando horários…</p>
          <ListraPoste andando rotulo="Procurando horários" />
        </div>
      ) : livres.erro ? (
        <Aviso tipo="erro" onTentar={livres.recarregar}>{livres.erro}</Aviso>
      ) : !livres.dados?.length ? (
        <p className="text-aco-forte">Nenhum horário livre neste dia. Escolha outro dia ou outro barbeiro.</p>
      ) : (
        <ul className="grid grid-cols-4 gap-2">
          {livres.dados.map((ms) => (
            <li key={ms}>
              <button
                type="button"
                aria-pressed={escolhido === ms}
                onClick={() => onHora(ms)}
                className={`min-h-12 w-full rounded border font-placa text-titulo font-semibold ${
                  escolhido === ms ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'
                }`}
              >
                {hora(ms, fuso)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
