import { useEffect, useState } from 'react';
import { Aviso, Botao, Folha, Linha, ListraPoste, Vazio } from '../componentes/kit';
import { formatarHora, useAcao, useConsulta } from '../lib/dados';
import { chamarProximo, encerrarFila, lerFila, passarVez } from '../lib/dados/fila';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';
import Aparelhos from './fila/Aparelhos';
import Entrar from './fila/Entrar';

export default function Fila() {
  const { barbeariaId, unidadeId, fuso, papel, barbeiroId, ehGestor, carregando, erro } = useUnidadeAtual();
  if (erro) return <Aviso tipo="erro" onTentar={() => window.location.reload()}>{erro}</Aviso>;
  if (!barbeariaId || !unidadeId) {
    return carregando ? <Carregando texto="Abrindo a fila…" /> : <Vazio titulo="Nenhuma unidade" texto="Cadastre uma unidade primeiro." />;
  }
  return (
    <div className="flex flex-col gap-6">
      <Tela key={unidadeId} barbeariaId={barbeariaId} unidadeId={unidadeId} fuso={fuso}
        meu={papel === 'barbeiro' ? barbeiroId ?? '' : null} />
      {ehGestor && <Aparelhos key={`a-${unidadeId}`} unidadeId={unidadeId} fuso={fuso} />}
    </div>
  );
}

