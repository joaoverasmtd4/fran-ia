import { useState, type FormEvent } from 'react';
import TelaEntrada from '../componentes/TelaEntrada';
import { Aviso, Botao, Campo } from '../componentes/kit';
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
    <TelaEntrada titulo="Esqueci a senha">
      {enviado ? (
        <div className="flex flex-col gap-4">
          <Aviso tipo="sucesso">Se existir uma conta com esse e-mail, o link foi enviado.</Aviso>
          <Botao variante="texto" para="/entrar" className="self-start">
            Voltar para entrar
          </Botao>
        </div>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-4">
          <Campo
            rotulo="E-mail"
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Botao type="submit" largo disabled={!ambienteConfigurado} carregando={enviando}>
            {enviando ? 'Enviando…' : 'Enviar link'}
          </Botao>
          <Botao variante="texto" para="/entrar" className="self-start">
            Voltar para entrar
          </Botao>
        </form>
      )}
    </TelaEntrada>
  );
}
