import { Campo } from '../../componentes/kit';
import { centavosParaReais, paraCentavos } from '../../lib/dados/util';

type Props = {
  rotulo: string;
  centavos: number | null;
  onCentavos: (centavos: number | null) => void;
  erro?: string | null;
  ajuda?: string;
  disabled?: boolean;
};

// O estado das telas fica em centavos inteiros; só vira reais na hora de enviar.
export default function CampoCentavos({ centavos, onCentavos, ...resto }: Props) {
  return (
    <Campo
      {...resto}
      tipo="dinheiro"
      valor={centavos === null ? null : centavosParaReais(centavos)}
      onValor={(reais) => onCentavos(reais === null ? null : paraCentavos(reais))}
    />
  );
}
