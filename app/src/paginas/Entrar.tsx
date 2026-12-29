import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import TelaEntrada from '../componentes/TelaEntrada';
import { Aviso, Botao, Campo } from '../componentes/kit';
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
    <TelaEntrada titulo="Entrar">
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
        <Campo
          rotulo="Senha"
          id="senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />

        {erro && <Aviso tipo="erro">{erro}</Aviso>}

        <Botao type="submit" largo disabled={!ambienteConfigurado} carregando={enviando}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </Botao>

        <div className="flex flex-wrap justify-between gap-x-4">
          <Botao variante="texto" para="/esqueci-senha">
            Esqueci a senha
          </Botao>
          <Botao variante="texto" para="/criar-conta">
            Criar conta
          </Botao>
        </div>
      </form>
    </TelaEntrada>
  );
}
