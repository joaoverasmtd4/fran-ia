import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Folha, Selecao, Vazio, formatarDinheiro } from '../componentes/kit';
import { useBarbeiros } from '../lib/dados/equipe';
import { useServicos } from '../lib/dados/servicos';
import { hojeNoFuso, novoIdTentativa, somarDias, useAcao, useConsulta } from '../lib/dados/util';
import { criarMeta, listarMetas, progressoMetas } from '../lib/dados/financeiro';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';
import { CampoData, dia } from './financeiro/comum';
import Ranking from './financeiro/Ranking';

const TIPOS = [
  ['faturamento', 'Faturamento'], ['produtos', 'Produtos vendidos'], ['bebidas', 'Bebidas vendidas'],
  ['ticket', 'Ticket médio'], ['servico', 'Um serviço'],
] as const;

const emReais = (tipo: string) => tipo === 'faturamento' || tipo === 'ticket';
const medida = (tipo: string, v: number) => (emReais(tipo) ? formatarDinheiro(v) : `${v.toLocaleString('pt-BR')} un.`);

export default function Metas() {
  const { barbeariaId, papel, fuso, ehGestor, ehDono, carregando } = useUnidadeAtual();
  if (papel === 'recepcao') return <Vazio titulo="Seu perfil não tem acesso às metas" texto="Peça ao dono ou gerente." />;
  if (!barbeariaId || !papel || carregando) return <Carregando texto="Abrindo as metas…" />;
  return <Lista key={barbeariaId} barbeariaId={barbeariaId} fuso={fuso} gestor={ehGestor} dono={ehDono} />;
}

