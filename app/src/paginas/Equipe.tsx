import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Database } from '../lib/banco.types';
import { Aviso, Bolinha, Botao, Campo, Linha, ListraPoste, Selecao, Vazio } from '../componentes/kit';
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
const ESTILO_SECAO = 'flex flex-col gap-4 border-t border-linha pt-4 first:border-t-0 first:pt-0';
const ESTILO_TITULO = 'font-placa text-titulo font-semibold';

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
    return <Vazio titulo="Sem acesso" texto="Seu perfil não tem acesso a esta tela." />;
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
    return (
      <Aviso tipo="erro" onTentar={() => void carregarEquipe()}>
        {erroEquipe}
      </Aviso>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {erroEquipe && (
        <Aviso tipo="erro" onTentar={() => void carregarEquipe()}>
          {erroEquipe}
        </Aviso>
      )}
      {carregandoEquipe && (
        <div>
          <p role="status" className="mb-1 text-apoio text-aco-forte">
            Atualizando a equipe…
          </p>
          <ListraPoste andando rotulo="Atualizando a equipe" />
        </div>
      )}

      {/* Barbeiros */}
      <section aria-labelledby="titulo-barbeiros" className={ESTILO_SECAO}>
        <h2 id="titulo-barbeiros" className={ESTILO_TITULO}>
          Barbeiros
        </h2>
        {barbeiros.length === 0 ? (
          <p className="text-aco-forte">Nenhum barbeiro cadastrado. Adicione o primeiro abaixo.</p>
        ) : (
          <ul className="divide-y divide-linha border-y border-linha">
            {barbeiros.map((b) => (
              <li key={b.id}>
                <Linha
                  inicio={<Bolinha nome={b.nome} cor={b.cor} />}
                  titulo={b.nome}
                  valor={<span className="text-apoio text-aco-forte">{b.ativo ? 'Ativo' : 'Inativo'}</span>}
                />
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={adicionarBarbeiro} className="flex flex-col gap-4 pt-2">
          <h3 className="font-semibold">Novo barbeiro</h3>
          <Campo
            rotulo="Nome"
            id="novo-nome"
            required
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            disabled={salvandoBarbeiro}
          />
          <Campo
            tipo="telefone"
            rotulo="Telefone (opcional)"
            id="novo-telefone"
            placeholder="(47) 98888-7777"
            valor={novoTelefone}
            onValor={setNovoTelefone}
            disabled={salvandoBarbeiro}
          />
          {erroBarbeiro && <Aviso tipo="erro">{erroBarbeiro}</Aviso>}
          <Botao type="submit" largo disabled={!ambienteConfigurado} carregando={salvandoBarbeiro}>
            {salvandoBarbeiro ? 'Salvando…' : 'Adicionar barbeiro'}
          </Botao>
        </form>
      </section>

      {/* Acessos */}
      <section aria-labelledby="titulo-acessos" className={ESTILO_SECAO}>
        <h2 id="titulo-acessos" className={ESTILO_TITULO}>
          Acessos
        </h2>
        {erroAcesso && <Aviso tipo="erro">{erroAcesso}</Aviso>}
        {membros.length === 0 ? (
          <p className="text-aco-forte">Nenhum acesso encontrado.</p>
        ) : (
          <ul className="divide-y divide-linha border-y border-linha">
            {membros.map((m) => {
              const nomeBarb = nomeDoBarbeiro(m.barbeiro_id);
              const ehVoce = m.user_id === usuario?.id;
              const emConfirmacao = confirmarRemocao === m.id;
              return (
                <li key={m.id}>
                  <Linha
                    titulo={`${rotuloPapel(m.papel)}${ehVoce ? ' (você)' : ''}`}
                    apoio={nomeBarb}
                    valor={
                      !emConfirmacao && (
                        <Botao variante="texto" onClick={() => setConfirmarRemocao(m.id)}>
                          Remover acesso
                        </Botao>
                      )
                    }
                  />
                  {emConfirmacao && (
                    <div className="flex flex-col gap-2 pb-4">
                      <p>Remover este acesso da equipe?</p>
                      <Botao variante="perigo" largo onClick={() => void removerAcesso(m.id)} carregando={removendo === m.id}>
                        {removendo === m.id ? 'Removendo…' : 'Confirmar remoção'}
                      </Botao>
                      <Botao variante="secundario" largo onClick={() => setConfirmarRemocao(null)}>
                        Cancelar
                      </Botao>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Convidar */}
      <section aria-labelledby="titulo-convidar" className={ESTILO_SECAO}>
        <h2 id="titulo-convidar" className={ESTILO_TITULO}>
          Convidar
        </h2>
        <form onSubmit={gerarConvite} className="flex flex-col gap-4">
          <Selecao
            rotulo="Papel"
            id="papel-convite"
            value={papelConvite}
            onChange={(e) => setPapelConvite(e.target.value)}
            disabled={gerando}
            opcoes={papeisConvite.map((p) => ({ valor: p, rotulo: rotuloPapel(p) }))}
          />

          {papelConvite === 'barbeiro' &&
            (barbeirosSemAcesso.length === 0 ? (
              <p className="text-apoio text-aco-forte">Todos os barbeiros ativos já têm acesso.</p>
            ) : (
              <Selecao
                rotulo="Barbeiro"
                id="barbeiro-convite"
                value={barbeiroConvite}
                onChange={(e) => setBarbeiroConvite(e.target.value)}
                disabled={gerando}
                vazio="Escolha um barbeiro"
                opcoes={barbeirosSemAcesso.map((b) => ({ valor: b.id, rotulo: b.nome }))}
              />
            ))}

          <p className="text-apoio text-aco-forte">O convite vale {DIAS_CONVITE} dias.</p>

          {erroConvite && <Aviso tipo="erro">{erroConvite}</Aviso>}

          <Botao type="submit" largo disabled={!ambienteConfigurado} carregando={gerando}>
            {gerando ? 'Gerando convite…' : 'Gerar link'}
          </Botao>
        </form>

        {linkGerado && (
          <div className="flex flex-col gap-4 border-l-4 border-azul-poste bg-branco p-4">
            <Campo
              ref={campoLinkRef}
              rotulo="Link do convite"
              ajuda="Guarde o link agora: ele só aparece uma vez."
              readOnly
              value={linkGerado}
              onFocus={(e) => e.currentTarget.select()}
            />
            <Botao variante="secundario" largo onClick={() => void copiarLink()}>
              Copiar link
            </Botao>
            <Botao largo href={`https://wa.me/?text=${encodeURIComponent(textoWhatsapp)}`}>
              Enviar no WhatsApp
            </Botao>
            {avisoCopia && (
              <p role="status" className="text-apoio text-aco-forte">
                {avisoCopia}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Convites pendentes */}
      <section aria-labelledby="titulo-pendentes" className={ESTILO_SECAO}>
        <h2 id="titulo-pendentes" className={ESTILO_TITULO}>
          Convites pendentes
        </h2>
        {erroRevogar && <Aviso tipo="erro">{erroRevogar}</Aviso>}
        {convites.length === 0 ? (
          <p className="text-aco-forte">Nenhum convite pendente.</p>
        ) : (
          <ul className="divide-y divide-linha border-y border-linha">
            {convites.map((c) => (
              <li key={c.id}>
                <Linha
                  titulo={rotuloPapel(c.papel)}
                  apoio={[c.barbeiro_id && nomeDoBarbeiro(c.barbeiro_id), `vence em ${dataCurta(c.expira_em)}`]
                    .filter(Boolean)
                    .join(', ')}
                  valor={
                    <Botao variante="texto" onClick={() => void revogarConvite(c.id)} carregando={revogando === c.id}>
                      {revogando === c.id ? 'Cancelando…' : 'Cancelar convite'}
                    </Botao>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
