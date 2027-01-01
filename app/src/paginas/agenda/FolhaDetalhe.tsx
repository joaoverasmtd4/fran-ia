import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Aviso, Botao, Campo, Etiqueta, Folha, ListraPoste, Selecao, formatarDinheiro, type StatusAgendamento } from '../../componentes/kit';
import PrecoPromo from '../../componentes/PrecoPromo';
import type { Previsao } from '../../lib/precoPromo';
import {
  cancelarAgendamento,
  confirmarAgendamento,
  iniciarAtendimento,
  marcarFalta,
  remarcarAgendamento,
  usarPremioNoHorario,
} from '../../lib/dados/agenda';
import { cancelarSerie, useSerieDoHorario } from '../../lib/dados/serieExemplo';
import { useAcao, ymdDoInstante } from '../../lib/dados/util';
import { SO_ETAPA_1 } from '../../lib/etapas';
import GradeHorarios, { useLivres } from './GradeHorarios';
import type { Agendamento, Contexto } from './tipos';
import { diaPorExtenso, hora, mostrarTelefone } from './tempo';

type Props = {
  item: Agendamento | null;
  ctx: Contexto;
  agora: number;
  onFechar: () => void;
  onMudou: (mensagem: string, dia?: string) => void;
};

export default function FolhaDetalhe({ item, onFechar, ...resto }: Props) {
  return (
    <Folha aberta={item !== null} titulo="Horário" onFechar={onFechar}>
      {item && <Detalhe key={item.id} item={item} {...resto} />}
    </Folha>
  );
}

