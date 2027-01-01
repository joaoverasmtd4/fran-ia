import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo, Folha, Passos, Selecao, mascararTelefone, type Passo } from '../../componentes/kit';
import { useAcao, useBarbeiros, useConsulta } from '../../lib/dados';
import {
  alterarConexao, funcaoConexao, listarConexoes, SemServidor, type Conexao, type RespostaConexao,
} from '../../lib/dados/whatsapp';
import { Carregando } from '../cliente/comum';

const VALIDADE_QR = 30; // segundos até pedir outro
const MAXIMO_QR = 6;

const STATUS: Record<string, string> = { conectada: 'Conectado', conectando: 'Esperando o QR code', desconectada: 'Desconectado' };
const MODOS = [
  { valor: 'so_barbearia', rotulo: 'Só assunto de barbearia' },
  { valor: 'tudo', rotulo: 'Responde tudo' },
  { valor: 'desligada', rotulo: 'Desligada' },
];
const EXPLICA_MODO: Record<string, string> = {
  so_barbearia: 'Conversa pessoal fica sem resposta. Bom para o número que também é o seu.',
  tudo: 'Responde qualquer assunto, menos contatos marcados como pessoais.',
  desligada: 'A Fran não responde ninguém neste número.',
};

export default function Conexoes({ barbeariaId }: { barbeariaId: string }) {
  const conexoes = useConsulta(() => listarConexoes(barbeariaId), [barbeariaId]);
  const barbeiros = useBarbeiros(barbeariaId, false);
  const [semServidor, setSemServidor] = useState(false);
  const [de, setDe] = useState('');
  const [qr, setQr] = useState<{ conexao: string; imagem: string | null; sobra: number; feitos: number } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [desconectando, setDesconectando] = useState<Conexao | null>(null);
  const [lerAntigas, setLerAntigas] = useState(true);
  const ocupado = useRef(false);

  const lista = conexoes.dados ?? [];
  const jaConectou = lista.some((c) => c.conectada_em || c.status === 'conectada');

  async function chamarFuncao(corpo: Record<string, string | boolean | null>): Promise<RespostaConexao> {
    try {
      const r = await funcaoConexao({ barbearia_id: barbeariaId, ...corpo }, jaConectou);
      setSemServidor(false);
      return r;
    } catch (e) {
      if (e instanceof SemServidor) setSemServidor(true);
      throw e;
    }
  }

  function receber(r: RespostaConexao, feitos: number) {
    if (r.status === 'conectada') {
      setQr(null);
      setAviso('WhatsApp conectado.');
    } else {
      const imagem = r.qr_base64 ? (r.qr_base64.startsWith('data:') ? r.qr_base64 : `data:image/png;base64,${r.qr_base64}`) : null;
      setQr({ conexao: r.conexao_id, imagem, sobra: VALIDADE_QR, feitos });
    }
    conexoes.recarregar();
  }

  const pedirQr = useAcao(async (corpo: Record<string, string | boolean | null>) => {
    setAviso(null);
    try {
      receber(await chamarFuncao(corpo), 1);
    } finally {
      conexoes.recarregar();
    }
  });

  const desconectar = useAcao(async (c: Conexao) => {
    await chamarFuncao({ acao: 'desconectar', conexao_id: c.id });
    setDesconectando(null);
    setQr(null);
    setAviso('WhatsApp desconectado.');
    conexoes.recarregar();
  });

  // estado ao vivo na abertura: o que está gravado pode ter mudado no aparelho
  const conferiu = useRef(false);
  useEffect(() => {
    if (conferiu.current || !conexoes.dados) return;
    conferiu.current = true;
    void Promise.allSettled(conexoes.dados.map((c) => chamarFuncao({ acao: 'estado', conexao_id: c.id }))).then(conexoes.recarregar);
  });

  // contagem do QR: confere o estado a cada 4 s e renova ao zerar
  const tique = useRef<() => void>(() => {});
  tique.current = () => {
    if (!qr || qr.sobra < 0) return;
    const sobra = qr.sobra - 1;
    setQr({ ...qr, sobra });
    const renovar = sobra <= 0 && qr.feitos < MAXIMO_QR;
    if (ocupado.current || (!renovar && sobra % 4 !== 0)) return;
    ocupado.current = true;
    const conexao = qr.conexao;
    chamarFuncao({ acao: renovar ? 'qrcode' : 'estado', conexao_id: conexao })
      .then(
        (r) => {
          if (r.status === 'conectada' || renovar) receber(r, qr.feitos + 1);
        },
        () => setQr(null),
      )
      .finally(() => {
        ocupado.current = false;
      });
  };
  const contando = qr !== null && qr.sobra >= 0;
  useEffect(() => {
    if (!contando) return;
    const id = window.setInterval(() => tique.current(), 1000);
    return () => window.clearInterval(id);
  }, [contando]);

  const nomeDe = (id: string | null) =>
    id ? `Número de ${barbeiros.dados?.find((b) => b.id === id)?.nome ?? 'um barbeiro'}` : 'Número da barbearia';
  const semNumero = [{ valor: '', rotulo: 'Da barbearia' }, ...(barbeiros.dados ?? []).map((b) => ({ valor: b.id, rotulo: `De ${b.nome}` }))]
    .filter((o) => !lista.some((c) => (c.barbeiro_id ?? '') === o.valor));
  const escolhido = semNumero.some((o) => o.valor === de) ? de : (semNumero[0]?.valor ?? '');

  const permissao = (
    <div>
      <Caixinha rotulo="Ler as conversas antigas" checked={lerAntigas} onChange={(e) => setLerAntigas(e.target.checked)} />
      <p className="text-apoio text-aco-forte">
        A Fran procura quem pediu horário e ficou sem marcar e aprende o seu jeito de falar. Ela apaga o texto depois de ler, e conversa
        pessoal não entra.
      </p>
    </div>
  );

  const passos: Passo[] = [
    { rotulo: 'Criar a conexão', estado: qr ? 'feito' : pedirQr.executando ? 'fazendo' : 'aguardando' },
    { rotulo: 'Gerar o QR code', estado: qr?.imagem ? 'feito' : pedirQr.executando ? 'fazendo' : 'aguardando' },
    { rotulo: 'Ler com o celular', estado: qr ? 'fazendo' : 'aguardando' },
  ];

  return (
    <section aria-label="Número do WhatsApp" className="flex flex-col gap-4">
      <h2 className="border-b-2 border-tinta pb-1 font-placa text-titulo font-semibold">Número</h2>

      {semServidor && (
        <Aviso>
          <strong>O servidor do WhatsApp ainda não foi ligado.</strong> Não é erro seu nem da sua conta: assim que ele estiver no ar, é
          só voltar aqui e conectar. A atendente já pode ser ajustada abaixo.
        </Aviso>
      )}
      {aviso && <Aviso tipo="sucesso">{aviso}</Aviso>}
      {pedirQr.erro && !semServidor && <Aviso tipo="erro">{pedirQr.erro}</Aviso>}
      {conexoes.erro && <Aviso tipo="erro" onTentar={conexoes.recarregar}>{conexoes.erro}</Aviso>}
      {!conexoes.dados && !conexoes.erro && <Carregando texto="Lendo as conexões…" />}
      {conexoes.dados && lista.length === 0 && <p className="text-aco-forte">Nenhum número conectado ainda.</p>}

      {lista.map((c) => (
        <article key={c.id} className="flex flex-col gap-4 border-b border-linha pb-4">
          <div>
            <h3 className="font-semibold">{nomeDe(c.barbeiro_id)}</h3>
            <p className={c.status === 'conectada' ? 'font-semibold text-verde-caixa' : 'text-aco-forte'}>
              {STATUS[c.status] ?? c.status}
              {c.numero ? `: ${mascararTelefone(c.numero)}` : ''}
            </p>
          </div>
          {c.status !== 'conectada' && qr?.conexao !== c.id && permissao}
          {c.status === 'conectada' ? (
            <Botao variante="secundario" onClick={() => { desconectar.limparErro(); setDesconectando(c); }}>
              Desconectar
            </Botao>
          ) : (
            qr?.conexao !== c.id && (
              <Botao carregando={pedirQr.executando} onClick={() => pedirQr.executar({ acao: 'qrcode', conexao_id: c.id, ler_antigas: lerAntigas })}>
                Mostrar QR code
              </Botao>
            )
          )}
          {qr?.conexao === c.id && (
            <div className="flex flex-col items-center gap-4">
              {qr.imagem && qr.sobra > 0 ? (
                <img src={qr.imagem} alt="QR code para conectar o WhatsApp" className="aspect-square w-full max-w-[280px] border border-linha bg-white p-4" />
              ) : null}
              <p role="status" className="text-aco-forte">
                {qr.sobra > 0
                  ? qr.imagem ? `Este código vale mais ${qr.sobra} s` : `Preparando o código, tentando em ${qr.sobra} s`
                  : qr.feitos < MAXIMO_QR ? 'Gerando um código novo…' : 'O código venceu.'}
              </p>
              {qr.sobra <= 0 && qr.feitos >= MAXIMO_QR && (
                <Botao carregando={pedirQr.executando} onClick={() => pedirQr.executar({ acao: 'qrcode', conexao_id: c.id, ler_antigas: lerAntigas })}>
                  Gerar novo QR code
                </Botao>
              )}
              <ol className="w-full list-decimal pl-6">
                <li>Abra o WhatsApp no celular deste número.</li>
                <li>Toque em Aparelhos conectados e em Conectar um aparelho.</li>
                <li>Aponte a câmera para o código acima.</li>
              </ol>
              <Botao variante="texto" onClick={() => setQr(null)}>Cancelar</Botao>
            </div>
          )}
          <Ajustes conexao={c} aoGravar={conexoes.recarregar} />
        </article>
      ))}

      {(pedirQr.executando || qr) && <Passos passos={passos} rotulo="Andamento da conexão" />}

      {conexoes.dados && semNumero.length > 0 && !qr && (
        <div className="flex flex-col gap-4">
          {semNumero.length > 1 && (
            <Selecao rotulo="De quem é o número" opcoes={semNumero} value={escolhido} onChange={(e) => setDe(e.target.value)} />
          )}
          {!lista.some((c) => c.status !== 'conectada') && permissao}
          <Botao
            largo
            variante={lista.length ? 'secundario' : 'principal'}
            carregando={pedirQr.executando}
            onClick={() => pedirQr.executar({ acao: 'criar', barbeiro_id: escolhido || null, ler_antigas: lerAntigas })}
          >
            {pedirQr.executando ? 'Falando com o WhatsApp…' : lista.length ? 'Conectar outro número' : 'Conectar número'}
          </Botao>
          {lista.length === 0 && (
            <p className="text-apoio text-aco-forte">O modo da IA e o limite diário aparecem depois que o número for criado.</p>
          )}
        </div>
      )}

      <Folha aberta={desconectando !== null} titulo="Desconectar o número?" onFechar={() => setDesconectando(null)}>
        <p>A Fran para de responder e as mensagens da fila não saem até conectar de novo.</p>
        {desconectar.erro && <Aviso tipo="erro">{desconectar.erro}</Aviso>}
        <div className="mt-4 flex flex-col gap-2">
          <Botao variante="perigo" largo carregando={desconectar.executando} onClick={() => desconectando && desconectar.executar(desconectando)}>
            Desconectar
          </Botao>
          <Botao variante="secundario" largo onClick={() => setDesconectando(null)}>Manter conectado</Botao>
        </div>
      </Folha>
    </section>
  );
}

