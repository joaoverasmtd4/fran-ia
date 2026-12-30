import { useState, type DragEvent, type Ref } from 'react';
import { Aviso, Botao, Etiqueta, Folha, ListraPoste, type StatusAgendamento } from '../../componentes/kit';
import { remarcarAgendamento } from '../../lib/dados/agenda';
import { useAcao } from '../../lib/dados/util';
import { duracaoTexto, hora, type Vago } from './tempo';
import type { Agendamento, Barbeiro } from './tipos';
import { SANGRAR } from './useLargo';

// 96 px por hora: meia hora dá um alvo de 48 px.
const PX_MIN = 1.6;
const PASSO_MIN = 15;

type Props = {
  itens: Agendamento[];
  vagos: Vago[];
  barbeiros: Barbeiro[];
  fuso: string;
  /** Início da grade (hora cheia) e quantas horas ela tem. */
  base: number;
  totalHoras: number;
  agora: number | null;
  refAgora: Ref<HTMLDivElement>;
  onItem: (id: string) => void;
  onVago: (vago: Vago) => void;
  onRemarcado: (mensagem: string) => void;
};

type Arrasto = { item: Agendamento; pegada: number };
type Destino = { barbeiroId: string; inicio: number };

const remarcavel = (a: Agendamento) => a.status === 'agendado' || a.status === 'confirmado';

/** Dia no computador: uma coluna por barbeiro. Arrastar um horário remarca, com confirmação. */
export default function Colunas(p: Props) {
  const { itens, vagos, barbeiros, fuso, base, totalHoras, agora } = p;
  const [arrasto, setArrasto] = useState<Arrasto | null>(null);
  const [sobre, setSobre] = useState<Destino | null>(null);
  const [pedido, setPedido] = useState<({ item: Agendamento } & Destino) | null>(null);

  const topo = (ms: number) => ((ms - base) / 60_000) * PX_MIN;
  const altura = totalHoras * 60 * PX_MIN;

  const destinoDe = (e: DragEvent<HTMLDivElement>, barbeiroId: string): Destino | null => {
    if (!arrasto) return null;
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top - arrasto.pegada;
    const min = Math.max(0, Math.min(totalHoras * 60 - PASSO_MIN, Math.round(y / PX_MIN / PASSO_MIN) * PASSO_MIN));
    return { barbeiroId, inicio: base + min * 60_000 };
  };

  const soltar = (e: DragEvent<HTMLDivElement>, barbeiroId: string) => {
    e.preventDefault();
    const d = destinoDe(e, barbeiroId);
    if (d && arrasto && !(d.barbeiroId === arrasto.item.barbeiro_id && d.inicio === Date.parse(arrasto.item.inicio))) {
      setPedido({ item: arrasto.item, ...d });
    }
    setArrasto(null);
    setSobre(null);
  };

  const fora = itens.filter((a) => a.status === 'cancelado' || a.status === 'faltou');

  return (
    <div className={SANGRAR}>
      <p className="mb-2 text-apoio text-aco-forte">Arraste um horário marcado para outra hora ou outro barbeiro para remarcar.</p>
      <div className="flex gap-2 overflow-x-auto">
        <div className="w-12 shrink-0">
          <div className="h-12" />
          <div className="relative" style={{ height: altura }}>
            {Array.from({ length: totalHoras }, (_, i) => (
              <span key={i} className="absolute left-0 font-placa font-semibold text-aco-forte" style={{ top: i * 60 * PX_MIN }}>
                {hora(base + i * 3_600_000, fuso).slice(0, 2)}h
              </span>
            ))}
          </div>
        </div>
        {barbeiros.map((b) => (
          <section key={b.id} aria-label={b.nome} className="min-w-40 flex-1">
            <h3 className="flex h-12 items-center gap-2 font-semibold">
              <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: b.cor ?? '#8A93A6' }} />
              <span className="truncate">{b.nome}</span>
            </h3>
            <div
              data-coluna={b.id}
              className="relative border-l border-linha"
              style={{ height: altura }}
              onDragOver={(e) => {
                const d = destinoDe(e, b.id);
                if (!d) return;
                e.preventDefault();
                if (d.barbeiroId !== sobre?.barbeiroId || d.inicio !== sobre.inicio) setSobre(d);
              }}
              onDrop={(e) => soltar(e, b.id)}
            >
              {Array.from({ length: totalHoras }, (_, i) => (
                <div key={i} className="absolute inset-x-0 border-t border-linha" style={{ top: i * 60 * PX_MIN }} />
              ))}
              {vagos
                .filter((v) => v.barbeiroId === b.id)
                .map((v) => (
                  <button
                    key={v.inicio}
                    type="button"
                    onClick={() => p.onVago(v)}
                    className="absolute inset-x-1 overflow-hidden rounded border border-dashed border-aco px-2 text-left text-apoio"
                    style={{ top: topo(v.inicio), height: ((v.fim - v.inicio) / 60_000) * PX_MIN }}
                  >
                    <span className="font-semibold text-azul-poste">{hora(v.inicio, fuso)} vago</span>
                    <span className="ml-2 text-aco-forte">{duracaoTexto(Math.round((v.fim - v.inicio) / 60_000))}</span>
                  </button>
                ))}
              {itens
                .filter((a) => a.barbeiro_id === b.id && a.status !== 'cancelado' && a.status !== 'faltou')
                .map((a) => {
                  const ms = Date.parse(a.inicio);
                  const alto = Math.max(24, ((Date.parse(a.fim) - ms) / 60_000) * PX_MIN);
                  const servicos = a.itens.map((i) => i.servico?.nome).filter(Boolean).join(', ');
                  return (
                    <button
                      key={a.id}
                      type="button"
                      draggable={remarcavel(a)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', a.id);
                        e.dataTransfer.effectAllowed = 'move';
                        setArrasto({ item: a, pegada: e.clientY - e.currentTarget.getBoundingClientRect().top });
                      }}
                      onDragEnd={() => {
                        setArrasto(null);
                        setSobre(null);
                      }}
                      onClick={() => p.onItem(a.id)}
                      title={`${hora(a.inicio, fuso)} ${a.cliente?.nome ?? 'Sem cliente'}: ${servicos}`}
                      className={`absolute inset-x-1 flex flex-col overflow-hidden border-l-8 border-y border-r border-y-linha border-r-linha bg-branco px-2 text-left text-apoio ${
                        remarcavel(a) ? 'cursor-grab' : 'text-aco-forte'
                      }`}
                      style={{ top: topo(ms), height: alto, borderLeftColor: b.cor ?? '#8A93A6' }}
                    >
                      <span className="truncate font-semibold">
                        {hora(a.inicio, fuso)} {a.cliente?.nome ?? 'Sem cliente'}
                      </span>
                      {alto >= 40 && <span className="truncate text-aco-forte">{servicos}</span>}
                      {alto >= 72 && (
                        <span className="self-start">
                          <Etiqueta status={a.status as StatusAgendamento} />
                        </span>
                      )}
                    </button>
                  );
                })}
              {sobre?.barbeiroId === b.id && (
                <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-azul-poste" style={{ top: topo(sobre.inicio) }}>
                  <span className="rounded-sm bg-azul-poste px-2 text-apoio font-semibold text-sobre-acao">{hora(sobre.inicio, fuso)}</span>
                </div>
              )}
              {agora !== null && agora >= base && agora <= base + totalHoras * 3_600_000 && (
                <div
                  ref={b.id === barbeiros[0].id ? p.refAgora : undefined}
                  className="pointer-events-none absolute inset-x-0 h-0.5 bg-tinta"
                  style={{ top: topo(agora) }}
                />
              )}
            </div>
          </section>
        ))}
      </div>
      {fora.length > 0 && (
        <div className="mt-4 border-t border-linha pt-2">
          <p className="text-apoio text-aco-forte">Cancelados e faltas</p>
          <ul className="flex flex-wrap gap-2">
            {fora.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => p.onItem(a.id)} className="flex min-h-12 items-center gap-2 bg-branco px-2 text-apoio">
                  <span className="line-through">
                    {hora(a.inicio, fuso)} {a.cliente?.nome ?? 'Sem cliente'}
                  </span>
                  <Etiqueta status={a.status as StatusAgendamento} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Folha aberta={pedido !== null} titulo="Remarcar" onFechar={() => setPedido(null)}>
        {pedido && (
          <Confirmar
            key={`${pedido.item.id}-${pedido.inicio}-${pedido.barbeiroId}`}
            pedido={pedido}
            barbeiros={barbeiros}
            fuso={fuso}
            onVoltar={() => setPedido(null)}
            onFeito={(m) => {
              setPedido(null);
              p.onRemarcado(m);
            }}
          />
        )}
      </Folha>
    </div>
  );
}

