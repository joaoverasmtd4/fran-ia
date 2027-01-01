// A Fran lê as conversas do número: a pessoa vê cada passo, e o jeito de falar só muda com o sim dela.
import { useEffect, useRef, useState } from 'react';
import { Aviso, Botao, Passos, type Passo } from '../../componentes/kit';
import { useAcao, useConsulta } from '../../lib/dados';
import {
  ABERTAS, cancelarLeitura, decidirJeito, esquecerJeito, jeitosValendo, pedirLeitura, ultimasLeituras, type Jeito, type Leitura,
} from '../../lib/dados/aprender';
import { listarConexoes, type Conexao } from '../../lib/dados/whatsapp';
import { Carregando } from '../cliente/comum';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export default function Aprender({ barbeariaId }: { barbeariaId: string }) {
  const tudo = useConsulta(async () => {
    const [conexoes, leituras, jeitos] = await Promise.all([listarConexoes(barbeariaId), ultimasLeituras(barbeariaId), jeitosValendo(barbeariaId)]);
    return { conexoes, leituras, jeitos };
  }, [barbeariaId]);

  const recarregar = useRef(tudo.recarregar);
  recarregar.current = tudo.recarregar;
  // enquanto lê, a contagem anda; parada, ainda confere de vez em quando se um número acabou de conectar
  const andando = tudo.dados?.leituras.some((l) => ABERTAS.includes(l.status)) ?? false;
  useEffect(() => {
    const id = window.setInterval(() => recarregar.current(), andando ? 4000 : 20000);
    return () => window.clearInterval(id);
  }, [andando]);

  const dados = tudo.dados;
  const visiveis = dados?.conexoes.filter((c) => c.status === 'conectada' || dados.leituras.some((l) => l.conexao_id === c.id)) ?? [];

  return (
    <section aria-label="Aprender com as conversas" className="flex flex-col gap-4">
      <h2 className="border-b-2 border-tinta pb-1 font-placa text-titulo font-semibold">Aprender com as conversas</h2>
      {tudo.erro && <Aviso tipo="erro" onTentar={tudo.recarregar}>{tudo.erro}</Aviso>}
      {!dados && !tudo.erro && <Carregando texto="Conferindo as leituras…" />}
      {dados && visiveis.length === 0 && (
        <p className="text-aco-forte">
          Quando o número conectar, a Fran lê as conversas, separa quem pediu horário e não marcou e aprende como vocês falam.
        </p>
      )}
      {dados && visiveis.map((c) => (
        <Numero
          key={c.id}
          conexao={c}
          varios={visiveis.length > 1}
          leitura={dados.leituras.find((l) => l.conexao_id === c.id) ?? null}
          jeitoValendo={c.barbeiro_id ? dados.jeitos.conexoes.includes(c.id) : dados.jeitos.barbearia}
          aoMudar={tudo.recarregar}
        />
      ))}
    </section>
  );
}

function passosDe(l: Leitura): Passo[] {
  const ordem = ['esperando', 'recebendo', 'lendo', 'resumindo', 'pronta'];
  const aqui = ordem.indexOf(l.status);
  const estado = (i: number): Passo['estado'] => (aqui > i ? 'feito' : aqui === i ? 'fazendo' : 'aguardando');
  const passos: Passo[] = [
    { rotulo: l.total && aqui >= 2 ? `Lendo as conversas: ${l.lidas} de ${l.total}` : 'Ler as conversas', estado: estado(2) },
    { rotulo: 'Aprender o jeito de falar', estado: estado(3) },
  ];
  if (l.origem !== 'historico') return passos;
  return [
    {
      rotulo: l.mensagens ? `Receber do WhatsApp: ${plural(l.mensagens, 'mensagem', 'mensagens')}` : 'Receber as conversas do WhatsApp',
      estado: aqui >= 2 ? 'feito' : 'fazendo',
    },
    ...passos,
  ];
}

