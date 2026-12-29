import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProvedorSessao } from './lib/sessao';
import { ProvedorBarbearia } from './lib/barbearia';
import RotaProtegida from './componentes/RotaProtegida';
import RotaBarbearia from './componentes/RotaBarbearia';
import Layout from './componentes/Layout';
import Entrar from './paginas/Entrar';
import EsqueciSenha from './paginas/EsqueciSenha';
import RedefinirSenha from './paginas/RedefinirSenha';
import CriarConta from './paginas/CriarConta';
import Comecar from './paginas/Comecar';
import Convite from './paginas/Convite';
import Equipe from './paginas/Equipe';
import Agenda from './paginas/Agenda';
import Clientes from './paginas/Clientes';
import FichaCliente from './paginas/FichaCliente';
import Comandas from './paginas/Comandas';
import Comanda from './paginas/Comanda';
import Caixa from './paginas/Caixa';
import Servicos from './paginas/Servicos';
import Produtos from './paginas/Produtos';
import Horarios from './paginas/Horarios';
import Mais from './paginas/Mais';
import NaoEncontrada from './paginas/NaoEncontrada';
import Vitrine from './paginas/Vitrine';

export default function App() {
  return (
    <BrowserRouter>
      <ProvedorSessao>
        <ProvedorBarbearia>
          <Routes>
            <Route path="/vitrine" element={<Vitrine />} />
            <Route path="/entrar" element={<Entrar />} />
            <Route path="/criar-conta" element={<CriarConta />} />
            <Route path="/convite/:token" element={<Convite />} />
            <Route path="/esqueci-senha" element={<EsqueciSenha />} />
            <Route path="/redefinir-senha" element={<RedefinirSenha />} />

            <Route element={<RotaProtegida />}>
              <Route path="comecar" element={<Comecar />} />

              <Route element={<RotaBarbearia />}>
                <Route element={<Layout />}>
                  <Route index element={<Agenda />} />
                  <Route path="agenda" element={<Navigate to="/" replace />} />
                  <Route path="clientes" element={<Clientes />} />
                  <Route path="clientes/:id" element={<FichaCliente />} />
                  <Route path="comandas" element={<Comandas />} />
                  <Route path="comandas/:id" element={<Comanda />} />
                  <Route path="caixa" element={<Caixa />} />
                  <Route path="mais" element={<Mais />} />
                  <Route path="mais/equipe" element={<Equipe />} />
                  <Route path="mais/servicos" element={<Servicos />} />
                  <Route path="mais/produtos" element={<Produtos />} />
                  <Route path="mais/horarios" element={<Horarios />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NaoEncontrada />} />
          </Routes>
        </ProvedorBarbearia>
      </ProvedorSessao>
    </BrowserRouter>
  );
}
