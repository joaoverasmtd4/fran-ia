import { useEffect, useRef, useState } from 'react';
import { Aviso, Botao, ListraPoste, TiraDias, Vazio } from '../componentes/kit';
import { useAgendaDoDia } from '../lib/dados/agenda';
import { useAgendaPeriodo } from '../lib/dados/agendaSemana';
import { useBarbeiros, useBloqueios, useJornada } from '../lib/dados/equipe';
import { useExcecoesServico, useServicos } from '../lib/dados/servicos';
import { diaDaSemana, fimDoDia, hojeNoFuso, inicioDoDia, somarDias, ymdDoInstante } from '../lib/dados/util';
import { SO_ETAPA_1 } from '../lib/etapas';
import { useUnidadeAtual } from '../lib/unidade';
import Colunas from './agenda/Colunas';
import { AvisoExemplo, VerExemplo } from './agenda/Exemplo';
import FolhaAgendar from './agenda/FolhaAgendar';
import FolhaDetalhe from './agenda/FolhaDetalhe';
import LinhaDoTempo from './agenda/LinhaDoTempo';
import { ocupacaoDoDia } from './agenda/ocupacao';
import Proximo from './agenda/Proximo';
import ResumoDia from './agenda/ResumoDia';
import Semana from './agenda/Semana';
import type { Contexto, Preset } from './agenda/tipos';
import { dataDeYmd, faixaDaJornada, hora, vagosDoBarbeiro, ymdDeData, type Vago } from './agenda/tempo';
import { useLargo } from './agenda/useLargo';

type Visao = 'dia' | 'semana';
const CHAVE_VISAO = 'fran_agenda_visao';

function visaoSalva(): Visao {
  try {
    return localStorage.getItem(CHAVE_VISAO) === 'semana' ? 'semana' : 'dia';
  } catch {
    return 'dia';
  }
}

