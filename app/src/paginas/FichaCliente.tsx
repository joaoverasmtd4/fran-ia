import { useState, type FormEvent, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import {
  Aviso, Botao, Caixinha, Dinheiro, Etiqueta, Folha, Linha, ListraPoste,
  type StatusAgendamento, type StatusComanda,
} from '../componentes/kit';
import { editarCliente, formatarHora, useAcao, useFichaCliente, type DadosCliente } from '../lib/dados';
import { useUnidadeAtual } from '../lib/unidade';
import { CamposCliente, Carregando, FORMULARIO_VAZIO, formatarData, formatarTelefone, listaDeGrupos, traduzirErro } from './cliente/comum';

function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo}>
      <h3 className="border-b-2 border-tinta pb-1 font-semibold">{titulo}</h3>
      {children}
    </section>
  );
}

const SEM_ITENS = 'border-b border-linha py-4 text-aco-forte';

export default function FichaCliente() {
  const { id = null } = useParams();
  const { barbeariaId, fuso, papel } = useUnidadeAtual();
  const ficha = useFichaCliente(barbeariaId, id);
  const [editando, setEditando] = useState(false);
  const [form, setForm] = useState(FORMULARIO_VAZIO);
  const [erroNome, setErroNome] = useState<string | null>(null);
  const salvar = useAcao(async (campos: Partial<DadosCliente>) => {
    await editarCliente(id!, campos);
    return true;
  });
  const marcar = useAcao(async (campos: Partial<DadosCliente>) => {
    await editarCliente(id!, campos);
    return true;
  });
  const [marcando, setMarcando] = useState<Partial<DadosCliente> | null>(null);
  const podeAlterar = papel === 'dono' || papel === 'gerente' || papel === 'recepcao';

  const voltar = (
    <Botao variante="texto" para="/clientes" className="self-start">
      Voltar aos clientes
    </Botao>
  );

  const dados = ficha.dados && ficha.dados.cliente.id === id ? ficha.dados : null;
  if (!dados) {
    return (
      <div className="flex flex-col gap-4">
        {voltar}
        {ficha.erro ? (
          <Aviso tipo="erro" onTentar={ficha.recarregar}>
            {ficha.erro}
          </Aviso>
        ) : (
          <Carregando texto="Abrindo a ficha…" />
        )}
      </div>
    );
  }

  const c = dados.cliente;
  const agora = Date.now();
  const ehProximo = (a: (typeof dados.agendamentos)[number]) =>
    Date.parse(a.fim) >= agora && ['agendado', 'confirmado', 'em_atendimento'].includes(a.status);
  const proximos = dados.agendamentos.filter(ehProximo).reverse();
  const anteriores = dados.agendamentos.filter((a) => !ehProximo(a));

  function abrirEdicao() {
    salvar.limparErro();
    setErroNome(null);
    setForm({
      nome: c.nome,
      telefone: c.telefone ? formatarTelefone(c.telefone) : '',
      nascimento: c.nascimento ?? '',
      barbeiro: c.barbeiro_preferido_id ?? '',
      grupos: (c.marcadores ?? []).join(', '),
    });
    setEditando(true);
  }

  async function gravar(evento: FormEvent) {
    evento.preventDefault();
    if (!form.nome.trim()) {
      setErroNome('Informe o nome do cliente.');
      return;
    }
    setErroNome(null);
    const ok = await salvar.executar({
      nome: form.nome,
      telefone: form.telefone || null,
      nascimento: form.nascimento || null,
      barbeiro_preferido_id: form.barbeiro || null,
      marcadores: listaDeGrupos(form.grupos),
    });
    if (ok) {
      setEditando(false);
      ficha.recarregar();
    }
  }

  async function alternar(campos: Partial<DadosCliente>) {
    if (marcar.executando) return;
    setMarcando(campos);
    if (await marcar.executar(campos)) ficha.recarregar();
  }

  // Enquanto salva e relê, a caixinha já mostra a escolha; se der erro, volta ao banco.
  const escolha = !marcar.erro && (marcar.executando || ficha.carregando) ? marcando : null;
  const aceita = escolha?.aceita_mensagens ?? c.aceita_mensagens;
  const negra = escolha?.lista_negra ?? c.lista_negra;

  const listaHorarios = (itens: typeof dados.agendamentos) => (
    <ul className="divide-y divide-linha border-b border-linha">
      {itens.map((a) => (
        <li key={a.id}>
          <Linha
            titulo={`${formatarData(a.inicio, fuso)} às ${formatarHora(a.inicio, fuso)}`}
            apoio={a.barbeiro?.nome}
            valor={<Etiqueta status={a.status as StatusAgendamento} />}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex flex-col gap-6">
      {voltar}
      {ficha.carregando && <ListraPoste andando rotulo="Atualizando a ficha" />}
      {ficha.erro && (
        <Aviso tipo="erro" onTentar={ficha.recarregar}>
          {ficha.erro}
        </Aviso>
      )}

      <div className="flex flex-col gap-2">
        <h2 className="break-words font-placa text-numero font-semibold">{c.nome}</h2>
        <p className="font-semibold">
          {c.ultimo_atendimento_em ? `Última visita em ${formatarData(c.ultimo_atendimento_em, fuso)}` : 'Ainda sem visita'}
        </p>
        {c.lista_negra && <p className="font-semibold text-vermelho-poste">Na lista negra</p>}
        {c.telefone ? (
          <>
            <p>{formatarTelefone(c.telefone)}</p>
            <div className="grid grid-cols-2 gap-2">
              <a href={`tel:+${c.telefone}`} className="inline-flex min-h-12 items-center justify-center rounded bg-azul-poste font-semibold text-sobre-acao">
                Ligar
              </a>
              <Botao variante="secundario" href={`https://wa.me/${c.telefone}`}>
                WhatsApp
              </Botao>
            </div>
          </>
        ) : (
          <p className="text-aco-forte">Sem telefone. {podeAlterar && 'Edite o cadastro para ligar ou chamar no WhatsApp.'}</p>
        )}
        {c.nascimento && <p className="text-aco-forte">Nascimento: {c.nascimento.split('-').reverse().join('/')}</p>}
        {Boolean(c.marcadores?.length) && <p className="text-aco-forte">Grupos: {c.marcadores.join(', ')}</p>}
      </div>

      <dl className="grid grid-cols-3 gap-4 border-y border-linha py-4">
        {[
          ['Total gasto', <Dinheiro key="g" valor={Number(c.total_gasto)} tamanho="g" tom="verde" />],
          ['Visitas', c.total_atendimentos],
          ['Faltas', c.faltas],
        ].map(([rotulo, valor]) => (
          <div key={rotulo as string}>
            <dt className="text-apoio text-aco-forte">{rotulo}</dt>
            <dd className="break-words font-placa text-titulo font-semibold">{valor}</dd>
          </div>
        ))}
      </dl>

      {podeAlterar ? (
        <div className="flex flex-col gap-1">
          <Caixinha rotulo="Aceita mensagens" checked={aceita} disabled={marcar.executando} onChange={(e) => void alternar({ aceita_mensagens: e.target.checked })} />
          <Caixinha rotulo="Lista negra" checked={negra} disabled={marcar.executando} onChange={(e) => void alternar({ lista_negra: e.target.checked })} />
          {marcar.executando && <Carregando texto="Salvando…" />}
          {marcar.erro && <Aviso tipo="erro">{marcar.erro}</Aviso>}
          <Botao variante="secundario" largo onClick={abrirEdicao} className="mt-2">
            Editar cadastro
          </Botao>
        </div>
      ) : (
        <p className="text-aco-forte">{c.aceita_mensagens ? 'Aceita mensagens.' : 'Não aceita mensagens.'}</p>
      )}

      <Secao titulo="Próximos horários">
        {proximos.length ? listaHorarios(proximos) : (
          <div className={SEM_ITENS}>
            <p>Nada marcado.</p>
            <Botao variante="texto" para="/">Abrir a agenda</Botao>
          </div>
        )}
      </Secao>

      <Secao titulo="Últimos horários">
        {anteriores.length ? listaHorarios(anteriores) : <p className={SEM_ITENS}>Nenhum horário anterior.</p>}
      </Secao>

      <Secao titulo="Últimas comandas">
        {dados.comandas.length ? (
          <ul className="divide-y divide-linha border-b border-linha">
            {dados.comandas.map((m) => (
              <li key={m.id}>
                <Linha
                  para={`/comandas/${m.id}`}
                  titulo={`Comanda ${m.numero}`}
                  apoio={[formatarData(m.fechada_em ?? m.criado_em, fuso), m.barbeiro?.nome].filter(Boolean).join(', ')}
                  valor={
                    <span className="flex flex-col items-end gap-1">
                      <Dinheiro valor={Number(m.total)} />
                      <Etiqueta status={m.status as StatusComanda} />
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className={SEM_ITENS}>Nenhuma comanda ainda.</p>
        )}
      </Secao>

      <Folha aberta={editando} titulo="Editar cadastro" onFechar={() => !salvar.executando && setEditando(false)}>
        {barbeariaId && (
          <form onSubmit={gravar} noValidate className="flex flex-col gap-4">
            <CamposCliente barbeariaId={barbeariaId} valor={form} onValor={setForm} erroNome={erroNome} />
            {salvar.erro && <Aviso tipo="erro">{traduzirErro(salvar.erro)}</Aviso>}
            <Botao type="submit" largo carregando={salvar.executando}>
              {salvar.executando ? 'Salvando…' : 'Salvar'}
            </Botao>
          </form>
        )}
      </Folha>
    </div>
  );
}
