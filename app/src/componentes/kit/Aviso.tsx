import type { ReactNode } from 'react';
import Botao from './Botao';

type Props = {
  tipo?: 'erro' | 'sucesso' | 'informacao';
  children: ReactNode;
  /** Mostra "Tentar de novo". */
  onTentar?: () => void;
};

const BARRAS = {
  erro: 'border-vermelho-poste',
  sucesso: 'border-verde-caixa',
  informacao: 'border-azul-poste',
};

export default function Aviso({ tipo = 'informacao', children, onTentar }: Props) {
  return (
    <div role={tipo === 'erro' ? 'alert' : 'status'} className={`border-l-4 bg-branco py-4 pl-4 pr-4 text-corpo ${BARRAS[tipo]}`}>
      <div>{children}</div>
      {onTentar && (
        <Botao variante="secundario" onClick={onTentar} className="mt-4">
          Tentar de novo
        </Botao>
      )}
    </div>
  );
}