/** meu: id do barbeiro logado; null para dono, gerente e recepção. */
function Tela({ barbeariaId, unidadeId, fuso, meu }: { barbeariaId: string; unidadeId: string; fuso: string; meu: string | null }) {
  const fila = useConsulta(() => lerFila(unidadeId), [unidadeId]);
  const [nova, setNova] = useState(false);
  const [recado, setRecado] = useState<string | null>(null);
  const [desistir, setDesistir] = useState<{ id: string; nome: string } | null>(null);
  const { recarregar } = fila;

  useEffect(() => {
    const t = window.setInterval(recarregar, 30_000);
    return () => window.clearInterval(t);
  }, [recarregar]);

  const acao = useAcao(async (fazer: () => Promise<string | null>) => {
    setRecado(null);
    try {
      setRecado(await fazer());
      setDesistir(null);
    } finally {
      recarregar();
    }
  });

  const d = fila.dados;
  if (!d) {
    return fila.erro ? <Aviso tipo="erro" onTentar={recarregar}>{fila.erro}</Aviso> : <Carregando texto="Abrindo a fila…" />;
  }
  const nomeDe = (id: string | null) => d.rodizio.find((r) => r.barbeiro_id === id)?.nome;
  const esperando = d.entradas.filter((e) => e.status === 'aguardando');
  const chamados = d.entradas.filter((e) => e.status === 'chamado');

  const chamar = (barbeiro?: string) => void acao.executar(async () => {
    const r = await chamarProximo(unidadeId, barbeiro);
    return r ? `Chame ${r.nome}${nomeDe(r.barbeiro_id) ? `, com ${nomeDe(r.barbeiro_id)}` : ''}.`
      : 'Ninguém da fila cabe agora: barbeiro ocupado, fora do horário ou com agendado em seguida.';
  });

  return (
    <div className="flex flex-col gap-6">
      {(acao.executando || fila.carregando) && <ListraPoste andando rotulo="Atualizando a fila" />}
      {fila.erro && <Aviso tipo="erro" onTentar={recarregar}>{fila.erro}</Aviso>}
      {acao.erro && <Aviso tipo="erro">{acao.erro}</Aviso>}
      {recado && <Aviso tipo="sucesso">{recado}</Aviso>}

      <div className="grid gap-2 sm:grid-cols-2">
        <Botao largo disabled={acao.executando || esperando.length === 0 || meu === ''} onClick={() => chamar(meu ?? undefined)}>
          Chamar o próximo
        </Botao>
        <Botao variante="secundario" largo onClick={() => setNova(true)}>Pôr na fila</Botao>
      </div>

      {chamados.length > 0 && (
        <section aria-label="Chamados">
          <h3 className="border-b-2 border-tinta pb-1 font-semibold">Chamados</h3>
          <ul className="divide-y divide-linha border-b border-linha">
            {chamados.map((e) => (
              <li key={e.id}>
                <Linha titulo={e.nome} apoio={`${e.servico?.nome ?? ''}${nomeDe(e.barbeiro_id) ? `, com ${nomeDe(e.barbeiro_id)}` : ''}`} />
                <div className="grid grid-cols-2 gap-2 pb-2">
                  <Botao variante="secundario" disabled={acao.executando} aria-label={`${e.nome} atendido`}
                    onClick={() => void acao.executar(async () => { await encerrarFila(e.id, 'atendido'); return null; })}>
                    Atendido
                  </Botao>
                  <Botao variante="texto" disabled={acao.executando} aria-label={`${e.nome} desistiu`} onClick={() => setDesistir(e)}>Desistiu</Botao>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Esperando">
        <h3 className="border-b-2 border-tinta pb-1 font-semibold">Esperando ({esperando.length})</h3>
        {esperando.length === 0 ? (
          <Vazio titulo="Ninguém na fila" texto="Quem chegar sem hora marcada entra por aqui." />
        ) : (
          <ul className="divide-y divide-linha border-b border-linha">
            {esperando.map((e, i) => {
              const p = d.previsao.find((x) => x.fila_id === e.id);
              const com = e.barbeiro_preferido_id ? `só com ${nomeDe(e.barbeiro_preferido_id) ?? 'o escolhido'}` : 'qualquer um';
              return (
                <li key={e.id}>
                  <Linha
                    inicio={<span className="w-8 shrink-0 font-placa text-titulo">{i + 1}º</span>}
                    titulo={e.nome}
                    apoio={`${e.servico?.nome ?? ''}, ${com}, chegou ${formatarHora(e.entrou_em, fuso)}`}
                    valor={
                      !p || p.espera_min === null ? <span className="text-apoio text-aco-forte">sem vaga hoje</span>
                        : p.espera_min <= 0 ? <span className="font-semibold text-verde-caixa">agora</span>
                        : <span className="font-placa text-corpo">{p.espera_min} min</span>
                    }
                  />
                  <div className="flex justify-end">
                    <Botao variante="texto" aria-label={`${e.nome} desistiu`} disabled={acao.executando} onClick={() => setDesistir(e)}>Desistiu</Botao>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-label="Ordem do rodízio">
        <h3 className="border-b-2 border-tinta pb-1 font-semibold">Ordem do rodízio</h3>
        {d.rodizio.length === 0 ? (
          <p className="border-b border-linha py-4 text-aco-forte">Nenhum barbeiro com horário nesta unidade. Cadastre em Mais, Horários.</p>
        ) : (
          <ol className="divide-y divide-linha border-b border-linha">
            {d.rodizio.map((r) => (
              <li key={r.barbeiro_id}>
                <Linha
                  inicio={<span className="w-8 shrink-0 font-placa text-titulo">{r.posicao}º</span>}
                  titulo={r.nome}
                  apoio={`${r.livre ? 'Livre' : 'Ocupado ou fora do horário'}${r.ultima_vez ? `, última vez ${formatarHora(r.ultima_vez, fuso)}` : ''}`}
                />
                {(meu === null || meu === r.barbeiro_id) && (
                  <div className="grid grid-cols-2 gap-2 pb-2">
                    <Botao variante="secundario" className="!px-2" aria-label={`Chamar para ${r.nome}`}
                      disabled={acao.executando || esperando.length === 0} onClick={() => chamar(r.barbeiro_id)}>
                      Chamar
                    </Botao>
                    <Botao variante="texto" aria-label={`${r.nome} passa a vez`} disabled={acao.executando || d.rodizio.length < 2}
                      onClick={() => void acao.executar(async () => { await passarVez(unidadeId, r.barbeiro_id); return `${r.nome} passou a vez.`; })}>
                      Passar a vez
                    </Botao>
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </section>

      <Folha aberta={nova} titulo="Pôr na fila" onFechar={() => setNova(false)}>
        {nova && <Entrar barbeariaId={barbeariaId} unidadeId={unidadeId} onEntrou={() => { setNova(false); recarregar(); }} />}
      </Folha>
      <Folha aberta={desistir !== null} titulo="Tirar da fila" onFechar={() => !acao.executando && setDesistir(null)}>
        {desistir && (
          <div className="flex flex-col gap-4">
            <p>{desistir.nome} desistiu? Se já foi chamado, o horário criado é cancelado.</p>
            {acao.erro && <Aviso tipo="erro">{acao.erro}</Aviso>}
            <Botao variante="perigo" largo carregando={acao.executando}
              onClick={() => void acao.executar(async () => { await encerrarFila(desistir.id, 'desistiu'); return null; })}>
              Sim, desistiu
            </Botao>
          </div>
        )}
      </Folha>
    </div>
  );
}
