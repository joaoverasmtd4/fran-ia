// Uma conversa aberta: balões, quem atende e resposta pelo painel.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Aviso, Botao, Folha, mascararTelefone } from '../../componentes/kit';
import { CLASSE_ROTULO, classeControle } from '../../componentes/kit/campoBase';
import { formatarHora, novoIdTentativa, useAcao, useConsulta } from '../../lib/dados';
import {
  assumirConversa, classificarConversa, devolverConversa, lerConversa, marcarPessoal, responderConversa, type Conversa,
} from '../../lib/dados/whatsapp';
import { Carregando } from '../cliente/comum';

const TIPOS: Record<string, string> = { audio: 'Áudio', imagem: 'Foto', ligacao: 'Ligação', outro: 'Anexo' };

export default function Fio({ conversa, fuso, aoMudar }: { conversa: Conversa; fuso: string; aoMudar: () => void }) {
  const fio = useConsulta(() => lerConversa(conversa.id), [conversa.id, conversa.ultima_em]);
  const [texto, setTexto] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const chave = useRef(novoIdTentativa());

  const mudar = useAcao(async (acao: () => Promise<void>) => {
    await acao();
    setConfirmar(false);
    aoMudar();
    fio.recarregar();
  });
  const responder = useAcao(async () => {
    await responderConversa(conversa.id, texto, chave.current);
    chave.current = novoIdTentativa();
    setTexto('');
    aoMudar();
    fio.recarregar();
  });

  const recarregar = useRef(fio.recarregar);
  recarregar.current = fio.recarregar;
  useEffect(() => {
    const id = window.setInterval(() => recarregar.current(), 8000);
    return () => window.clearInterval(id);
  }, []);

  const pessoal = conversa.contato_pessoal || conversa.classificacao === 'pessoal';
  const pausada = conversa.pausada_ate;
  const atePouco = pausada && new Date(pausada).getTime() - Date.now() < 86_400_000;
  const estado =
    conversa.modo_ia === 'desligada' ? 'A Fran está desligada neste número.'
    : conversa.contato_pessoal ? 'Contato pessoal: a Fran não responde.'
    : pausada ? (atePouco ? `Fran pausada até ${formatarHora(pausada, fuso)}.` : 'Com a equipe até você devolver.')
    : conversa.aguardando ? 'Aguardando você.'
    : conversa.classificacao === 'pessoal' ? 'Assunto pessoal.'
    : 'A Fran está atendendo.';

  const balao = (autor: string) =>
    autor === 'cliente' ? 'self-start border border-linha bg-branco'
    : autor === 'ia' ? 'self-end border-l-4 border-azul-poste bg-branco'
    : 'self-end bg-placa text-sobre-placa';
  const nomes: Record<string, string> = { cliente: conversa.nome, ia: 'Fran', humano: 'Equipe' };

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (texto.trim()) void responder.executar();
  }

  return (
    <>
      <header className="border-b-2 border-tinta pb-2">
        <h2 className="break-words font-placa text-titulo font-semibold">{conversa.nome}</h2>
        <p className="text-apoio text-aco-forte">
          {mascararTelefone(conversa.telefone)}
          {conversa.barbeiro_do_numero ? `, no número de ${conversa.barbeiro_do_numero}` : ''}
        </p>
        <p className="mt-1 font-semibold" role="status">{estado}</p>
        {conversa.cliente_id && <Botao variante="texto" para={`/clientes/${conversa.cliente_id}`}>Ver a ficha do cliente</Botao>}
      </header>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {pausada ? (
          <Botao carregando={mudar.executando} onClick={() => mudar.executar(() => devolverConversa(conversa.id))}>Devolver para a Fran</Botao>
        ) : (
          <Botao carregando={mudar.executando} onClick={() => mudar.executar(() => assumirConversa(conversa.id))}>Assumir a conversa</Botao>
        )}
        {conversa.aguardando && !pausada && (
          <Botao variante="secundario" disabled={mudar.executando} onClick={() => mudar.executar(() => devolverConversa(conversa.id))}>Devolver para a Fran</Botao>
        )}
        {conversa.classificacao !== 'barbearia' && (
          <Botao variante="secundario" disabled={mudar.executando} onClick={() => mudar.executar(() => classificarConversa(conversa.id, 'barbearia'))}>
            Isso era da barbearia
          </Botao>
        )}
        {conversa.classificacao !== 'pessoal' && (
          <Botao variante="secundario" disabled={mudar.executando} onClick={() => mudar.executar(() => classificarConversa(conversa.id, 'pessoal'))}>
            Isso era pessoal
          </Botao>
        )}
        <Botao
          variante="secundario"
          disabled={mudar.executando}
          onClick={() => (conversa.contato_pessoal ? void mudar.executar(() => marcarPessoal(conversa.id, false)) : setConfirmar(true))}
        >
          {conversa.contato_pessoal ? 'Não é contato pessoal' : 'Marcar contato pessoal'}
        </Botao>
      </div>
      {mudar.erro && <Aviso tipo="erro">{mudar.erro}</Aviso>}

      {fio.erro && <Aviso tipo="erro" onTentar={fio.recarregar}>{fio.erro}</Aviso>}
      {!fio.dados ? (
        !fio.erro && <Carregando texto="Carregando as mensagens…" />
      ) : (
        <ol aria-label="Mensagens" className="flex flex-col gap-2 border-t border-linha pt-4">
          {fio.dados.mensagens.map((m) => (
            <li key={m.id} className={`max-w-[85%] rounded px-4 py-2 ${balao(m.autor)}`}>
              <span className="block text-apoio font-semibold">
                {nomes[m.autor] ?? m.autor} <span className="font-normal">{formatarHora(m.criado_em, fuso)}</span>
              </span>
              <span className="whitespace-pre-wrap break-words">
                {m.texto ?? TIPOS[m.tipo] ?? (pessoal ? 'Mensagem pessoal, texto não guardado' : 'Texto não guardado')}
              </span>
            </li>
          ))}
          {fio.dados.fila.map((f) => (
            <li key={f.id} className="max-w-[85%] self-end rounded border border-dashed border-aco px-4 py-2">
              <span className="block text-apoio font-semibold text-aco-forte">
                {f.status === 'falhou' ? 'Equipe: não foi enviada' : f.status === 'cancelado' ? 'Equipe: cancelada' : 'Equipe: na fila de envio'}
              </span>
              <span className="whitespace-pre-wrap break-words">{f.texto}</span>
              {f.status === 'pendente' && (
                <span className="block text-apoio text-aco-forte">
                  {new Date(f.agendar_para).getTime() > Date.now() + 60_000
                    ? `Horário de silêncio: sai às ${formatarHora(f.agendar_para, fuso)}.`
                    : 'Sai assim que o WhatsApp conectado enviar. Vale por 12 horas.'}
                </span>
              )}
            </li>
          ))}
          {fio.dados.mensagens.length + fio.dados.fila.length === 0 && <li className="text-aco-forte">Nenhuma mensagem guardada.</li>}
        </ol>
      )}

      {pessoal ? (
        <Aviso>Conversa pessoal: responda pelo celular.</Aviso>
      ) : (
        <form onSubmit={enviar} noValidate className="flex flex-col gap-2">
          <label>
            <span className={CLASSE_ROTULO}>Responder</span>
            <textarea
              rows={3}
              maxLength={2000}
              value={texto}
              onChange={(e) => { setTexto(e.target.value); responder.limparErro(); }}
              className={`mt-1 block py-2 ${classeControle(false)}`}
            />
          </label>
          {responder.erro && <Aviso tipo="erro">{responder.erro}</Aviso>}
          <Botao type="submit" largo carregando={responder.executando} disabled={!texto.trim()}>
            {responder.executando ? 'Colocando na fila…' : 'Enviar'}
          </Botao>
          <p className="text-apoio text-aco-forte">Ao enviar, a Fran pausa nesta conversa.</p>
        </form>
      )}

      <Folha aberta={confirmar} titulo="Contato pessoal?" onFechar={() => setConfirmar(false)}>
        <p>A Fran deixa de responder e de mandar mensagens para este contato. A conversa pode sair da lista de quem não é o dono do número.</p>
        <div className="mt-4 flex flex-col gap-2">
          <Botao largo carregando={mudar.executando} onClick={() => mudar.executar(() => marcarPessoal(conversa.id, true))}>Marcar como pessoal</Botao>
          <Botao largo variante="secundario" onClick={() => setConfirmar(false)}>Cancelar</Botao>
        </div>
      </Folha>
    </>
  );
}
