import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import TelaEntrada from '../componentes/TelaEntrada';
import { Aviso, Botao, ListraPoste } from '../componentes/kit';
import { rotuloPapel, useBarbearia } from '../lib/barbearia';
import { guardarConvitePendente, limparConvitePendente } from '../lib/convitePendente';
import { mensagemErro } from '../lib/erros';
import { useSessao } from '../lib/sessao';
import { ambienteConfigurado, supabase } from '../lib/supabase';

type DadosConvite = { valido: boolean; papel: string | null; barbearia: string | null };

// ver_convite devolve JSON: { valido, papel?, barbearia? }. A barbearia pode vir como texto ou objeto com nome.
function lerConvite(dados: unknown): DadosConvite {
  const d = (dados ?? {}) as { valido?: unknown; papel?: unknown; barbearia?: unknown };
  let nomeBarbearia: string | null = null;
  if (typeof d.barbearia === 'string') {
    nomeBarbearia = d.barbearia;
  } else if (d.barbearia && typeof d.barbearia === 'object') {
    const nome = (d.barbearia as { nome?: unknown }).nome;
    if (typeof nome === 'string') nomeBarbearia = nome;
  }
  return {
    valido: d.valido === true,
    papel: typeof d.papel === 'string' ? d.papel : null,
    barbearia: nomeBarbearia,
  };
}

export default function Convite() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const { usuario } = useSessao();
  const { recarregar, trocar } = useBarbearia();

  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState<string | null>(null);
  const [convite, setConvite] = useState<DadosConvite | null>(null);
  const [aceitando, setAceitando] = useState(false);
  const [erroAceite, setErroAceite] = useState<string | null>(null);

  const carregar = useCallback(async (): Promise<void> => {
    if (!supabase) {
      setErroCarga('Ambiente ainda não configurado.');
      setCarregando(false);
      return;
    }
    setCarregando(true);
    setErroCarga(null);
    try {
      const { data, error } = await supabase.rpc('ver_convite', { p_token: token });
      if (error) {
        setErroCarga(mensagemErro(error));
      } else {
        setConvite(lerConvite(data));
      }
    } catch {
      setErroCarga(mensagemErro(null));
    } finally {
      setCarregando(false);
    }
  }, [token]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function aceitar() {
    if (!supabase || aceitando) return;
    setAceitando(true);
    setErroAceite(null);
    try {
      const { data, error } = await supabase.rpc('aceitar_convite', { p_token: token });
      if (error || !data) {
        setErroAceite(mensagemErro(error));
        return;
      }
      // Se a lista não recarregar, a rota de barbearias mostra o erro com "Tentar de novo".
      await recarregar();
      trocar(data);
      limparConvitePendente();
      navigate('/', { replace: true });
    } catch {
      setErroAceite(mensagemErro(null));
    } finally {
      setAceitando(false);
    }
  }

  function guardarParaDepois() {
    guardarConvitePendente(token);
  }

  let conteudo;
  if (carregando) {
    conteudo = (
      <div>
        <p role="status" className="mb-2 text-aco-forte">
          Conferindo o convite…
        </p>
        <ListraPoste andando rotulo="Conferindo o convite" />
      </div>
    );
  } else if (erroCarga) {
    conteudo = (
      <Aviso tipo="erro" onTentar={() => void carregar()}>
        {erroCarga}
      </Aviso>
    );
  } else if (!convite || !convite.valido) {
    conteudo = (
      <div className="flex flex-col gap-4">
        <Aviso tipo="erro">Convite inválido ou vencido.</Aviso>
        <Botao variante="secundario" largo para="/entrar">
          Ir para entrar
        </Botao>
      </div>
    );
  } else {
    const destino = convite.barbearia ? `da ${convite.barbearia}` : 'de uma barbearia';
    conteudo = (
      <div className="flex flex-col gap-4">
        <p>
          Você foi convidado para a equipe {destino} como <strong>{rotuloPapel(convite.papel)}</strong>.
        </p>

        {usuario ? (
          <>
            <Botao largo onClick={() => void aceitar()} disabled={!ambienteConfigurado} carregando={aceitando}>
              {aceitando ? 'Aceitando…' : 'Aceitar convite'}
            </Botao>
            {erroAceite && <Aviso tipo="erro">{erroAceite}</Aviso>}
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <Botao largo para="/entrar" onClick={guardarParaDepois}>
              Entrar
            </Botao>
            <Botao variante="secundario" largo para="/criar-conta" onClick={guardarParaDepois}>
              Criar conta
            </Botao>
          </div>
        )}
      </div>
    );
  }

  return (
    <TelaEntrada titulo="Convite da equipe">
      {conteudo}
      {convite?.valido !== false && (
        <Botao variante="texto" para="/entrar" className="mt-4">
          Voltar para entrar
        </Botao>
      )}
    </TelaEntrada>
  );
}
