import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Campo, formatarDinheiro } from '../../componentes/kit';
import { apagarConcorrente, gravarConcorrente, type DadosMentor } from '../../lib/dados/mentor';
import { useAcao } from '../../lib/dados/util';
import { dataBr, dec } from './indicadores';

export default function Preco({ barbeariaId, dados, onMudou }: { barbeariaId: string; dados: DadosMentor; onMudou: () => void }) {
  const p = dados.mes.preco;
  const [nome, setNome] = useState('');
  const [preco, setPreco] = useState<number | null>(null);
  const gravar = useAcao(async () => {
    await gravarConcorrente(barbeariaId, nome, { corte: preco! });
    setNome('');
    setPreco(null);
    onMudou();
  });
  const apagar = useAcao(async (id: string) => {
    await apagarConcorrente(id);
    onMudou();
  });
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (nome.trim() && preco) void gravar.executar();
  };
  const meu = p.meu_preco;

  return (
    <section className="flex flex-col gap-2 border-t border-linha pt-4">
      <h2 className="font-placa text-titulo font-semibold">Preço na região</h2>
      <p>Seu corte: <strong>{meu === null ? 'sem serviço de corte cadastrado' : formatarDinheiro(meu)}</strong></p>
      {p.situacao !== 'ok' ? (
        <Aviso>
          Amostra insuficiente: há {p.amostra} de {p.minimo ?? 5} preços de barbearias. Sem isso a Fran não diz se você está caro ou barato. Cadastre os preços que você conhece.
        </Aviso>
      ) : (
        <div>
          <p>Preço do meio: <strong>{formatarDinheiro(p.preco_do_meio!)}</strong>, com metade das barbearias entre {formatarDinheiro(p.faixa_min!)} e {formatarDinheiro(p.faixa_max!)}.</p>
          {p.diferenca_pct !== undefined && (
            <p>{p.diferenca_pct === 0 ? 'Você está no preço do meio.' : `Você está ${dec(Math.abs(p.diferenca_pct), 0)}% ${p.diferenca_pct < 0 ? 'abaixo' : 'acima'}.`}</p>
          )}
          <p className="text-apoio text-aco-forte">
            {p.amostra} barbearias, {p.informados_pelo_dono} informadas por você.
            {p.coletado_ate && ` Coletas de ${dataBr(p.coletado_de!)} a ${dataBr(p.coletado_ate)}.`}
          </p>
          {p.fontes?.map((f) => <a key={f} href={f} target="_blank" rel="noopener noreferrer" className="block break-all text-apoio text-azul-poste underline">{f}</a>)}
          {Boolean(p.estimativa_mais_5_reais_mes) && <p>Subindo R$ 5: cerca de {formatarDinheiro(p.estimativa_mais_5_reais_mes!)} a mais por mês (estimativa pelos cortes dos últimos 30 dias, se ninguém deixar de vir).</p>}
        </div>
      )}
      {dados.concorrentes.length > 0 && (
        <ul className="divide-y divide-linha border-y border-linha">
          {dados.concorrentes.map((c) => {
            const corte = (c.precos as { corte?: number }).corte;
            return (
              <li key={c.id} className="flex items-center justify-between gap-4">
                <span className="min-w-0 break-words">{c.nome}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-semibold">{corte ? formatarDinheiro(corte) : 'sem preço'}</span>
                  <Botao variante="texto" disabled={apagar.executando} aria-label={`Tirar ${c.nome}`} onClick={() => void apagar.executar(c.id)}>Tirar</Botao>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={enviar} className="flex flex-col gap-2">
        <Campo rotulo="Barbearia que você conhece" value={nome} onChange={(e) => setNome(e.target.value)} />
        <Campo tipo="dinheiro" rotulo="Preço do corte lá" valor={preco} onValor={setPreco} />
        {(gravar.erro || apagar.erro) && <Aviso tipo="erro">{gravar.erro || apagar.erro}</Aviso>}
        <Botao type="submit" variante="secundario" largo disabled={!nome.trim() || !preco} carregando={gravar.executando}>
          {gravar.executando ? 'Salvando…' : 'Guardar preço'}
        </Botao>
      </form>
    </section>
  );
}
