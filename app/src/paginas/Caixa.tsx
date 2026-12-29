import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Linha, Vazio } from '../componentes/kit';
import {
  buscarCaixaAberto, formatarHora, paraCentavos, useAcoesCaixa, useConsulta, useUltimosCaixas, ymdDoInstante,
  type ResumoFechamento,
} from '../lib/dados';
import { useUnidadeAtual } from '../lib/unidade';
import Aberto from './caixa/Aberto';
import { Diferenca, Resumo } from './caixa/partes';
import { Carregando, formatarData } from './cliente/comum';

export default function Caixa() {
  const { unidadeId, fuso, papel, carregando, erro } = useUnidadeAtual();

  if (papel === 'barbeiro') {
    return <Vazio titulo="Seu perfil não tem acesso ao caixa" texto="Peça ao dono, gerente ou recepção." />;
  }
  if (erro) return <Aviso tipo="erro" onTentar={() => window.location.reload()}>{erro}</Aviso>;
  if (!unidadeId) {
    return carregando ? (
      <Carregando texto="Abrindo o caixa…" />
    ) : (
      <Vazio titulo="Nenhuma unidade" texto="Cadastre uma unidade para usar o caixa." />
    );
  }
  return <CaixaDaUnidade key={unidadeId} unidadeId={unidadeId} fuso={fuso} />;
}

function CaixaDaUnidade({ unidadeId, fuso }: { unidadeId: string; fuso: string }) {
  // Embrulhado em objeto: assim "ainda lendo" não se confunde com "fechado".
  const aberto = useConsulta(async () => ({ caixa: await buscarCaixaAberto(unidadeId) }), [unidadeId]);
  const ultimos = useUltimosCaixas(unidadeId);
  const { abrir } = useAcoesCaixa();
  const [troco, setTroco] = useState<number | null>(null);
  const [resumo, setResumo] = useState<ResumoFechamento | null>(null);
  const [expandido, setExpandido] = useState<string | null>(null);

  function recarregar() {
    aberto.recarregar();
    ultimos.recarregar();
  }

  async function abrirCaixa(evento: FormEvent) {
    evento.preventDefault();
    const id = await abrir.executar(unidadeId, paraCentavos(troco));
    if (id) {
      setTroco(null);
      setResumo(null);
    }
    // Com erro também relê: outra pessoa pode ter aberto o caixa.
    recarregar();
  }

  const fechados = (ultimos.dados ?? []).filter((c) => c.fechado_em);
  const caixa = aberto.dados?.caixa;

  return (
    <div className="flex flex-col gap-6">
      {aberto.erro && (
        <Aviso tipo="erro" onTentar={aberto.recarregar}>
          {aberto.erro}
        </Aviso>
      )}

      {!aberto.dados ? (
        !aberto.erro && <Carregando texto="Abrindo o caixa…" />
      ) : caixa ? (
        <Aberto
          key={caixa.id}
          caixa={caixa}
          fuso={fuso}
          onRecarregar={recarregar}
          onFechado={(r) => {
            setResumo(r);
            window.scrollTo(0, 0);
            recarregar();
          }}
        />
      ) : (
        <>
          {resumo && (
            <section aria-label="Resumo do fechamento">
              <Aviso tipo="sucesso">Caixa fechado.</Aviso>
              <div className="mt-2">
                <Resumo resumo={resumo} />
              </div>
            </section>
          )}
          <form onSubmit={abrirCaixa} noValidate className="flex flex-col gap-3">
            <div>
              <h2 className="font-placa text-titulo font-semibold">Caixa fechado</h2>
              <p className="text-aco-forte">Abra para as vendas de hoje entrarem na conta.</p>
            </div>
            <Campo tipo="dinheiro" rotulo="Troco inicial" valor={troco} onValor={setTroco} ajuda="Em branco, abre sem troco." />
            {abrir.erro && <Aviso tipo="erro">{abrir.erro}</Aviso>}
            <Botao type="submit" largo carregando={abrir.executando}>
              {abrir.executando ? 'Abrindo…' : 'Abrir caixa'}
            </Botao>
          </form>
        </>
      )}

      <section aria-label="Últimos caixas">
        <h3 className="border-b-2 border-tinta pb-1 font-semibold">Últimos caixas</h3>
        {ultimos.erro ? (
          <Aviso tipo="erro" onTentar={ultimos.recarregar}>
            {ultimos.erro}
          </Aviso>
        ) : !ultimos.dados ? (
          <Carregando texto="Carregando…" />
        ) : fechados.length === 0 ? (
          <p className="border-b border-linha py-3 text-aco-forte">Nenhum caixa fechado ainda. O primeiro aparece aqui.</p>
        ) : (
          <ul className="divide-y divide-linha border-b border-linha">
            {fechados.map((c) => {
              const mesmoDia = ymdDoInstante(c.criado_em, fuso) === ymdDoInstante(c.fechado_em!, fuso);
              const gravado = c.resumo as unknown as ResumoFechamento | null;
              return (
                <li key={c.id}>
                  <Linha
                    titulo={formatarData(c.criado_em, fuso)}
                    apoio={`${formatarHora(c.criado_em, fuso)} até ${mesmoDia ? '' : `${formatarData(c.fechado_em!, fuso)} `}${formatarHora(c.fechado_em!, fuso)}`}
                    valor={<Diferenca centavos={paraCentavos(c.diferenca)} />}
                    onClick={gravado ? () => setExpandido(expandido === c.id ? null : c.id) : undefined}
                    aria-expanded={gravado ? expandido === c.id : undefined}
                  />
                  {expandido === c.id && gravado && (
                    <div className="border-l-4 border-linha pl-3">
                      <Resumo resumo={gravado} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
