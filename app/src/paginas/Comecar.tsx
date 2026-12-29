import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ESTILO_BOTAO, ESTILO_CAMPO, ESTILO_LINK } from '../componentes/CartaoAutenticacao';
import { useBarbearia } from '../lib/barbearia';
import { mensagemErro } from '../lib/erros';
import { gerarUuid } from '../lib/ids';
import { ambienteConfigurado, supabase } from '../lib/supabase';

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

type Estado = 'aguardando' | 'fazendo' | 'feito' | 'erro';
type Passo = { rotulo: string; estado: Estado };

const PASSOS_INICIAIS: Passo[] = [
  { rotulo: 'Criando a barbearia', estado: 'aguardando' },
  { rotulo: 'Montando a unidade Matriz', estado: 'aguardando' },
  { rotulo: 'Liberando seu acesso', estado: 'aguardando' },
  { rotulo: 'Pronto', estado: 'aguardando' },
];

const CLASSE_ESTADO: Record<Estado, string> = {
  aguardando: 'border border-borda',
  fazendo: 'animate-pulse bg-destaque',
  feito: 'bg-sucesso',
  erro: 'bg-erro',
};

const TEXTO_ESTADO: Record<Estado, string> = {
  aguardando: 'Aguardando',
  fazendo: 'Em andamento',
  feito: 'Feito',
  erro: 'Erro',
};

export default function Comecar() {
  const navigate = useNavigate();
  const { lista, recarregar, trocar } = useBarbearia();
  // Um id por abertura do formulário: tocar de novo não duplica a barbearia.
  const [idCriacao] = useState<string>(gerarUuid);
  const [nome, setNome] = useState('');
  const [cidade, setCidade] = useState('');
  const [uf, setUf] = useState('');
  const [bairro, setBairro] = useState('');
  const [atendeAqui, setAtendeAqui] = useState(true);
  const [nomeDono, setNomeDono] = useState('');
  const [passos, setPassos] = useState<Passo[] | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  function marcar(indice: number, estado: Estado) {
    setPassos((atuais) => atuais && atuais.map((p, i) => (i === indice ? { ...p, estado } : p)));
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!supabase || enviando) return;

    const nomeLimpo = nome.trim();
    const donoLimpo = nomeDono.trim();
    if (!nomeLimpo) {
      setErro('Informe o nome da barbearia.');
      return;
    }
    if (atendeAqui && !donoLimpo) {
      setErro('Informe seu nome como barbeiro.');
      return;
    }

    setErro(null);
    setEnviando(true);
    setPassos(PASSOS_INICIAIS.map((p) => ({ ...p })));
    marcar(0, 'fazendo');

    const { data, error } = await supabase.rpc('criar_barbearia', {
      p_id: idCriacao,
      p_nome: nomeLimpo,
      p_cidade: cidade.trim() || undefined,
      p_uf: uf || undefined,
      p_bairro: bairro.trim() || undefined,
      p_dono_atende: atendeAqui,
      p_nome_dono: atendeAqui ? donoLimpo : undefined,
    });

    if (error || !data) {
      marcar(0, 'erro');
      setErro(mensagemErro(error));
      setEnviando(false);
      return;
    }

    // A função cria barbearia, unidade Matriz e acesso numa só transação.
    marcar(0, 'feito');
    marcar(1, 'feito');
    marcar(2, 'fazendo');

    const erroLista = await recarregar();
    if (erroLista) {
      marcar(2, 'erro');
      setErro(erroLista);
      setEnviando(false);
      return;
    }

    trocar(data);
    marcar(2, 'feito');
    marcar(3, 'feito');
    navigate('/', { replace: true });
  }

  const textoBotao = enviando ? 'Criando…' : erro && passos ? 'Tentar de novo' : 'Criar barbearia';

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 bg-fundo p-4 text-texto">
      <div className="flex flex-col gap-1 pt-4">
        <p className="text-lg font-bold text-destaque">Fran IA</p>
        <h1 className="text-xl font-semibold">Vamos montar sua barbearia</h1>
      </div>

      {!ambienteConfigurado && (
        <p role="status" className="rounded-lg border border-destaque/40 bg-destaque/10 p-3 text-sm text-texto">
          Ambiente ainda não configurado.
        </p>
      )}

      <form onSubmit={enviar} className="flex flex-col gap-4 rounded-xl border border-borda bg-superficie p-4">
        <div>
          <label htmlFor="nome-barbearia" className="text-sm text-texto-suave">
            Nome da barbearia *
          </label>
          <input
            id="nome-barbearia"
            name="nome-barbearia"
            type="text"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            disabled={enviando}
            className={ESTILO_CAMPO}
          />
        </div>

        <div>
          <label htmlFor="cidade" className="text-sm text-texto-suave">
            Cidade
          </label>
          <input
            id="cidade"
            name="cidade"
            type="text"
            value={cidade}
            onChange={(e) => setCidade(e.target.value)}
            disabled={enviando}
            className={ESTILO_CAMPO}
          />
        </div>

        <div>
          <label htmlFor="uf" className="text-sm text-texto-suave">
            UF
          </label>
          <select
            id="uf"
            name="uf"
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            disabled={enviando}
            className={ESTILO_CAMPO}
          >
            <option value="">Escolha a UF</option>
            {UFS.map((sigla) => (
              <option key={sigla} value={sigla}>
                {sigla}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bairro" className="text-sm text-texto-suave">
            Bairro
          </label>
          <input
            id="bairro"
            name="bairro"
            type="text"
            value={bairro}
            onChange={(e) => setBairro(e.target.value)}
            disabled={enviando}
            className={ESTILO_CAMPO}
          />
        </div>

        <label className="flex min-h-[44px] items-center gap-3 text-texto">
          <input
            type="checkbox"
            checked={atendeAqui}
            onChange={(e) => setAtendeAqui(e.target.checked)}
            disabled={enviando}
            className="h-5 w-5 accent-destaque"
          />
          Eu também atendo clientes
        </label>

        {atendeAqui && (
          <div>
            <label htmlFor="nome-dono" className="text-sm text-texto-suave">
              Seu nome como barbeiro *
            </label>
            <input
              id="nome-dono"
              name="nome-dono"
              type="text"
              required
              value={nomeDono}
              onChange={(e) => setNomeDono(e.target.value)}
              disabled={enviando}
              className={ESTILO_CAMPO}
            />
          </div>
        )}

        {erro && (
          <p role="alert" className="text-sm text-erro">
            {erro}
          </p>
        )}

        <button type="submit" disabled={!ambienteConfigurado || enviando} className={ESTILO_BOTAO}>
          {textoBotao}
        </button>
      </form>

      {passos && (
        <section aria-label="Andamento" className="rounded-xl border border-borda bg-superficie p-4">
          <ol className="flex flex-col gap-2">
            {passos.map((passo) => (
              <li key={passo.rotulo} className="flex min-h-[44px] items-center gap-3">
                <span aria-hidden="true" className={`h-3 w-3 shrink-0 rounded-full ${CLASSE_ESTADO[passo.estado]}`} />
                <span className="min-w-0 flex-1">{passo.rotulo}</span>
                <span className="text-xs text-texto-suave">{TEXTO_ESTADO[passo.estado]}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {lista.length > 0 && (
        <Link to="/mais" className={`${ESTILO_LINK} text-center`}>
          Voltar
        </Link>
      )}
    </main>
  );
}
