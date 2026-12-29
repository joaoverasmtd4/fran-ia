import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import TelaEntrada from '../componentes/TelaEntrada';
import { Aviso, Botao, Campo } from '../componentes/kit';
import { ambienteConfigurado, supabase } from '../lib/supabase';

export default function RedefinirSenha() {
  const navigate = useNavigate();
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);

    if (!supabase) {
      setErro('Ambiente ainda não configurado.');
      return;
    }
    if (senha.length < 8) {
      setErro('A senha precisa ter pelo menos 8 caracteres.');
      return;
    }
    if (senha !== confirmacao) {
      setErro('As duas senhas precisam ser iguais.');
      return;
    }

    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvando(false);

    if (error) {
      setErro('Não foi possível salvar a nova senha. Tente de novo.');
      return;
    }
    navigate('/', { replace: true });
  }

  return (
    <TelaEntrada titulo="Nova senha">
      <form onSubmit={salvar} noValidate className="flex flex-col gap-4">
        <Campo
          rotulo="Nova senha"
          id="nova-senha"
          name="nova-senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        <Campo
          rotulo="Confirmar nova senha"
          id="confirmar-senha"
          name="confirmar-senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
        />

        {erro && <Aviso tipo="erro">{erro}</Aviso>}

        <Botao type="submit" largo disabled={!ambienteConfigurado} carregando={salvando}>
          {salvando ? 'Salvando…' : 'Salvar nova senha'}
        </Botao>
      </form>
    </TelaEntrada>
  );
}
