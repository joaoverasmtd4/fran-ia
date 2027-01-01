import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo, Dinheiro, Linha, Vazio } from '../componentes/kit';
import { formatarHora, useAcao, useConsulta } from '../lib/dados';
import {
  buscarRegras, dinheiroRecuperado, gravarRegras, listarTapaFuros, naHoraDeVoltar, responderTapaFuro, temNumeroConectado,
  type Convite, type Regras, type TapaFuro as Busca,
} from '../lib/dados/tapaFuro';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';

const ORIGENS: Record<string, string> = { tapa_furo: 'Tapa-furo', retorno: 'Retorno', pos_corte: 'Pós-corte', oportunidade: 'Clientes recuperados' };
const FIM: Record<string, string> = { preenchido: 'Preenchida', expirado: 'Ninguém pegou', desistiu: 'Parada' };
const ESTADOS: Record<string, string> = { na_epoca: 'Na época', atrasado: 'Atrasado', sumido: 'Sumido' };

export default function TapaFuro() {
  const { barbeariaId, papel, fuso, ehGestor } = useUnidadeAtual();
  if (!barbeariaId || !papel) return <Carregando texto="Procurando as vagas…" />;
  return <Painel key={barbeariaId} barbeariaId={barbeariaId} papel={papel} fuso={fuso} ehGestor={ehGestor} />;
}

function quandoFoi(iso: string, fuso: string) {
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, weekday: 'short', day: '2-digit', month: '2-digit' }).format(new Date(iso));
  return `${dia} às ${formatarHora(iso, fuso)}`;
}

function situacao(c: Convite) {
  if (c.resposta === 'aceitou') return 'aceitou';
  if (c.resposta === 'recusou') return 'não pode';
  return c.enviado_em ? 'enviado, sem resposta' : 'na fila';
}

function Titulo({ children }: { children: string }) {
  return <h2 className="border-b-2 border-tinta pb-1 font-placa text-titulo font-semibold">{children}</h2>;
}

