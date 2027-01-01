import { Aviso, Botao, ListraPoste, Passos, Vazio, formatarDinheiro } from '../componentes/kit';
import { useBarbearia } from '../lib/barbearia';
import { carregarMentor, type DadosMentor } from '../lib/dados/mentor';
import { useConsulta } from '../lib/dados/util';
import { CORRIGIR, INDICADORES, conta, dataBr, dec, num, valorDe } from './mentor/indicadores';
import Preco from './mentor/Preco';

export default function Mentor() {
  const { atual, ehGestor, carregando } = useBarbearia();
  const barbeariaId = atual?.barbearia_id ?? null;
  if (carregando) return <ListraPoste andando rotulo="Carregando" />;
  if (!ehGestor || !barbeariaId) return <Vazio titulo="Só dono e gerente" texto="Os números do mentor são de quem cuida da barbearia." />;
  return <Tela key={barbeariaId} barbeariaId={barbeariaId} />;
}

function Tela({ barbeariaId }: { barbeariaId: string }) {
  const consulta = useConsulta(() => carregarMentor(barbeariaId), [barbeariaId]);
  const d = consulta.dados;
  if (!d) {
    return consulta.erro ? <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso> : (
      <Passos rotulo="Calculando os números" passos={[{ rotulo: 'Lendo comandas e agenda', estado: 'fazendo' }, { rotulo: 'Montando a nota', estado: 'aguardando' }]} />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {consulta.carregando && <ListraPoste andando rotulo="Atualizando os números" />}
      {consulta.erro && <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso>}
      <Nota d={d} />
      <Furo d={d} />
      <Missao d={d} />
      <Indicadores d={d} />
      <Preco barbeariaId={barbeariaId} dados={d} onMudou={consulta.recarregar} />
      <Referencias d={d} />
    </div>
  );
}

function Nota({ d }: { d: DadosMentor }) {
  const nota = num(d.mes.nota);
  const detalhes = Object.entries(d.mes.detalhes ?? {}).sort((a, b) => b[1].peso - a[1].peso);
  const pesoComDados = detalhes.reduce((s, [, x]) => s + (x.valor === null ? 0 : x.peso), 0);
  const anterior = d.notas.find((n) => n.data < d.mes.data);
  const faltamComandas = Math.max(0, 5 - d.mes.comandas);
  const cor = nota === null ? '' : nota >= 70 ? 'text-verde-caixa' : nota >= 40 ? 'text-azul-poste' : 'text-vermelho-poste';

  return (
    <section>
      <h2 className="font-semibold">Saúde da barbearia</h2>
      {nota === null ? (
        <div className="flex flex-col gap-2">
          <p className="font-placa text-titulo font-semibold">A nota ainda não existe: faltam dados.</p>
          <p>
            {d.mes.comandas} {d.mes.comandas === 1 ? 'comanda fechada' : 'comandas fechadas'} nos últimos 30 dias.
            {faltamComandas > 0 ? ` ${faltamComandas === 1 ? 'Falta 1' : `Faltam ${faltamComandas}`} para os primeiros números.` : ''}
          </p>
          <p>A nota aparece quando os indicadores com dado somarem 50 dos 100 pontos de peso. Hoje somam {pesoComDados}.</p>
          <div className="h-2 rounded bg-linha" role="progressbar" aria-label="Peso com dados" aria-valuenow={pesoComDados} aria-valuemin={0} aria-valuemax={50}>
            <div className="h-2 rounded bg-azul-poste" style={{ width: `${Math.min(100, pesoComDados * 2)}%` }} />
          </div>
          {faltamComandas > 0 && <Botao para="/comandas" largo>Ir para as comandas</Botao>}
        </div>
      ) : (
        <div>
          <p className={`font-placa text-numero font-semibold ${cor}`}>{nota}<span className="text-corpo text-aco-forte"> de 100</span></p>
          <p className="text-apoio text-aco-forte">
            {anterior ? `${nota === anterior.nota ? 'Igual à' : nota > anterior.nota! ? `Subiu ${nota - anterior.nota!} desde a` : `Caiu ${anterior.nota! - nota} desde a`} nota de ${dataBr(anterior.data)}.` : 'Primeira nota: ainda não há com o que comparar.'}
            {pesoComDados < 100 && ` Calculada sobre ${pesoComDados} dos 100 pontos de peso; o resto está sem dado.`}
          </p>
        </div>
      )}
      <details className="mt-2">
        <summary className="min-h-12 cursor-pointer py-2 font-semibold text-azul-poste">O que compõe a nota</summary>
        <ul className="divide-y divide-linha border-y border-linha">
          {detalhes.map(([k, x]) => (
            <li key={k} className="py-2">
              <div className="flex justify-between gap-4">
                <span className="min-w-0 font-semibold">{INDICADORES[k]?.nome ?? k}</span>
                <span className="shrink-0 font-placa text-corpo">{x.pontos === null ? 'sem dado' : `${dec(x.pontos, 1)} de ${x.peso}`}</span>
              </div>
              <p className="text-apoio text-aco-forte">
                {x.valor === null ? `Peso ${x.peso}. ${INDICADORES[k]?.falta ?? ''}` : `Você: ${valorDe(k, x.valor)}. Zero em ${valorDe(k, x.piso)}, cheio em ${valorDe(k, x.alvo)}.`}
              </p>
              {d.referencias.filter((r) => r.indicador === k).map((r) => (
                <p key={r.id} className="text-apoio text-aco-forte">
                  Referência de mercado: {faixa(r)} ({r.local}).{' '}
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-azul-poste underline">{r.fonte}</a>, {dataBr(r.coletado_em)}.
                </p>
              ))}
            </li>
          ))}
        </ul>
        <p className="mt-1 text-apoio text-aco-forte">Os pisos e alvos são o ponto de partida do plano da Fran, não uma média de mercado.</p>
      </details>
      {d.notas.length > 1 && (
        <p className="mt-1 text-apoio text-aco-forte">Histórico: {[...d.notas].reverse().map((n) => `${dataBr(n.data).slice(0, 5)}: ${n.nota}`).join(' | ')}</p>
      )}
    </section>
  );
}

function Furo({ d }: { d: DadosMentor }) {
  const furo = d.mes.maior_furo;
  const x = furo ? d.mes.detalhes?.[furo] : undefined;
  if (num(d.mes.nota) === null) return null;
  return (
    <section className="border-t border-linha pt-4">
      <h2 className="font-semibold">Maior furo</h2>
      {!furo || !x || d.mes.perda_estimada == null ? (
        <p>Nenhum indicador com dado tem perda que dê para calcular em reais.</p>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="font-semibold">{INDICADORES[furo].nome}: você está em {valorDe(furo, x.valor)}, o alvo é {valorDe(furo, x.alvo)}.</p>
          <p className="font-placa text-titulo font-semibold text-vermelho-poste">{formatarDinheiro(d.mes.perda_estimada)}</p>
          <p className="text-apoio text-aco-forte">por mês, estimativa. A conta:</p>
          {conta(furo, x, d.mes).map((l) => <p key={l} className="text-apoio">{l}</p>)}
        </div>
      )}
    </section>
  );
}

const RESULTADO: Record<string, string> = { concluida: 'Meta batida', nao_atingida: 'Meta não batida', sem_dados: 'Sem dado para medir' };

function Missao({ d }: { d: DadosMentor }) {
  const m = d.missao;
  const corrigir = m.situacao === 'ok' ? CORRIGIR[m.indicador] : undefined;
  return (
    <section className="border-t border-linha pt-4">
      <h2 className="font-semibold">Missão da semana</h2>
      {m.situacao === 'ok' ? (
        <div className="flex flex-col gap-2">
          <p className="font-semibold">{m.titulo}</p>
          <p className="text-apoio text-aco-forte">
            {INDICADORES[m.indicador]?.nome}: saindo de {valorDe(m.indicador, Number(m.base))}, meta {valorDe(m.indicador, Number(m.meta))}. Semana de {dataBr(m.semana)}.
          </p>
          {corrigir && <Botao variante="secundario" para={corrigir[0]} largo>{corrigir[1]}</Botao>}
        </div>
      ) : (
        <p>{m.situacao === 'sem furo para corrigir' ? 'Nenhum furo para corrigir nesta semana.' : 'A missão aparece quando a nota existir.'}</p>
      )}
      {d.missoes.length > 0 && (
        <ul className="mt-2 divide-y divide-linha border-y border-linha">
          {d.missoes.map((x) => (
            <li key={x.id} className="py-2">
              <p className="font-semibold">{x.titulo}</p>
              <p className="text-apoio text-aco-forte">
                {dataBr(x.semana)}: {RESULTADO[x.status] ?? x.status}. Base {valorDe(x.indicador, Number(x.base))}, meta {valorDe(x.indicador, Number(x.meta))}, resultado {valorDe(x.indicador, x.resultado === null ? null : Number(x.resultado))}.
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const DA_TELA = ['ticket_medio', 'ticket_sobre_corte', 'ocupacao', 'produtos_por_100', 'bebidas_por_100', 'combos_pct', 'retorno_pct', 'saiu_agendado_pct', 'faltas_pct'];

function Indicadores({ d }: { d: DadosMentor }) {
  return (
    <section className="border-t border-linha pt-4">
      <h2 className="font-semibold">7 e 30 dias</h2>
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-linha text-apoio text-aco-forte">
            <th scope="col" className="py-1 font-semibold">Indicador</th>
            <th scope="col" className="w-20 py-1 text-right font-semibold">7 dias</th>
            <th scope="col" className="w-20 py-1 text-right font-semibold">30 dias</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-linha">
          <Fileira nome="Faturamento sem gorjeta" a={formatarDinheiro(Number(d.semana.faturamento))} b={formatarDinheiro(Number(d.mes.faturamento))} />
          <Fileira nome="Comandas fechadas" a={String(d.semana.comandas)} b={String(d.mes.comandas)} />
          <Fileira nome="Clientes novos" a={String(d.semana.novos)} b={String(d.mes.novos)} />
          {DA_TELA.map((k) => <Fileira key={k} nome={INDICADORES[k].nome} a={curto(k, num(d.semana[k]))} b={curto(k, num(d.mes[k]))} />)}
        </tbody>
      </table>
      <p className="mt-1 text-apoio text-aco-forte">Traço quer dizer que falta dado (menos de 5 casos no período).</p>
    </section>
  );
}
const curto = (k: string, v: number | null) => (v === null ? '-' : INDICADORES[k].unidade === 'vezes' ? dec(v) : valorDe(k, v));
const Fileira = ({ nome, a, b }: { nome: string; a: string; b: string }) => (
  <tr>
    <th scope="row" className="py-2 pr-2 text-apoio font-normal">{nome}</th>
    <td className="py-2 text-right font-placa">{a}</td>
    <td className="py-2 text-right font-placa">{b}</td>
  </tr>
);

const faixa = (r: DadosMentor['referencias'][number]) =>
  r.valor !== null ? valorDe(r.indicador, Number(r.valor))
    : r.faixa_max !== null ? `${valorDe(r.indicador, Number(r.faixa_min))} a ${valorDe(r.indicador, Number(r.faixa_max))}`
    : `alerta abaixo de ${valorDe(r.indicador, Number(r.faixa_min))}`;

const FORCA: Record<string, string> = { boa: 'boa', media: 'média', fraca: 'fraca' };

function Referencias({ d }: { d: DadosMentor }) {
  return (
    <details className="border-t border-linha pt-2">
      <summary className="min-h-12 cursor-pointer py-2 font-semibold text-azul-poste">Referências de mercado ({d.referencias.length})</summary>
      {d.referencias.length === 0 ? (
        <p>Nenhuma referência conferida ainda. A Fran só mostra número de fora depois de conferir a fonte.</p>
      ) : (
        <ul className="divide-y divide-linha">
          {d.referencias.map((r) => (
            <li key={r.id} className="py-2">
              <p className="font-semibold">
                {INDICADORES[r.indicador]?.nome ?? r.indicador}: {faixa(r)}
              </p>
              <p className="text-apoio text-aco-forte">
                {r.local}. <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-azul-poste underline">{r.fonte}</a>, {dataBr(r.coletado_em)}, força {FORCA[r.forca]}.
              </p>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
