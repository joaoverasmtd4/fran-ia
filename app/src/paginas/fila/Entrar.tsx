import { useRef, useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, Selecao } from '../../componentes/kit';
import { novoIdTentativa, useAcao, useBarbeiros, useServicos } from '../../lib/dados';
import { entrarNaFila } from '../../lib/dados/fila';

export default function Entrar({ barbeariaId, unidadeId, onEntrou }: { barbeariaId: string; unidadeId: string; onEntrou: () => void }) {
  const servicos = useServicos(barbeariaId, false);
  const barbeiros = useBarbeiros(barbeariaId, false);
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [servico, setServico] = useState('');
  const [barbeiro, setBarbeiro] = useState('');
  const [falta, setFalta] = useState<string | null>(null);
  const tentativa = useRef<{ chave: string; id: string } | null>(null);
  const entrar = useAcao(async () => {
    const d = { nome: nome.trim(), telefone, servico, barbeiro };
    const chave = JSON.stringify(d);
    if (tentativa.current?.chave !== chave) tentativa.current = { chave, id: novoIdTentativa() };
    await entrarNaFila(unidadeId, d, tentativa.current.id);
    onEntrou();
  });
  function enviar(e: FormEvent) {
    e.preventDefault();
    const erro = nome.trim().length < 2 ? 'Informe o nome.' : !servico ? 'Escolha o serviço.' : null;
    setFalta(erro);
    if (!erro) void entrar.executar();
  }
  return (
    <form noValidate onSubmit={enviar} className="flex flex-col gap-3">
      <Campo rotulo="Nome" autoComplete="off" value={nome} onChange={(e) => setNome(e.target.value)} />
      <Campo tipo="telefone" rotulo="Telefone (opcional)" valor={telefone} onValor={setTelefone} />
      <Selecao rotulo="Serviço" vazio="Escolha" value={servico} onChange={(e) => setServico(e.target.value)}
        opcoes={(servicos.dados ?? []).map((s) => ({ valor: s.id, rotulo: s.nome }))} />
      <Selecao rotulo="Barbeiro" vazio="Qualquer um" value={barbeiro} onChange={(e) => setBarbeiro(e.target.value)}
        opcoes={(barbeiros.dados ?? []).map((b) => ({ valor: b.id, rotulo: b.nome }))} />
      {(falta || entrar.erro || servicos.erro || barbeiros.erro) && (
        <Aviso tipo="erro">{falta ?? entrar.erro ?? servicos.erro ?? barbeiros.erro}</Aviso>
      )}
      <Botao type="submit" largo carregando={entrar.executando}>{entrar.executando ? 'Entrando…' : 'Entrar na fila'}</Botao>
    </form>
  );
}
