import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo } from '../../componentes/kit';
import { digitosTelefone, gravarSessao, novoCodigo, pedirPublico, type Sessao } from '../../lib/dados/publico';
import { useAcao } from '../../lib/dados/util';

export const pedirCodigo = (slug: string, telefone: string) =>
  pedirPublico({ acao: 'codigo_pedir', slug, telefone });

type Props = { slug: string; telefone: string; onConfirmado: (s: Sessao) => void; onTrocar: () => void };

/** Digitar os 4 números que chegaram no WhatsApp. */
export default function Codigo({ slug, telefone, onConfirmado, onTrocar }: Props) {
  const [digitos, setDigitos] = useState('');
  // nasce no celular; repetir a confirmação usa a mesma e não dá erro
  const [token] = useState(novoCodigo);
  const [reenviado, setReenviado] = useState(false);
  const confirmar = useAcao(async () => {
    await pedirPublico({ acao: 'codigo_confirmar', slug, telefone, digitos, sessao: token });
    const s = { token, telefone: digitosTelefone(telefone) };
    gravarSessao(slug, s);
    onConfirmado(s);
  });
  const reenviar = useAcao(async () => {
    setReenviado(false);
    await pedirCodigo(slug, telefone);
    setReenviado(true);
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (digitos.length === 4) void confirmar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <h1 className="font-placa text-titulo font-semibold">Confira o seu WhatsApp</h1>
      <p>Mandamos um código de 4 números para {telefone}. Ele vale por 10 minutos.</p>
      <Campo rotulo="Código" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={digitos}
        onChange={(e) => setDigitos(e.target.value.replace(/\D/g, '').slice(0, 4))} />
      {(confirmar.erro || reenviar.erro) && <Aviso tipo="erro">{confirmar.erro ?? reenviar.erro}</Aviso>}
      {reenviado && !reenviar.erro && <Aviso>Se já passou 1 minuto, um código novo foi enviado. Vale sempre o último.</Aviso>}
      <Botao type="submit" largo disabled={digitos.length !== 4} carregando={confirmar.executando}>
        {confirmar.executando ? 'Conferindo…' : 'Confirmar código'}
      </Botao>
      <div className="flex flex-wrap justify-between gap-4">
        <Botao variante="texto" disabled={reenviar.executando} onClick={() => void reenviar.executar()}>
          {reenviar.executando ? 'Enviando…' : 'Enviar de novo'}
        </Botao>
        <Botao variante="texto" onClick={onTrocar}>Trocar o telefone</Botao>
      </div>
    </form>
  );
}
