import { useState } from 'react';
import { Aviso, Botao, Folha, Linha, ListraPoste, Vazio } from '../componentes/kit';
import { useBarbearia } from '../lib/barbearia';
import { carregarPromocoes, type Modelo, type Situacao } from '../lib/dados/promocoes';
import { useConsulta } from '../lib/dados/util';
import Conversa from './promocoes/Conversa';
import Detalhe from './promocoes/Detalhe';
import Formulario from './promocoes/Formulario';
import { frase, type Regra } from './promocoes/regra';

const ABAS: [Situacao, string][] = [['ativa', 'Ativas'], ['pausada', 'Pausadas'], ['rascunho', 'Rascunhos'], ['encerrada', 'Encerradas']];
const VAZIO: Record<Situacao, string> = {
  ativa: 'Nenhuma promoção ativa', pausada: 'Nenhuma promoção pausada', rascunho: 'Nenhum rascunho', encerrada: 'Nenhuma promoção encerrada',
};

type Aberta = null | { tipo: 'fran' } | { tipo: 'modelos' } | { tipo: 'form'; id?: string; nome: string; regra: Regra; pede?: string[] } | { tipo: 'detalhe'; id: string };

export default function Promocoes() {
  const { atual, ehGestor, carregando } = useBarbearia();
  const barbeariaId = atual?.barbearia_id ?? null;
  if (carregando) return <ListraPoste andando rotulo="Carregando" />;
  if (!ehGestor || !barbeariaId) return <Vazio titulo="Só dono e gerente" texto="Seu acesso não mexe em promoções. Peça a quem cuida da barbearia." />;
  return <Tela key={barbeariaId} barbeariaId={barbeariaId} />;
}

function Tela({ barbeariaId }: { barbeariaId: string }) {
  const consulta = useConsulta(() => carregarPromocoes(barbeariaId), [barbeariaId]);
  const [aba, setAba] = useState<Situacao>('ativa');
  const [aberta, setAberta] = useState<Aberta>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const d = consulta.dados;

  function pronto(texto: string) {
    setMensagem(texto);
    setAba(texto.includes('rascunho') ? 'rascunho' : texto.includes('pausada') ? 'pausada' : texto.includes('encerrada') ? 'encerrada' : 'ativa');
    setAberta(null);
    consulta.recarregar();
  }
  const nova = () => { setMensagem(null); setAberta({ tipo: 'modelos' }); };
  const comFran = () => { setMensagem(null); setAberta({ tipo: 'fran' }); };

  if (!d) {
    return consulta.erro ? <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso> : (
      <div><p role="status" className="text-apoio text-aco-forte">Carregando as promoções…</p><ListraPoste andando rotulo="Carregando" /></div>
    );
  }
  const daAba = d.promocoes.filter((p) => p.status === aba);
  const escolhida = aberta?.tipo === 'detalhe' ? d.promocoes.find((p) => p.id === aberta.id) : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Botao className="sm:flex-1" onClick={comFran}>Criar com a Fran</Botao>
        <Botao variante="secundario" className="sm:flex-1" onClick={nova}>Escolher modelo</Botao>
      </div>
      {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
      {consulta.erro && <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso>}
      {consulta.carregando && <ListraPoste andando rotulo="Atualizando" />}
      <div role="group" aria-label="Situação" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ABAS.map(([s, t]) => (
          <button key={s} type="button" aria-pressed={aba === s} onClick={() => setAba(s)}
            className={`min-h-12 rounded border font-semibold ${aba === s ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'}`}>
            {t} ({d.promocoes.filter((p) => p.status === s).length})
          </button>
        ))}
      </div>
      {daAba.length === 0 ? (
        <Vazio titulo={VAZIO[aba]} texto={aba === 'ativa' ? 'Conte para a Fran ou escolha um modelo, veja a simulação e ative.' : undefined} />
      ) : (
        <ul className="divide-y divide-linha border-y border-linha">
          {daAba.map((p) => {
            const r = d.resumo.find((x) => x.promocao_id === p.id);
            return (
              <li key={p.id}>
                <Linha titulo={p.nome}
                  apoio={<>{frase(p.regra, d.nomes)}{r && p.status !== 'rascunho' && <span className="mt-1 block font-semibold text-tinta">{r.participantes} {r.participantes === 1 ? 'participante' : 'participantes'}, {r.premios_dados} {r.premios_dados === 1 ? 'prêmio dado' : 'prêmios dados'}</span>}</>}
                  onClick={() => { setMensagem(null); setAberta({ tipo: 'detalhe', id: p.id }); }} />
              </li>
            );
          })}
        </ul>
      )}

      <Folha aberta={aberta !== null} onFechar={() => setAberta(null)}
        titulo={aberta?.tipo === 'fran' ? 'Criar com a Fran' : aberta?.tipo === 'modelos' ? 'Modelos prontos' : aberta?.tipo === 'form' ? 'Ajustar promoção' : escolhida?.nome ?? 'Promoção'}>
        {aberta?.tipo === 'fran' && (
          <Conversa barbeariaId={barbeariaId} nomes={d.nomes} onUsar={(nome, regra) => setAberta({ tipo: 'form', nome, regra })} />
        )}
        {aberta?.tipo === 'modelos' && (
          <Modelos modelos={d.modelos} usados={new Set(d.promocoes.filter((p) => p.status === 'ativa').map((p) => p.nome))}
            onEscolher={(m) => setAberta({ tipo: 'form', nome: m.nome, regra: m.regra, pede: m.pede })} />
        )}
        {aberta?.tipo === 'form' && <Formulario barbeariaId={barbeariaId} nomes={d.nomes} inicial={aberta} onPronto={pronto} />}
        {escolhida && (
          <Detalhe promocao={escolhida} resumo={d.resumo.find((x) => x.promocao_id === escolhida.id)} nomes={d.nomes} onMudou={pronto}
            onEditar={() => setAberta({ tipo: 'form', id: escolhida.id, nome: escolhida.nome, regra: escolhida.regra })} />
        )}
      </Folha>
    </div>
  );
}

