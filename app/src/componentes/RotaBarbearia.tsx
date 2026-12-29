import { Navigate, Outlet } from 'react-router-dom';
import { useBarbearia } from '../lib/barbearia';
import { lerConvitePendente } from '../lib/convitePendente';
import { EstadoCarregando, EstadoErro } from './Estados';

// Quem não tem nenhuma barbearia vai para o convite guardado ou para /comecar.
export default function RotaBarbearia() {
  const { lista, carregando, erro, recarregar } = useBarbearia();

  if (carregando) {
    return (
      <div className="min-h-dvh bg-fundo p-4 text-texto">
        <EstadoCarregando texto="Carregando suas barbearias…" />
      </div>
    );
  }

  if (erro) {
    return (
      <div className="min-h-dvh bg-fundo p-4 text-texto">
        <EstadoErro mensagem={erro} onTentar={() => void recarregar()} />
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
