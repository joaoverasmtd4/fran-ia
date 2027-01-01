import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Aviso, Botao, Campo, Folha, Linha, Vazio } from '../componentes/kit';
import { buscarClientes, chamar, cliente as banco, useConsulta, useCriarCliente } from '../lib/dados';
import { useUnidadeAtual } from '../lib/unidade';
import { CamposCliente, Carregando, FORMULARIO_VAZIO, formatarData, formatarTelefone, listaDeGrupos, traduzirErro } from './cliente/comum';

const LIMITE = 30;

function listarPrimeiros(barbeariaId: string) {
  return chamar(
    banco()
      .from('clientes')
      .select('id, nome, telefone, ultimo_atendimento_em')
      .eq('barbearia_id', barbeariaId)
      .order('nome')
      .limit(LIMITE),
  );
}

export default function Clientes() {
  const { barbeariaId, fuso } = useUnidadeAtual();
  const navegar = useNavigate();
  const [texto, setTexto] = useState('');
  const [termo, setTermo] = useState('');
  const [aberta, setAberta] = useState(false);
  const [form, setForm] = useState(FORMULARIO_VAZIO);
  const [erroNome, setErroNome] = useState<string | null>(null);
  const criar = useCriarCliente(barbeariaId);

  useEffect(() => {
    const espera = setTimeout(() => setTermo(texto.trim()), 300);
    return () => clearTimeout(espera);
  }, [texto]);

  const consulta = useConsulta(
    barbeariaId ? async () => ({ termo, itens: await (termo ? buscarClientes(barbeariaId, termo, LIMITE) : listarPrimeiros(barbeariaId)) }) : null,
    [barbeariaId, termo],
  );
  const esperando = texto.trim() !== termo || consulta.carregando || (!consulta.dados && !consulta.erro);
  const itens = !esperando && consulta.dados?.termo === termo ? consulta.dados.itens : null;

  function abrirNovo() {
    criar.limparErro();
    setErroNome(null);
    const digitado = texto.trim();
    const ehTelefone = /^[\d\s()+-]+$/.test(digitado);
    setForm({
      ...FORMULARIO_VAZIO,
      nome: ehTelefone ? '' : digitado,
      telefone: ehTelefone ? formatarTelefone(digitado) : '',
    });
    setAberta(true);
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (!form.nome.trim()) {
      setErroNome('Informe o nome do cliente.');
      return;
    }
    setErroNome(null);
    const id = await criar.executar({
      nome: form.nome,
      telefone: form.telefone || null,
      nascimento: form.nascimento || null,
      barbeiro_preferido_id: form.barbeiro || null,
      marcadores: listaDeGrupos(form.grupos),
    });
    if (id) navegar(`/clientes/${id}`);
  }

  return (
    <div className="flex flex-col gap-4">
      <Campo rotulo="Buscar por nome ou telefone" type="search" autoComplete="off" value={texto} onChange={(e) => setTexto(e.target.value)} />
      <Botao largo onClick={abrirNovo} disabled={!barbeariaId}>
        Novo cliente
      </Botao>

      {consulta.erro && !esperando ? (
        <Aviso tipo="erro" onTentar={consulta.recarregar}>
          {consulta.erro}
        </Aviso>
      ) : !itens ? (
        <Carregando texto={termo ? 'Procurando…' : 'Carregando os clientes…'} />
      ) : itens.length === 0 ? (
        termo ? (
          <Vazio titulo="Ninguém encontrado" texto={`Nenhum cliente com "${termo}". Confira o que digitou ou cadastre agora.`} />
        ) : (
          <Vazio titulo="Nenhum cliente ainda" texto="Cadastre o primeiro para guardar telefone, visitas e gastos." />
        )
      ) : (
        <div>
          <ul className="divide-y divide-linha border-y border-linha">
            {itens.map((c) => (
              <li key={c.id}>
                <Linha
                  para={`/clientes/${c.id}`}
                  titulo={c.nome}
                  apoio={
                    <>
                      <span className="block">{c.telefone ? formatarTelefone(c.telefone) : 'Sem telefone'}</span>
                      <span className="block">
                        {c.ultimo_atendimento_em ? `Última visita em ${formatarData(c.ultimo_atendimento_em, fuso)}` : 'Ainda sem visita'}
                      </span>
                    </>
                  }
                />
              </li>
            ))}
          </ul>
          {itens.length === LIMITE && (
            <p className="mt-2 text-apoio text-aco-forte">Mostrando {LIMITE} clientes. Use a busca para achar os outros.</p>
          )}
        </div>
      )}

      <Folha aberta={aberta} titulo="Novo cliente" onFechar={() => !criar.executando && setAberta(false)}>
        {barbeariaId && (
          <form onSubmit={salvar} noValidate className="flex flex-col gap-4">
            <CamposCliente barbeariaId={barbeariaId} valor={form} onValor={setForm} erroNome={erroNome} />
            {criar.erro && <Aviso tipo="erro">{traduzirErro(criar.erro)}</Aviso>}
            <Botao type="submit" largo carregando={criar.executando}>
              {criar.executando ? 'Cadastrando…' : 'Cadastrar cliente'}
            </Botao>
          </form>
        )}
      </Folha>
    </div>
  );
}
