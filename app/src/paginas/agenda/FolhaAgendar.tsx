import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Aviso, Bolinha, Botao, Caixinha, Campo, Folha, Linha, ListraPoste, Selecao, formatarDinheiro } from '../../componentes/kit';
import PrecoPromo from '../../componentes/PrecoPromo';
import { criarAgendamento, preverPreco, usarPremioNoHorario } from '../../lib/dados/agenda';
import { useBuscaClientes, useCriarCliente } from '../../lib/dados/clientes';
import { criarSerie, type ResultadoSerie } from '../../lib/dados/serieExemplo';
import { somarDias, useAcao, useConsulta, ymdDoInstante } from '../../lib/dados/util';
import { SO_ETAPA_1 } from '../../lib/etapas';
import { gerarUuid } from '../../lib/ids';
import GradeHorarios, { useLivres } from './GradeHorarios';
import type { Contexto, Preset } from './tipos';
import { diaPorExtenso, duracaoTexto, hora, mostrarTelefone } from './tempo';

type Props = {
  aberta: boolean;
  preset: Preset;
  diaInicial: string;
  ctx: Contexto;
  onFechar: () => void;
  onAgendado: (dia: string, mensagem: string) => void;
};

export default function FolhaAgendar({ aberta, onFechar, ...resto }: Props) {
  return (
    <Folha aberta={aberta} titulo="Agendar" onFechar={onFechar}>
      <Passo {...resto} />
    </Folha>
  );
}

type Etapa = 'cliente' | 'servicos' | 'barbeiro' | 'horario' | 'revisao';
type ClienteEscolhido = { id: string | null; nome: string; telefone?: string | null };

