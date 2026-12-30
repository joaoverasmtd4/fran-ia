import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import TelaEntrada from '../componentes/TelaEntrada';
import { Aviso, Botao, Campo } from '../componentes/kit';
import { MSG_FALHA } from '../lib/erros';
import { useSessao } from '../lib/sessao';
import { ambienteConfigurado, supabase } from '../lib/supabase';

const MSG_JA_TEM_CONTA = 'Este e-mail já tem conta. Entre ou recupere a senha.';

function mensagemCadastro(mensagem: string): string {
  if (/already (been )?registered|user_already_exists/i.test(mensagem)) return MSG_JA_TEM_CONTA;
  if (/rate limit/i.test(mensagem)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  return MSG_FALHA;
}

export default function CriarConta() {
  const { usuario } = useSessao();
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aguardandoConfirmacao, setAguardandoConfirmacao] = useState(false);

  if (usuario) {
    return <Navigate to="/" replace />;
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!supabase || enviando) return;

    if (senha.length < 8) {
      setErro('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }

    setErro(null);
    setEnviando(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: senha,
        options: {
          data: { nome: nome.trim() },
          emailRedirectTo: window.location.origin,
        },
      });

      if (error) {
        setErro(mensagemCadastro(error.message));
        return;
      }
      if (data.session) {
        navigate('/', { replace: true });
        return;
      }
      // E-mail já cadastrado com confirmação ligada: o Supabase devolve usuário sem identidades.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        setErro(MSG_JA_TEM_CONTA);
        return;
      }
      setAguardandoConfirmacao(true);
    } catch {
      setErro(MSG_FALHA);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <TelaEntrada longo titulo="Criar conta">
      {aguardandoConfirmacao ? (
        <div className="flex flex-col gap-4">
          <Aviso tipo="sucesso">Enviamos um link de confirmação para o seu e-mail.</Aviso>
          <Botao variante="texto" para="/entrar" className="self-start">
            Já tenho conta
          </Botao>
        </div>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <Campo
            rotulo="Nome"
            id="nome"
            name="nome"
            autoComplete="name"
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            disabled={enviando}
          />
          <Campo
            rotulo="E-mail"
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={enviando}
          />
          <Campo
            rotulo="Senha"
            ajuda="Pelo menos 8 caracteres."
            id="senha"
            name="senha"
            type={mostrarSenha ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={8}
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            disabled={enviando}
            acao={
              <Botao variante="secundario" onClick={() => setMostrarSenha((v) => !v)} aria-pressed={mostrarSenha} className="!min-h-12 !px-4">
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </Botao>
            }
          />

          {erro && <Aviso tipo="erro">{erro}</Aviso>}

          <Botao type="submit" largo disabled={!ambienteConfigurado} carregando={enviando}>
            {enviando ? 'Criando conta…' : 'Criar conta'}
          </Botao>
          <Botao variante="texto" para="/entrar" className="self-start">
            Já tenho conta
          </Botao>
        </form>
      )}
    </TelaEntrada>
  );
}
