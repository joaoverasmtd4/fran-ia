import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo } from '../../componentes/kit';
import { novoIdTentativa, useAcao } from '../../lib/dados/util';
import { lancarVale } from '../../lib/dados/financeiro';

export default function NovoVale({ barbeiroId, pedido, onPronto }: { barbeiroId: string; pedido: boolean; onPronto: () => void }) {
  const [id] = useState(novoIdTentativa);
  const [valor, setValor] = useState<number | null>(null);
  const [motivo, setMotivo] = useState('');
  const [falta, setFalta] = useState<string | null>(null);
  const salvar = useAcao(async () => {
    await lancarVale(barbeiroId, { id, valor: valor!, motivo });
    onPronto();
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    setFalta(valor ? null : 'Informe o valor.');
    if (valor) void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <p className="text-aco-forte">{pedido ? 'O pedido fica esperando o dono ou gerente aprovar.' : 'Será descontado no próximo acerto.'}</p>
      <Campo tipo="dinheiro" rotulo="Valor do vale" valor={valor} onValor={setValor} />
      <Campo rotulo="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      {(falta || salvar.erro) && <Aviso tipo="erro">{falta || salvar.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando}>
        {pedido ? 'Pedir vale' : 'Lançar vale'}
      </Botao>
    </form>
  );
}
