import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Database } from '../lib/banco.types';
import { ESTILO_BOTAO, ESTILO_CAMPO } from '../componentes/CartaoAutenticacao';
import { EstadoErro, EstadoVazio, ESTILO_BOTAO_SECUNDARIO } from '../componentes/Estados';
import { rotuloPapel, useBarbearia } from '../lib/barbearia';
import { mensagemErro } from '../lib/erros';
import { useSessao } from '../lib/sessao';
import { ambienteConfigurado, supabase } from '../lib/supabase';

type Tabelas = Database['public']['Tables'];
type Barbeiro = Pick<Tabelas['barbeiros']['Row'], 'id' | 'barbearia_id' | 'nome' | 'telefone' | 'cor' | 'ativo'>;
type Membro = Pick<Tabelas['membros']['Row'], 'id' | 'user_id' | 'papel' | 'barbeiro_id'>;
type ConvitePendente = Pick<
  Tabelas['convites']['Row'],
  'id' | 'papel' | 'barbeiro_id' | 'expira_em' | 'usado_em' | 'revogado_em' | 'criado_em'
>;

const DIAS_CONVITE = 7;
const ESTILO_CARTAO = 'flex flex-col gap-3 rounded-xl border border-borda bg-superficie p-4';
const ESTILO_LINHA = 'flex min-h-[44px] flex-wrap items-center justify-between gap-2 border-t border-borda pt-3';

