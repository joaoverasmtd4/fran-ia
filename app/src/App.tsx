import { SO_ETAPA_1 } from './lib/etapas';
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
import Financeiro from './paginas/Financeiro';
import Comissoes from './paginas/Comissoes';
import Metas from './paginas/Metas';
import Promocoes from './paginas/Promocoes';
import Mentor from './paginas/Mentor';
import WhatsApp from './paginas/WhatsApp';
import Conversas from './paginas/Conversas';
import Oportunidades from './paginas/Oportunidades';
import TapaFuro from './paginas/TapaFuro';
import Clube from './paginas/Clube';
import Fila from './paginas/Fila';
import LinkPublico from './paginas/LinkPublico';
import AgendarPublico from './paginas/AgendarPublico';
import Tv from './paginas/Tv';
import Totem from './paginas/Totem';
import NaoEncontrada from './paginas/NaoEncontrada';
import Vitrine from './paginas/Vitrine';
import MeuDia from './paginas/MeuDia';
import Recibo from './paginas/Recibo';

export default function App() {
  return (
    <BrowserRouter>
      <ProvedorSessao>
        <ProvedorBarbearia>
          <Routes>
            <Route path="/vitrine" element={<Vitrine />} />
            {!SO_ETAPA_1 && <Route path="/b/:slug" element={<AgendarPublico />} />}
            {!SO_ETAPA_1 && <Route path="/tv/:token" element={<Tv />} />}
            {!SO_ETAPA_1 && <Route path="/totem/:token" element={<Totem />} />}
            <Route path="/entrar" element={<Entrar />} />
            <Route path="/criar-conta" element={<CriarConta />} />
            <Route path="/convite/:token" element={<Convite />} />
            <Route path="/esqueci-senha" element={<EsqueciSenha />} />
            <Route path="/redefinir-senha" element={<RedefinirSenha />} />

            <Route element={<RotaProtegida />}>
              <Route path="comecar" element={<Comecar />} />

              <Route element={<RotaBarbearia />}>
                {!SO_ETAPA_1 && <Route path="mais/recibo/:id" element={<Recibo />} />}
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
                  {!SO_ETAPA_1 && (
                    <>
                      <Route path="mais/financeiro" element={<Financeiro />} />
                      <Route path="mais/meu-dia" element={<MeuDia />} />
                      <Route path="mais/comissoes" element={<Comissoes />} />
                      <Route path="mais/metas" element={<Metas />} />
                      <Route path="mais/promocoes" element={<Promocoes />} />
                      <Route path="mais/mentor" element={<Mentor />} />
                      <Route path="mais/whatsapp" element={<WhatsApp />} />
                      <Route path="mais/conversas" element={<Conversas />} />
                      <Route path="mais/oportunidades" element={<Oportunidades />} />
                      <Route path="mais/tapa-furo" element={<TapaFuro />} />
                      <Route path="mais/clube" element={<Clube />} />
                      <Route path="mais/fila" element={<Fila />} />
                      <Route path="mais/link" element={<LinkPublico />} />
                    </>
                  )}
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
