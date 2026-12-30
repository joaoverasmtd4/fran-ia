import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo } from '../../componentes/kit';
import { criarServico, definirServicoAtivo, editarServico, type listarServicos } from '../../lib/dados/servicos';
import { centavosParaReais, paraCentavos, useAcao } from '../../lib/dados/util';
import AvisoPreco from './AvisoPreco';
import CampoCentavos from './CampoCentavos';
import { ERRO_DURACAO, ERRO_PCT, lerDuracao, lerPct } from './campos';

export type Servico = Awaited<ReturnType<typeof listarServicos>>[number];

type Props = {
  barbeariaId: string;
  servico: Servico | null;
  proximaOrdem: number;
  onSalvo: () => void;
};

export default function FormServico({ barbeariaId, servico, proximaOrdem, onSalvo }: Props) {
  const [nome, setNome] = useState(servico?.nome ?? '');
  const [duracao, setDuracao] = useState(servico ? String(servico.duracao_min) : '');
  const [preco, setPreco] = useState<number | null>(servico ? paraCentavos(servico.preco) : null);
  const [comissao, setComissao] = useState(servico?.comissao_pct == null ? '' : String(servico.comissao_pct).replace('.', ','));
  const [ciclo, setCiclo] = useState(servico?.conta_no_ciclo ?? true);
  const [tentou, setTentou] = useState(false);

  const min = lerDuracao(duracao);
  const pct = lerPct(comissao);
  const erroNome = tentou && !nome.trim() ? 'Escreva o nome do serviço.' : null;
  const erroDuracao = tentou && !min ? ERRO_DURACAO : null;
  const erroPreco = tentou && preco === null ? 'Digite o preço.' : null;
  const erroPct = tentou && pct === undefined ? ERRO_PCT : null;

  const salvar = useAcao(async () => {
    if (!nome.trim() || !min || preco === null || pct === undefined) return;
    const dados = {
      nome,
      duracao_min: min,
      preco: centavosParaReais(preco),
      comissao_pct: pct,
      conta_no_ciclo: ciclo,
    };
    if (servico) await editarServico(servico.id, dados);
    else await criarServico(barbeariaId, { ...dados, ordem: proximaOrdem });
    onSalvo();
  });
  const ativar = useAcao(async () => {
    if (!servico) return;
    await definirServicoAtivo(servico.id, !servico.ativo);
    onSalvo();
  });
  const ocupado = salvar.executando || ativar.executando;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      <Campo rotulo="Nome" value={nome} onChange={(e) => setNome(e.target.value)} erro={erroNome} disabled={ocupado} />
      <div className="grid grid-cols-2 gap-4">
        <Campo rotulo="Duração (min)" inputMode="numeric" value={duracao} onChange={(e) => setDuracao(e.target.value)} erro={erroDuracao} disabled={ocupado} />
        <CampoCentavos rotulo="Preço" centavos={preco} onCentavos={setPreco} erro={erroPreco} disabled={ocupado} />
      </div>
      <AvisoPreco barbeariaId={barbeariaId} nome={nome} centavos={preco} />
      <Campo rotulo="Comissão % (opcional)" inputMode="decimal" value={comissao} onChange={(e) => setComissao(e.target.value)} erro={erroPct} ajuda="Em branco, vale a comissão do barbeiro." disabled={ocupado} />
      <Caixinha rotulo="Conta no ciclo de corte" checked={ciclo} onChange={(e) => setCiclo(e.target.checked)} disabled={ocupado} />
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      <Botao type="submit" largo carregando={salvar.executando} disabled={ativar.executando}>
        {salvar.executando ? 'Salvando…' : servico ? 'Salvar serviço' : 'Criar serviço'}
      </Botao>
      {servico && (
        <>
          {ativar.erro && <Aviso tipo="erro">{ativar.erro}</Aviso>}
          <Botao variante="secundario" largo carregando={ativar.executando} disabled={salvar.executando} onClick={() => void ativar.executar()}>
            {ativar.executando ? 'Salvando…' : servico.ativo ? 'Desativar serviço' : 'Ativar serviço'}
          </Botao>
        </>
      )}
    </form>
  );
}
