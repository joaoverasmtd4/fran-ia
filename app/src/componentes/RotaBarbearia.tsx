import { Navigate, Outlet } from 'react-router-dom';
import { useBarbearia } from '../lib/barbearia';
import { lerConvitePendente } from '../lib/convitePendente';
import { Aviso, ListraPoste } from './kit';

// Quem não tem nenhuma barbearia vai para o convite guardado ou para /comecar.
export default function RotaBarbearia() {
  const { lista, carregando, erro, recarregar } = useBarbearia();

  if (carregando) {
    return (
      <div className="min-h-dvh">
        <ListraPoste andando rotulo="Carregando suas barbearias" />
        <p role="status" className="p-4 text-aco-forte">
          Carregando suas barbearias…
        </p>
      </div>
    );
  }

  if (erro) {
    return (
      <div className="mx-auto min-h-dvh max-w-conteudo p-4">
        <Aviso tipo="erro" onTentar={() => void recarregar()}>
          {erro}
        </Aviso>
      </div>
    );
  }

  if (lista.length === 0) {
    const convite = lerConvitePendente();
    const destino = convite ? `/convite/${encodeURIComponent(convite)}` : '/comecar';
    return <Navigate to={destino} replace />;
  }

  return <Outlet />;
}