function Detalhe({ item, ctx, agora, onMudou }: Omit<Props, 'item' | 'onFechar'> & { item: Agendamento }) {
  const { fuso, hoje } = ctx;
  const navegar = useNavigate();
  const [modo, setModo] = useState<'ver' | 'remarcar' | 'cancelar'>('ver');
  const [motivo, setMotivo] = useState('');
  const status = item.status as StatusAgendamento;
  const inicio = Date.parse(item.inicio);
  const dia = ymdDoInstante(item.inicio, fuso);
  const nome = item.cliente?.nome ?? 'Sem cliente';

  const serie = useSerieDoHorario(SO_ETAPA_1 ? null : item.id);
  const repete = serie.dados?.serie ?? null;
  const [alcance, setAlcance] = useState<'este' | 'proximos'>('este');

  // Uma ação por vez: toque duplo é ignorado pelo useAcao.
  const acao = useAcao(async (qual: 'confirmar' | 'falta' | 'iniciar' | 'cancelar') => {
    if (qual === 'confirmar') await confirmarAgendamento(item.id);
    if (qual === 'falta') await marcarFalta(item.id);
    if (qual === 'cancelar') {
      if (repete && alcance === 'proximos') return String((await cancelarSerie(item.id, motivo.trim() || null)).cancelados);
      await cancelarAgendamento(item.id, motivo.trim() || null);
    }
    if (qual === 'iniciar') return iniciarAtendimento(item.id);
    return '';
  });
  const [emCurso, setEmCurso] = useState<string | null>(null);

  const fazer = async (qual: 'confirmar' | 'falta' | 'iniciar' | 'cancelar') => {
    setEmCurso(qual);
    const resposta = await acao.executar(qual);
    if (resposta === undefined) return;
    if (qual === 'iniciar') navegar(`/comandas/${resposta}`);
    else if (qual === 'confirmar') onMudou('Horário confirmado.');
    else if (qual === 'falta') onMudou('Falta marcada.');
    else if (resposta) onMudou(`${resposta} ${resposta === '1' ? 'horário cancelado' : 'horários cancelados'}.`);
    else onMudou('Horário cancelado.');
  };

  const botao = (qual: 'confirmar' | 'falta' | 'iniciar', rotulo: string, andando: string, variante: 'principal' | 'secundario') => (
    <Botao
      largo
      variante={variante}
      disabled={acao.executando}
      carregando={acao.executando && emCurso === qual}
      onClick={() => void fazer(qual)}
    >
      {acao.executando && emCurso === qual ? andando : rotulo}
    </Botao>
  );

  const aberto = status === 'agendado' || status === 'confirmado';
  const preco = (item.promo_prevista ?? null) as unknown as Previsao | null;
  const premio = useAcao(async (qual: string | null) => {
    await usarPremioNoHorario(item.id, qual);
    return true;
  });
  const separar = async (qual: string | null) => {
    if (await premio.executar(qual)) onMudou(qual ? 'Prêmio separado para este horário.' : 'Prêmio guardado para outro dia.');
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <div className="flex items-start justify-between gap-4">
          <p className="min-w-0 break-words font-placa text-titulo font-semibold">{nome}</p>
          <Etiqueta status={status} />
        </div>
        {item.cliente?.telefone && <p className="text-aco-forte">{mostrarTelefone(item.cliente.telefone)}</p>}
        <p className="first-letter:uppercase">
          {diaPorExtenso(dia)}, {hora(inicio, fuso)} a {hora(item.fim, fuso)}
          {item.barbeiro ? `, com ${item.barbeiro.nome}` : ''}
        </p>
        {repete && (
          <p className="text-apoio text-aco-forte">
            {repete.semanas
              ? `Repete a cada ${repete.semanas === 1 ? 'semana' : `${repete.semanas} semanas`}`
              : 'Faz parte de uma repetição'}
          </p>
        )}
      </div>

      <ul className="divide-y divide-linha border-y border-linha">
        {item.itens.map((i) => (
          <li key={i.id} className="flex justify-between gap-4 py-2">
            <span className="min-w-0 break-words">{i.servico?.nome ?? 'Serviço'}</span>
            <span className="shrink-0">{formatarDinheiro(Number(i.preco))}</span>
          </li>
        ))}
        <li className="py-2"><PrecoPromo preco={preco} cheio={Number(item.valor_previsto ?? 0)} /></li>
      </ul>
      {aberto && preco?.premios?.map((p) => (
        <div key={p.premio_id} className="flex items-center justify-between gap-4">
          <p className="min-w-0 break-words"><span className="font-semibold">{nome} tem um prêmio:</span> {p.ganha}</p>
          <Botao variante="secundario" className="shrink-0" disabled={premio.executando} onClick={() => void separar(p.premio_id)}>Usar aqui</Botao>
        </div>
      ))}
      {aberto && item.premio_id && (
        <Botao variante="texto" disabled={premio.executando} onClick={() => void separar(null)}>Guardar o prêmio para outro dia</Botao>
      )}
      {premio.erro && <Aviso tipo="erro">{premio.erro}</Aviso>}
      {status === 'cancelado' && item.motivo_cancelamento && <p className="text-aco-forte">Motivo: {item.motivo_cancelamento}</p>}

      {acao.erro && <Aviso tipo="erro">{acao.erro}</Aviso>}
      {acao.executando && <ListraPoste andando rotulo="Salvando" />}

      {modo === 'ver' && (
        <div className="flex flex-col gap-2">
          {aberto && botao('iniciar', 'Iniciar atendimento', 'Abrindo a comanda…', 'principal')}
          {status === 'agendado' && botao('confirmar', 'Confirmar', 'Confirmando…', 'secundario')}
          {aberto && (
            <Botao largo variante="secundario" disabled={acao.executando} onClick={() => setModo('remarcar')}>
              Remarcar
            </Botao>
          )}
          {aberto && inicio <= agora && botao('falta', 'Marcar falta', 'Marcando…', 'secundario')}
          {aberto && (
            <Botao variante="texto" disabled={acao.executando} className="!text-vermelho-poste" onClick={() => setModo('cancelar')}>
              Cancelar horário
            </Botao>
          )}
          {item.comanda_id && (status === 'em_atendimento' || status === 'concluido') && (
            <Botao largo para={`/comandas/${item.comanda_id}`}>
              Ver comanda
            </Botao>
          )}
        </div>
      )}

      {modo === 'cancelar' && (
        <div className="flex flex-col gap-4">
          <p className="font-semibold">Cancelar o horário de {nome}?</p>
          {serie.erro && <Aviso tipo="erro" onTentar={serie.recarregar}>{serie.erro}</Aviso>}
          {serie.carregando && <ListraPoste andando rotulo="Conferindo se o horário se repete" />}
          {repete && (
            <fieldset>
              <legend className="text-apoio text-aco-forte">O horário se repete. Cancelar qual?</legend>
              {([['este', 'Só este'], ['proximos', 'Este e os próximos']] as const).map(([valor, rotulo]) => (
                <label key={valor} className="flex min-h-12 items-center gap-4">
                  <input
                    type="radio"
                    name="alcance"
                    className="h-6 w-6 shrink-0 accent-azul-poste"
                    checked={alcance === valor}
                    disabled={acao.executando}
                    onChange={() => setAlcance(valor)}
                  />
                  {rotulo}
                </label>
              ))}
            </fieldset>
          )}
          <Campo rotulo="Motivo (opcional)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          <Botao variante="perigo" largo carregando={acao.executando} disabled={serie.carregando} onClick={() => void fazer('cancelar')}>
            {acao.executando ? 'Cancelando…' : 'Sim, cancelar horário'}
          </Botao>
          <Botao variante="secundario" largo disabled={acao.executando} onClick={() => setModo('ver')}>
            Manter horário
          </Botao>
        </div>
      )}

      {modo === 'remarcar' && (
        <Remarcar item={item} ctx={ctx} diaAtual={dia < hoje ? hoje : dia} onVoltar={() => setModo('ver')} onMudou={onMudou} />
      )}
    </div>
  );
}

