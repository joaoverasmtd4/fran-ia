import { useState, type ReactNode } from 'react';
import {
  Aviso, BarraInferior, Bilhete, Bolinha, Botao, Caixinha, Campo, Dinheiro, Etiqueta, Folha, Linha,
  ListraPoste, Passos, Selecao, TiraDias, Topo, Vazio, type Status,
} from '../../componentes/kit';

const STATUS: Status[] = ['agendado', 'confirmado', 'em_atendimento', 'concluido', 'cancelado', 'faltou', 'aberta', 'fechada', 'cancelada'];

function Bloco({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 border-t border-linha pt-3">
      <h3 className="font-placa text-titulo font-semibold">{nome}</h3>
      {children}
    </section>
  );
}

export default function Kit() {
  const [telefone, setTelefone] = useState('(47) 98864-4588');
  const [valor, setValor] = useState<number | null>(45);
  const [dia, setDia] = useState(new Date());
  const [folha, setFolha] = useState(false);

  return (
    <div className="grid grid-cols-1 gap-6 px-4 sm:grid-cols-2 lg:grid-cols-3">
      <Bloco nome="Botao">
        <Botao largo>Agendar</Botao>
        <Botao largo variante="secundario">Adicionar item</Botao>
        <Botao largo variante="perigo">Cancelar horário</Botao>
        <Botao largo carregando>Salvando…</Botao>
        <Botao largo disabled>Fechar caixa</Botao>
        <Botao variante="texto" className="self-start">Esqueci a senha</Botao>
      </Bloco>
      <Bloco nome="Campo">
        <Campo rotulo="Nome do cliente" defaultValue="Marcos Vinícius" />
        <Campo tipo="telefone" rotulo="Telefone" valor={telefone} onValor={setTelefone} />
        <Campo tipo="dinheiro" rotulo="Preço" valor={valor} onValor={setValor} />
        <Campo rotulo="E-mail" defaultValue="marcos@" erro="Digite o e-mail completo." />
      </Bloco>
      <Bloco nome="Selecao e Caixinha">
        <Selecao rotulo="Serviço" opcoes={[{ valor: 'corte', rotulo: 'Corte' }, { valor: 'barba', rotulo: 'Barba' }]} />
        <Caixinha rotulo="Avisar o cliente no WhatsApp" defaultChecked />
        <Caixinha rotulo="Repetir toda semana" />
      </Bloco>
      <Bloco nome="Linha e Bolinha">
        <ul className="divide-y divide-linha border-y border-linha">
          <li><Linha inicio={<Bolinha nome="Rafael" cor="#C9861A" />} titulo="Rafael" apoio="6 horários hoje" valor={<Dinheiro valor={285} />} /></li>
          <li><Linha inicio={<Bolinha nome="Diego" cor="#14808C" />} titulo="Diego" apoio="4 horários hoje" valor={<Dinheiro valor={180} />} /></li>
          <li><Linha inicio={<Bolinha nome="Bruno" cor="#7A4FB0" />} titulo="Bruno" apoio="3 horários hoje" valor={<Etiqueta status="em_atendimento" />} /></li>
        </ul>
      </Bloco>
      <Bloco nome="Etiqueta">
        <div className="flex flex-wrap gap-2">{STATUS.map((s) => <Etiqueta key={s} status={s} />)}</div>
      </Bloco>
      <Bloco nome="Dinheiro">
        <Dinheiro valor={6} tamanho="p" />
        <Dinheiro valor={45} />
        <Dinheiro valor={920} tamanho="g" tom="verde" />
        <Dinheiro valor={1284.5} tamanho="gg" />
      </Bloco>
      <Bloco nome="ListraPoste">
        <p>Parada: assinatura da marca.</p>
        <ListraPoste />
        <p>Andando: está acontecendo.</p>
        <ListraPoste andando rotulo="Enviando" />
      </Bloco>
      <Bloco nome="Passos">
        <Passos
          passos={[
            { rotulo: 'Salvando o horário', estado: 'feito' },
            { rotulo: 'Avisando no WhatsApp', estado: 'fazendo' },
            { rotulo: 'Pronto', estado: 'aguardando' },
          ]}
        />
      </Bloco>
      <Bloco nome="Aviso">
        <Aviso tipo="sucesso">Horário marcado para as 15h.</Aviso>
        <Aviso tipo="erro" onTentar={() => undefined}>Sem internet. O horário não foi salvo.</Aviso>
        <Aviso>O caixa ainda está fechado.</Aviso>
      </Bloco>
      <Bloco nome="Vazio">
        <Vazio titulo="Nenhum horário hoje" texto="Marque o primeiro cliente do dia." acao={<Botao>Agendar o primeiro</Botao>} />
      </Bloco>
      <Bloco nome="TiraDias">
        <TiraDias selecionado={dia} onSelecionar={setDia} />
      </Bloco>
      <Bloco nome="Folha">
        <Botao variante="secundario" onClick={() => setFolha(true)}>Abrir folha</Botao>
        <Folha aberta={folha} titulo="Novo horário" onFechar={() => setFolha(false)}>
          <div className="flex flex-col gap-3">
            <Campo rotulo="Cliente" />
            <Botao largo onClick={() => setFolha(false)}>Agendar</Botao>
          </div>
        </Folha>
      </Bloco>
      <Bloco nome="Bilhete">
        <Bilhete titulo="André Lima" apoio="Comanda 127" etiqueta={<Etiqueta status="fechada" />} itens={[{ id: '1', nome: 'Corte', valor: 45 }]} total={45} />
      </Bloco>
      <Bloco nome="Topo">
        <Topo nome="Barbearia do Zé" tela="Agenda" fixo={false} />
      </Bloco>
      <Bloco nome="BarraInferior">
        <BarraInferior demonstracao="Agenda" />
      </Bloco>
    </div>
  );
}
