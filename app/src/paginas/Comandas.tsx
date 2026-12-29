import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Aviso, Botao, Dinheiro, Folha, Linha, ListraPoste, Vazio } from '../componentes/kit';
import { hojeNoFuso, paraCentavos, somarCentavos, useComandasAbertas, useConsulta, ymdDoInstante } from '../lib/dados';
import { useUnidadeAtual } from '../lib/unidade';
import AbrirComanda from './comanda/AbrirComanda';
import { hora, listarFechadasDoDia, reais } from './comanda/dados';

export default function Comandas() {
  const { barbeariaId, unidadeId, fuso, papel, barbeiroId, carregando, erro } = useUnidadeAtual();
  const [abrindo, setAbrindo] = useState(false);
  const navegar = useNavigate();
  const hoje = hojeNoFuso(fuso);
  const abertas = useComandasAbertas(unidadeId ? barbeariaId : null, unidadeId);
  const fechadas = useConsulta(
    barbeariaId && unidadeId ? () => listarFechadasDoDia(barbeariaId, unidadeId, hoje, fuso) : null,
    [barbeariaId, unidadeId, hoje, fuso],
  );

  if (erro) return <Aviso tipo="erro" onTentar={() => window.location.reload()}>{erro}</Aviso>;
  if (!carregando && !unidadeId) return <Vazio titulo="Sem unidade" texto="Cadastre a unidade da barbearia para abrir comandas." />;

  const buscando = carregando || abertas.carregando || fechadas.carregando;
  const totalDoDia = somarCentavos(0, ...(fechadas.dados ?? []).map((c) => paraCentavos(c.total))) / 100;
  const quando = (instante: string) => {
    const dia = ymdDoInstante(instante, fuso);
    return dia === hoje ? `às ${hora(instante, fuso)}` : `em ${dia.slice(8)}/${dia.slice(5, 7)}`;
  };

  return (
    <div className="flex flex-col gap-6">
      {buscando && (
        <div>
          <p role="status" className="mb-1 text-apoio text-aco-forte">Carregando as comandas…</p>
          <ListraPoste andando rotulo="Carregando as comandas" />
        </div>
      )}

      <section aria-labelledby="t-abertas">
        <h2 id="t-abertas" className="font-placa text-titulo font-semibold">Abertas</h2>
        {abertas.erro && <Aviso tipo="erro" onTentar={abertas.recarregar}>{abertas.erro}</Aviso>}
        {abertas.dados?.length === 0 && <p className="border-y border-linha py-4 text-aco-forte">Nenhuma comanda aberta. Abra a primeira no botão abaixo.</p>}
        {!!abertas.dados?.length && (
          <ul className="divide-y divide-linha border-y border-linha">
            {abertas.dados.map((c) => (
              <li key={c.id}>
                <Linha
                  para={`/comandas/${c.id}`}
                  titulo={c.cliente?.nome ?? 'Balcão'}
                  apoio={`Comanda ${c.numero}, ${c.barbeiro?.nome ?? 'sem barbeiro'}, ${quando(c.criado_em)}`}
                  valor={<Dinheiro valor={reais(c.total)} />}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="t-fechadas">
        <h2 id="t-fechadas" className="font-placa text-titulo font-semibold">Fechadas hoje</h2>
        {fechadas.erro && <Aviso tipo="erro" onTentar={fechadas.recarregar}>{fechadas.erro}</Aviso>}
        {fechadas.dados?.length === 0 && <p className="border-y border-linha py-4 text-aco-forte">Nada fechado hoje ainda.</p>}
        {!!fechadas.dados?.length && (
          <>
            <ul className="divide-y divide-linha border-y border-linha">
              {fechadas.dados.map((c) => (
                <li key={c.id}>
                  <Linha
                    para={`/comandas/${c.id}`}
                    titulo={c.cliente?.nome ?? 'Balcão'}
                    apoio={`Comanda ${c.numero}, ${c.barbeiro?.nome ?? 'sem barbeiro'}, ${quando(c.fechada_em!)}`}
                    valor={<Dinheiro valor={reais(c.total)} />}
                  />
                </li>
              ))}
            </ul>
            <div className="flex items-end justify-between gap-3 pt-2">
              <span className="pb-1 font-placa text-titulo font-semibold">Total do dia</span>
              <Dinheiro valor={totalDoDia} tamanho="gg" tom="verde" />
            </div>
          </>
        )}
      </section>

      <div className="sticky z-10 bg-porcelana py-2" style={{ bottom: 'calc(4rem + env(safe-area-inset-bottom))' }}>
        <Botao largo disabled={!unidadeId} onClick={() => setAbrindo(true)}>
          Abrir comanda
        </Botao>
      </div>

      <Folha aberta={abrindo} titulo="Abrir comanda" onFechar={() => setAbrindo(false)}>
        {barbeariaId && unidadeId && (
          <AbrirComanda
            barbeariaId={barbeariaId}
            unidadeId={unidadeId}
            ehBarbeiro={papel === 'barbeiro'}
            meuBarbeiroId={papel === 'barbeiro' ? barbeiroId : null}
            onAberta={(id) => navegar(`/comandas/${id}`)}
          />
        )}
      </Folha>
    </div>
  );
}
