import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import CartaoAutenticacao, { ESTILO_BOTAO, ESTILO_CAMPO, ESTILO_LINK } from '../componentes/CartaoAutenticacao';
import { ambienteConfigurado, supabase } from '../lib/supabase';

export default function EsqueciSenha() {
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!supabase) return;

    setEnviando(true);
    try {
      await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin + '/redefinir-senha',
      });
    } catch {
      // Mesma mensagem nos dois casos: não revela se a conta existe.
    }
    setEnviando(false);
    setEnviado(true);
  }

  return (
    <CartaoAutenticacao titulo="Esqueci a senha">
      {enviado ? (
        <div className="flex flex-col gap-4">
          <p role="status" className="text-texto">
            Se existir uma conta com esse e-mail, o link foi enviado.
          </p>
          <Link to="/entrar" className={`${ESTILO_LINK} text-center`}>
            Voltar para entrar
          </Link>
        </div>
      ) : (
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

          <button type="submit" disabled={!ambienteConfigurado || enviando} className={ESTILO_BOTAO}>
            {enviando ? 'Enviando…' : 'Enviar link'}
          </button>

          <Link to="/entrar" className={`${ESTILO_LINK} text-center`}>
            Voltar para entrar
          </Link>
        </form>
      )}
    </CartaoAutenticacao>
  );
}
