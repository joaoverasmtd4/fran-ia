import type { SupabaseClient } from '@supabase/supabase-js';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Database } from '../banco.types';
import { mensagemErro } from '../erros';
import { gerarUuid } from '../ids';
import { supabase } from '../supabase';

export type Banco = SupabaseClient<Database>;

export const FUSO_PADRAO = 'America/Sao_Paulo';

// Erro já com mensagem em português, pronta para a tela.
export class ErroDados extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = 'ErroDados';
  }
}

export function mensagemDe(erro: unknown): string {
  if (erro instanceof ErroDados) return erro.message;
  return mensagemErro(erro);
}

// Cliente do banco. Sem configuração (supabase = null) falha com mensagem clara.
export function cliente(): Banco {
  if (!supabase) throw new ErroDados('Ambiente sem configuração do banco.');
  return supabase;
}

type RespostaBanco = { data: unknown; error: unknown };

// Consulta que devolve dados: lança ErroDados se houver erro.
export async function chamar<R extends RespostaBanco>(
  consulta: PromiseLike<R>,
): Promise<NonNullable<R['data']>> {
  const resposta = await consulta;
  if (resposta.error) throw new ErroDados(mensagemErro(resposta.error));
  return resposta.data as NonNullable<R['data']>;
}

// Consulta que pode devolver null de propósito (maybeSingle, rpc sem retorno).
export async function chamarOpcional<R extends RespostaBanco>(
  consulta: PromiseLike<R>,
): Promise<R['data']> {
  const resposta = await consulta;
  if (resposta.error) throw new ErroDados(mensagemErro(resposta.error));
  return resposta.data as R['data'];
}

// Escrita sem devolver linha.
export async function executarSemRetorno(consulta: PromiseLike<{ error: unknown }>): Promise<void> {
  const resposta = await consulta;
  if (resposta.error) throw new ErroDados(mensagemErro(resposta.error));
}

// ---------- dinheiro (centavos inteiros) ----------

// Aceita número do banco ou texto digitado ("12,50" ou "1.250,00" ou "12.5").
export function paraCentavos(valor: number | string | null | undefined): number {
  let n: number;
  if (typeof valor === 'string') {
    const limpo = valor.includes(',') ? valor.replace(/\./g, '').replace(',', '.') : valor;
    n = limpo.trim() === '' ? 0 : Number(limpo);
  } else {
    n = valor ?? 0;
  }
  if (!Number.isFinite(n)) throw new ErroDados('Valor inválido.');
  return Math.round(n * 100);
}

// Para mandar ao banco (numeric(12,2)).
export function centavosParaReais(centavos: number): number {
  return centavos / 100;
}

export function somarCentavos(...valores: number[]): number {
  return valores.reduce((total, v) => total + v, 0);
}

export function formatarReais(centavos: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(centavos / 100);
}

// ---------- datas no fuso da barbearia ----------

const RE_YMD = /^\d{4}-\d{2}-\d{2}$/;
const RE_HORA = /^\d{2}:\d{2}$/;

export function ymdValido(texto: string): boolean {
  if (!RE_YMD.test(texto)) return false;
  const [y, m, d] = texto.split('-').map(Number);
  const data = new Date(Date.UTC(y, m - 1, d));
  return data.getUTCFullYear() === y && data.getUTCMonth() === m - 1 && data.getUTCDate() === d;
}

type PartesLocais = Record<string, number>;

function partesNoFuso(instante: number, fuso: string): PartesLocais {
  const formato = new Intl.DateTimeFormat('en-US', {
    timeZone: fuso,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  });
  const partes: PartesLocais = {};
  for (const p of formato.formatToParts(new Date(instante))) {
    if (p.type !== 'literal') partes[p.type] = Number(p.value);
  }
  return partes;
}

// Diferença em minutos entre o fuso e UTC naquele instante.
function deslocamentoMinutos(instante: number, fuso: string): number {
  const p = partesNoFuso(instante, fuso);
  const local = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const instanteSegundos = Math.floor(instante / 1000) * 1000;
  return (local - instanteSegundos) / 60_000;
}

export function ymdDoInstante(instante: string | Date | number, fuso: string = FUSO_PADRAO): string {
  const ms = typeof instante === 'number' ? instante : new Date(instante).getTime();
  if (!Number.isFinite(ms)) throw new ErroDados('Data inválida.');
  const p = partesNoFuso(ms, fuso);
  const mes = String(p.month).padStart(2, '0');
  const dia = String(p.day).padStart(2, '0');
  return `${p.year}-${mes}-${dia}`;
}

export function hojeNoFuso(fuso: string = FUSO_PADRAO): string {
  return ymdDoInstante(Date.now(), fuso);
}

// "2026-12-29" + "14:30" no fuso da barbearia -> instante ISO em UTC.
export function localParaIso(ymd: string, hora: string, fuso: string = FUSO_PADRAO): string {
  if (!ymdValido(ymd) || !RE_HORA.test(hora)) throw new ErroDados('Data ou hora inválida.');
  const [y, mes, dia] = ymd.split('-').map(Number);
  const [h, min] = hora.split(':').map(Number);
  if (h > 23 || min > 59) throw new ErroDados('Data ou hora inválida.');
  const naive = Date.UTC(y, mes - 1, dia, h, min);
  const primeiro = naive - deslocamentoMinutos(naive, fuso) * 60_000;
  const correto = naive - deslocamentoMinutos(primeiro, fuso) * 60_000;
  return new Date(correto).toISOString();
}