function Passo({ preset, diaInicial, ctx, onAgendado }: Omit<Props, 'aberta' | 'onFechar'>) {
  const { barbeariaId, unidadeId, fuso, hoje, soBarbeiro, barbeiros, servicos, excecoes } = ctx;
  const [etapa, setEtapa] = useState<Etapa>('cliente');
  const [pessoa, setPessoa] = useState<ClienteEscolhido | null>(null);
  const [servicoIds, setServicoIds] = useState<string[]>([]);
  const [barbeiroId, setBarbeiroId] = useState<string | null>(preset?.barbeiroId ?? soBarbeiro);
  const [dia, setDia] = useState(preset?.dia ?? (diaInicial < hoje ? hoje : diaInicial));
  const [inicio, setInicio] = useState<number | null>(preset?.inicio ?? null);
  const [recado, setRecado] = useState<string | null>(null);
  // Conferindo se o horário tocado na agenda cabe nos serviços escolhidos.
  const [conferindo, setConferindo] = useState(false);
  const topo = useRef<HTMLDivElement>(null);
  const livres = useLivres(etapa === 'cliente' || etapa === 'servicos' ? null : unidadeId, barbeiroId, servicoIds, dia);
  const criar = useAcao(criarAgendamento);
  const serie = useAcao(criarSerie);
  const [repetir, setRepetir] = useState(false);
  const [semanas, setSemanas] = useState(2);
  const [vezes, setVezes] = useState(4);
  const [resultado, setResultado] = useState<ResultadoSerie | null>(null);
  // O mesmo pedido repetido leva o mesmo id: o banco não marca duas vezes.
  const tentativa = useRef({ chave: '', id: '' });

  const etapas: Etapa[] = soBarbeiro || preset
    ? ['cliente', 'servicos', 'horario', 'revisao']
    : ['cliente', 'servicos', 'barbeiro', 'horario', 'revisao'];

  useEffect(() => {
    const rolagem = topo.current?.closest('.overflow-y-auto');
    if (rolagem) rolagem.scrollTop = 0;
  }, [etapa]);

  useEffect(() => {
    if (!conferindo || livres.carregando || !livres.dados) return;
    setConferindo(false);
    // O vago pode começar fora do passo da grade: vale o primeiro livre em até 30 min.
    const perto = livres.dados.find((ms) => inicio !== null && ms >= inicio && ms < inicio + 30 * 60_000);
    if (perto !== undefined) {
      setInicio(perto);
      setEtapa('revisao');
    } else {
      if (inicio !== null) setRecado(`Às ${hora(inicio, fuso)} esses serviços não cabem. Escolha outro horário.`);
      setInicio(null);
      setEtapa('horario');
    }
  }, [conferindo, livres.carregando, livres.dados, inicio, fuso]);

  // Horário tomado no meio do caminho: volta para a grade atualizada.
  useEffect(() => {
    if (criar.erro && /ocupado|indispon/i.test(criar.erro)) {
      setRecado(criar.erro);
      setInicio(null);
      setEtapa('horario');
      livres.recarregar();
      criar.limparErro();
    }
  }, [criar.erro, criar.limparErro, livres.recarregar]);

  const barbeiro = barbeiros.find((b) => b.id === barbeiroId) ?? null;
  const excecao = (servicoId: string, quem: string | null) =>
    excecoes.find((e) => e.servico_id === servicoId && e.barbeiro_id === quem);
  const escolhidos = servicoIds.flatMap((id) => {
    const s = servicos.find((x) => x.id === id);
    if (!s) return [];
    const e = excecao(id, barbeiroId);
    return [{ id, nome: s.nome, preco: Number(e?.preco ?? s.preco), duracao: e?.duracao_min ?? s.duracao_min }];
  });
  const total = escolhidos.reduce((t, s) => t + Math.round(s.preco * 100), 0) / 100;
  const duracao = escolhidos.reduce((t, s) => t + s.duracao, 0);
  const podeVariar = !barbeiroId && excecoes.some((e) => servicoIds.includes(e.servico_id) && (e.preco !== null || e.duracao_min !== null));

  // Preço com promoção: o mesmo que a comanda vai cobrar.
  const [premioId, setPremioId] = useState<string | null>(null);
  const prever = (premio: string | null) =>
    etapa === 'revisao' && inicio !== null && pessoa?.id
      ? () => preverPreco({ barbeariaId, unidadeId, clienteId: pessoa.id, barbeiroId, servicoIds, inicio: new Date(inicio).toISOString(), premioId: premio })
      : null;
  const previsto = useConsulta(prever(null), [etapa, inicio, pessoa?.id, barbeiroId, servicoIds.join(',')]);
  const comPremio = useConsulta(premioId ? prever(premioId) : null, [etapa, inicio, pessoa?.id, barbeiroId, servicoIds.join(','), premioId]);
  const preco = (premioId ? comPremio.dados : previsto.dados) ?? null;
  const separar = useAcao(async (id: string, premio: string) => {
    await usarPremioNoHorario(id, premio);
    return true;
  });

  const ocupado = criar.executando || serie.executando || separar.executando;

  const voltar = () => {
    criar.limparErro();
    serie.limparErro();
    setConferindo(false);
    setEtapa(etapas[Math.max(0, etapas.indexOf(etapa) - 1)]);
  };

  const depoisDosServicos = () => {
    setRecado(null);
    if (preset && inicio !== null) {
      setConferindo(true);
      setEtapa('horario');
    } else {
      setEtapa(etapas[etapas.indexOf('servicos') + 1]);
    }
  };

  const agendarSerie = async (ms: number) => {
    const pedido = {
      unidadeId,
      clienteId: pessoa?.id ?? null,
      barbeiroId,
      servicoIds,
      inicio: new Date(ms).toISOString(),
      semanas,
      vezes,
    };
    const chave = JSON.stringify(pedido);
    if (tentativa.current.chave !== chave) tentativa.current = { chave, id: gerarUuid() };
    const r = await serie.executar({ id: tentativa.current.id, ...pedido });
    if (!r) return;
    if (r.falhas.length > 0) setResultado(r);
    else onAgendado(dia, `Agendado ${r.criados.length} vezes: ${pessoa?.nome ?? 'sem cliente'}, a partir de ${diaPorExtenso(dia)} às ${hora(ms, fuso)}.`);
  };

  const agendar = async () => {
    if (inicio === null) return;
    if (repetir) return agendarSerie(inicio);
    const id = await criar.executar({
      unidadeId,
      // O banco aceita cliente e barbeiro vazios (sem cliente / qualquer um).
      clienteId: (pessoa?.id ?? null) as string,
      barbeiroId: barbeiroId as string,
      servicoIds,
      inicio: new Date(inicio).toISOString(),
      barbeiroEscolhido: barbeiroId !== null,
    });
    if (!id) return;
    const semPremio = premioId !== null && !(await separar.executar(id, premioId));
    onAgendado(dia, `Agendado: ${pessoa?.nome ?? 'sem cliente'}, ${diaPorExtenso(dia)} às ${hora(inicio, fuso)}.${semPremio ? ' O prêmio não foi separado: toque no horário para tentar de novo.' : ''}`);
  };

  if (resultado) {
    const quando = (iso: string) => `${diaPorExtenso(ymdDoInstante(iso, fuso))}, ${hora(iso, fuso)}`;
    return (
      <div ref={topo} className="flex flex-col gap-4">
        <p className="font-placa text-titulo font-semibold">
          {resultado.criados.length} {resultado.criados.length === 1 ? 'horário marcado' : 'horários marcados'}
        </p>
        <Aviso tipo="erro">
          {resultado.falhas.length === 1 ? 'Uma data não coube.' : `${resultado.falhas.length} datas não couberam.`} Marque à parte se precisar.
        </Aviso>
        <ul aria-label="Datas que não couberam" className="divide-y divide-linha border-y border-linha">
          {resultado.falhas.map((f) => (
            <li key={f.inicio} className="py-2">
              <span className="block font-semibold first-letter:uppercase">{quando(f.inicio)}</span>
              <span className="block text-apoio text-aco-forte">{f.motivo}</span>
            </li>
          ))}
        </ul>
        <Botao largo onClick={() => onAgendado(dia, `${resultado.criados.length} horários marcados.`)}>
          Ver agenda
        </Botao>
      </div>
    );
  }

  return (
    <div ref={topo}>
      <div className="mb-4 flex min-h-12 items-center justify-between gap-4">
        <p className="text-apoio text-aco-forte">
          Passo {etapas.indexOf(etapa) + 1} de {etapas.length}
        </p>
        {etapa !== 'cliente' && (
          <Botao variante="texto" onClick={voltar} disabled={ocupado}>
            Voltar
          </Botao>
        )}
      </div>

      {etapa === 'cliente' && (
        <PassoCliente
          barbeariaId={barbeariaId}
          onEscolher={(c) => {
            setPessoa(c);
            setPremioId(null);
            setEtapa('servicos');
          }}
        />
      )}

      {etapa === 'servicos' && (
        <div>
          <h3 className="mb-2 font-semibold">Quais serviços?</h3>
          <ul className="divide-y divide-linha border-y border-linha">
            {servicos.map((s) => {
              const marcado = servicoIds.includes(s.id);
              const e = excecao(s.id, barbeiroId);
              const naoFaz = e?.faz === false;
              return (
                <li key={s.id}>
                  <label className={`flex min-h-14 items-center gap-4 py-2 ${naoFaz ? 'opacity-60' : ''}`}>
                    <input
                      type="checkbox"
                      className="h-6 w-6 shrink-0 accent-azul-poste"
                      checked={marcado}
                      disabled={naoFaz && !marcado}
                      onChange={() =>
                        setServicoIds((ids) => (marcado ? ids.filter((i) => i !== s.id) : [...ids, s.id]))
                      }
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-semibold">{s.nome}</span>
                      <span className="block text-apoio text-aco-forte">
                        {naoFaz ? `${barbeiro?.nome ?? 'O barbeiro'} não faz` : duracaoTexto(e?.duracao_min ?? s.duracao_min)}
                      </span>
                    </span>
                    <span className="shrink-0 font-placa text-corpo font-semibold">
                      {formatarDinheiro(Number(e?.preco ?? s.preco))}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          <Rodape>
            {escolhidos.length > 0 && (
              <p className="mb-2 flex justify-between gap-4 font-semibold">
                <span>
                  {escolhidos.length} {escolhidos.length === 1 ? 'serviço' : 'serviços'}, {duracaoTexto(duracao)}
                </span>
                <span className="font-placa text-corpo">{formatarDinheiro(total)}</span>
              </p>
            )}
            <Botao largo disabled={escolhidos.length === 0} onClick={depoisDosServicos}>
              Continuar
            </Botao>
          </Rodape>
        </div>
      )}

      {etapa === 'barbeiro' && (
        <div>
          <h3 className="mb-2 font-semibold">Com quem?</h3>
          <ul className="divide-y divide-linha border-y border-linha">
            {[null, ...barbeiros].map((b) => {
              const naoFaz = b ? servicoIds.some((s) => excecao(s, b.id)?.faz === false) : false;
              return (
                <li key={b?.id ?? 'qualquer'} className={naoFaz ? 'opacity-60' : ''}>
                  <Linha
                    inicio={<Bolinha nome={b?.nome ?? '?'} cor={b?.cor} />}
                    titulo={b?.nome ?? 'Qualquer um'}
                    apoio={naoFaz ? 'Não faz um dos serviços' : b ? undefined : 'Quem estiver livre'}
                    onClick={
                      naoFaz
                        ? undefined
                        : () => {
                            setBarbeiroId(b?.id ?? null);
                            setInicio(null);
                            setRecado(null);
                            setEtapa('horario');
                          }
                    }
                  />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {etapa === 'horario' &&
        (conferindo && !livres.erro ? (
          <div>
            <p role="status" className="mb-1 text-apoio text-aco-forte">Conferindo o horário…</p>
            <ListraPoste andando rotulo="Conferindo o horário" />
          </div>
        ) : (
          <div>
            <h3 className="mb-2 font-semibold">Quando?{barbeiro ? ` Com ${barbeiro.nome}` : ''}</h3>
            {recado && (
              <div className="mb-2">
                <Aviso tipo="erro">{recado}</Aviso>
              </div>
            )}
            <GradeHorarios
              livres={livres}
              dia={dia}
              hoje={hoje}
              fuso={fuso}
              escolhido={inicio}
              onDia={(d) => {
                setDia(d);
                setInicio(null);
                setRecado(null);
              }}
              onHora={(ms) => {
                setInicio(ms);
                setRecado(null);
                setEtapa('revisao');
              }}
            />
          </div>
        ))}

      {etapa === 'revisao' && inicio !== null && (
        <div>
          <h3 className="mb-2 font-semibold">Confira</h3>
          <dl className="divide-y divide-linha border-y border-linha">
            <Item rotulo="Cliente" valor={pessoa?.nome ?? 'Sem cliente'} />
            <Item rotulo="Serviços" valor={escolhidos.map((s) => s.nome).join(', ')} />
            <Item rotulo="Barbeiro" valor={barbeiro?.nome ?? 'Qualquer um'} />
            <Item rotulo="Quando" valor={`${diaPorExtenso(dia)}, ${hora(inicio, fuso)}`} />
            <Item rotulo="Duração" valor={duracaoTexto(duracao)} />
          </dl>
          <div className="mt-4">
            <PrecoPromo preco={preco} cheio={total} />
            {(previsto.carregando || comPremio.carregando) && <ListraPoste andando rotulo="Conferindo promoções" />}
          </div>
          {!repetir && previsto.dados?.premios?.map((p) => (
            <Caixinha key={p.premio_id} rotulo={`Usar o prêmio: ${p.ganha}`} checked={premioId === p.premio_id} disabled={ocupado}
              onChange={(e) => setPremioId(e.target.checked ? p.premio_id : null)} />
          ))}
          {repetir && preco !== null && Number(preco.desconto) > 0 && (
            <p className="text-apoio text-aco-forte">Este é o valor do primeiro. Cada data faz a própria conta.</p>
          )}
          {podeVariar && !preco && <p className="text-apoio text-aco-forte">Pode mudar conforme o barbeiro que atender.</p>}
          {!SO_ETAPA_1 && (
            <div className="mt-2">
              <Caixinha rotulo="Repetir este horário" checked={repetir} disabled={ocupado} onChange={(e) => { setRepetir(e.target.checked); setPremioId(null); }} />
              {repetir && (
                <div>
                  <div className="grid grid-cols-2 gap-4">
                    <Selecao
                      rotulo="A cada"
                      value={semanas}
                      onChange={(e) => setSemanas(Number(e.target.value))}
                      opcoes={[1, 2, 3, 4, 5, 6, 8, 12].map((n) => ({ valor: String(n), rotulo: n === 1 ? '1 semana' : `${n} semanas` }))}
                    />
                    <Selecao
                      rotulo="Quantas vezes"
                      value={vezes}
                      onChange={(e) => setVezes(Number(e.target.value))}
                      opcoes={[2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24].map((n) => ({ valor: String(n), rotulo: `${n} vezes` }))}
                    />
                  </div>
                  <p className="mt-2 text-apoio text-aco-forte">
                    Contando este. O último cai em {diaPorExtenso(somarDias(dia, (vezes - 1) * semanas * 7))}.
                  </p>
                </div>
              )}
            </div>
          )}
          {(criar.erro || serie.erro) && (
            <div className="mt-2">
              <Aviso tipo="erro">{criar.erro ?? serie.erro}</Aviso>
            </div>
          )}
          <Rodape>
            {ocupado && <ListraPoste andando rotulo="Agendando" className="mb-2" />}
            <Botao largo carregando={ocupado} onClick={() => void agendar()}>
              {ocupado ? 'Agendando…' : repetir ? `Agendar ${vezes} vezes` : 'Agendar'}
            </Botao>
          </Rodape>
        </div>
      )}
    </div>
  );
}

function Rodape({ children }: { children: ReactNode }) {
  return <div className="vidro vidro-rodape sticky bottom-0 -mx-4 mt-4 px-4 py-2 sm:-mx-6 sm:px-6">{children}</div>;
}

function Item({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-aco-forte">{rotulo}</dt>
      <dd className="min-w-0 break-words text-right font-semibold first-letter:uppercase">{valor}</dd>
    </div>
  );
}

function PassoCliente({ barbeariaId, onEscolher }: { barbeariaId: string; onEscolher: (c: ClienteEscolhido) => void }) {
  const [texto, setTexto] = useState('');
  const [termo, setTermo] = useState('');
  const [novo, setNovo] = useState(false);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const busca = useBuscaClientes(barbeariaId, termo);
  const criar = useCriarCliente(barbeariaId);

  useEffect(() => {
    const t = setTimeout(() => setTermo(texto.trim()), 300);
    return () => clearTimeout(t);
  }, [texto]);

  const abrirNovo = () => {
    const ehNumero = /^[\d\s()+-]+$/.test(texto);
    setNome(ehNumero ? '' : texto.trim());
    setTelefone(ehNumero ? texto : '');
    setNovo(true);
  };

  const cadastrar = async (e: FormEvent) => {
    e.preventDefault();
    const id = await criar.executar({ nome, telefone });
    if (id) onEscolher({ id, nome: nome.trim(), telefone });
  };

  if (novo) {
    return (
      <form onSubmit={(e) => void cadastrar(e)} className="flex flex-col gap-4">
        <h3 className="font-semibold">Cliente novo</h3>
        <Campo rotulo="Nome" required autoFocus value={nome} onChange={(e) => setNome(e.target.value)} />
        <Campo tipo="telefone" rotulo="Telefone" required placeholder="(47) 98888-7777" valor={telefone} onValor={setTelefone} />
        {criar.erro && <Aviso tipo="erro">{criar.erro}</Aviso>}
        {criar.executando && <ListraPoste andando rotulo="Cadastrando" />}
        <Botao type="submit" largo carregando={criar.executando}>
          {criar.executando ? 'Cadastrando…' : 'Cadastrar e continuar'}
        </Botao>
        <Botao variante="texto" onClick={() => setNovo(false)}>
          Voltar para a busca
        </Botao>
      </form>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Campo type="search" rotulo="Quem é o cliente?" placeholder="Nome ou telefone" value={texto} onChange={(e) => setTexto(e.target.value)} />
      {busca.carregando && <ListraPoste andando rotulo="Procurando" />}
      {busca.erro && <Aviso tipo="erro" onTentar={busca.recarregar}>{busca.erro}</Aviso>}
      {termo && busca.dados && (
        busca.dados.length === 0 ? (
          <p className="text-aco-forte">Ninguém encontrado.</p>
        ) : (
          <ul className="divide-y divide-linha border-y border-linha">
            {busca.dados.map((c) => (
              <li key={c.id}>
                <Linha titulo={c.nome} apoio={mostrarTelefone(c.telefone) || undefined} onClick={() => onEscolher(c)} />
              </li>
            ))}
          </ul>
        )
      )}
      <Botao variante="secundario" largo onClick={abrirNovo}>
        Cadastrar cliente novo
      </Botao>
      <Botao variante="texto" onClick={() => onEscolher({ id: null, nome: 'Sem cliente' })}>
        Seguir sem cliente
      </Botao>
    </div>
  );
}