function Lista({ barbeariaId, fuso, gestor, dono }: { barbeariaId: string; fuso: string; gestor: boolean; dono: boolean }) {
  const dados = useConsulta(async () => {
    const [metas, progresso] = await Promise.all([listarMetas(barbeariaId), progressoMetas(barbeariaId)]);
    return { metas, progresso };
  }, [barbeariaId]);
  const barbeiros = useBarbeiros(barbeariaId);
  const servicos = useServicos(barbeariaId);
  const [nova, setNova] = useState(false);

  const nomeTipo = (tipo: string, servico: string | null) =>
    tipo === 'servico'
      ? servicos.dados?.find((s) => s.id === servico)?.nome ?? 'Serviço'
      : TIPOS.find(([v]) => v === tipo)?.[1] ?? tipo;
  const nomeQuem = (id: string | null) => (id ? barbeiros.dados?.find((b) => b.id === id)?.nome ?? 'Barbeiro' : 'Barbearia');

  const andamento = dados.dados?.progresso ?? [];
  const hoje = hojeNoFuso(fuso);
  const fora = (dados.dados?.metas ?? []).filter((m) => m.inicio > hoje || m.fim < hoje);

  return (
    <div className="flex flex-col gap-6">
      {dados.erro && <Aviso tipo="erro" onTentar={dados.recarregar}>{dados.erro}</Aviso>}
      {!dados.dados ? (
        dados.carregando && <Carregando texto="Somando o que já foi feito…" />
      ) : andamento.length === 0 ? (
        <Vazio
          titulo="Nenhuma meta valendo hoje"
          texto={gestor ? 'Crie uma meta para a casa ou para um barbeiro.' : 'Quando o dono criar uma meta para você, ela aparece aqui.'}
        />
      ) : (
        <ul className="divide-y divide-linha border-b border-linha">
          {andamento.map((p) => {
            const meta = dados.dados!.metas.find((m) => m.id === p.meta_id);
            const alvo = Number(p.alvo);
            const atual = Number(p.atual);
            const pct = Math.min(100, Math.floor((atual * 100) / alvo));
            const titulo = `${nomeQuem(p.barbeiro_id)}: ${nomeTipo(p.tipo, meta?.servico_id ?? null)}`;
            return (
              <li key={p.meta_id} className="py-4">
                <h2 className="break-words font-semibold">{titulo}</h2>
                <p className="text-apoio text-aco-forte">
                  {dia(p.inicio)} a {dia(p.fim)}
                  {Number(p.premio) > 0 ? ` · prêmio ${formatarDinheiro(Number(p.premio))}` : ''}
                </p>
                <div role="progressbar" aria-label={titulo} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-4 overflow-hidden rounded border border-aco bg-branco">
                  <div className={`h-full ${p.atingida ? 'bg-verde-caixa' : 'bg-azul-poste'}`} style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-1">
                  <strong>{medida(p.tipo, atual)}</strong> de {medida(p.tipo, alvo)} ({pct}%).{' '}
                  {p.atingida ? (
                    <span className="font-semibold text-verde-caixa">Meta batida.</span>
                  ) : (
                    `Faltam ${medida(p.tipo, Number(p.falta)).replace(/\.$/, '')}.`
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {fora.length > 0 && (
        <section aria-label="Outras metas">
          <h2 className="border-b-2 border-tinta pb-1 font-semibold">Fora do período de hoje</h2>
          <ul className="divide-y divide-linha">
            {fora.map((m) => (
              <li key={m.id} className="py-2">
                <p className="break-words">
                  {nomeQuem(m.barbeiro_id)}: {nomeTipo(m.tipo, m.servico_id)}, {medida(m.tipo, Number(m.alvo))}
                </p>
                <p className="text-apoio text-aco-forte">
                  {m.inicio > hoje ? 'Começa' : 'Encerrada'} · {dia(m.inicio)} a {dia(m.fim)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Ranking barbeariaId={barbeariaId} ehDono={dono} />

      {gestor && (
        <>
          <Botao largo onClick={() => setNova(true)}>
            Criar meta
          </Botao>
          <Folha aberta={nova} titulo="Nova meta" onFechar={() => setNova(false)}>
            <FormMeta
              barbeariaId={barbeariaId}
              hoje={hoje}
              barbeiros={(barbeiros.dados ?? []).filter((b) => b.ativo).map((b) => ({ valor: b.id, rotulo: b.nome }))}
              servicos={(servicos.dados ?? []).filter((s) => s.ativo).map((s) => ({ valor: s.id, rotulo: s.nome }))}
              onPronto={() => { setNova(false); dados.recarregar(); }}
            />
          </Folha>
        </>
      )}
    </div>
  );
}

type Opcao = { valor: string; rotulo: string };

function FormMeta({ barbeariaId, hoje, barbeiros, servicos, onPronto }: { barbeariaId: string; hoje: string; barbeiros: Opcao[]; servicos: Opcao[]; onPronto: () => void }) {
  const [id] = useState(novoIdTentativa);
  const [quem, setQuem] = useState('');
  const [tipo, setTipo] = useState('faturamento');
  const [servico, setServico] = useState('');
  const [reais, setReais] = useState<number | null>(null);
  const [unidades, setUnidades] = useState('');
  const [inicio, setInicio] = useState(hoje);
  const [fim, setFim] = useState(() => somarDias(hoje, 6));
  const [premio, setPremio] = useState<number | null>(null);
  const [falta, setFalta] = useState<string | null>(null);
  const alvo = emReais(tipo) ? reais ?? 0 : Number(unidades);

  const salvar = useAcao(async () => {
    await criarMeta(barbeariaId, {
      id, barbeiro_id: quem || null, tipo, servico_id: tipo === 'servico' ? servico : null,
      alvo, inicio, fim, premio: quem ? premio ?? 0 : 0,
    });
    onPronto();
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    const problema =
      tipo === 'servico' && !servico ? 'Escolha o serviço.'
      : !(alvo > 0) ? 'Informe o alvo, maior que zero.'
      : !inicio || !fim || fim < inicio ? 'Confira as datas do período.'
      : null;
    setFalta(problema);
    if (!problema) void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Selecao rotulo="Meta de quem" opcoes={[{ valor: '', rotulo: 'Barbearia toda' }, ...barbeiros]} value={quem} onChange={(e) => setQuem(e.target.value)} />
      <Selecao rotulo="Tipo" opcoes={TIPOS.map(([v, r]) => ({ valor: v, rotulo: r }))} value={tipo} onChange={(e) => setTipo(e.target.value)} />
      {tipo === 'servico' && <Selecao rotulo="Serviço" vazio="Escolha" opcoes={servicos} value={servico} onChange={(e) => setServico(e.target.value)} />}
      {emReais(tipo) ? (
        <Campo tipo="dinheiro" rotulo="Alvo" valor={reais} onValor={setReais} />
      ) : (
        <Campo rotulo="Alvo (quantidade)" inputMode="numeric" value={unidades} onChange={(e) => setUnidades(e.target.value.replace(/\D/g, ''))} />
      )}
      <div className="grid grid-cols-2 gap-4">
        <CampoData rotulo="De" valor={inicio} onValor={setInicio} />
        <CampoData rotulo="Até" valor={fim} onValor={setFim} />
      </div>
      {quem && <Campo tipo="dinheiro" rotulo="Prêmio" valor={premio} onValor={setPremio} ajuda="Opcional. Entra no acerto se a meta for batida." />}
      {(falta || salvar.erro) && <Aviso tipo="erro">{falta || salvar.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando}>
        Salvar meta
      </Botao>
    </form>
  );
}
