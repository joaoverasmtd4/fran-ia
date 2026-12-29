import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import CartaoAutenticacao, { ESTILO_BOTAO, ESTILO_CAMPO, ESTILO_LINK } from '../componentes/CartaoAutenticacao';
import { MSG_FALHA } from '../lib/erros';
import { useSessao } from '../lib/sessao';
import { ambienteConfigurado, supabase } from '../lib/supabase';

const MSG_JA_TEM_CONTA = 'Este e-mail já tem conta. Entre ou recupere a senha.';

function mensagemCadastro(mensagem: string): string {
  if (/already (been )?registered|user_already_exists/i.test(mensagem)) return MSG_JA_TEM_CONTA;
  if (/rate limit/i.test(mensagem)) return 'Muitas tentativas. Espere um pouco e tente de novo.';
  return MSG_FALHA;
}

const ESTILO_CAMPO_SENHA =
  'min-h-[44px] min-w-0 flex-1 rounded-lg border border-borda bg-fundo px-3 text-texto placeholder:text-texto-suave';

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
    <CartaoAutenticacao titulo="Criar conta">
      {aguardandoConfirmacao ? (
        <div className="flex flex-col gap-4">
          <p role="status" className="text-texto">
            Enviamos um link de confirmação para o seu e-mail.
          </p>
          <Link to="/entrar" className={`${ESTILO_LINK} text-center`}>
            Já tenho conta
          </Link>
        </div>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <div>
            <label htmlFor="nome" className="text-sm text-texto-suave">
              Nome
            </label>
            <input
              id="nome"
              name="nome"
              type="text"
              autoComplete="name"
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              disabled={enviando}
              className={ESTILO_CAMPO}
            />
          </div>

          <div>
            <label htmlFor="email" className="text-sm text-texto-suave">
              E-mail
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={enviando}
              className={ESTILO_CAMPO}
            />
          </div>

          <div>
            <label htmlFor="senha" className="text-sm text-texto-suave">
              Senha (mínimo 8 caracteres)
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="senha"
                name="senha"
                type={mostrarSenha ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={8}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                disabled={enviando}
                className={ESTILO_CAMPO_SENHA}
              />
              <button
                type="button"
                onClick={() => setMostrarSenha((v) => !v)}
                aria-pressed={mostrarSenha}
                className="min-h-[44px] shrink-0 rounded-lg border border-borda px-3 text-sm text-texto"
              >
                {mostrarSenha ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>

          {erro && (
            <p role="alert" className="text-sm text-erro">
              {erro}
            </p>
          )}

          <button type="submit" disabled={!ambienteConfigurado || enviando} className={ESTILO_BOTAO}>
            {enviando ? 'Criando conta…' : 'Criar conta'}
          </button>

          <Link to="/entrar" className={`${ESTILO_LINK} text-center`}>
            Já tenho conta
          </Link>
        </form>
      )}
    </CartaoAutenticacao>
  );
}
