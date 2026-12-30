import { useState } from 'react';
import { Aviso, Botao, ListraPoste, formatarDinheiro } from '../../componentes/kit';
import { carregarDetalhe, mudarSituacao, type Nomes, type Promocao, type Resumo } from '../../lib/dados/promocoes';
import { useAcao, useConsulta } from '../../lib/dados/util';
import { frase } from './regra';

const STATUS_PREMIO: Record<string, string> = { disponivel: 'a usar', usado: 'usado', expirado: 'venceu' };
const dia = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : null);

export default function Detalhe({ promocao, resumo, nomes, onEditar, onMudou }: {
  promocao: Promocao; resumo: Resumo | undefined; nomes: Nomes; onEditar: () => void; onMudou: (mensagem: string) => void;
}) {
  const detalhe = useConsulta(() => carregarDetalhe(promocao.id), [promocao.id]);
  const [confirmar, setConfirmar] = useState(false);
  const acao = useAcao(async (para: 'ativar' | 'pausar' | 'encerrar') => {
    await mudarSituacao(promocao.id, para);
    onMudou(`"${promocao.nome}" ${para === 'ativar' ? 'está ativa' : para === 'pausar' ? 'foi pausada' : 'foi encerrada'}.`);
  });
  const d = detalhe.dados;
  const n = promocao.regra.gatilho.n ?? promocao.regra.gatilho.valor;
  const emDinheiro = promocao.regra.gatilho.tipo === 'valor_gasto';

  return (
    <div className="flex flex-col gap-4">
      <p className="border-l-4 border-azul-poste pl-4">{frase(promocao.regra, nomes)}</p>
      {resumo && (
        <dl className="grid grid-cols-2 gap-x-4 border-y border-linha py-2">
          {([
            ['Participantes', resumo.participantes],
            ['Prêmios dados', resumo.premios_dados],
            ['Usados', resumo.premios_usados],
            ['A usar', resumo.premios_a_usar],
            ['Desconto dado', formatarDinheiro(Number(resumo.desconto_dado))],
            ['Cashback gerado', formatarDinheiro(Number(resumo.cashback_gerado))],
            ['Faturamento das comandas', formatarDinheiro(Number(resumo.faturamento))],
          ] as [string, string | number][])
            .filter(([r]) => (promocao.regra.premio.tipo === 'cashback' ? !['Usados', 'A usar', 'Desconto dado'].includes(r) : r !== 'Cashback gerado'))
            .map(([r, v]) => (
            <div key={r} className="py-1"><dt className="text-apoio text-aco-forte">{r}</dt><dd className="font-placa text-corpo font-semibold">{v}</dd></div>
          ))}
        </dl>
      )}
      {detalhe.carregando && <ListraPoste andando rotulo="Carregando o progresso" />}
      {detalhe.erro && <Aviso tipo="erro" onTentar={detalhe.recarregar}>{detalhe.erro}</Aviso>}
      {d && d.progresso.length > 0 && n !== undefined && (emDinheiro || n > 1) && (
        <section>
          <h3 className="font-placa text-corpo font-semibold">Progresso</h3>
          <ul className="divide-y divide-linha">
            {d.progresso.map((x, i) => (
              <li key={i} className="py-2">
                <div className="flex justify-between gap-4">
                  <span className="min-w-0 break-words">{x.cliente?.nome}</span>
                  <span className="shrink-0 font-semibold">{emDinheiro ? `${formatarDinheiro(Number(x.contador))} de ${formatarDinheiro(n)}` : `${Number(x.contador)} de ${n}`}</span>
                </div>
                <div className="mt-1 h-2 rounded bg-linha" aria-hidden="true"><div className="h-2 rounded bg-azul-poste" style={{ width: `${Math.min(100, (Number(x.contador) / n) * 100)}%` }} /></div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {d && (d.premios.length > 0 || d.cashback.length > 0) && (
        <section>
          <h3 className="font-placa text-corpo font-semibold">Prêmios</h3>
          <ul className="divide-y divide-linha">
            {d.premios.map((x) => (
              <li key={x.id} className="flex justify-between gap-4 py-2">
                <span className="min-w-0 break-words">{x.cliente?.nome}
                  {x.status === 'disponivel' && x.expira_em && <span className="block text-apoio text-aco-forte">vence em {dia(x.expira_em)}</span>}
                </span>
                <span className="shrink-0 text-right">{STATUS_PREMIO[x.status] ?? x.status}<span className="block text-apoio text-aco-forte">{formatarDinheiro(Number(x.valor))}</span></span>
              </li>
            ))}
            {d.cashback.map((x) => (
              <li key={x.id} className="flex justify-between gap-4 py-2">
                <span className="min-w-0 break-words">{x.cliente?.nome}
                  {x.expira_em && <span className="block text-apoio text-aco-forte">vence em {dia(x.expira_em)}</span>}
                </span>
                <span className="shrink-0 text-right">{formatarDinheiro(Number(x.valor))}<span className="block text-apoio text-aco-forte">sobra {formatarDinheiro(Number(x.restante))}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {d && !d.premios.length && !d.cashback.length && !resumo?.participantes && <p className="text-aco-forte">Ninguém participou ainda.</p>}

      {acao.erro && <Aviso tipo="erro">{acao.erro}</Aviso>}
      {acao.executando && <ListraPoste andando rotulo="Salvando" />}
      {promocao.status === 'rascunho' && <Botao largo onClick={onEditar}>Ajustar, simular e ativar</Botao>}
      {promocao.status === 'pausada' && <Botao largo carregando={acao.executando} onClick={() => void acao.executar('ativar')}>Voltar a ativar</Botao>}
      {promocao.status === 'ativa' && <Botao variante="secundario" largo disabled={acao.executando} onClick={() => void acao.executar('pausar')}>Pausar</Botao>}
      {promocao.status !== 'encerrada' && (confirmar ? (
        <>
          <p>Encerrar de vez? Promoção encerrada não volta. Prêmios já dados continuam valendo até vencer.</p>
          <Botao variante="perigo" largo carregando={acao.executando} onClick={() => void acao.executar('encerrar')}>Encerrar de vez</Botao>
          <Botao variante="secundario" largo disabled={acao.executando} onClick={() => setConfirmar(false)}>Manter</Botao>
        </>
      ) : (
        <Botao variante="texto" onClick={() => setConfirmar(true)}>Encerrar promoção</Botao>
      ))}
    </div>
  );
}