const ORDEM_MODELOS = ['Encher a agenda', 'Trazer gente nova', 'Trazer de volta', 'Vender mais', 'Fidelidade', 'Cashback', 'Clube e vales', 'Produtos', 'Pagamento', 'Datas', 'Grupos'];
// Modelos por objetivo: o dono pensa no que quer resolver, não no tipo de regra.
function Modelos({ modelos, usados, onEscolher }: { modelos: Modelo[]; usados: Set<string>; onEscolher: (m: Modelo) => void }) {
  const ordem = (g: string) => (ORDEM_MODELOS.indexOf(g) + 1) || 99;
  const grupos = [...new Set(modelos.map((m) => m.categoria))].sort((a, b) => ordem(a) - ordem(b));
  const [grupo, setGrupo] = useState<string | null>(null);
  if (grupo === null) {
    return (
      <div>
        <p className="mb-2 text-aco-forte">{modelos.length} modelos prontos. O que você quer?</p>
        <ul className="divide-y divide-linha border-y border-linha">
          {grupos.map((g) => {
            const dele = modelos.filter((m) => m.categoria === g);
            return (
              <li key={g}>
                <Linha titulo={g} apoio={dele.slice(0, 3).map((m) => m.nome).join(', ')} valor={<span className="font-placa text-corpo font-semibold">{dele.length}</span>}
                  onClick={() => setGrupo(g)} />
              </li>
            );
          })}
        </ul>
      </div>
    );
  }
  return (
    <div>
      <Botao variante="texto" onClick={() => setGrupo(null)}>Ver todos os objetivos</Botao>
      <h3 className="mt-2 font-placa text-titulo font-semibold">{grupo}</h3>
      <ul className="divide-y divide-linha border-y border-linha">
        {modelos.filter((m) => m.categoria === grupo).map((m) => (
          <li key={m.id}>
            {m.destino ? (
              <Linha titulo={m.nome} apoio={`${m.descricao}. Abre o clube.`} para={m.destino} />
            ) : m.disponivel ? (
              <Linha titulo={m.nome} apoio={m.descricao} valor={usados.has(m.nome) ? <span className="text-apoio text-verde-caixa">Ativa</span> : undefined} onClick={() => onEscolher(m)} />
            ) : (
              <Linha titulo={m.nome} apoio={`Indisponível: ${m.motivo_indisponivel}`} />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
