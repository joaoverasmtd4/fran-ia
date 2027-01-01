// Clientes para recuperar: quem chamou no WhatsApp e ficou sem marcar. A mensagem só sai quando a pessoa manda.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, Botao, Dinheiro, Vazio, mascararTelefone } from '../componentes/kit';
import { CLASSE_ROTULO, classeControle } from '../componentes/kit/campoBase';
import { useAcao, useConsulta } from '../lib/dados';
import { ABERTAS, dispensarOportunidade, listarOportunidades, mandarOportunidade, ultimasLeituras, type Oportunidade } from '../lib/dados/aprender';
import { temNumeroConectado } from '../lib/dados/tapaFuro';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';

const TIPOS: Record<string, string> = {
  sem_resposta: 'Ficou sem resposta',
  nao_fechou: 'Perguntou e não marcou',
  prometeu: 'Disse que voltava',
  sumiu: 'Cliente que sumiu',
};
const ORDEM = ['sem_resposta', 'nao_fechou', 'prometeu', 'sumiu'];
const ESTADOS: Record<string, string> = { enviada: 'Mandada', respondeu: 'Respondeu', recuperada: 'Marcou' };

function haQuanto(iso: string) {
  const dias = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  return dias < 1 ? 'parou hoje' : dias === 1 ? 'parou ontem' : `parou há ${dias} dias`;
}

export default function Oportunidades() {
  const { barbeariaId, papel, ehGestor } = useUnidadeAtual();
  if (!barbeariaId || !papel) return <Carregando texto="Procurando os clientes…" />;
  return <Painel key={barbeariaId} barbeariaId={barbeariaId} ehGestor={ehGestor} />;
}

function Painel({ barbeariaId, ehGestor }: { barbeariaId: string; ehGestor: boolean }) {
  const lista = useConsulta(() => listarOportunidades(barbeariaId), [barbeariaId]);
  const conectado = useConsulta(() => temNumeroConectado(barbeariaId), [barbeariaId]);
  const leituras = useConsulta(() => (ehGestor ? ultimasLeituras(barbeariaId) : Promise.resolve([])), [barbeariaId, ehGestor]);
  const [tipo, setTipo] = useState('');
  const lendo = leituras.dados?.find((l) => ABERTAS.includes(l.status));

  const recarregar = useRef(() => {});
  recarregar.current = () => { lista.recarregar(); leituras.recarregar(); };
  useEffect(() => {
    const id = window.setInterval(() => recarregar.current(), 10000);
    return () => window.clearInterval(id);
  }, []);

  const novas = lista.dados?.novas ?? [];
  const mandadas = lista.dados?.mandadas ?? [];
  const tipos = ORDEM.filter((t) => novas.some((o) => o.tipo === t));
  const filtro = tipos.includes(tipo) ? tipo : '';
  const visiveis = [...novas].sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo)).filter((o) => !filtro || o.tipo === filtro);
  const marcou = mandadas.filter((o) => o.status === 'recuperada').length;

  return (
    <div className="flex flex-col gap-8">
      {lendo && (
        <div role="status">
          <p className="font-semibold">
            {lendo.status === 'lendo' ? `A Fran está lendo: ${lendo.lidas} de ${lendo.total} conversas` : 'A Fran está recebendo as conversas do WhatsApp'}
          </p>
          <div className="listra-poste listra-andando mt-1" aria-hidden="true" />
        </div>
      )}
      {lista.erro && <Aviso tipo="erro" onTentar={lista.recarregar}>{lista.erro}</Aviso>}
      {!lista.dados && !lista.erro && <Carregando texto="Procurando os clientes…" />}

      {lista.dados && novas.length === 0 && (
        <Vazio
          titulo={conectado.dados === false ? 'Conecte o WhatsApp para começar' : 'Ninguém ficou para trás'}
          texto={
            conectado.dados === false
              ? 'A Fran lê as conversas e mostra aqui quem pediu horário ou preço e não marcou.'
              : 'Todo dia a Fran confere as conversas. Quem pedir horário e não marcar aparece aqui.'
          }
          acao={conectado.dados === false && ehGestor ? <Botao para="/mais/whatsapp">Conectar o WhatsApp</Botao> : undefined}
        />
      )}

      {novas.length > 0 && (
        <section aria-label="Para chamar" className="flex flex-col gap-4">
          <h2 className="border-b-2 border-tinta pb-1 font-placa text-titulo font-semibold">
            {novas.length === 1 ? '1 cliente para chamar' : `${novas.length} clientes para chamar`}
          </h2>
          {conectado.dados === false && <Aviso>O número está desconectado. Conecte o WhatsApp para mandar.</Aviso>}
          {tipos.length > 1 && (
            <div role="group" aria-label="Motivo" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {['', ...tipos].map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={filtro === t}
                  onClick={() => setTipo(t)}
                  className={`min-h-12 shrink-0 rounded border px-4 font-semibold ${filtro === t ? 'border-tinta bg-tinta text-porcelana' : 'border-aco text-tinta'}`}
                >
                  {t ? `${TIPOS[t]} (${novas.filter((o) => o.tipo === t).length})` : `Todos (${novas.length})`}
                </button>
              ))}
            </div>
          )}
          {visiveis.map((o) => <Cartao key={o.id} o={o} podeMandar={conectado.dados !== false} aoMudar={lista.recarregar} />)}
        </section>
      )}

      {mandadas.length > 0 && (
        <section aria-label="Já chamados" className="flex flex-col gap-2">
          <h2 className="border-b-2 border-tinta pb-1 font-placa text-titulo font-semibold">Já chamados</h2>
          <p className="font-semibold">{marcou} de {mandadas.length} marcaram horário.</p>
          <ul className="divide-y divide-linha border-y border-linha">
            {mandadas.map((o) => (
              <li key={o.id} className="flex min-h-14 items-center justify-between gap-4 py-2">
                <span className="min-w-0">
                  <Nome o={o} />
                  <span className="block text-apoio text-aco-forte">{TIPOS[o.tipo]}</span>
                </span>
                <span className={`shrink-0 text-apoio font-semibold ${o.status === 'recuperada' ? 'text-verde-caixa' : o.status === 'respondeu' ? 'text-azul-poste' : 'text-aco-forte'}`}>
                  {ESTADOS[o.status]}
                </span>
              </li>
            ))}
          </ul>
          {ehGestor && <Link to="/mais/tapa-furo" className="font-semibold text-azul-poste underline underline-offset-4">Ver o dinheiro recuperado</Link>}
        </section>
      )}
    </div>
  );
}

