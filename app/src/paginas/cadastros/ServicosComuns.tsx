import { useRef, useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo, Passos, type Passo } from '../../componentes/kit';
import { criarServico } from '../../lib/dados/servicos';
import { centavosParaReais, mensagemDe } from '../../lib/dados/util';
import AvisoPreco from './AvisoPreco';
import CampoCentavos from './CampoCentavos';
import { ERRO_DURACAO, lerDuracao } from './campos';

type Item = { nome: string; marcado: boolean; duracao: string; preco: number | null; ciclo: boolean };

const INICIAIS: Item[] = [
  { nome: 'Corte', duracao: '30', ciclo: true },
  { nome: 'Barba', duracao: '30', ciclo: false },
  { nome: 'Corte e barba', duracao: '60', ciclo: true },
  { nome: 'Pezinho', duracao: '15', ciclo: false },
  { nome: 'Sobrancelha', duracao: '15', ciclo: false },
].map((i) => ({ ...i, marcado: false, preco: null }));

export default function ServicosComuns({ barbeariaId, onComecar, onFim }: {
  barbeariaId: string;
  onComecar: () => void;
  onFim: () => void;
}) {
  const [itens, setItens] = useState<Item[]>(INICIAIS);
  const [tentou, setTentou] = useState(false);
  const [passos, setPassos] = useState<Passo[] | null>(null);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const trava = useRef(false);
  // Nomes já criados: tentar de novo não cria repetido.
  const feitos = useRef(new Set<string>());

  const marcados = itens.filter((i) => i.marcado);

  function mudar(nome: string, campos: Partial<Item>) {
    setItens((atuais) => atuais.map((i) => (i.nome === nome ? { ...i, ...campos } : i)));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setTentou(true);
    if (trava.current || marcados.length === 0) return;
    if (marcados.some((i) => i.preco === null || !lerDuracao(i.duracao))) return;
    trava.current = true;
    setCriando(true);
    setErro(null);
    onComecar();
    const lista: Passo[] = marcados.map((i) => ({ rotulo: i.nome, estado: feitos.current.has(i.nome) ? 'feito' : 'aguardando' }));
    setPassos([...lista]);
    for (let n = 0; n < marcados.length; n++) {
      const item = marcados[n];
      if (feitos.current.has(item.nome)) continue;
      lista[n] = { ...lista[n], estado: 'fazendo' };
      setPassos([...lista]);
      try {
        await criarServico(barbeariaId, {
          nome: item.nome,
          preco: centavosParaReais(item.preco!),
          duracao_min: lerDuracao(item.duracao)!,
          conta_no_ciclo: item.ciclo,
          ordem: itens.indexOf(item) + 1,
        });
        feitos.current.add(item.nome);
        lista[n] = { ...lista[n], estado: 'feito' };
        setPassos([...lista]);
      } catch (falha) {
        lista[n] = { ...lista[n], estado: 'erro' };
        setPassos([...lista]);
        setErro(mensagemDe(falha));
        setCriando(false);
        trava.current = false;
        return;
      }
    }
    trava.current = false;
    onFim();
  }

  return (
    <form onSubmit={(e) => void enviar(e)} noValidate className="flex flex-col gap-4">
      <div>
        <h2 className="font-placa text-titulo font-semibold">Começar com os serviços comuns</h2>
        <p className="mt-1 text-aco-forte">Marque o que a barbearia faz e digite o seu preço.</p>
      </div>
      <ul className="divide-y divide-linha border-y border-linha">
        {itens.map((i) => (
          <li key={i.nome} className="py-1">
            <Caixinha rotulo={<span className="font-semibold">{i.nome}</span>} checked={i.marcado} disabled={criando || feitos.current.has(i.nome)} onChange={(e) => mudar(i.nome, { marcado: e.target.checked })} />
            {i.marcado && (
              <div className="grid grid-cols-2 gap-4 pb-4 pl-8">
                <CampoCentavos rotulo="Preço" centavos={i.preco} onCentavos={(preco) => mudar(i.nome, { preco })} erro={tentou && i.preco === null ? 'Digite o preço.' : null} disabled={criando} />
                <Campo rotulo="Duração (min)" inputMode="numeric" value={i.duracao} onChange={(e) => mudar(i.nome, { duracao: e.target.value })} erro={tentou && !lerDuracao(i.duracao) ? ERRO_DURACAO : null} disabled={criando} />
                <div className="col-span-2">
                  <AvisoPreco barbeariaId={barbeariaId} nome={i.nome} centavos={i.preco} />
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {passos && <Passos passos={passos} rotulo="Criando os serviços" />}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {tentou && marcados.length === 0 && <Aviso tipo="erro">Marque pelo menos um serviço.</Aviso>}
      <Botao type="submit" largo carregando={criando}>
        {criando ? 'Criando…' : erro ? 'Tentar de novo' : 'Criar os marcados'}
      </Botao>
      {erro && (
        <Botao variante="texto" onClick={onFim}>
          Ver a lista de serviços
        </Botao>
      )}
    </form>
  );
}