function Remarcar({
  item,
  ctx,
  diaAtual,
  onVoltar,
  onMudou,
}: {
  item: Agendamento;
  ctx: Contexto;
  diaAtual: string;
  onVoltar: () => void;
  onMudou: Props['onMudou'];
}) {
  const { unidadeId, fuso, hoje, soBarbeiro, barbeiros } = ctx;
  const [dia, setDia] = useState(diaAtual);
  const [barbeiroId, setBarbeiroId] = useState(item.barbeiro_id);
  const [inicio, setInicio] = useState<number | null>(null);
  const [recado, setRecado] = useState<string | null>(null);
  const livres = useLivres(unidadeId, barbeiroId, item.itens.map((i) => i.servico_id), dia);
  const remarcar = useAcao(remarcarAgendamento);

  useEffect(() => {
    if (!remarcar.erro) return;
    setRecado(remarcar.erro);
    if (/ocupado|indispon/i.test(remarcar.erro)) {
      setInicio(null);
      livres.recarregar();
    }
    remarcar.limparErro();
  }, [remarcar.erro, remarcar.limparErro, livres.recarregar]);

  const salvar = async () => {
    if (inicio === null) return;
    const id = await remarcar.executar(item.id, new Date(inicio).toISOString(), barbeiroId);
    if (id) onMudou(`Remarcado para ${diaPorExtenso(dia)} às ${hora(inicio, fuso)}.`, dia);
  };

  return (
    <div className="flex flex-col gap-4">
      <h3 className="font-semibold">Remarcar para quando?</h3>
      {!soBarbeiro && (
        <Selecao
          rotulo="Barbeiro"
          value={barbeiroId}
          onChange={(e) => {
            setBarbeiroId(e.target.value);
            setInicio(null);
            setRecado(null);
          }}
          opcoes={barbeiros.map((b) => ({ valor: b.id, rotulo: b.nome }))}
        />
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
        }}
      />
      {recado && <Aviso tipo="erro">{recado}</Aviso>}
      <div className="vidro vidro-rodape sticky bottom-0 -mx-4 flex flex-col gap-2 px-4 py-2 sm:-mx-6 sm:px-6">
        {remarcar.executando && <ListraPoste andando rotulo="Remarcando" />}
        <Botao largo disabled={inicio === null} carregando={remarcar.executando} onClick={() => void salvar()}>
          {remarcar.executando ? 'Remarcando…' : inicio === null ? 'Escolha um horário' : `Remarcar para ${hora(inicio, fuso)}`}
        </Botao>
        <Botao variante="texto" disabled={remarcar.executando} onClick={onVoltar}>
          Voltar
        </Botao>
      </div>
    </div>
  );
}
