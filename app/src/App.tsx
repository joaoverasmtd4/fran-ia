import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProvedorSessao } from './lib/sessao';
import RotaProtegida from './componentes/RotaProtegida';
import Layout from './componentes/Layout';
import Entrar from './paginas/Entrar';
import EsqueciSenha from './paginas/EsqueciSenha';
import RedefinirSenha from './paginas/RedefinirSenha';
import { Agenda, Clientes, Comandas, Inicio } from './paginas/Espacos';
import Mais from './paginas/Mais';
import NaoEncontrada from './paginas/NaoEncontrada';

export default function App() {
  return (
    <BrowserRouter>
      <ProvedorSessao>
        <Routes>
          <Route path="/entrar" element={<Entrar />} />
          <Route path="/esqueci-senha" element={<EsqueciSenha />} />
          <Route path="/redefinir-senha" element={<RedefinirSenha />} />

          <Route element={<RotaProtegida />}>
            <Route element={<Layout />}>
              <Route index element={<Inicio />} />
              <Route path="agenda" element={<Agenda />} />
              <Route path="clientes" element={<Clientes />} />
              <Route path="comandas" element={<Comandas />} />
              <Route path="mais" element={<Mais />} />
            </Route>
          </Route>

          <Route path="*" element={<NaoEncontrada />} />
        </Routes>
      </ProvedorSessao>
    </BrowserRouter>
  );
}
