import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { ambienteConfigurado, supabase } from './supabase';
import ListraPoste from '../componentes/kit/ListraPoste';

type ValorSessao = {
  usuario: User | null;
  carregando: boolean;
  entrar: (email: string, senha: string) => Promise<string | null>;
  sair: () => Promise<void>;
};

const ContextoSessao = createContext<ValorSessao | null>(null);

export function ProvedorSessao({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<User | null>(null);
  const [carregando, setCarregando] = useState<boolean>(ambienteConfigurado);

  useEffect(() => {
    // Sem ambiente: usuario = null e carregando = false (estado inicial já cobre isso).
    if (!supabase) return;

    let ativo = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!ativo) return;
        setUsuario(data.session?.user ?? null);
        setCarregando(false);
      })
      .catch(() => {
        if (!ativo) return;
        setUsuario(null);
        setCarregando(false);
      });

    const { data: assinatura } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      if (ativo) setUsuario(sessao?.user ?? null);
    });

    return () => {
      ativo = false;
      assinatura.subscription.unsubscribe();
    };
  }, []);

  const entrar = useCallback(async (email: string, senha: string): Promise<string | null> => {
    if (!supabase) return 'Ambiente ainda não configurado.';

    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (!error) return null;

    if (/invalid login credentials/i.test(error.message)) {
      return 'E-mail ou senha incorretos.';
    }
    return 'Não foi possível entrar. Tente de novo.';
  }, []);

  const sair = useCallback(async (): Promise<void> => {
    if (supabase) await supabase.auth.signOut();
    setUsuario(null);
  }, []);

  const valor = useMemo<ValorSessao>(
    () => ({ usuario, carregando, entrar, sair }),
    [usuario, carregando, entrar, sair],
  );

  return (
    <ContextoSessao.Provider value={valor}>
      {carregando ? (
        <div className="min-h-dvh">
          <ListraPoste andando rotulo="Carregando" />
          <p role="status" className="p-4 text-aco-forte">
            Carregando…
          </p>
        </div>
      ) : (
        children
      )}
    </ContextoSessao.Provider>
  );
}

export function useSessao(): ValorSessao {
  const valor = useContext(ContextoSessao);
  if (!valor) {
    throw new Error('useSessao precisa estar dentro de ProvedorSessao.');
  }
  return valor;
}
