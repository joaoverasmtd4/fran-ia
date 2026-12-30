import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Aviso, Botao, Linha, Vazio } from '../componentes/kit';
import { formatarHora, ymdDoInstante, hojeNoFuso, useConsulta } from '../lib/dados';
import { listarConversas, type Conversa } from '../lib/dados/whatsapp';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';
import Fio from './whatsapp/Fio';

const FILTROS = [
  { id: 'todas', rotulo: 'Todas' },
  { id: 'voce', rotulo: 'Aguardando você' },
  { id: 'fran', rotulo: 'Fran atendendo' },
] as const;

const comFran = (c: Conversa) =>
  !c.aguardando && !c.pausada_ate && !c.contato_pessoal && c.classificacao !== 'pessoal' && c.modo_ia !== 'desligada';

export default function Conversas() {
  const { barbeariaId, fuso, papel } = useUnidadeAtual();
  if (!barbeariaId || !papel) return <Carregando texto="Abrindo as conversas…" />;
  return <Lista key={barbeariaId} barbeariaId={barbeariaId} fuso={fuso} />;
}

function Lista({ barbeariaId, fuso }: { barbeariaId: string; fuso: string }) {
  const conversas = useConsulta(() => listarConversas(barbeariaId), [barbeariaId]);
  const [busca, setBusca] = useSearchParams();
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('todas');
  const aberta = busca.get('c');
  const recarregar = useRef(conversas.recarregar);
  recarregar.current = conversas.recarregar;

  useEffect(() => {
    const id = window.setInterval(() => recarregar.current(), 8000);
    return () => window.clearInterval(id);
  }, []);

  const lista = conversas.dados ?? [];
  const conversa = lista.find((c) => c.id === aberta);
  const quando = (iso: string) =>
    ymdDoInstante(iso, fuso) === hojeNoFuso(fuso)
      ? formatarHora(iso, fuso)
      : new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit' }).format(new Date(iso));

  if (aberta && conversas.dados) {
    return (
      <div className="flex flex-col gap-4">
        <Botao variante="texto" className="self-start" onClick={() => setBusca({})}>Voltar para as conversas</Botao>
        {conversa ? (
          <Fio key={conversa.id} conversa={conversa} fuso={fuso} aoMudar={conversas.recarregar} />
        ) : (
          <Aviso>Essa conversa não está mais na sua lista.</Aviso>
        )}
      </div>
    );
  }

  const visiveis = lista.filter((c) => (filtro === 'voce' ? c.aguardando : filtro === 'fran' ? comFran(c) : true));
  const previa = (c: Conversa) => {
    const quem = c.ultima_autor === 'ia' ? 'Fran: ' : c.ultima_autor === 'humano' ? 'Equipe: ' : '';
    const texto = c.ultima_texto ?? (c.contato_pessoal || c.classificacao === 'pessoal' ? 'Mensagem pessoal' : c.ultima_autor ? 'Mídia' : 'Sem mensagens');
    return quem + (texto.length > 60 ? `${texto.slice(0, 60)}…` : texto);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Filtro">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filtro === f.id}
            onClick={() => setFiltro(f.id)}
            className={`min-h-12 shrink-0 rounded-full border px-4 text-apoio font-semibold ${filtro === f.id ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'}`}
          >
            {f.rotulo}
            {f.id === 'voce' && lista.some((c) => c.aguardando) ? ` (${lista.filter((c) => c.aguardando).length})` : ''}
          </button>
        ))}
      </div>
      {conversas.erro && <Aviso tipo="erro" onTentar={conversas.recarregar}>{conversas.erro}</Aviso>}
      {!conversas.dados ? (
        !conversas.erro && <Carregando texto="Abrindo as conversas…" />
      ) : lista.length === 0 ? (
        <Vazio
          titulo="Nenhuma conversa ainda"
          texto="Elas aparecem quando um cliente escrever para o número conectado."
          acao={<Botao para="/mais/whatsapp">Ver o WhatsApp</Botao>}
        />
      ) : visiveis.length === 0 ? (
        <p className="text-aco-forte">Nada neste filtro.</p>
      ) : (
        <ul className="divide-y divide-linha border-y border-linha">
          {visiveis.map((c) => (
            <li key={c.id}>
              <Linha
                titulo={c.nome}
                apoio={
                  <>
                    {c.aguardando && <strong className="block text-azul-poste">Aguardando você</strong>}
                    {previa(c)}
                  </>
                }
                valor={<span className="text-apoio text-aco-forte">{quando(c.ultima_em)}</span>}
                onClick={() => setBusca({ c: c.id })}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
