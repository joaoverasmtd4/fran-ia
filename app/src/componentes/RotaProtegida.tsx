import { Navigate, Outlet } from 'react-router-dom';
import { useSessao } from '../lib/sessao';

export default function RotaProtegida() {
  const { usuario } = useSessao();
  if (!usuario) {
    return <Navigate to="/entrar" replace />;
  }
  return <Outlet />;
}
