// Resumos para o dono (diário e do mentor) e convite para avaliar no Google.
import { useState, type FormEvent } from 'react';
import { Aviso, Botao, Caixinha, Campo } from '../../componentes/kit';
import { mascararTelefone } from '../../componentes/kit/Campo';
import { salvarAvisos, salvarLinkGoogle, verAvisos, type Avisos as Dados } from '../../lib/dados/franIa';
import { useAcao, useConsulta } from '../../lib/dados/util';
import { Carregando } from '../cliente/comum';

export default function Avisos({ barbeariaId }: { barbeariaId: string }) {
  const atual = useConsulta(() => verAvisos(barbeariaId), [barbeariaId]);
  return (
    <section aria-label="Resumos e avaliação" className="flex flex-col gap-4">
      <h2 className="border-b-2 border-tinta pb-1 font-placa text-titulo font-semibold">Resumos e avaliação</h2>
      {atual.erro && <Aviso tipo="erro" onTentar={atual.recarregar}>{atual.erro}</Aviso>}
      {atual.dados ? (
        <>
          <Resumos barbeariaId={barbeariaId} inicial={atual.dados} onSalvo={atual.recarregar} />
          <Google barbeariaId={barbeariaId} inicial={atual.dados} />
        </>
      ) : !atual.erro && <Carregando texto="Lendo os avisos…" />}
    </section>
  );
}

const NOMES: Record<string, string> = { resumo_dono: 'Resumo do dia', resumo_mentor: 'Resumo do mentor' };
const STATUS: Record<string, string> = { pendente: 'na fila', enviando: 'enviando', enviado: 'enviado', falhou: 'falhou', cancelado: 'não foi enviado' };

function Resumos({ barbeariaId, inicial, onSalvo }: { barbeariaId: string; inicial: Dados; onSalvo: () => void }) {
  const [telefone, setTelefone] = useState(mascararTelefone(inicial.telefone ?? ''));
  const [diario, setDiario] = useState(inicial.resumo_diario);
  const [mentor, setMentor] = useState(inicial.resumo_mentor);
  const [gravado, setGravado] = useState(false);
  const salvar = useAcao(async () => {
    await salvarAvisos(barbeariaId, telefone, diario, mentor);
    setGravado(true);
    onSalvo();
  });
  const pode = inicial.pode_telefone;

  function enviar(e: FormEvent) {
    e.preventDefault();
    setGravado(false);
    void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4">
      {!inicial.telefone && (
        <Aviso>{pode ? 'Informe o seu WhatsApp para receber os resumos.' : 'Falta o WhatsApp do dono. Só o dono pode informar.'}</Aviso>
      )}
      {!inicial.conectado && <Aviso>Nenhum número conectado: os resumos só saem com o WhatsApp conectado.</Aviso>}
      <Campo tipo="telefone" rotulo="WhatsApp do dono" valor={telefone} onValor={setTelefone} disabled={!pode} />
      <div>
        <Caixinha rotulo="Resumo do dia, às 20h" checked={diario} disabled={!pode} onChange={(e) => setDiario(e.target.checked)} />
        <Caixinha rotulo="Resumo do mentor, segunda às 8h" checked={mentor} disabled={!pode} onChange={(e) => setMentor(e.target.checked)} />
        <p className="text-apoio text-aco-forte">O horário de silêncio da atendente também vale aqui.</p>
      </div>
      {inicial.ultimos.map((u) => (
        <p key={u.motivo} className="text-apoio text-aco-forte">
          {NOMES[u.motivo]}: {STATUS[u.status] ?? u.status} em {new Date(u.quando).toLocaleDateString('pt-BR')}
          {u.erro && u.status !== 'enviado' ? ` (${u.erro})` : ''}
        </p>
      ))}
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      {gravado && !salvar.erro && <Aviso tipo="sucesso">Resumos gravados.</Aviso>}
      {pode && <Botao type="submit" variante="secundario" largo carregando={salvar.executando}>{salvar.executando ? 'Salvando…' : 'Salvar resumos'}</Botao>}
    </form>
  );
}

function Google({ barbeariaId, inicial }: { barbeariaId: string; inicial: Dados }) {
  const [link, setLink] = useState(inicial.link_google ?? '');
  const [gravado, setGravado] = useState<string | null>(null);
  const salvar = useAcao(async () => {
    await salvarLinkGoogle(barbeariaId, link);
    setGravado(link.trim() ? 'Convite ligado.' : 'Convite desligado.');
  });

  function enviar(e: FormEvent) {
    e.preventDefault();
    setGravado(null);
    void salvar.executar();
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-4 border-t border-linha pt-4">
      <Campo rotulo="Link de avaliação no Google" type="text" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)}
        ajuda="Quem responder à pesquisa recebe o convite, uma vez só e sem brinde. O Google não permite chamar só quem gostou. Deixe vazio para desligar." />
      {salvar.erro && <Aviso tipo="erro">{salvar.erro}</Aviso>}
      {gravado && !salvar.erro && <Aviso tipo="sucesso">{gravado}</Aviso>}
      <Botao type="submit" variante="secundario" largo carregando={salvar.executando}>{salvar.executando ? 'Salvando…' : 'Salvar link'}</Botao>
    </form>
  );
}
