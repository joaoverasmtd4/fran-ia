import { useState } from 'react';
import { Aviso, Botao, Folha } from '../../componentes/kit';
import PrecoPromo from '../../componentes/PrecoPromo';
import { pedirPublico, type ComHorario } from '../../lib/dados/publico';
import { useAcao } from '../../lib/dados/util';
import { arquivoIcs, baixar, copiar, quando } from './util';

type Props = { dados: ComHorario; codigo: string; novo: boolean; onMudou: (d: ComHorario) => void; onOutro: () => void };

const TITULOS: Record<string, string> = {
  cancelado: 'Horário cancelado',
  concluido: 'Atendimento concluído',
  faltou: 'Este horário passou sem atendimento',
  em_atendimento: 'Em atendimento',
};

export default function Marcado({ dados, codigo, novo, onMudou, onOutro }: Props) {
  const { agendamento: h, barbearia } = dados;
  const [confirmando, setConfirmando] = useState(false);
  const [copiado, setCopiado] = useState<boolean | null>(null);
  const link = `${window.location.origin}/b/${barbearia.slug}#c=${codigo}`;
  const cancelar = useAcao(async () => {
    onMudou(await pedirPublico<ComHorario>({ acao: 'cancelar', slug: barbearia.slug, codigo }));
    setConfirmando(false);
  });
  const vivo = h.status === 'agendado' || h.status === 'confirmado';

  return (
    <>
      <section aria-live="polite">
        <h1 className="font-placa text-titulo font-semibold">
          {TITULOS[h.status] ?? (novo ? 'Pronto, está marcado' : 'Seu horário')}
        </h1>
        <p className={`mt-2 font-placa text-titulo font-semibold first-letter:uppercase ${h.status === 'cancelado' ? 'line-through' : 'text-azul-poste'}`}>
          {quando(h.inicio, barbearia.fuso)}
        </p>
        <dl className="mt-4 divide-y divide-linha border-y border-linha">
          {[
            ['Serviço', h.servicos.join(' + ')],
            ['Barbeiro', h.barbeiro],
            ...(h.endereco ? [['Endereço', h.endereco]] : []),
          ].map(([r, v]) => (
            <div key={r} className="flex justify-between gap-4 py-2">
              <dt className="text-aco-forte">{r}</dt>
              <dd className="min-w-0 break-words text-right font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-2"><PrecoPromo preco={h.promo ?? null} cheio={h.valor} /></div>
      </section>

      {vivo && (
        <>
          <Botao largo onClick={() => baixar('horario.ics', arquivoIcs(barbearia, h, link), 'text/calendar;charset=utf-8')}>
            Adicionar ao calendário
          </Botao>
          <section>
            <p className="text-corpo">Guarde o link abaixo para ver ou cancelar este horário.</p>
            <p className="mt-2 break-all rounded border border-linha bg-branco p-4 text-apoio">{link}</p>
            <Botao variante="secundario" largo className="mt-2" onClick={async () => setCopiado(await copiar(link))}>
              {copiado ? 'Link copiado' : 'Copiar meu link'}
            </Botao>
            {copiado === false && <p className="mt-1 text-apoio">Não deu para copiar. Segure o link acima e copie.</p>}
          </section>
        </>
      )}
      {h.pode_cancelar && (
        <Botao variante="texto" onClick={() => setConfirmando(true)}>Cancelar este horário</Botao>
      )}
      {!vivo && <Botao largo onClick={onOutro}>Marcar outro horário</Botao>}

      <Folha aberta={confirmando} titulo="Cancelar o horário?" onFechar={() => setConfirmando(false)}>
        <div className="space-y-4">
          <p className="first-letter:uppercase">{quando(h.inicio, barbearia.fuso)}</p>
          {cancelar.erro && <Aviso tipo="erro">{cancelar.erro}</Aviso>}
          <Botao variante="perigo" largo carregando={cancelar.executando} onClick={() => cancelar.executar()}>
            {cancelar.executando ? 'Cancelando…' : 'Sim, cancelar'}
          </Botao>
          <Botao variante="secundario" largo onClick={() => setConfirmando(false)}>Manter o horário</Botao>
        </div>
      </Folha>
    </>
  );
}
