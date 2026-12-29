import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { Database } from './banco.types';
import { MSG_FALHA, mensagemErro } from './erros';
import { useSessao } from './sessao';
import { supabase } from './supabase';

export type LinhaBarbearia = Database['public']['Functions']['minhas_barbearias']['Returns'][number];

type ValorBarbearia = {
  lista: LinhaBarbearia[];
  atual: LinhaBarbearia | null;
  papel: string | null;
  barbeiro_id: string | null;
  ehGestor: boolean;
  ehDono: boolean;
  carregando: boolean;
  erro: string | null;
  recarregar: () => Promise<string | null>;
  trocar: (id: string) => void;
};

const CHAVE_ATUAL = 'fran_barbearia_atual';

export const ROTULOS_PAPEL: Record<string, string> = {
  dono: 'Dono',
  gerente: 'Gerente',
  barbeiro: 'Barbeiro',
  recepcao: 'Recepção',
};

export function rotuloPapel(papel: string | null | undefined): string {
  return (papel && ROTULOS_PAPEL[papel]) || 'Sem papel';
}

// Dias de teste restantes, ou null quando não está em teste ou já venceu.
export function diasRestantesTeste(linha: LinhaBarbearia | null): number | null {
  if (!linha || linha.status !== 'teste' || !linha.teste_ate) return null;
  const restante = new Date(linha.teste_ate).getTime() - Date.now();
  if (!(restante > 0)) return null;
  return Math.ceil(restante / 86_400_000);
}

function lerAtualSalva(): string | null {
  try {
    return localStorage.getItem(CHAVE_ATUAL);
  } catch {
    return null;
  }
}

function guardarAtual(id: string): void {
  try {
    localStorage.setItem(CHAVE_ATUAL, id);
  } catch {
    // Sem armazenamento: a escolha vale só nesta sessão.
  }
}

const ContextoBarbearia = createContext<ValorBarbearia | null>(null);

export function ProvedorBarbearia({ children }: { children: ReactNode }) {
  const { usuario } = useSessao();
  const usuarioId = usuario?.id ?? null;

  const [lista, setLista] = useState<LinhaBarbearia[]>([]);
  const [atualId, setAtualId] = useState<string | null>(lerAtualSalva);
  const [carregando, setCarregando] = useState<boolean>(usuarioId !== null);
  const [erro, setErro] = useState<string | null>(null);

  const recarregar = useCallback(async (): Promise<string | null> => {
    if (!supabase || !usuarioId) {
      setLista([]);
      setErro(null);
      setCarregando(false);
      return null;
    }
    setCarregando(true);
    try {
      const { data, error } = await supabase.rpc('minhas_barbearias');
      if (error) {
        const mensagem = mensagemErro(error);
        setErro(mensagem);
        return mensagem;
      }
      setLista(data ?? []);
      setErro(null);
      return null;
    } catch {
      setErro(MSG_FALHA);
      return MSG_FALHA;
    } finally {
      setCarregando(false);
    }
  }, [usuarioId]);

  useEffect(() => {
    void recarregar();
  }, [recarregar]);

  const trocar = useCallback((id: string) => {
    guardarAtual(id);
    setAtualId(id);
  }, []);

  const valor = useMemo<ValorBarbearia>(() => {
    const atual = lista.find((linha) => linha.barbearia_id === atualId) ?? lista[0] ?? null;
    const papel = atual?.papel ?? null;
    return {
      lista,
      atual,
      papel,
      barbeiro_id: atual?.barbeiro_id ?? null,
      ehDono: papel === 'dono',
      ehGestor: papel === 'dono' || papel === 'gerente',
      carregando,
      erro,
      recarregar,
      trocar,
    };
  }, [lista, atualId, carregando, erro, recarregar, trocar]);

  return <ContextoBarbearia.Provider value={valor}>{children}</ContextoBarbearia.Provider>;
}

export function useBarbearia(): ValorBarbearia {
  const valor = useContext(ContextoBarbearia);
  if (!valor) {
    throw new Error('useBarbearia precisa estar dentro de ProvedorBarbearia.');
  }
  return valor;
}
