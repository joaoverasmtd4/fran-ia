import { BrowserRouter, Route, Routes } from 'react-router-dom';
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
import { Agenda, Clientes, Comandas, Inicio } from './paginas/Espacos';
import Mais from './paginas/Mais';
import NaoEncontrada from './paginas/NaoEncontrada';

export default function App() {
  return (
    <BrowserRouter>
      <ProvedorSessao>
        <ProvedorBarbearia>
          <Routes>
            <Route path="/entrar" element={<Entrar />} />
            <Route path="/criar-conta" element={<CriarConta />} />
            <Route path="/convite/:token" element={<Convite />} />
            <Route path="/esqueci-senha" element={<EsqueciSenha />} />
            <Route path="/redefinir-senha" element={<RedefinirSenha />} />

            <Route element={<RotaProtegida />}>
              <Route path="comecar" element={<Comecar />} />

              <Route element={<RotaBarbearia />}>
                <Route element={<Layout />}>
                  <Route index element={<Inicio />} />
                  <Route path="agenda" element={<Agenda />} />
                  <Route path="clientes" element={<Clientes />} />
                  <Route path="comandas" element={<Comandas />} />
                  <Route path="mais" element={<Mais />} />
                  <Route path="mais/equipe" element={<Equipe />} />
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