function Nome({ o }: { o: Oportunidade }) {
  const nome = o.nome ?? mascararTelefone(o.telefone);
  return o.cliente_id ? <Link to={`/clientes/${o.cliente_id}`} className="break-words font-semibold underline-offset-4 hover:underline">{nome}</Link> : <span className="break-words font-semibold">{nome}</span>;
}

function Cartao({ o, podeMandar, aoMudar }: { o: Oportunidade; podeMandar: boolean; aoMudar: () => void }) {
  const [texto, setTexto] = useState(o.mensagem);
  const mandar = useAcao(async () => { await mandarOportunidade(o.id, texto); aoMudar(); });
  const dispensar = useAcao(async () => { await dispensarOportunidade(o.id); aoMudar(); });
  return (
    <article className="flex flex-col gap-2 border-b border-linha pb-4">
      <div className="flex items-baseline justify-between gap-4">
        <Nome o={o} />
        <span className="shrink-0 text-apoio text-aco-forte">{haQuanto(o.conversa_em)}</span>
      </div>
      <p className="text-apoio font-semibold text-azul-poste">
        {TIPOS[o.tipo]}{o.servicos && <>, {o.servicos.nome} <Dinheiro valor={Number(o.servicos.preco)} tamanho="p" /></>}
      </p>
      <p>{o.motivo}</p>
      <label>
        <span className={CLASSE_ROTULO}>Mensagem</span>
        <textarea rows={3} maxLength={1000} value={texto} onChange={(e) => setTexto(e.target.value)} className={`mt-1 block py-2 ${classeControle(false)}`} />
      </label>
      {(mandar.erro || dispensar.erro) && <Aviso tipo="erro">{mandar.erro ?? dispensar.erro}</Aviso>}
      <div className="grid grid-cols-2 gap-2">
        <Botao carregando={mandar.executando} disabled={!podeMandar || !texto.trim() || dispensar.executando} onClick={() => mandar.executar()}>Mandar</Botao>
        <Botao variante="secundario" carregando={dispensar.executando} disabled={mandar.executando} onClick={() => dispensar.executar()}>Dispensar</Botao>
      </div>
    </article>
  );
}
