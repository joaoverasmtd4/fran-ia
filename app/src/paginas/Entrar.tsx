import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import CartaoAutenticacao, { ESTILO_BOTAO, ESTILO_CAMPO, ESTILO_LINK } from '../componentes/CartaoAutenticacao';
import { ambienteConfigurado } from '../lib/supabase';
import { useSessao } from '../lib/sessao';

export default function Entrar() {
  const { usuario, entrar } = useSessao();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (usuario) {
    return <Navigate to="/" replace />;
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    setEnviando(true);
    const mensagem = await entrar(email.trim(), senha);
    setEnviando(false);
    if (mensagem) {
      setErro(mensagem);
      return;
    }
    navigate('/', { replace: true });
  }

  return (
    <CartaoAutenticacao titulo="Entrar">
      <form onSubmit={enviar} className="flex flex-col gap-4">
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
            className={ESTILO_CAMPO}
          />
        </div>

        <div>
          <label htmlFor="senha" className="text-sm text-texto-suave">
            Senha
          </label>
          <input
            id="senha"
            name="senha"
            type="password"
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            className={ESTILO_CAMPO}
          />
        </div>

        {erro && (
          <p role="alert" className="text-sm text-erro">
            {erro}
          </p>
        )}

        <button type="submit" disabled={!ambienteConfigurado || enviando} className={ESTILO_BOTAO}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>

        <Link to="/esqueci-senha" className={`${ESTILO_LINK} text-center`}>
          Esqueci a senha
        </Link>

        <Link to="/criar-conta" className={`${ESTILO_LINK} text-center`}>
          Criar conta
        </Link>
      </form>
    </CartaoAutenticacao>
  );
}