function Ajustes({ conexao, aoGravar }: { conexao: Conexao; aoGravar: () => void }) {
  const [limite, setLimite] = useState(String(conexao.limite_proativo_dia));
  const [gravado, setGravado] = useState(false);
  const modo = useAcao(async (m: string) => {
    await alterarConexao(conexao.id, { modo_ia: m });
    aoGravar();
  });
  const salvar = useAcao(async () => {
    const n = Number(limite);
    await alterarConexao(conexao.id, { limite_proativo_dia: n });
    setGravado(true);
    aoGravar();
  });
  const valido = /^\d{1,2}$/.test(limite) && Number(limite) <= 80;

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (valido) void salvar.executar();
  }

  return (
    <div className="flex flex-col gap-4">
      <Selecao
        rotulo="Modo da IA"
        opcoes={MODOS}
        value={conexao.modo_ia}
        disabled={modo.executando}
        onChange={(e) => modo.executar(e.target.value)}
      />
      <p className="-mt-2 text-apoio text-aco-forte">{modo.executando ? 'Gravando…' : EXPLICA_MODO[conexao.modo_ia]}</p>
      {modo.erro && <Aviso tipo="erro">{modo.erro}</Aviso>}
      <form onSubmit={enviar} noValidate className="flex flex-col gap-2">
        <Campo
          rotulo="Limite de mensagens por dia"
          inputMode="numeric"
          value={limite}
          erro={valido ? undefined : 'Use um número de 0 a 80'}
          ajuda="Vale para as que a Fran manda por conta própria (tapa-furo, retorno). Respostas não contam."
          onChange={(e) => { setLimite(e.target.value); setGravado(false); }}
        />
        {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
        {gravado && <Aviso tipo="sucesso">Limite gravado.</Aviso>}
        <Botao type="submit" variante="secundario" carregando={salvar.executando} disabled={!valido}>Salvar limite</Botao>
      </form>
    </div>
  );
}
