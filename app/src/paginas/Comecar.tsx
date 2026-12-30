import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import TelaEntrada from '../componentes/TelaEntrada';
import { Aviso, Botao, Caixinha, Campo, Passos, Selecao, type EstadoPasso, type Passo } from '../componentes/kit';
import { useBarbearia } from '../lib/barbearia';
import { mensagemErro } from '../lib/erros';
import { gerarUuid } from '../lib/ids';
import { ambienteConfigurado, supabase } from '../lib/supabase';

const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

const PASSOS_INICIAIS: Passo[] = [
  { rotulo: 'Criando a barbearia', estado: 'aguardando' },
  { rotulo: 'Montando a unidade Matriz', estado: 'aguardando' },
  { rotulo: 'Liberando seu acesso', estado: 'aguardando' },
  { rotulo: 'Pronto', estado: 'aguardando' },
];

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

  function marcar(indice: number, estado: EstadoPasso) {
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
    <TelaEntrada longo titulo="Vamos montar sua barbearia">
      <form onSubmit={enviar} className="flex flex-col gap-4">
        <Campo
          rotulo="Nome da barbearia"
          id="nome-barbearia"
          name="nome-barbearia"
          required
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          disabled={enviando}
        />
        <div className="grid grid-cols-[1fr_7rem] gap-4">
          <Campo rotulo="Cidade" id="cidade" name="cidade" value={cidade} onChange={(e) => setCidade(e.target.value)} disabled={enviando} />
          <Selecao
            rotulo="UF"
            id="uf"
            name="uf"
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            disabled={enviando}
            vazio="UF"
            opcoes={UFS.map((sigla) => ({ valor: sigla, rotulo: sigla }))}
          />
        </div>
        <Campo rotulo="Bairro" id="bairro" name="bairro" value={bairro} onChange={(e) => setBairro(e.target.value)} disabled={enviando} />

        <Caixinha rotulo="Eu também atendo clientes" checked={atendeAqui} onChange={(e) => setAtendeAqui(e.target.checked)} disabled={enviando} />

        {atendeAqui && (
          <Campo
            rotulo="Seu nome como barbeiro"
            id="nome-dono"
            name="nome-dono"
            required
            value={nomeDono}
            onChange={(e) => setNomeDono(e.target.value)}
            disabled={enviando}
          />
        )}

        {erro && <Aviso tipo="erro">{erro}</Aviso>}

        <Botao type="submit" largo disabled={!ambienteConfigurado} carregando={enviando}>
          {textoBotao}
        </Botao>
      </form>

      {passos && (
        <section className="mt-4">
          <Passos passos={passos} />
        </section>
      )}

      {lista.length > 0 && (
        <Botao variante="texto" para="/mais" className="mt-2">
          Voltar
        </Botao>
      )}
    </TelaEntrada>
  );
}