function dataCurta(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

export default function Equipe() {
  const { atual, ehDono, ehGestor } = useBarbearia();
  const { usuario } = useSessao();
  const barbeariaId = atual?.barbearia_id ?? null;
  const nomeBarbearia = atual?.nome ?? 'sua barbearia';

  const [barbeiros, setBarbeiros] = useState<Barbeiro[]>([]);
  const [membros, setMembros] = useState<Membro[]>([]);
  const [convites, setConvites] = useState<ConvitePendente[]>([]);
  const [carregandoEquipe, setCarregandoEquipe] = useState(true);
  const [erroEquipe, setErroEquipe] = useState<string | null>(null);

  // Novo barbeiro
  const [novoNome, setNovoNome] = useState('');
  const [novoTelefone, setNovoTelefone] = useState('');
  const [salvandoBarbeiro, setSalvandoBarbeiro] = useState(false);
  const [erroBarbeiro, setErroBarbeiro] = useState<string | null>(null);

  // Acessos
  const [confirmarRemocao, setConfirmarRemocao] = useState<string | null>(null);
  const [removendo, setRemovendo] = useState<string | null>(null);
  const [erroAcesso, setErroAcesso] = useState<string | null>(null);

  // Convidar
  const [papelConvite, setPapelConvite] = useState<string>('recepcao');
  const [barbeiroConvite, setBarbeiroConvite] = useState('');
  const [gerando, setGerando] = useState(false);
  const [erroConvite, setErroConvite] = useState<string | null>(null);
  const [linkGerado, setLinkGerado] = useState<string | null>(null);
  const [avisoCopia, setAvisoCopia] = useState<string | null>(null);
  const campoLinkRef = useRef<HTMLInputElement>(null);

  // Convites pendentes
  const [revogando, setRevogando] = useState<string | null>(null);
  const [erroRevogar, setErroRevogar] = useState<string | null>(null);

  const carregarEquipe = useCallback(async (): Promise<void> => {
    if (!supabase || !barbeariaId) {
      setCarregandoEquipe(false);
      return;
    }
    setCarregandoEquipe(true);
    setErroEquipe(null);
    try {
      const [resBarbeiros, resMembros, resConvites] = await Promise.all([
        supabase
          .from('barbeiros')
          .select('id, barbearia_id, nome, telefone, cor, ativo')
          .eq('barbearia_id', barbeariaId)
          .order('nome'),
        supabase.from('membros').select('id, user_id, papel, barbeiro_id').eq('barbearia_id', barbeariaId),
        supabase
          .from('convites')
          .select('id, papel, barbeiro_id, expira_em, usado_em, revogado_em, criado_em')
          .eq('barbearia_id', barbeariaId)
          .is('usado_em', null)
          .is('revogado_em', null)
          .order('criado_em', { ascending: false }),
      ]);
      const erro = resBarbeiros.error ?? resMembros.error ?? resConvites.error;
      if (erro) {
        setErroEquipe(mensagemErro(erro));
        return;
      }
      const agora = Date.now();
      setBarbeiros(resBarbeiros.data ?? []);
      setMembros(resMembros.data ?? []);
      setConvites((resConvites.data ?? []).filter((c) => new Date(c.expira_em).getTime() > agora));
    } catch {
      setErroEquipe(mensagemErro(null));
    } finally {
      setCarregandoEquipe(false);
    }
  }, [barbeariaId]);

  useEffect(() => {
    if (ehGestor) void carregarEquipe();
  }, [ehGestor, carregarEquipe]);

  if (!ehGestor) {
    return (
      <section className={ESTILO_CARTAO}>
        <p className="text-texto-suave">Seu perfil não tem acesso a esta tela.</p>
      </section>
    );
  }

  const papeisConvite = ehDono ? ['gerente', 'barbeiro', 'recepcao'] : ['barbeiro', 'recepcao'];
  const barbeirosSemAcesso = barbeiros.filter(
    (b) => b.ativo && !membros.some((m) => m.barbeiro_id === b.id),
  );
  const nomeDoBarbeiro = (id: string | null) => barbeiros.find((b) => b.id === id)?.nome ?? null;
  const textoWhatsapp = linkGerado
    ? `Você foi convidado para a equipe da ${nomeBarbearia} na Fran IA: ${linkGerado}`
    : '';

  async function adicionarBarbeiro(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!supabase || !barbeariaId || salvandoBarbeiro) return;
    const nomeLimpo = novoNome.trim();
    if (!nomeLimpo) {
      setErroBarbeiro('Informe o nome do barbeiro.');
      return;
    }
    setSalvandoBarbeiro(true);
    setErroBarbeiro(null);
    try {
      let telefone: string | undefined;
      if (novoTelefone.trim()) {
        const { data: tel, error: erroTel } = await supabase.rpc('normalizar_telefone', {
          telefone: novoTelefone.trim(),
        });
        if (erroTel || !tel) {
          setErroBarbeiro(mensagemErro(erroTel));
          return;
        }
        telefone = tel;
      }
      const { error } = await supabase
        .from('barbeiros')
        .insert({ barbearia_id: barbeariaId, nome: nomeLimpo, telefone });
      if (error) {
        setErroBarbeiro(mensagemErro(error));
        return;
      }
      setNovoNome('');
      setNovoTelefone('');
      await carregarEquipe();
    } catch {
      setErroBarbeiro(mensagemErro(null));
    } finally {
      setSalvandoBarbeiro(false);
    }
  }

  async function removerAcesso(id: string) {
    if (!supabase || removendo) return;
    setRemovendo(id);
    setErroAcesso(null);
    try {
      const { error } = await supabase.from('membros').delete().eq('id', id);
      if (error) {
        setErroAcesso(mensagemErro(error));
        return;
      }
      setConfirmarRemocao(null);
      await carregarEquipe();
    } catch {
      setErroAcesso(mensagemErro(null));
    } finally {
      setRemovendo(null);
    }
  }

  async function gerarConvite(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!supabase || !barbeariaId || gerando) return;
    if (papelConvite === 'barbeiro' && !barbeiroConvite) {
      setErroConvite('Escolha o barbeiro.');
      return;
    }
    setGerando(true);
    setErroConvite(null);
    setAvisoCopia(null);
    setLinkGerado(null);
    try {
      const { data, error } = await supabase.rpc('criar_convite', {
        p_barbearia: barbeariaId,
        p_papel: papelConvite,
        p_barbeiro: papelConvite === 'barbeiro' ? barbeiroConvite : undefined,
        p_dias: DIAS_CONVITE,
      });
      if (error || !data) {
        setErroConvite(mensagemErro(error));
        return;
      }
      setLinkGerado(`${window.location.origin}/convite/${data}`);
      setBarbeiroConvite('');
      await carregarEquipe();
    } catch {
      setErroConvite(mensagemErro(null));
    } finally {
      setGerando(false);
    }
  }

  async function copiarLink() {
    if (!linkGerado) return;
    try {
      await navigator.clipboard.writeText(linkGerado);
      setAvisoCopia('Link copiado.');
    } catch {
      setAvisoCopia('Não foi possível copiar. Selecione o link e copie.');
      campoLinkRef.current?.select();
    }
  }

  async function revogarConvite(id: string) {
    if (!supabase || revogando) return;
    setRevogando(id);
    setErroRevogar(null);
    try {
      const { error } = await supabase.rpc('revogar_convite', { p_convite: id });
      if (error) {
        setErroRevogar(mensagemErro(error));
        return;
      }
      await carregarEquipe();
    } catch {
      setErroRevogar(mensagemErro(null));
    } finally {
      setRevogando(null);
    }
  }

  if (erroEquipe && !carregandoEquipe && barbeiros.length === 0 && membros.length === 0) {
    return <EstadoErro mensagem={erroEquipe} onTentar={() => void carregarEquipe()} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {erroEquipe && <EstadoErro mensagem={erroEquipe} onTentar={() => void carregarEquipe()} />}
      {carregandoEquipe && (
        <p role="status" className="text-sm text-texto-suave">
          Atualizando a equipe…
        </p>
      )}

      {/* Barbeiros */}
      <section aria-labelledby="titulo-barbeiros" className={ESTILO_CARTAO}>
        <h2 id="titulo-barbeiros" className="text-base font-semibold">
          Barbeiros
        </h2>
        {barbeiros.length === 0 ? (
          <EstadoVazio texto="Nenhum barbeiro cadastrado ainda." />
        ) : (
          <ul className="flex flex-col">
            {barbeiros.map((b) => (
              <li key={b.id} className={ESTILO_LINHA}>
                <span className="min-w-0 flex-1 break-words">{b.nome}</span>
                <span className="text-sm text-texto-suave">{b.ativo ? 'Ativo' : 'Inativo'}</span>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={adicionarBarbeiro} className="flex flex-col gap-3 border-t border-borda pt-3">
          <h3 className="text-sm font-semibold">Novo barbeiro</h3>
          <div>
            <label htmlFor="novo-nome" className="text-sm text-texto-suave">
              Nome *
            </label>
            <input
              id="novo-nome"
              type="text"
              required
              value={novoNome}
              onChange={(e) => setNovoNome(e.target.value)}
              disabled={salvandoBarbeiro}
              className={ESTILO_CAMPO}
            />
          </div>
          <div>
            <label htmlFor="novo-telefone" className="text-sm text-texto-suave">
              Telefone (opcional)
            </label>
            <input
              id="novo-telefone"
              type="tel"
              value={novoTelefone}
              onChange={(e) => setNovoTelefone(e.target.value)}
              disabled={salvandoBarbeiro}
              className={ESTILO_CAMPO}
            />
          </div>
          {erroBarbeiro && (
            <p role="alert" className="text-sm text-erro">
              {erroBarbeiro}
            </p>
          )}
          <button type="submit" disabled={!ambienteConfigurado || salvandoBarbeiro} className={ESTILO_BOTAO}>
            {salvandoBarbeiro ? 'Salvando…' : 'Adicionar barbeiro'}
          </button>
        </form>
      </section>

      {/* Acessos */}
      <section aria-labelledby="titulo-acessos" className={ESTILO_CARTAO}>
        <h2 id="titulo-acessos" className="text-base font-semibold">
          Acessos
        </h2>
        {erroAcesso && (
          <p role="alert" className="text-sm text-erro">
            {erroAcesso}
          </p>
        )}
        {membros.length === 0 ? (
          <EstadoVazio texto="Nenhum acesso encontrado." />
        ) : (
          <ul className="flex flex-col">
            {membros.map((m) => {
              const nomeBarb = nomeDoBarbeiro(m.barbeiro_id);
              const ehVoce = m.user_id === usuario?.id;
              const emConfirmacao = confirmarRemocao === m.id;
              return (
                <li key={m.id} className="flex flex-col gap-2 border-t border-borda py-3 first:border-t-0 first:pt-0">
                  <p className="break-words">
                    <span className="font-semibold">{rotuloPapel(m.papel)}</span>
                    {nomeBarb && <span className="text-texto-suave"> · {nomeBarb}</span>}
                    {ehVoce && <span className="text-texto-suave"> (você)</span>}
                  </p>
                  {emConfirmacao ? (
                    <div className="flex flex-col gap-2">
                      <p className="text-sm text-texto">Remover este acesso da equipe?</p>
                      <button
                        type="button"
                        onClick={() => void removerAcesso(m.id)}
                        disabled={removendo === m.id}
                        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-erro px-4 font-semibold text-sobre-destaque disabled:opacity-60"
                      >
                        {removendo === m.id ? 'Removendo…' : 'Confirmar remoção'}
                      </button>
                      <button type="button" onClick={() => setConfirmarRemocao(null)} className={ESTILO_BOTAO_SECUNDARIO}>
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => setConfirmarRemocao(m.id)} className={ESTILO_BOTAO_SECUNDARIO}>
                      Remover acesso
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Convidar */}
      <section aria-labelledby="titulo-convidar" className={ESTILO_CARTAO}>
        <h2 id="titulo-convidar" className="text-base font-semibold">
          Convidar
        </h2>
        <form onSubmit={gerarConvite} className="flex flex-col gap-3">
          <div>
            <label htmlFor="papel-convite" className="text-sm text-texto-suave">
              Papel
            </label>
            <select
              id="papel-convite"
              value={papelConvite}
              onChange={(e) => setPapelConvite(e.target.value)}
              disabled={gerando}
              className={ESTILO_CAMPO}
            >
              {papeisConvite.map((p) => (
                <option key={p} value={p}>
                  {rotuloPapel(p)}
                </option>
              ))}
            </select>
          </div>

          {papelConvite === 'barbeiro' && (
            <div>
              <label htmlFor="barbeiro-convite" className="text-sm text-texto-suave">
                Barbeiro
              </label>
              {barbeirosSemAcesso.length === 0 ? (
                <p className="mt-1 text-sm text-texto-suave">Todos os barbeiros ativos já têm acesso.</p>
              ) : (
                <select
                  id="barbeiro-convite"
                  value={barbeiroConvite}
                  onChange={(e) => setBarbeiroConvite(e.target.value)}
                  disabled={gerando}
                  className={ESTILO_CAMPO}
                >
                  <option value="">Escolha um barbeiro</option>
                  {barbeirosSemAcesso.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nome}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <p className="text-sm text-texto-suave">O convite vale {DIAS_CONVITE} dias.</p>

          {erroConvite && (
            <p role="alert" className="text-sm text-erro">
              {erroConvite}
            </p>
          )}

          <button type="submit" disabled={!ambienteConfigurado || gerando} className={ESTILO_BOTAO}>
            {gerando ? 'Gerando convite…' : 'Gerar link'}
          </button>
        </form>

        {linkGerado && (
          <div className="flex flex-col gap-3 rounded-lg border border-destaque/40 bg-fundo p-3">
            <p className="text-sm font-semibold">Link do convite</p>
            <p className="text-sm text-erro">Guarde o link agora: ele só aparece uma vez.</p>
            <input
              ref={campoLinkRef}
              readOnly
              value={linkGerado}
              aria-label="Link do convite"
              onFocus={(e) => e.currentTarget.select()}
              className="min-h-[44px] w-full rounded-lg border border-borda bg-superficie px-3 text-sm text-texto"
            />
            <button type="button" onClick={() => void copiarLink()} className={ESTILO_BOTAO_SECUNDARIO}>
              Copiar
            </button>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(textoWhatsapp)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-destaque px-4 font-semibold text-sobre-destaque"
            >
              Enviar no WhatsApp
            </a>
            {avisoCopia && (
              <p role="status" className="text-sm text-texto-suave">
                {avisoCopia}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Convites pendentes */}
      <section aria-labelledby="titulo-pendentes" className={ESTILO_CARTAO}>
        <h2 id="titulo-pendentes" className="text-base font-semibold">
          Convites pendentes
        </h2>
        {erroRevogar && (
          <p role="alert" className="text-sm text-erro">
            {erroRevogar}
          </p>
        )}
        {convites.length === 0 ? (
          <EstadoVazio texto="Nenhum convite pendente." />
        ) : (
          <ul className="flex flex-col">
            {convites.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 border-t border-borda py-3 first:border-t-0 first:pt-0">
                <p className="break-words">
                  <span className="font-semibold">{rotuloPapel(c.papel)}</span>
                  {c.barbeiro_id && nomeDoBarbeiro(c.barbeiro_id) && (
                    <span className="text-texto-suave"> · {nomeDoBarbeiro(c.barbeiro_id)}</span>
                  )}
                  <span className="text-texto-suave"> · vence em {dataCurta(c.expira_em)}</span>
                </p>
                <button
                  type="button"
                  onClick={() => void revogarConvite(c.id)}
                  disabled={revogando === c.id}
                  className={ESTILO_BOTAO_SECUNDARIO}
                >
                  {revogando === c.id ? 'Cancelando…' : 'Cancelar convite'}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