function Painel({ barbeariaId, papel, fuso, ehGestor }: { barbeariaId: string; papel: string; fuso: string; ehGestor: boolean }) {
  const buscas = useConsulta(() => listarTapaFuros(barbeariaId), [barbeariaId]);
  const voltar = useConsulta(() => naHoraDeVoltar(barbeariaId), [barbeariaId]);
  const conectado = useConsulta(() => temNumeroConectado(barbeariaId), [barbeariaId]);
  const [todos, setTodos] = useState(false);
  const responder = useAcao(async (id: string, r: 'sim' | 'nao' | 'sempre' | 'parar') => {
    await responderTapaFuro(id, r);
    buscas.recarregar();
  });

  const recarregar = useRef(buscas.recarregar);
  recarregar.current = buscas.recarregar;
  useEffect(() => {
    const id = window.setInterval(() => recarregar.current(), 10000);
    return () => window.clearInterval(id);
  }, []);

  const abertos = buscas.dados?.abertos ?? [];
  const encerrados = buscas.dados?.encerrados ?? [];
  const preenchidas = encerrados.filter((b) => b.status === 'preenchido').length;
  const comConvite = encerrados.filter((b) => b.status === 'preenchido' || b.tapa_furo_convites.length > 0).length;
  const clientes = voltar.dados ?? [];

  return (
    <div className="flex flex-col gap-8">
      {conectado.dados === false && (
        <Aviso>Nenhum número de WhatsApp conectado: as mensagens de encaixe e retorno não saem.</Aviso>
      )}
      {ehGestor && <Recuperado barbeariaId={barbeariaId} />}

      <section aria-label="Vagas em aberto" className="flex flex-col gap-4">
        <Titulo>Buscas em andamento</Titulo>
        {buscas.erro && <Aviso tipo="erro" onTentar={buscas.recarregar}>{buscas.erro}</Aviso>}
        {responder.erro && <Aviso tipo="erro">{responder.erro}</Aviso>}
        {!buscas.dados ? (
          !buscas.erro && <Carregando texto="Procurando as vagas…" />
        ) : abertos.length === 0 ? (
          <p className="text-aco-forte">Nenhuma vaga esperando. Quando um horário das próximas 48 horas for cancelado, ele aparece aqui.</p>
        ) : (
          abertos.map((b) => (
            <Vaga key={b.id} busca={b} fuso={fuso} ocupado={responder.executando} podeSempre={ehGestor} aoResponder={responder.executar} />
          ))
        )}
      </section>

      <section aria-label="Na hora de voltar" className="flex flex-col gap-2">
        <Titulo>Na hora de voltar</Titulo>
        {papel === 'barbeiro' && <p className="text-apoio text-aco-forte">Só os clientes que preferem você.</p>}
        {voltar.erro && <Aviso tipo="erro" onTentar={voltar.recarregar}>{voltar.erro}</Aviso>}
        {!voltar.dados ? (
          !voltar.erro && <Carregando texto="Conferindo os ciclos…" />
        ) : clientes.length === 0 ? (
          <p className="text-aco-forte">Ninguém com o ciclo vencendo. O ciclo nasce das comandas fechadas de cada cliente.</p>
        ) : (
          <>
            <ul className="divide-y divide-linha border-y border-linha">
              {clientes.slice(0, todos ? undefined : 10).map((c) => (
                <li key={c.cliente_id}>
                  <Linha
                    para={`/clientes/${c.cliente_id}`}
                    titulo={c.nome}
                    apoio={`${c.ciclo_nivel === 'estimativa' ? `Estimativa de ${c.ciclo_dias} dias` : `Corta a cada ${c.ciclo_dias} dias`}. ${
                      c.dias_atraso > 0 ? `Passou ${c.dias_atraso} ${c.dias_atraso === 1 ? 'dia' : 'dias'}` : c.dias_atraso === 0 ? 'É hoje' : `Faltam ${-c.dias_atraso} dias`
                    }`}
                    valor={<span className="text-apoio font-semibold">{ESTADOS[c.estado] ?? c.estado}</span>}
                  />
                </li>
              ))}
            </ul>
            {!todos && clientes.length > 10 && (
              <Botao variante="texto" onClick={() => setTodos(true)}>{`Ver todos (${clientes.length})`}</Botao>
            )}
          </>
        )}
      </section>

      <section aria-label="Histórico" className="flex flex-col gap-2">
        <Titulo>Vagas preenchidas e histórico</Titulo>
        {buscas.dados && encerrados.length === 0 && <p className="text-aco-forte">Nenhuma tentativa encerrada ainda.</p>}
        {encerrados.length > 0 && (
          <>
            <p className="font-semibold">
              {comConvite === 0
                ? 'Ainda falta dado para a taxa de sucesso.'
                : `${preenchidas} de ${comConvite} preenchidas nas tentativas mais recentes com convite.`}
            </p>
            <ul className="divide-y divide-linha border-y border-linha">
              {encerrados.map((b) => (
                <li key={b.id}>
                  <Linha
                    titulo={`${quandoFoi(b.inicio, fuso)}, ${b.barbeiros?.nome ?? ''}`}
                    apoio={
                      b.status === 'preenchido'
                        ? `${b.novo?.clientes?.nome ?? 'Cliente'} pegou a vaga${b.desconto_pct > 0 ? ` com ${b.desconto_pct}% de desconto` : ''}`
                        : `${b.tapa_furo_convites.length} ${b.tapa_furo_convites.length === 1 ? 'convite' : 'convites'}`
                    }
                    valor={<span className={`text-apoio font-semibold ${b.status === 'preenchido' ? 'text-verde-caixa' : 'text-aco-forte'}`}>{FIM[b.status]}</span>}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {ehGestor && <RegrasDoEncaixe barbeariaId={barbeariaId} aoGravar={buscas.recarregar} />}
      {!ehGestor && papel === 'barbeiro' && abertos.length === 0 && encerrados.length === 0 && (
        <Vazio titulo="Suas vagas aparecem aqui" acao={<Botao para="/">Ver a agenda</Botao>} />
      )}
    </div>
  );
}

function Vaga({ busca, fuso, ocupado, podeSempre, aoResponder }: {
  busca: Busca;
  fuso: string;
  ocupado: boolean;
  podeSempre: boolean;
  aoResponder: (id: string, r: 'sim' | 'nao' | 'sempre' | 'parar') => void;
}) {
  const ondas = [...new Set(busca.tapa_furo_convites.map((c) => c.onda))].sort();
  return (
    <article className="flex flex-col gap-2 border-b border-linha pb-4">
      <h3 className="font-placa text-titulo font-semibold">{quandoFoi(busca.inicio, fuso)}</h3>
      <p className="text-aco-forte">Vaga com {busca.barbeiros?.nome ?? 'um barbeiro'}</p>
      {busca.status === 'aguardando' ? (
        <>
          <p className="font-semibold">Deseja encaixe?</p>
          <div className="grid grid-cols-2 gap-2">
            <Botao disabled={ocupado} onClick={() => aoResponder(busca.id, 'sim')}>Sim</Botao>
            <Botao variante="secundario" disabled={ocupado} onClick={() => aoResponder(busca.id, 'nao')}>Agora não</Botao>
          </div>
          {podeSempre && (
            <Botao variante="texto" disabled={ocupado} onClick={() => aoResponder(busca.id, 'sempre')}>Sempre tentar sozinha</Botao>
          )}
        </>
      ) : (
        <>
          <p role="status" className="font-semibold">
            {busca.onda_atual === 0
              ? 'Na fila para chamar a primeira onda'
              : `Fran chamando: onda ${busca.onda_atual} de 3${busca.proxima_onda_em ? `, próximo passo às ${formatarHora(busca.proxima_onda_em, fuso)}` : ''}`}
          </p>
          <div className="listra-poste listra-andando" aria-hidden="true" />
          {ondas.map((o) => (
            <div key={o}>
              <p className="text-apoio font-semibold text-aco-forte">Onda {o}</p>
              <ul className="divide-y divide-linha">
                {busca.tapa_furo_convites.filter((c) => c.onda === o).map((c) => (
                  <li key={c.id} className="flex justify-between gap-4 py-2">
                    <span className="min-w-0 break-words">{c.clientes?.nome ?? 'Cliente'}</span>
                    <span className="shrink-0 text-apoio text-aco-forte">{situacao(c)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Botao variante="secundario" disabled={ocupado} onClick={() => aoResponder(busca.id, 'parar')}>Parar a busca</Botao>
        </>
      )}
    </article>
  );
}

function Recuperado({ barbeariaId }: { barbeariaId: string }) {
  const dinheiro = useConsulta(() => dinheiroRecuperado(barbeariaId), [barbeariaId]);
  const linhas = dinheiro.dados ?? [];
  const soma = (campo: 'confirmado' | 'estimado' | 'qtd_confirmado' | 'qtd_estimado') =>
    linhas.reduce((t, l) => t + Math.round(Number(l[campo]) * 100), 0) / 100;
  return (
    <section aria-label="Dinheiro recuperado" className="flex flex-col gap-2">
      <Titulo>Dinheiro recuperado no mês</Titulo>
      {dinheiro.erro && <Aviso tipo="erro" onTentar={dinheiro.recarregar}>{dinheiro.erro}</Aviso>}
      {!dinheiro.dados ? (
        !dinheiro.erro && <Carregando texto="Somando…" />
      ) : (
        <>
          <div>
            <p className="text-apoio text-aco-forte">Confirmado, em comanda fechada ({soma('qtd_confirmado')})</p>
            <Dinheiro valor={soma('confirmado')} tamanho="gg" tom="verde" />
          </div>
          <div>
            <p className="text-apoio text-aco-forte">Estimado, ainda na agenda ({soma('qtd_estimado')}). Não entrou no caixa.</p>
            <Dinheiro valor={soma('estimado')} tamanho="g" />
          </div>
          {linhas.map((l) => (
            <p key={l.origem} className="flex justify-between gap-4 border-t border-linha py-1 text-apoio">
              <span>{ORIGENS[l.origem] ?? l.origem}</span>
              <span>
                <Dinheiro valor={Number(l.confirmado)} tamanho="p" tom="verde" /> confirmado
              </span>
            </p>
          ))}
        </>
      )}
    </section>
  );
}

function RegrasDoEncaixe({ barbeariaId, aoGravar }: { barbeariaId: string; aoGravar: () => void }) {
  const regras = useConsulta(() => buscarRegras(barbeariaId), [barbeariaId]);
  return (
    <section aria-label="Regras" className="flex flex-col gap-4">
      <Titulo>Regras do tapa-furo</Titulo>
      {regras.erro && <Aviso tipo="erro" onTentar={regras.recarregar}>{regras.erro}</Aviso>}
      {regras.dados ? (
        <FormRegras barbeariaId={barbeariaId} inicial={regras.dados} aoGravar={aoGravar} />
      ) : (
        !regras.erro && <Carregando texto="Lendo as regras…" />
      )}
    </section>
  );
}

function FormRegras({ barbeariaId, inicial, aoGravar }: { barbeariaId: string; inicial: Regras; aoGravar: () => void }) {
  const [ligado, setLigado] = useState(inicial.ligado);
  const [sozinha, setSozinha] = useState(inicial.sozinha);
  const [desconto, setDesconto] = useState(String(inicial.desconto).replace('.', ','));
  const [gravado, setGravado] = useState(false);
  const salvar = useAcao(async (r: Regras) => {
    await gravarRegras(barbeariaId, r);
    setGravado(true);
    aoGravar();
  });
  const numero = Number(desconto.replace(',', '.'));
  const valido = desconto.trim() !== '' && Number.isFinite(numero);

  function enviar(e: FormEvent) {
    e.preventDefault();
    setGravado(false);
    if (valido) void salvar.executar({ ligado, sozinha, desconto: numero });
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Caixinha rotulo="Tapa-furo ligado" checked={ligado} onChange={(e) => { setLigado(e.target.checked); setGravado(false); }} />
      <Caixinha rotulo="Tentar sozinha, sem perguntar" checked={sozinha} disabled={!ligado} onChange={(e) => { setSozinha(e.target.checked); setGravado(false); }} />
      <Campo
        rotulo="Desconto máximo (%)"
        inputMode="decimal"
        value={desconto}
        erro={valido ? undefined : 'Informe um número de 0 a 100'}
        ajuda="Só entra a partir da segunda onda. 0 = sem desconto."
        onChange={(e) => { setDesconto(e.target.value); setGravado(false); }}
      />
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      {gravado && <Aviso tipo="sucesso">Regras gravadas.</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando}>{salvar.executando ? 'Salvando…' : 'Salvar regras'}</Botao>
    </form>
  );
}
