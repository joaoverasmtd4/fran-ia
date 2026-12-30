import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { Aviso, Botao, Campo, ListraPoste, Selecao } from '../componentes/kit';
import { pedirAparelho, type DadosTotem } from '../lib/dados/aparelhos';
import { formatarHora, useAcao, useConsulta } from '../lib/dados/util';

const PARADO_MS = 30_000;

type Passo = 'inicio' | 'checkin' | 'fila' | { titulo: string; texto: string };

export default function Totem() {
  const { token = '' } = useParams();
  const casa = useConsulta(() => pedirAparelho<DadosTotem>({ acao: 'totem', token }), [token]);
  const [passo, setPasso] = useState<Passo>('inicio');
  // muda a cada volta ao início: apaga o que a pessoa anterior digitou
  const [vez, setVez] = useState(0);
  const voltar = useCallback(() => {
    setPasso('inicio');
    setVez((v) => v + 1);
  }, []);

  useEffect(() => {
    if (passo === 'inicio') return;
    let t = window.setTimeout(voltar, PARADO_MS);
    const mexeu = () => {
      window.clearTimeout(t);
      t = window.setTimeout(voltar, PARADO_MS);
    };
    const eventos = ['pointerdown', 'keydown', 'input'];
    eventos.forEach((e) => window.addEventListener(e, mexeu, true));
    return () => {
      window.clearTimeout(t);
      eventos.forEach((e) => window.removeEventListener(e, mexeu, true));
    };
  }, [passo, voltar]);

  return (
    <div className="min-h-dvh">
      <header className="bg-placa px-6 py-4 text-sobre-placa">
        <p className="break-words font-placa text-titulo font-semibold">{casa.dados?.barbearia ?? 'Totem'}</p>
      </header>
      <ListraPoste andando={casa.carregando} rotulo="Carregando" />
      <main className="mx-auto max-w-conteudo space-y-6 p-4 sm:px-6">
        {casa.erro && <Aviso tipo="erro" onTentar={casa.recarregar}>{casa.erro}</Aviso>}
        {casa.carregando && !casa.dados && <p className="text-aco-forte">Carregando…</p>}
        {casa.dados && !casa.erro && (
          passo === 'inicio' ? (
            <>
              <h1 className="font-placa text-numero font-semibold">Boas-vindas</h1>
              <Botao largo className="min-h-32 !text-titulo" onClick={() => setPasso('checkin')}>Tenho horário</Botao>
              <Botao largo variante="secundario" className="min-h-32 !text-titulo" onClick={() => setPasso('fila')}>
                Entrar na fila
              </Botao>
            </>
          ) : passo === 'checkin' ? (
            <Checkin key={vez} token={token} onFeito={setPasso} onVoltar={voltar} />
          ) : passo === 'fila' ? (
            <EntrarFila key={vez} token={token} casa={casa.dados} onFeito={setPasso} onVoltar={voltar} />
          ) : (
            <section aria-live="polite" className="space-y-6">
              <h1 className="font-placa text-numero font-semibold">{passo.titulo}</h1>
              <p className="text-titulo">{passo.texto}</p>
              <Botao largo onClick={voltar}>Pronto</Botao>
            </section>
          )
        )}
      </main>
    </div>
  );
}

const telefoneRuim = (t: string) => {
  const d = t.replace(/\D/g, '');
  return d.length < 10 || d.length > 13;
};

type PassoProps = { token: string; onFeito: (p: Passo) => void; onVoltar: () => void };

