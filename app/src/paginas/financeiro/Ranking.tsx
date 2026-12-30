import { Aviso, Caixinha, Dinheiro } from '../../componentes/kit';
import { useAcao, useConsulta } from '../../lib/dados/util';
import { ligarRanking, rankingEquipe } from '../../lib/dados/relatorios';
import { Carregando } from '../cliente/comum';
import { dia } from './comum';

// Desligado por padrão. Só o dono liga; desligado, a equipe não vê nada.
export default function Ranking({ barbeariaId, ehDono }: { barbeariaId: string; ehDono: boolean }) {
  const dados = useConsulta(() => rankingEquipe(barbeariaId), [barbeariaId]);
  const mudar = useAcao(async (ligado: boolean) => {
    await ligarRanking(barbeariaId, ligado);
    dados.recarregar();
  });
  const r = dados.dados;

  if (dados.erro) return <Aviso tipo="erro" onTentar={dados.recarregar}>{dados.erro}</Aviso>;
  if (!r) return <Carregando texto="Vendo o ranking…" />;
  if (!r.ligado && !ehDono) return null;

  return (
    <section aria-label="Ranking da equipe">
      <h2 className="border-b-2 border-tinta pb-1 font-semibold">Ranking da equipe</h2>
      {ehDono && (
        <Caixinha
          rotulo="Mostrar o ranking para a equipe"
          checked={r.ligado}
          disabled={mudar.executando}
          onChange={(e) => void mudar.executar(e.target.checked)}
        />
      )}
      {mudar.executando && <Carregando texto="Salvando…" />}
      {mudar.erro && <Aviso tipo="erro">{mudar.erro}</Aviso>}
      {!r.ligado ? (
        <p className="text-apoio text-aco-forte">Desligado. Ligando, cada barbeiro vê a posição de todos, mas só os próprios valores.</p>
      ) : (
        <>
          <p className="py-2 text-apoio text-aco-forte">Por serviços e vendas de {dia(r.inicio)} a {dia(r.fim)}</p>
          {r.linhas.every((l) => l.vendas === null || Number(l.vendas) === 0) && ehDono ? (
            <p className="text-aco-forte">Ainda sem vendas no período para ordenar.</p>
          ) : (
            <ol className="divide-y divide-linha border-y border-linha">
              {r.linhas.map((l, n) => (
                <li key={n} className="flex min-h-14 items-center gap-4 py-2">
                  <span className="w-8 shrink-0 font-placa text-titulo font-semibold">{l.posicao}º</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block break-words ${l.voce ? 'font-semibold text-azul-poste' : ''}`}>
                      {l.nome}
                      {l.voce ? ' (você)' : ''}
                    </span>
                    {l.atendimentos !== null && (
                      <span className="block text-apoio text-aco-forte">
                        {l.atendimentos} {l.atendimentos === 1 ? 'atendimento' : 'atendimentos'}
                      </span>
                    )}
                  </span>
                  {l.vendas !== null && <Dinheiro valor={Number(l.vendas)} />}
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