export default function Agenda() {
  const { barbeariaId, unidadeId, fuso, papel, barbeiroId, ehGestor, ehDono, carregando, erro } = useUnidadeAtual();
  const soBarbeiro = papel === 'barbeiro' ? barbeiroId : null;

  const [agora, setAgora] = useState(Date.now);
  const hoje = hojeNoFuso(fuso);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const dia = escolhido ?? hoje;
  const [filtro, setFiltro] = useState<string | null>(null);
  const [agendar, setAgendar] = useState<{ preset: Preset } | null>(null);
  const [detalheId, setDetalheId] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const [visao, setVisao] = useState<Visao>(visaoSalva);
  const mudarVisao = (v: Visao) => {
    setVisao(v);
    try {
      localStorage.setItem(CHAVE_VISAO, v);
    } catch {
      // sem armazenamento: vale até sair da tela
    }
  };
  const largo = useLargo();
  const segunda = somarDias(dia, -((diaDaSemana(dia) + 6) % 7));
  const domingo = somarDias(segunda, 6);
  const emSemana = visao === 'semana';

  const agenda = useAgendaDoDia(barbeariaId, unidadeId, dia, { fuso, tempoReal: true });
  const barbeiros = useBarbeiros(barbeariaId, false);
  const servicos = useServicos(barbeariaId, false);
  const excecoes = useExcecoesServico(barbeariaId);
  const jornada = useJornada(unidadeId, null);
  const bloqueios = useBloqueios(
    barbeariaId,
    inicioDoDia(emSemana ? segunda : dia, fuso),
    fimDoDia(emSemana ? domingo : dia, fuso),
  );
  const semana = useAgendaPeriodo(barbeariaId, unidadeId, segunda, domingo, fuso, emSemana);
  // muda a cada recarga, para o resumo buscar as vendas de novo
  const [versao, setVersao] = useState(0);

  // Recarrega ao voltar para a tela e, de minuto em minuto, enquanto ela está visível.
  const recarregarRef = useRef(() => {});
  recarregarRef.current = () => {
    agenda.recarregar();
    bloqueios.recarregar();
    semana.recarregar();
    setVersao((v) => v + 1);
  };
  const recarregarTudo = () => recarregarRef.current();
  useEffect(() => {
    const atualizar = () => {
      if (document.visibilityState !== 'visible') return;
      setAgora(Date.now());
      recarregarRef.current();
    };
    const relogio = setInterval(atualizar, 60_000);
    document.addEventListener('visibilitychange', atualizar);
    return () => {
      clearInterval(relogio);
      document.removeEventListener('visibilitychange', atualizar);
    };
  }, []);

  useEffect(() => {
    if (!sucesso) return;
    const t = setTimeout(() => setSucesso(null), 5000);
    return () => clearTimeout(t);
  }, [sucesso]);

  // Ao abrir o dia de hoje, rola até o "agora" (uma vez por visita ao dia).
  // Com o destaque "Próximo" no alto não rola: ele já diz onde a agenda está.
  const refAgora = useRef<HTMLDivElement>(null);
  const roladoEm = useRef<string | null>(null);
  const pronto = Boolean(agenda.dados && jornada.dados && barbeiros.dados && servicos.dados);
  useEffect(() => {
    if (dia !== hoje) {
      roladoEm.current = null;
      return;
    }
    if (!pronto || roladoEm.current === dia || !refAgora.current) return;
    if (document.getElementById('proximo')) return;
    roladoEm.current = dia;
    refAgora.current.scrollIntoView({ block: 'center' });
  }, [pronto, dia, hoje, visao]);

  const falha = erro ?? agenda.erro ?? barbeiros.erro ?? servicos.erro ?? jornada.erro ?? excecoes.erro ?? bloqueios.erro ?? (emSemana ? semana.erro : null);
  const tentar = () => {
    if (erro) return window.location.reload();
    [agenda, barbeiros, servicos, jornada, excecoes, bloqueios, semana].forEach((c) => c.recarregar());
  };

  if (!barbeariaId || !unidadeId || !pronto) {
    if (falha) return <Aviso tipo="erro" onTentar={tentar}>{falha}</Aviso>;
    if (!carregando && !unidadeId) return <Vazio titulo="Sem unidade" texto="Esta barbearia ainda não tem unidade cadastrada." />;
    return (
      <div>
        <p role="status" className="mb-2 text-aco-forte">Carregando a agenda…</p>
        <ListraPoste andando rotulo="Carregando a agenda" />
      </div>
    );
  }

  const ativos = (barbeiros.dados ?? []).filter((b) => !soBarbeiro || b.id === soBarbeiro);
  const listaServicos = servicos.dados ?? [];
  const jornadas = (jornada.dados ?? []).filter((j) => ativos.some((b) => b.id === j.barbeiro_id));
  const filtroValido = soBarbeiro ?? (ativos.some((b) => b.id === filtro) ? filtro : null);

  const ctx: Contexto = {
    barbeariaId,
    unidadeId,
    fuso,
    hoje,
    soBarbeiro,
    barbeiros: ativos,
    servicos: listaServicos,
    excecoes: excecoes.dados ?? [],
  };

  const doBarbeiro = (id: string) => !filtroValido || id === filtroValido;
  const todos = (agenda.dados ?? []).filter((a) => !soBarbeiro || a.barbeiro_id === soBarbeiro);
  const itens = todos.filter((a) => doBarbeiro(a.barbeiro_id));
  const passado = dia < hoje;
  const doDia = jornadas.filter((j) => j.dia_semana === diaDaSemana(dia) && doBarbeiro(j.barbeiro_id));

  const falta: { titulo: string; texto: string; para: string; rotulo: string } | null =
    listaServicos.length === 0
      ? { titulo: 'Cadastre os serviços', texto: 'Sem serviço e preço não dá para agendar.', para: '/mais/servicos', rotulo: 'Cadastrar serviços' }
      : jornadas.length === 0
        ? { titulo: 'Defina os horários', texto: 'Diga em quais dias e horas cada barbeiro trabalha.', para: '/mais/horarios', rotulo: 'Definir horários' }
        : null;

  let vagos: Vago[] = [];
  if (!passado && !falta) {
    const minimo = Math.min(...listaServicos.map((s) => s.duracao_min));
    vagos = doDia.flatMap((j) => {
      const ocupados: [number, number][] = [
        ...todos.filter((a) => a.barbeiro_id === j.barbeiro_id && a.status !== 'cancelado' && a.status !== 'faltou'),
        ...(bloqueios.dados ?? []).filter((q) => q.barbeiro_id === j.barbeiro_id && (!q.unidade_id || q.unidade_id === unidadeId)),
      ].map((x) => [Date.parse(x.inicio), Date.parse(x.fim)]);
      return vagosDoBarbeiro(j, ocupados, dia, fuso, dia === hoje ? agora : 0, minimo);
    });
  }

  let horas: [number, number] | null = null;
  if (!passado) {
    const pontos = [
      ...doDia.flatMap((j) => {
        const [de, ate] = faixaDaJornada(j, dia, fuso);
        return [de, ate - 60_000];
      }),
      ...itens.map((a) => Date.parse(a.inicio)),
    ];
    if (pontos.length) {
      if (dia === hoje) pontos.push(agora);
      const h = pontos.map((ms) => Number(hora(ms, fuso).slice(0, 2)));
      horas = [Math.min(...h), Math.max(...h)];
    }
  }

  const proximo =
    dia === hoje
      ? itens
          .filter((a) => (a.status === 'agendado' || a.status === 'confirmado') && Date.parse(a.fim) > agora)
          .sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio))[0]
      : undefined;

  const abrirVago = (v: Vago, noDia = dia) => setAgendar({ preset: { barbeiroId: v.barbeiroId, inicio: v.inicio, dia: noDia } });
  const podeAgendar = !falta && !(papel === 'barbeiro' && !barbeiroId);
  const visiveis = barbeiros.dados ? ativos.filter((b) => doBarbeiro(b.id)) : [];
  const daSemana = (semana.dados ?? []).filter((a) => visiveis.some((b) => b.id === a.barbeiro_id));
  const colunas = !emSemana && largo && visiveis.length > 1 && !falta && Boolean(horas || itens.length);
  // grade das colunas: horas inteiras que cobrem a jornada e os horários do dia
  const pontosGrade = [
    ...doDia.flatMap((j) => faixaDaJornada(j, dia, fuso)),
    ...itens.flatMap((a) => [Date.parse(a.inicio), Date.parse(a.fim)]),
  ];
  const inicioGrade = pontosGrade.length ? Math.min(...pontosGrade) : 0;
  const base = inicioGrade - (inicioGrade % 3_600_000);
  const totalHoras = pontosGrade.length ? Math.ceil((Math.max(...pontosGrade) - base) / 3_600_000) : 0;
  const ocupacao = ocupacaoDoDia({
    dia,
    fuso,
    unidadeId,
    barbeiroIds: visiveis.map((b) => b.id),
    jornadas,
    bloqueios: bloqueios.dados ?? [],
    agendamentos: itens,
  });
  const detalhe =
    (emSemana ? daSemana : todos).find((a) => a.id === detalheId) ?? null;
  const mudarDia = (d: string) => {
    setEscolhido(d === hoje ? null : d);
    setSucesso(null);
  };

  return (
    <div className="-mx-4 -mt-4 sm:-mx-6">
      <div className="border-b border-linha bg-branco px-2 py-1">
        <div role="group" aria-label="Visão" className="flex gap-2 px-2 py-1">
          {(['dia', 'semana'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={visao === v}
              onClick={() => mudarVisao(v)}
              className={`min-h-12 flex-1 rounded border font-semibold ${
                visao === v ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'
              }`}
            >
              {v === 'dia' ? 'Dia' : 'Semana'}
            </button>
          ))}
        </div>
        {!emSemana && (
          <TiraDias
            selecionado={dataDeYmd(dia)}
            onSelecionar={(d) => mudarDia(ymdDeData(d))}
            inicio={dataDeYmd(somarDias(dia < somarDias(hoje, -7) || dia > somarDias(hoje, 44) ? dia : hoje, -7))}
            quantidade={52}
            hoje={dataDeYmd(hoje)}
          />
        )}
      </div>
      {(emSemana ? semana.carregando : agenda.carregando) && <ListraPoste andando rotulo="Atualizando a agenda" />}

      {!soBarbeiro && ativos.length > 1 && (
        <div role="group" aria-label="Barbeiro" className="sem-barra flex gap-2 overflow-x-auto px-4 pt-4">
          {[null, ...ativos].map((b) => {
            const marcado = filtroValido === (b?.id ?? null);
            return (
              <button
                key={b?.id ?? 'todos'}
                type="button"
                aria-pressed={marcado}
                onClick={() => setFiltro(b?.id ?? null)}
                className={`inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full border px-4 font-medium ${
                  marcado ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'
                }`}
              >
                {b?.cor && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: b.cor }} />}
                {b?.nome ?? 'Todos'}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-4 px-4 pt-4">
        {!SO_ETAPA_1 && <AvisoExemplo />}
        {falha && <Aviso tipo="erro" onTentar={tentar}>{falha}</Aviso>}

        {!emSemana && ehGestor && !falta && agenda.dados && (
          <ResumoDia
            barbeariaId={barbeariaId}
            unidadeId={unidadeId}
            fuso={fuso}
            dia={dia}
            hoje={hoje}
            ocupacao={ocupacao}
            versao={versao}
          />
        )}

        {falta && (
          <Vazio
            titulo={falta.titulo}
            texto={ehGestor ? falta.texto : 'Peça ao dono ou gerente para completar o cadastro.'}
            acao={ehGestor ? <Botao para={falta.para}>{falta.rotulo}</Botao> : undefined}
          />
        )}
        {falta && ehDono && !SO_ETAPA_1 && (
          <div className="flex justify-center">
            <VerExemplo />
          </div>
        )}

        {emSemana ? (
          semana.dados ? (
            <Semana
              inicio={segunda}
              hoje={hoje}
              agora={agora}
              fuso={fuso}
              unidadeId={unidadeId}
              largo={largo}
              barbeiros={visiveis}
              jornadas={jornadas}
              bloqueios={bloqueios.dados ?? []}
              itens={daSemana}
              minimoMin={Math.min(...listaServicos.map((s) => s.duracao_min))}
              podeAgendar={podeAgendar}
              onSemana={(d) => mudarDia(d)}
              onDia={(d) => {
                mudarDia(d);
                mudarVisao('dia');
              }}
              onItem={setDetalheId}
              onVago={abrirVago}
              diaDe={(i) => ymdDoInstante(i, fuso)}
            />
          ) : (
            !semana.erro && <p role="status" className="text-aco-forte">Carregando a semana…</p>
          )
        ) : (
        <>
        {proximo && <Proximo item={proximo} fuso={fuso} agora={agora} onAbrir={() => setDetalheId(proximo.id)} />}

        {colunas ? (
          <Colunas
            itens={itens}
            vagos={vagos}
            barbeiros={visiveis}
            fuso={fuso}
            base={base}
            totalHoras={totalHoras}
            agora={dia === hoje ? agora : null}
            refAgora={refAgora}
            onItem={setDetalheId}
            onVago={(v) => abrirVago(v)}
            onRemarcado={(m) => {
              setSucesso(m);
              recarregarTudo();
            }}
          />
        ) : horas && !(falta && itens.length === 0) ? (
          <LinhaDoTempo
            itens={itens}
            vagos={vagos}
            barbeiros={ativos}
            fuso={fuso}
            horas={horas}
            agora={dia === hoje ? agora : null}
            refAgora={refAgora}
            onItem={setDetalheId}
            onVago={(v) => abrirVago(v)}
          />
        ) : passado && itens.length > 0 ? (
          <LinhaDoTempo
            itens={itens}
            vagos={[]}
            barbeiros={ativos}
            fuso={fuso}
            horas={null}
            agora={null}
            refAgora={refAgora}
            onItem={setDetalheId}
            onVago={(v) => abrirVago(v)}
          />
        ) : (
          !falta &&
          agenda.dados && (
            <Vazio
              titulo={passado ? 'Nenhum horário neste dia' : 'Ninguém trabalha neste dia'}
              texto={passado ? undefined : 'Escolha outro dia na tira acima.'}
              acao={!passado && ehGestor ? <Botao variante="texto" para="/mais/horarios">Ver horários da equipe</Botao> : undefined}
            />
          )
        )}
        </>
        )}
      </div>

      {/* Botão fixo acima da barra inferior; o espaço evita que cubra o último bloco. */}
      {podeAgendar && <div aria-hidden="true" className="h-16" />}
      {(podeAgendar || sucesso) && (
        <div
          className="vidro vidro-baixo fixed inset-x-0 z-10 px-4 py-2"
          style={{ bottom: 'calc(var(--altura-barra) + env(safe-area-inset-bottom))' }}
        >
          <div className="mx-auto max-w-conteudo">
            {sucesso && (
              <div className="mb-2">
                <Aviso tipo="sucesso">{sucesso}</Aviso>
              </div>
            )}
            {podeAgendar && (
              <Botao largo onClick={() => setAgendar({ preset: null })}>
                Agendar
              </Botao>
            )}
          </div>
        </div>
      )}

      <FolhaAgendar
        aberta={agendar !== null}
        preset={agendar?.preset ?? null}
        diaInicial={dia}
        ctx={ctx}
        onFechar={() => {
          setAgendar(null);
          recarregarTudo();
        }}
        onAgendado={(d, mensagem) => {
          setAgendar(null);
          mudarDia(d);
          setSucesso(mensagem);
          recarregarTudo();
        }}
      />
      <FolhaDetalhe
        item={detalhe}
        ctx={ctx}
        agora={agora}
        onFechar={() => setDetalheId(null)}
        onMudou={(mensagem, d) => {
          setDetalheId(null);
          if (d) mudarDia(d);
          setSucesso(mensagem);
          recarregarTudo();
        }}
      />
    </div>
  );
}
