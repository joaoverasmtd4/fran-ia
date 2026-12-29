import { Vazio } from '../componentes/kit';
import { useUnidadeAtual } from '../lib/unidade';
import { Carregando } from './cliente/comum';
import Extrato from './financeiro/Extrato';
import Acertos from './financeiro/Acertos';

export default function Comissoes() {
  const { barbeariaId, barbeiroId, papel, fuso, ehGestor, carregando } = useUnidadeAtual();
  if (papel === 'recepcao') return <Vazio titulo="Seu perfil não tem acesso às comissões" texto="Peça ao dono ou gerente." />;
  if (!barbeariaId || !papel || carregando) return <Carregando texto="Abrindo os acertos…" />;
  if (ehGestor) return <Acertos key={barbeariaId} barbeariaId={barbeariaId} fuso={fuso} />;
  if (!barbeiroId) return <Vazio titulo="Seu login não está ligado a um barbeiro" texto="Peça ao dono para ligar o seu acesso à equipe." />;
  return <Extrato key={barbeiroId} barbeariaId={barbeariaId} barbeiroId={barbeiroId} fuso={fuso} />;
}