function Checkin({ token, onFeito, onVoltar }: PassoProps) {
  const [telefone, setTelefone] = useState('');
  const [erroTel, setErroTel] = useState('');
  const enviar = useAcao(async () => {
    const r = await pedirAparelho<{ encontrado: boolean }>({ acao: 'checkin', token, telefone });
    onFeito(r.encontrado
      ? { titulo: 'Chegada registrada', texto: 'É só aguardar o barbeiro chamar.' }
      : { titulo: 'Não achamos horário hoje', texto: 'Confira o número, entre na fila ou fale com a equipe.' });
  });
  function confirmar(e: FormEvent) {
    e.preventDefault();
    const ruim = telefoneRuim(telefone);
    setErroTel(ruim ? 'Informe o celular com DDD.' : '');
    if (!ruim) void enviar.executar();
  }
  return (
    <form noValidate onSubmit={confirmar} className="space-y-4">
      <h1 className="font-placa text-titulo font-semibold">Qual o seu celular?</h1>
      <Campo tipo="telefone" rotulo="Celular com DDD" valor={telefone} onValor={setTelefone} autoComplete="off" autoFocus erro={erroTel} />
      {enviar.erro && <Aviso tipo="erro">{enviar.erro}</Aviso>}
      <Botao type="submit" largo carregando={enviar.executando}>{enviar.executando ? 'Procurando…' : 'Avisar que cheguei'}</Botao>
      <Botao variante="texto" onClick={onVoltar}>Voltar</Botao>
    </form>
  );
}

function EntrarFila({ token, casa, onFeito, onVoltar }: PassoProps & { casa: DadosTotem }) {
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [servico, setServico] = useState('');
  const [barbeiro, setBarbeiro] = useState('');
  const [falta, setFalta] = useState('');
  const enviar = useAcao(async () => {
    const r = await pedirAparelho<{ posicao: number | null; espera_min: number | null }>({
      acao: 'fila', token, nome: nome.trim(), telefone, servico, barbeiro: barbeiro || null,
    });
    onFeito({
      titulo: r.posicao ? `Você é o ${r.posicao}º da fila` : 'Você está na fila',
      texto: r.espera_min === null ? 'Fale com a equipe: não há previsão de vaga para hoje.'
        : r.espera_min <= 0 ? 'Já pode ser chamado.'
        // espera longa em minutos não diz nada: mostra a hora (a do aparelho)
        : r.espera_min > 90 ? `Previsão de atendimento por volta das ${formatarHora(Date.now() + r.espera_min * 60_000)}.`
        : `Previsão de ${r.espera_min} minutos de espera.`,
    });
  });
  function confirmar(e: FormEvent) {
    e.preventDefault();
    const erro = nome.trim().length < 2 ? 'Informe o seu nome.'
      : telefoneRuim(telefone) ? 'Informe o celular com DDD.' : !servico ? 'Escolha o serviço.' : '';
    setFalta(erro);
    if (!erro) void enviar.executar();
  }
  return (
    <form noValidate onSubmit={confirmar} className="space-y-4">
      <h1 className="font-placa text-titulo font-semibold">Entrar na fila</h1>
      <Campo rotulo="Seu nome" value={nome} autoComplete="off" maxLength={80} onChange={(e) => setNome(e.target.value)} />
      <Campo tipo="telefone" rotulo="Celular com DDD" valor={telefone} onValor={setTelefone} autoComplete="off" />
      <Selecao rotulo="Serviço" vazio="Escolha" value={servico} onChange={(e) => setServico(e.target.value)}
        opcoes={casa.servicos.map((s) => ({ valor: s.id, rotulo: s.nome }))} />
      <Selecao rotulo="Barbeiro" vazio="Qualquer um" value={barbeiro} onChange={(e) => setBarbeiro(e.target.value)}
        opcoes={casa.barbeiros.map((b) => ({ valor: b.id, rotulo: b.nome }))} />
      {(falta || enviar.erro) && <Aviso tipo="erro">{falta || enviar.erro}</Aviso>}
      <Botao type="submit" largo carregando={enviar.executando}>{enviar.executando ? 'Entrando…' : 'Entrar na fila'}</Botao>
      <Botao variante="texto" onClick={onVoltar}>Voltar</Botao>
    </form>
  );
}
