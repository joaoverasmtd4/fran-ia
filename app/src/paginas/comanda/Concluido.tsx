import { useEffect, useRef } from 'react';
import { Aviso, Botao, Dinheiro, formatarDinheiro } from '../../componentes/kit';
import { ROTULO_FORMA } from './dados';
import type { Fechamento } from './Pagamento';

export default function Concluido({ fechamento, titulo, onVer }: { fechamento: Fechamento; titulo: string; onVer: () => void }) {
  const cabecalho = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    cabecalho.current?.focus();
  }, []);
  const troco = fechamento.pagamentos.reduce((s, p) => s + p.troco, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="border-b border-linha pb-4">
        <h2 ref={cabecalho} tabIndex={-1} className="font-placa text-titulo font-semibold text-verde-caixa outline-none">
          Comanda fechada
        </h2>
        <p className="break-words text-aco-forte">{titulo}</p>
        <Dinheiro valor={fechamento.total / 100} tamanho="gg" />
      </div>

      {fechamento.pagamentos.length > 0 ? (
        <ul className="divide-y divide-linha border-b border-linha">
          {fechamento.pagamentos.map((p, i) => (
            <li key={i} className="flex items-baseline justify-between gap-3 py-2">
              <span className="font-semibold">{ROTULO_FORMA[p.forma]}</span>
              <Dinheiro valor={p.valor / 100} />
            </li>
          ))}
        </ul>
      ) : (
        <p>Sem pagamento: o total era zero.</p>
      )}
      {troco > 0 && <p className="font-semibold">Troco: {formatarDinheiro(troco / 100)}</p>}

      {fechamento.avisos.map((a) => (
        <Aviso key={a} tipo="informacao">
          {a}
        </Aviso>
      ))}

      <Botao largo para="/">
        Voltar à agenda
      </Botao>
      <Botao variante="secundario" largo para="/comandas">
        Voltar às comandas
      </Botao>
      <Botao variante="texto" onClick={onVer}>
        Ver a comanda
      </Botao>
    </div>
  );
}
