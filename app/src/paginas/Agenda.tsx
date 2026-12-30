import { useEffect, useRef, useState } from 'react';
import { Aviso, Botao, ListraPoste, TiraDias, Vazio } from '../componentes/kit';
import { useAgendaDoDia } from '../lib/dados/agenda';
import { useBarbeiros, useBloqueios, useJornada } from '../lib/dados/equipe';
import { useExcecoesServico, useServicos } from '../lib/dados/servicos';
import { diaDaSemana, fimDoDia, hojeNoFuso, inicioDoDia, somarDias } from '../lib/dados/util';
import { useUnidadeAtual } from '../lib/unidade';
import FolhaAgendar from './agenda/FolhaAgendar';
import FolhaDetalhe from './agenda/FolhaDetalhe';
import LinhaDoTempo from './agenda/LinhaDoTempo';
import Proximo from './agenda/Proximo';
import type { Contexto, Preset } from './agenda/tipos';
import { dataDeYmd, faixaDaJornada, hora, vagosDoBarbeiro, ymdDeData, type Vago } from './agenda/tempo';

export default function Agenda() {
  const { barbeariaId, unidadeId, fuso, papel, barbeiroId, ehGestor, carregando, erro } = useUnidadeAtual();
  const soBarbeiro = papel === 'barbeiro' ? barbeiroId : null;

  const [agora, setAgora] = useState(Date.now);
  const hoje = hojeNoFuso(fuso);
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const dia = escolhido ?? hoje;
  const [filtro, setFiltro] = useState<string | null>(null);
  const [agendar, setAgendar] = useState<{ preset: Preset } | null>(null);
  const [detalheId, setDetalheId] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);

  const agenda = useAgendaDoDia(barbeariaId, unidadeId, dia, { fuso, tempoReal: true });
  const barbeiros = useBarbeiros(barbeariaId, false);
  const servicos = useServicos(barbeariaId, false);
  const excecoes = useExcecoesServico(barbeariaId);
  const jornada = useJornada(unidadeId, null);
  const bloqueios = useBloqueios(barbeariaId, inicioDoDia(dia, fuso), fimDoDia(dia, fuso));

  // Recarrega ao voltar para a tela e, de minuto em minuto, enquanto ela está visível.
  const recarregarRef = useRef(() => {});
  recarregarRef.current = () => {
    agenda.recarregar();
    bloqueios.recarregar();
  };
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
  }, [pronto, dia, hoje]);

  const falha = erro ?? agenda.erro ?? barbeiros.erro ?? servicos.erro ?? jornada.erro ?? excecoes.erro ?? bloqueios.erro;
  const tentar = () => {
    if (erro) return window.location.reload();
    [agenda, barbeiros, servicos, jornada, excecoes, bloqueios].forEach((c) => c.recarregar());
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

  const abrirVago = (v: Vago) => setAgendar({ preset: { barbeiroId: v.barbeiroId, inicio: v.inicio, dia } });
  const podeAgendar = !falta && !(papel === 'barbeiro' && !barbeiroId);
  const mudarDia = (d: string) => {
    setEscolhido(d === hoje ? null : d);
    setSucesso(null);
  };

  return (
    <div className="-mx-4 -mt-4 sm:-mx-6">
      <div className="border-b border-linha bg-branco px-2 py-1">
        <TiraDias
          selecionado={dataDeYmd(dia)}
          onSelecionar={(d) => mudarDia(ymdDeData(d))}
          inicio={dataDeYmd(somarDias(hoje, -7))}
          quantidade={52}
          hoje={dataDeYmd(hoje)}
        />
      </div>
      {agenda.carregando && <ListraPoste andando rotulo="Atualizando a agenda" />}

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
        {falha && <Aviso tipo="erro" onTentar={tentar}>{falha}</Aviso>}

        {falta && (
          <Vazio
            titulo={falta.titulo}
            texto={ehGestor ? falta.texto : 'Peça ao dono ou gerente para completar o cadastro.'}
            acao={ehGestor ? <Botao para={falta.para}>{falta.rotulo}</Botao> : undefined}
          />
        )}

        {proximo && <Proximo item={proximo} fuso={fuso} agora={agora} onAbrir={() => setDetalheId(proximo.id)} />}

        {horas && !(falta && itens.length === 0) ? (
          <LinhaDoTempo
            itens={itens}
            vagos={vagos}
            barbeiros={ativos}
            fuso={fuso}
            horas={horas}
            agora={dia === hoje ? agora : null}
            refAgora={refAgora}
            onItem={setDetalheId}
            onVago={abrirVago}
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
            onVago={abrirVago}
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
        onFechar={() => setAgendar(null)}
        onAgendado={(d, mensagem) => {
          setAgendar(null);
          mudarDia(d);
          setSucesso(mensagem);
          agenda.recarregar();
        }}
      />
      <FolhaDetalhe
        item={todos.find((a) => a.id === detalheId) ?? null}
        ctx={ctx}
        agora={agora}
        onFechar={() => setDetalheId(null)}
        onMudou={(mensagem, d) => {
          setDetalheId(null);
          if (d) mudarDia(d);
          setSucesso(mensagem);
          agenda.recarregar();
        }}
      />
    </div>
  );
}
