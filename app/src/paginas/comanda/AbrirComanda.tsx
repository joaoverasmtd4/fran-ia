import { useEffect, useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Linha, ListraPoste, Selecao } from '../../componentes/kit';
import { useAcoesComanda, useBarbeiros, useBuscaClientes, useCriarCliente } from '../../lib/dados';

type Props = {
  barbeariaId: string;
  unidadeId: string;
  /** Preenchido quando quem está usando é barbeiro. */
  meuBarbeiroId: string | null;
  ehBarbeiro: boolean;
  onAberta: (comandaId: string) => void;
};

export default function AbrirComanda({ barbeariaId, unidadeId, meuBarbeiroId, ehBarbeiro, onAberta }: Props) {
  const [termo, setTermo] = useState('');
  const [termoBusca, setTermoBusca] = useState('');
  const [escolhido, setEscolhido] = useState<{ id: string; nome: string } | null>(null);
  const [cadastrando, setCadastrando] = useState(false);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [barbeiro, setBarbeiro] = useState(meuBarbeiroId ?? '');
  const barbeiros = useBarbeiros(barbeariaId, false);
  const busca = useBuscaClientes(barbeariaId, termoBusca);
  const criar = useCriarCliente(barbeariaId);
  const { abrir } = useAcoesComanda();
  const ocupado = criar.executando || abrir.executando;

  useEffect(() => {
    const espera = setTimeout(() => setTermoBusca(termo), 250);
    return () => clearTimeout(espera);
  }, [termo]);

  async function cadastrar(e: FormEvent) {
    e.preventDefault();
    const id = await criar.executar({ nome, telefone: telefone.trim() || null });
    if (!id) return;
    setEscolhido({ id, nome: nome.trim() });
    setCadastrando(false);
  }

  async function confirmar() {
    const id = await abrir.executar({ unidadeId, clienteId: escolhido?.id, barbeiroId: barbeiro || null });
    if (id) onAberta(id);
  }

  if (cadastrando) {
    return (
      <form onSubmit={cadastrar} className="flex flex-col gap-4">
        <Campo rotulo="Nome do cliente" required autoFocus value={nome} onChange={(e) => setNome(e.target.value)} />
        <Campo tipo="telefone" rotulo="Telefone (opcional)" valor={telefone} onValor={setTelefone} />
        {criar.erro && <Aviso tipo="erro">{criar.erro}</Aviso>}
        <Botao type="submit" largo carregando={criar.executando}>
          {criar.executando ? 'Cadastrando…' : 'Cadastrar cliente'}
        </Botao>
        <Botao variante="texto" onClick={() => setCadastrando(false)}>
          Voltar para a busca
        </Botao>
      </form>
    );
  }

  const achados = busca.dados ?? [];
  return (
    <div className="flex flex-col gap-4">
      {escolhido ? (
        <div className="flex items-center justify-between gap-4 border-y border-linha py-2">
          <span className="min-w-0">
            <span className="block text-apoio text-aco-forte">Cliente</span>
            <span className="block break-words font-semibold">{escolhido.nome}</span>
          </span>
          <Botao variante="texto" onClick={() => setEscolhido(null)} disabled={ocupado}>
            Trocar
          </Botao>
        </div>
      ) : (
        <div>
          <Campo
            rotulo="Cliente"
            type="search"
            placeholder="Nome ou telefone"
            ajuda="Sem cliente, a comanda fica no balcão."
            value={termo}
            onChange={(e) => setTermo(e.target.value)}
          />
          {busca.carregando && <ListraPoste andando rotulo="Buscando clientes" className="mt-2" />}
          {busca.erro && <Aviso tipo="erro" onTentar={busca.recarregar}>{busca.erro}</Aviso>}
          {termoBusca.trim() !== '' && !busca.carregando && !busca.erro && achados.length === 0 && (
            <p className="mt-2 text-aco-forte">Nenhum cliente encontrado.</p>
          )}
          {termo.trim() !== '' && achados.length > 0 && (
            <ul className="max-h-52 divide-y divide-linha overflow-y-auto border-b border-linha">
              {achados.map((c) => (
                <li key={c.id}>
                  <Linha titulo={c.nome} apoio={c.telefone} onClick={() => setEscolhido({ id: c.id, nome: c.nome })} />
                </li>
              ))}
            </ul>
          )}
          <Botao
            variante="texto"
            onClick={() => {
              setNome(/\d/.test(termo) ? '' : termo);
              setTelefone(/\d/.test(termo) ? termo : '');
              setCadastrando(true);
            }}
          >
            Cadastrar cliente novo
          </Botao>
        </div>
      )}

      <Selecao
        rotulo="Barbeiro"
        vazio={ehBarbeiro ? undefined : 'Sem barbeiro definido'}
        disabled={ehBarbeiro}
        value={barbeiro}
        onChange={(e) => setBarbeiro(e.target.value)}
        opcoes={(barbeiros.dados ?? []).map((b) => ({ valor: b.id, rotulo: b.nome }))}
      />
      {barbeiros.erro && <Aviso tipo="erro" onTentar={barbeiros.recarregar}>{barbeiros.erro}</Aviso>}
      {abrir.erro && <Aviso tipo="erro">{abrir.erro}</Aviso>}
      <Botao largo carregando={abrir.executando} onClick={() => void confirmar()}>
        {abrir.executando ? 'Abrindo…' : escolhido ? 'Abrir comanda' : 'Abrir no balcão'}
      </Botao>
    </div>
  );
}
