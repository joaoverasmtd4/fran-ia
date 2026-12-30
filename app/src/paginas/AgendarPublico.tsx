import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { Aviso, Botao, ListraPoste } from '../componentes/kit';
import { pedirPublico, type ComHorario, type DadosPublicos } from '../lib/dados/publico';
import { useConsulta } from '../lib/dados/util';
import Marcado from './publico/Marcado';
import Marcar from './publico/Marcar';
import Meus from './publico/Meus';
import Placa from './publico/Placa';

// O código do horário vai depois do # para não aparecer em registro de servidor. "#meus" = meus horários.
const lerCodigo = (hash: string) => new URLSearchParams(hash.slice(1)).get('c');

function Pagina({ slug, inicial, meus }: { slug: string; inicial: string | null; meus: boolean }) {
  const ir = useNavigate();
  const [codigo, setCodigo] = useState(inicial);
  const [marcado, setMarcado] = useState<ComHorario | null>(null);
  const [novo, setNovo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [vez, setVez] = useState(0);
  const visao = codigo ? 'codigo' : 'marcar';
  const consulta = useConsulta<DadosPublicos | ComHorario>(
    marcado ? null : () => pedirPublico(codigo ? { acao: 'consultar', slug, codigo } : { acao: 'dados', slug }),
    [slug, visao, vez],
  );
  const recebido = consulta.dados;
  const horario = marcado ?? (recebido && 'agendamento' in recebido ? recebido : null);
  const dados = recebido && 'servicos' in recebido ? recebido : null;

  function outro() {
    window.history.replaceState(window.history.state, '', window.location.pathname);
    setMarcado(null);
    setCodigo(null);
    setNovo(false);
    setVez((v) => v + 1);
  }

  return (
    <Placa casa={horario?.barbearia ?? dados?.barbearia ?? null} ocupado={ocupado || consulta.carregando}>
      {consulta.carregando && !horario && <p className="text-aco-forte">Carregando…</p>}
      {consulta.erro && !horario && (
        <>
          <Aviso tipo="erro" onTentar={consulta.recarregar}>{consulta.erro}</Aviso>
          {codigo && <button type="button" onClick={outro} className="min-h-12 text-azul-poste underline">Marcar um horário</button>}
        </>
      )}
      {meus && dados ? (
        dados.exige_codigo ? (
          <Meus slug={slug} onOcupado={setOcupado} onMarcar={() => ir({ hash: '' })} />
        ) : (
          <>
            <Aviso>Para ver ou cancelar, use o link que apareceu quando você marcou, ou fale com a barbearia.</Aviso>
            <Botao largo onClick={() => ir({ hash: '' })}>Marcar um horário</Botao>
          </>
        )
      ) : horario && codigo ? (
        <Marcado dados={horario} codigo={codigo} novo={novo} onMudou={setMarcado} onOutro={outro} />
      ) : (
        dados && !codigo && !meus && (
          <Marcar
            dados={dados}
            onMeus={() => ir({ hash: 'meus' })}
            onOcupado={setOcupado}
            onMarcado={(d, c) => {
              window.history.replaceState(window.history.state, '', `${window.location.pathname}#c=${c}`);
              setMarcado(d);
              setCodigo(c);
              setNovo(true);
              window.scrollTo(0, 0);
            }}
          />
        )
      )}
    </Placa>
  );
}

export default function AgendarPublico() {
  const { slug = '' } = useParams();
  const { hash } = useLocation();
  if (!slug) return <ListraPoste />;
  return <Pagina key={`${slug}${hash}`} slug={slug} inicial={lerCodigo(hash)} meus={hash === '#meus'} />;
}