function Confirmar({
  pedido,
  barbeiros,
  fuso,
  onVoltar,
  onFeito,
}: {
  pedido: { item: Agendamento } & Destino;
  barbeiros: Barbeiro[];
  fuso: string;
  onVoltar: () => void;
  onFeito: (mensagem: string) => void;
}) {
  const { item, barbeiroId, inicio } = pedido;
  const troca = barbeiroId !== item.barbeiro_id;
  const nomeDe = (id: string) => barbeiros.find((b) => b.id === id)?.nome ?? '';
  const nome = item.cliente?.nome ?? 'Sem cliente';
  const remarcar = useAcao(remarcarAgendamento);

  const confirmar = async () => {
    // barbeiro só vai quando troca: mandar o mesmo marcaria como "escolhido pelo cliente"
    const id = await remarcar.executar(item.id, new Date(inicio).toISOString(), troca ? barbeiroId : null);
    if (id) onFeito(`Remarcado: ${nome} às ${hora(inicio, fuso)} com ${nomeDe(barbeiroId)}.`);
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="font-placa text-titulo font-semibold">{nome}</p>
      <dl className="divide-y divide-linha border-y border-linha">
        <div className="flex justify-between gap-4 py-2">
          <dt className="text-aco-forte">De</dt>
          <dd>
            {hora(item.inicio, fuso)} com {nomeDe(item.barbeiro_id)}
          </dd>
        </div>
        <div className="flex justify-between gap-4 py-2">
          <dt className="text-aco-forte">Para</dt>
          <dd className="font-semibold">
            {hora(inicio, fuso)} com {nomeDe(barbeiroId)}
          </dd>
        </div>
      </dl>
      {troca && <p className="text-apoio text-aco-forte">Com outro barbeiro, o preço e a duração podem mudar.</p>}
      {remarcar.erro && <Aviso tipo="erro">{remarcar.erro}</Aviso>}
      {remarcar.executando && <ListraPoste andando rotulo="Remarcando" />}
      <Botao largo carregando={remarcar.executando} onClick={() => void confirmar()}>
        {remarcar.executando ? 'Remarcando…' : 'Remarcar'}
      </Botao>
      <Botao largo variante="secundario" disabled={remarcar.executando} onClick={onVoltar}>
        Deixar como está
      </Botao>
    </div>
  );
}