export function somarDias(ymd: string, dias: number): string {
  if (!ymdValido(ymd)) throw new ErroDados('Data inválida.');
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + dias)).toISOString().slice(0, 10);
}

// Dia da semana da data (0 = domingo), como em horarios_trabalho.dia_semana.
export function diaDaSemana(ymd: string): number {
  if (!ymdValido(ymd)) throw new ErroDados('Data inválida.');
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

// Início do dia (00:00 no fuso), em ISO UTC.
export function inicioDoDia(ymd: string, fuso: string = FUSO_PADRAO): string {
  return localParaIso(ymd, '00:00', fuso);
}

// Fim do dia exclusivo: 00:00 do dia seguinte, em ISO UTC.
export function fimDoDia(ymd: string, fuso: string = FUSO_PADRAO): string {
  return inicioDoDia(somarDias(ymd, 1), fuso);
}

export function limitesDoDia(ymd: string, fuso: string = FUSO_PADRAO): { inicio: string; fim: string } {
  return { inicio: inicioDoDia(ymd, fuso), fim: fimDoDia(ymd, fuso) };
}

// Hora "HH:mm" de um instante, no fuso da barbearia.
export function formatarHora(instante: string | Date | number, fuso: string = FUSO_PADRAO): string {
  const ms = typeof instante === 'number' ? instante : new Date(instante).getTime();
  if (!Number.isFinite(ms)) throw new ErroDados('Hora inválida.');
  const p = partesNoFuso(ms, fuso);
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`;
}

// ---------- texto ----------

// Minúsculas e sem acento, para comparar nomes.
export function dobrarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

// Telefone sempre 55 + DDD + 9 + número (o banco normaliza; aqui só tiramos o que não é dígito).
export function somenteDigitos(texto: string): string {
  return texto.replace(/\D/g, '');
}

export function novoIdTentativa(): string {
  return gerarUuid();
}

// ---------- hooks ----------

export type Consulta<T> = {
  dados: T | null;
  carregando: boolean;
  erro: string | null;
  recarregar: () => void;
};

function iguais(a: readonly unknown[] | null, b: readonly unknown[]): boolean {
  if (a === null || a.length !== b.length) return false;
  return a.every((valor, i) => Object.is(valor, b[i]));
}

// Busca ao montar e quando as dependências mudam. Resposta antiga é descartada.
// buscar = null: não busca (ex.: falta a barbearia ou a unidade).
export function useConsulta<T>(
  buscar: (() => Promise<T>) | null,
  dependencias: readonly unknown[],
): Consulta<T> {
  const [dados, setDados] = useState<T | null>(null);
  const [carregando, setCarregando] = useState<boolean>(buscar !== null);
  const [erro, setErro] = useState<string | null>(null);
  const [versao, setVersao] = useState(0);
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;
  const anterioresRef = useRef<readonly unknown[] | null>(null);

  useEffect(() => {
    if (!iguais(anterioresRef.current, dependencias)) {
      anterioresRef.current = dependencias;
      setDados(null);
    }
    const funcao = buscarRef.current;
    if (!funcao) {
      setCarregando(false);
      setErro(null);
      return;
    }
    let ativa = true;
    setCarregando(true);
    setErro(null);
    funcao().then(
      (resultado) => {
        if (!ativa) return;
        setDados(resultado);
        setCarregando(false);
      },
      (falha: unknown) => {
        if (!ativa) return;
        setErro(mensagemDe(falha));
        setCarregando(false);
      },
    );
    return () => {
      ativa = false;
    };
    // versao muda só em recarregar(); dependencias são as da chamada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versao, ...dependencias]);

  const recarregar = useCallback(() => setVersao((v) => v + 1), []);

  return { dados, carregando, erro, recarregar };
}

export type Acao<A extends unknown[], R> = {
  executar: (...args: A) => Promise<R | undefined>;
  executando: boolean;
  erro: string | null;
  limparErro: () => void;
};

// Executa uma escrita. Toque duplo enquanto roda é ignorado (devolve undefined).
// undefined também quando falha: confira `erro`.
export function useAcao<A extends unknown[], R>(acao: (...args: A) => Promise<R>): Acao<A, R> {
  const [executando, setExecutando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const emCursoRef = useRef(false);
  const vivoRef = useRef(true);
  const acaoRef = useRef(acao);
  acaoRef.current = acao;

  useEffect(() => {
    vivoRef.current = true;
    return () => {
      vivoRef.current = false;
    };
  }, []);

  const executar = useCallback(async (...args: A): Promise<R | undefined> => {
    if (emCursoRef.current) return undefined;
    emCursoRef.current = true;
    setExecutando(true);
    setErro(null);
    try {
      return await acaoRef.current(...args);
    } catch (falha) {
      if (vivoRef.current) setErro(mensagemDe(falha));
      return undefined;
    } finally {
      emCursoRef.current = false;
      if (vivoRef.current) setExecutando(false);
    }
  }, []);

  const limparErro = useCallback(() => setErro(null), []);

  return { executar, executando, erro, limparErro };
}
