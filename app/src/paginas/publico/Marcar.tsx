import { useMemo, useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo, ListraPoste, Selecao, TiraDias, formatarDinheiro } from '../../componentes/kit';
import {
  ErroPublico, digitosTelefone, gravarSessao, lerSessao, novoCodigo, pedirPublico,
  type ComHorario, type DadosPublicos,
} from '../../lib/dados/publico';
import PrecoPromo from '../../componentes/PrecoPromo';
import type { Previsao } from '../../lib/precoPromo';
import { formatarHora, hojeNoFuso, useConsulta } from '../../lib/dados/util';
import Codigo, { pedirCodigo } from './Codigo';
import { quando } from './util';

type Passo = 'servico' | 'horario' | 'voce' | 'codigo' | 'revisao';
type Props = {
  dados: DadosPublicos; onMarcado: (d: ComHorario, codigo: string) => void;
  onOcupado: (o: boolean) => void; onMeus: () => void;
};

const dataLocal = (ymd: string) => {
  const [a, m, d] = ymd.split('-').map(Number);
  return new Date(a, m - 1, d);
};
const paraYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const Titulo = ({ children }: { children: string }) => <h1 className="font-placa text-titulo font-semibold">{children}</h1>;

export default function Marcar({ dados, onMarcado, onOcupado, onMeus }: Props) {
  const { barbearia: casa, unidades, servicos, barbeiros, excecoes } = dados;
  const hoje = dataLocal(hojeNoFuso(casa.fuso));
  const [passo, setPasso] = useState<Passo>('servico');
  const [unidade, setUnidade] = useState(unidades[0]?.id ?? '');
  const [escolhidos, setEscolhidos] = useState<string[]>([]);
  const [barbeiro, setBarbeiro] = useState('');
  const [dia, setDia] = useState(hoje);
  const [inicio, setInicio] = useState('');
  const [nome, setNome] = useState('');
  const [telefone, setTelefone] = useState('');
  const [erroNome, setErroNome] = useState('');
  const [erroTel, setErroTel] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [sessao, setSessao] = useState(() => lerSessao(casa.slug));
  // o servidor pode passar a exigir no meio do caminho (WhatsApp acabou de conectar)
  const [exige, setExige] = useState(dados.exige_codigo);
  const [falha, setFalha] = useState<{ texto: string; horario: boolean } | null>(null);
  // muda junto com o pedido; repetir o mesmo pedido usa o mesmo código e não duplica
  const codigo = useMemo(novoCodigo, [unidade, escolhidos, barbeiro, inicio, nome, telefone]);

  const excecao = (servico: string, b: string) => excecoes.find((e) => e.servico_id === servico && e.barbeiro_id === b);
  const quemFaz = barbeiros.filter((b) => escolhidos.every((s) => excecao(s, b.id)?.faz !== false));
  const selecionados = servicos.filter((s) => escolhidos.includes(s.id));
  const total = selecionados.reduce((t, s) => t + Math.round(((barbeiro && excecao(s.id, barbeiro)?.preco) || s.preco) * 100), 0) / 100;
  const varia = !barbeiro && excecoes.some((e) => e.preco !== null && escolhidos.includes(e.servico_id));
  const ymd = paraYmd(dia);

  const livres = useConsulta(
    passo === 'horario'
      ? () => pedirPublico<{ horarios: string[] }>({
          acao: 'horarios', slug: casa.slug, unidade, servicos: escolhidos, barbeiro: barbeiro || null, dia: ymd,
        })
      : null,
    [passo, unidade, escolhidos, barbeiro, ymd],
  );

  // o mesmo preço que fica no horário e na comanda
  const preco = useConsulta(
    passo === 'revisao' && inicio
      ? () => pedirPublico<{ preco: Previsao }>({
          acao: 'preco', slug: casa.slug, unidade, servicos: escolhidos, barbeiro: barbeiro || null, inicio, telefone, sessao: sessao?.token,
        })
      : null,
    [passo, unidade, escolhidos, barbeiro, inicio, telefone, sessao?.token],
  );

  const ir = (p: Passo) => {
    setFalha(null);
    setPasso(p);
    window.scrollTo(0, 0);
  };

  async function revisar(e: FormEvent) {
    e.preventDefault();
    const d = telefone.replace(/\D/g, '');
    const semNome = nome.trim().length < 2;
    const semTel = d.length < 10 || d.length > 13;
    setErroNome(semNome ? 'Informe o seu nome.' : '');
    setErroTel(semTel ? 'Informe o celular com DDD.' : '');
    if (semNome || semTel || enviando) return;
    if (!exige || sessao?.telefone === digitosTelefone(telefone)) return ir('revisao');
    await mandarCodigo();
  }

  async function mandarCodigo() {
    setEnviando(true);
    onOcupado(true);
    setFalha(null);
    try {
      await pedirCodigo(casa.slug, telefone);
      ir('codigo');
    } catch (e) {
      setFalha({ texto: e instanceof Error ? e.message : 'Algo deu errado.', horario: false });
    } finally {
      setEnviando(false);
      onOcupado(false);
    }
  }

  async function confirmar() {
    if (enviando) return;
    setEnviando(true);
    onOcupado(true);
    setFalha(null);
    try {
      const r = await pedirPublico<ComHorario>({
        acao: 'agendar', slug: casa.slug, unidade, servicos: escolhidos, barbeiro: barbeiro || null,
        inicio, nome: nome.trim(), telefone, codigo, sessao: sessao?.token,
      });
      onMarcado(r, codigo);
    } catch (e) {
      const texto = e instanceof Error ? e.message : 'Algo deu errado.';
      if (texto.startsWith('Confirme o seu telefone')) {
        gravarSessao(casa.slug, null);
        setSessao(null);
        setExige(true);
        ir('voce');
      }
      setFalha({ texto, horario: e instanceof ErroPublico && e.status === 409 && !/^(Telefone|Confirme)/.test(texto) });
    } finally {
      setEnviando(false);
      onOcupado(false);
    }
  }

  if (!servicos.length || !barbeiros.length || !unidade) {
    return <Aviso>Esta barbearia ainda não abriu o agendamento pelo link. Fale direto com ela.</Aviso>;
  }

  if (passo === 'servico') {
    return (
      <>
        <Titulo>O que vai fazer?</Titulo>
        {Boolean(dados.promocoes?.length) && (
          <section aria-label="Promoções" className="border-l-4 border-verde-caixa pl-4">
            <h2 className="font-placa text-corpo font-semibold">Valendo agora</h2>
            <ul>
              {dados.promocoes!.slice(0, 4).map((p) => (
                <li key={p.nome} className="text-apoio"><strong>{p.nome}:</strong> {p.como_funciona}{p.ate ? `, até ${p.ate.split('-').reverse().join('/')}` : ''}.</li>
              ))}
            </ul>
            <p className="text-apoio text-aco-forte">O desconto entra sozinho no total.</p>
          </section>
        )}
        {unidades.length > 1 && (
          <Selecao rotulo="Unidade" value={unidade} onChange={(e) => setUnidade(e.target.value)}
            opcoes={unidades.map((u) => ({ valor: u.id, rotulo: u.nome }))} />
        )}
        <ul className="divide-y divide-linha border-y border-linha">
          {servicos.map((s) => (
            <li key={s.id} className="flex items-center gap-4 py-2">
              <div className="min-w-0 flex-1">
                <Caixinha
                  rotulo={`${s.nome} (${s.duracao_min} min)`}
                  checked={escolhidos.includes(s.id)}
                  onChange={(e) => {
                    setEscolhidos(e.target.checked ? [...escolhidos, s.id] : escolhidos.filter((x) => x !== s.id));
                    setBarbeiro('');
                    setInicio('');
                  }}
                />
              </div>
              <span className="shrink-0 font-placa text-corpo font-semibold">{formatarDinheiro(s.preco)}</span>
            </li>
          ))}
        </ul>
        <Botao largo disabled={!escolhidos.length} onClick={() => ir('horario')}>Escolher o horário</Botao>
        {exige && <Botao variante="texto" onClick={onMeus}>Ver ou mudar meus horários</Botao>}
      </>
    );
  }

  if (passo === 'horario') {
    return (
      <>
        <Titulo>Quando?</Titulo>
        {quemFaz.length ? (
          <Selecao rotulo="Barbeiro" value={barbeiro} onChange={(e) => { setBarbeiro(e.target.value); setInicio(''); }}
            opcoes={[{ valor: '', rotulo: 'Qualquer um' }, ...quemFaz.map((b) => ({ valor: b.id, rotulo: b.nome }))]} />
        ) : (
          <Aviso>Nenhum barbeiro faz todos esses serviços juntos. Volte e marque um de cada vez.</Aviso>
        )}
        <TiraDias selecionado={dia} inicio={hoje} hoje={hoje} quantidade={dados.dias_max + 1}
          onSelecionar={(d) => { setDia(d); setInicio(''); }} />
        {livres.carregando && <ListraPoste andando rotulo="Procurando horários" />}
        {livres.carregando && <p className="text-aco-forte">Procurando horários…</p>}
        {livres.erro && <Aviso tipo="erro" onTentar={livres.recarregar}>{livres.erro}</Aviso>}
        {!livres.carregando && livres.dados && (livres.dados.horarios.length ? (
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {livres.dados.horarios.map((h) => (
              <li key={h}>
                <button type="button" onClick={() => { setInicio(h); ir('voce'); }}
                  className={`min-h-12 w-full rounded border font-placa text-titulo font-semibold ${
                    h === inicio ? 'border-escolhido bg-escolhido text-sobre-escolhido' : 'border-aco bg-branco'}`}>
                  {formatarHora(h, casa.fuso)}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Nenhum horário livre neste dia. Escolha outro dia{barbeiro ? ' ou outro barbeiro' : ''}.</p>
        ))}
        <Botao variante="texto" onClick={() => ir('servico')}>Voltar aos serviços</Botao>
      </>
    );
  }

  const escolha = <p className="font-placa text-corpo font-semibold text-azul-poste first-letter:uppercase">{quando(inicio, casa.fuso)}</p>;

  if (passo === 'voce') {
    return (
      <form onSubmit={revisar} noValidate className="space-y-4">
        <Titulo>Quem é você?</Titulo>
        {escolha}
        <Campo rotulo="Seu nome" value={nome} autoComplete="name" maxLength={80} erro={erroNome}
          onChange={(e) => setNome(e.target.value)} />
        <Campo tipo="telefone" rotulo="Celular com DDD" valor={telefone} onValor={setTelefone} autoComplete="tel" erro={erroTel} />
        <p className="text-apoio text-aco-forte">A barbearia usa o nome e o celular para cuidar do seu horário.</p>
        {falha && <Aviso tipo="erro">{falha.texto}</Aviso>}
        {exige && sessao?.telefone !== digitosTelefone(telefone) && (
          <p className="text-apoio text-aco-forte">Vamos mandar um código de 4 números no seu WhatsApp.</p>
        )}
        <Botao largo type="submit" carregando={enviando}>{enviando ? 'Enviando o código…' : 'Revisar'}</Botao>
        <Botao variante="texto" onClick={() => ir('horario')}>Trocar o horário</Botao>
      </form>
    );
  }

  if (passo === 'codigo') {
    return (
      <Codigo slug={casa.slug} telefone={telefone} onTrocar={() => ir('voce')}
        onConfirmado={(s) => { setSessao(s); ir('revisao'); }} />
    );
  }

  return (
    <>
      <Titulo>Confira</Titulo>
      {escolha}
      <ul className="divide-y divide-linha border-y border-linha">
        {selecionados.map((s) => (
          <li key={s.id} className="flex justify-between gap-4 py-2">
            <span>{s.nome}</span>
            <span className="font-semibold">{formatarDinheiro((barbeiro && excecao(s.id, barbeiro)?.preco) || s.preco)}</span>
          </li>
        ))}
      </ul>
      {preco.carregando && <ListraPoste andando rotulo="Conferindo o preço" />}
      <PrecoPromo rotulo="Total" preco={preco.dados?.preco ?? null} cheio={total} />
      {varia && !preco.dados && <p className="text-apoio text-aco-forte">O valor pode mudar conforme o barbeiro. O certo aparece depois de marcar.</p>}
      <p>
        Com <strong>{barbeiros.find((b) => b.id === barbeiro)?.nome ?? 'qualquer barbeiro livre'}</strong>.
        <br />
        {nome.trim()}, {telefone}
      </p>
      {falha && <Aviso tipo="erro">{falha.texto}</Aviso>}
      {falha?.horario ? (
        <Botao largo onClick={() => { setInicio(''); ir('horario'); }}>Escolher outro horário</Botao>
      ) : (
        <Botao largo carregando={enviando} onClick={confirmar}>{enviando ? 'Marcando…' : 'Confirmar horário'}</Botao>
      )}
      <Botao variante="texto" disabled={enviando} onClick={() => ir('voce')}>Corrigir meus dados</Botao>
    </>
  );
}