function Numero({ conexao, varios, leitura: l, jeitoValendo, aoMudar }: {
  conexao: Conexao;
  varios: boolean;
  leitura: Leitura | null;
  jeitoValendo: boolean;
  aoMudar: () => void;
}) {
  const [aviso, setAviso] = useState<string | null>(null);
  const fazer = useAcao(async (acao: () => Promise<unknown>, dito: string | null) => {
    setAviso(null);
    await acao();
    setAviso(dito);
    aoMudar();
  });
  const aberta = l && ABERTAS.includes(l.status);
  const pendente = l?.status === 'pronta' && l.rascunho && !l.decisao;

  return (
    <article className="flex flex-col gap-4 border-b border-linha pb-4">
      {varios && <h3 className="font-semibold">{conexao.barbeiro_id ? 'Número do barbeiro' : 'Número da barbearia'}{conexao.numero ? `, final ${conexao.numero.slice(-4)}` : ''}</h3>}

      {aberta && (
        <>
          <Passos passos={passosDe(l)} rotulo="Andamento da leitura" />
          {(l.status === 'esperando' || l.status === 'recebendo') && (
            <p className="text-apoio text-aco-forte">O WhatsApp manda as conversas aos poucos depois de conectar. Pode sair desta tela.</p>
          )}
          {l.lidas > 0 && <Contagem l={l} />}
          <Botao variante="texto" carregando={fazer.executando} onClick={() => fazer.executar(() => cancelarLeitura(l.id), 'Leitura parada. O que tinha chegado foi apagado.')}>
            Parar e apagar
          </Botao>
        </>
      )}

      {l?.status === 'pronta' && (
        <>
          <p className="font-semibold text-verde-caixa">A Fran leu {plural(l.lidas, 'conversa', 'conversas')}.</p>
          <Contagem l={l} />
          {l.oportunidades > 0 && <Botao para="/mais/oportunidades">Ver clientes para recuperar</Botao>}
        </>
      )}
      {l?.status === 'vazia' && (
        <Aviso>O WhatsApp não mandou conversas antigas deste número. A Fran aprende com as que chegarem daqui para frente.</Aviso>
      )}
      {l?.status === 'erro' && <Aviso tipo="erro">A leitura parou no meio e o texto foi apagado. Tente de novo.</Aviso>}

      {pendente && l.rascunho && (
        <div className="flex flex-col gap-4 border-l-4 border-azul-poste pl-4">
          <h3 className="font-placa text-titulo font-semibold">Como vocês falam</h3>
          <Retrato j={l.rascunho} />
          <p className="font-semibold">A Fran pode falar assim{conexao.barbeiro_id ? ' neste número' : ''}?</p>
          <div className="grid grid-cols-2 gap-2">
            <Botao carregando={fazer.executando} onClick={() => fazer.executar(() => decidirJeito(l.id, true), 'Pronto. A Fran já fala assim.')}>Sim, atualizar</Botao>
            <Botao variante="secundario" disabled={fazer.executando} onClick={() => fazer.executar(() => decidirJeito(l.id, false), 'Ficou como estava.')}>
              Manter como está
            </Botao>
          </div>
        </div>
      )}

      {fazer.erro && <Aviso tipo="erro">{fazer.erro}</Aviso>}
      {aviso && !fazer.erro && <Aviso tipo="sucesso">{aviso}</Aviso>}

      {!aberta && !pendente && jeitoValendo && (
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <p>A Fran está usando o jeito aprendido.</p>
          <Botao variante="texto" disabled={fazer.executando} onClick={() => fazer.executar(() => esquecerJeito(conexao.id), 'A Fran voltou ao tom de voz escolhido abaixo.')}>
            Voltar ao tom padrão
          </Botao>
        </div>
      )}
      {!aberta && !pendente && conexao.status === 'conectada' && (
        <Botao variante="secundario" carregando={fazer.executando} onClick={() => fazer.executar(() => pedirLeitura(conexao.id), null)}>
          {l ? 'Ler as conversas de novo' : 'Ler as conversas guardadas'}
        </Botao>
      )}
    </article>
  );
}

function Contagem({ l }: { l: Leitura }) {
  const itens: [string, number][] = [
    ['Clientes para recuperar', l.oportunidades],
    ['Clientes novos no cadastro', l.clientes_novos],
    ['Pessoais, fora da leitura', l.pessoais],
  ];
  return (
    <dl className="divide-y divide-linha border-y border-linha">
      {itens.map(([nome, n]) => (
        <div key={nome} className="flex justify-between gap-4 py-2">
          <dt>{nome}</dt>
          <dd className="font-placa font-semibold">{n}</dd>
        </div>
      ))}
      {l.sem_numero > 0 && (
        <div className="py-2 text-apoio text-aco-forte">
          {plural(l.sem_numero, 'conversa ficou de fora porque o WhatsApp escondeu', 'conversas ficaram de fora porque o WhatsApp escondeu')} o número.
        </div>
      )}
    </dl>
  );
}

function Retrato({ j }: { j: Jeito }) {
  const linhas: [string, string | undefined][] = [
    ['Começa com', j.saudacao], ['Termina com', j.despedida], ['Mensagens', j.tamanho], ['Emojis', j.emojis], ['Expressões', j.expressoes?.join(', ')],
  ];
  return (
    <div className="flex flex-col gap-4">
      {j.resumo && <p>{j.resumo}</p>}
      <dl className="divide-y divide-linha border-y border-linha">
        {linhas.filter(([, v]) => v).map(([nome, v]) => (
          <div key={nome} className="py-2">
            <dt className="text-apoio text-aco-forte">{nome}</dt>
            <dd className="break-words">{v}</dd>
          </div>
        ))}
      </dl>
      {!!j.exemplos?.length && (
        <div>
          <p className="text-apoio font-semibold text-aco-forte">Como ela responderia</p>
          <ul className="mt-1 flex flex-col gap-2">
            {j.exemplos.map((e) => <li key={e} className="rounded border border-linha bg-branco p-4">{e}</li>)}
          </ul>
        </div>
      )}
      {!!j.respostas?.length && (
        <div>
          <p className="text-apoio font-semibold text-aco-forte">Perguntas que ela já sabe responder</p>
          <dl className="divide-y divide-linha border-y border-linha">
            {j.respostas.map((r) => (
              <div key={r.pergunta} className="py-2">
                <dt className="font-semibold">{r.pergunta}</dt>
                <dd>{r.resposta}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <p className="text-apoio text-aco-forte">Preço, horário e promoção continuam vindo do app. Depois de atualizar, teste em Converse com a Fran, nesta tela.</p>
    </div>
  );
}
