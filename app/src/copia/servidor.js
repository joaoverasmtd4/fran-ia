// Cópia de teste: banco Postgres dentro do navegador, com as migrações e as funções do projeto.
// Nada daqui fala com o banco real, com o WhatsApp ou com a IA. Dados inventados.
import { bancoRest } from '../../../supabase/functions/_comum/banco.ts';
import { publico } from '../../../supabase/functions/agendar-publico/logica.ts';
import { aparelho } from '../../../supabase/functions/aparelho/logica.ts';
import { promoIa } from '../../../supabase/functions/promo-ia/logica.ts';
import { conexao } from '../../../supabase/functions/whatsapp-conexao/logica.ts';
import { simular } from '../../../supabase/functions/atendente/simulacao.ts';
import { criarRest, lit } from './rest.js';
import ambiente from '../../../supabase/tests/_ambiente.sql?raw';
import semente from './semente.sql?raw';

const migracoes = import.meta.glob('../../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true });
const extras = import.meta.glob('./funcoes_extras.js', { eager: true });
const CDN = 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.4/dist/';
export const URL_COPIA = 'https://copia.invalid';
const uid = (n) => `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;
const PESSOAS = { dono: uid(1), gerente: uid(2), recepcao: uid(3), barbeiro: uid(4), novo: uid(5) };
const b64 = (o) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const marca = (() => { let h = 5381; for (const t of [ambiente, semente, ...Object.values(migracoes)]) for (let i = 0; i < t.length; i += 7) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); })();

async function abrirBanco(avisar) {
  const [{ PGlite }, a, b, c, d] = await Promise.all(['index.js', 'contrib/btree_gist.js', 'contrib/pgcrypto.js', 'contrib/unaccent.js', 'contrib/pg_trgm.js'].map((f) => import(/* @vite-ignore */ CDN + f)));
  const extensions = { btree_gist: a.btree_gist, pgcrypto: b.pgcrypto, unaccent: c.unaccent, pg_trgm: d.pg_trgm };
  const pasta = `copia-${marca}`;
  for (const x of (await indexedDB.databases?.()) ?? []) if (x.name?.startsWith('/pglite/copia-') && x.name !== `/pglite/${pasta}`) indexedDB.deleteDatabase(x.name);
  const db = await PGlite.create({ dataDir: `idb://${pasta}`, extensions, relaxedDurability: true });
  const pronto = (await db.query("select to_regclass('public.copia_pronta') is not null r")).rows[0].r;
  if (!pronto) {
    const lista = Object.keys(migracoes).sort();
    await db.exec(ambiente);
    await db.exec('alter table auth.users add column if not exists email text, add column if not exists raw_user_meta_data jsonb');
    for (const [i, f] of lista.entries()) {
      avisar(`Montando o banco de teste: ${i + 1} de ${lista.length}`);
      try { await db.exec(migracoes[f]); } catch (e) { throw new Error(`${f.split('/').pop()}: ${e.message}`); }
    }
    avisar('Criando a barbearia de teste…');
    for (const [papel, id] of Object.entries(PESSOAS)) await db.exec(`insert into auth.users (id, email) values (${lit(id)}, ${lit(papel + '@teste.invalid')}) on conflict do nothing`);
    await db.exec(semente);
    await db.exec('create table public.copia_pronta (em timestamptz default now()); revoke all on public.copia_pronta from anon, authenticated');
  }
  return db;
}

const evo = {
  criarInstancia: async () => {}, estado: async (i) => (String(i).startsWith('copia_') ? 'conectada' : 'conectando'), desconectar: async () => {}, apagarInstancia: async () => {}, ausente: async () => {},
  qrCode: async () => ({ base64: null, codigo: 'COPIA-DE-TESTE-SEM-WHATSAPP' }),
  enviarTexto: async (_i, tel, texto) => { console.info(`[copia] mensagem que sairia para ${tel}: ${texto}`); return 'copia-' + Math.random(); },
  baixarMidia: async () => { throw new Error('sem mídia na cópia'); },
};
const ia = {
  completar: async (p) => window.copiaIA?.(p) ?? ({ texto: p.uso === 'triagem' ? 'barbearia' : 'Esta é a cópia de teste: a IA de verdade só responde no app.', chamadas: [] }),
  transcrever: async () => '', descrever: async () => '',
};

export async function ligar(avisar) {
  // dentro do passeio, todas as telas dividem o mesmo banco da página de fora
  if (window.parent !== window && window.parent.copiaFetch) {
    window.fetch = (a, i) => window.parent.copiaFetch(a, i);
    window.copiaSql = window.parent.copiaSql;
    return;
  }
  const como = new URLSearchParams(location.search).get('como') ?? localStorage.getItem('copia_como') ?? 'dono';
  localStorage.setItem('copia_como', como);
  const db = await abrirBanco(avisar);
  const rodar = (sql, { papel, usuario }) => db.transaction(async (tx) => {
    await tx.exec(`set local role ${papel === 'postgres' ? 'postgres' : papel}`);
    await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true), set_config('request.jwt.claims', $3, true)", [usuario ?? '', papel, JSON.stringify({ sub: usuario, role: papel })]);
    const l = (await tx.query(sql)).rows[0];
    return l ? Object.values(l)[0] : null;
  });
  const rest = criarRest(rodar);
  window.copiaSql = async (sql) => (await db.query(sql)).rows; // para conferir o banco pela tela

  const original = window.fetch.bind(window);
  const banco = bancoRest(URL_COPIA, 'servico', (u, i) => window.fetch(u, i));
  const deps = {
    banco, evo, ia, agora: () => new Date(), esperar: async () => {}, segredoWebhook: 'copia', segredoRotina: 'copia', urlFuncoes: `${URL_COPIA}/functions/v1`,
    chaveResumo: 'copia', usuarioDoToken: async (t) => quemE(`Bearer ${t}`).usuario ?? null,
    bancoDoUsuario: (t) => bancoRest(URL_COPIA, t, (u, i) => window.fetch(u, i)),
  };
  window.copiaDeps = deps;
  const funcoes = {
    'agendar-publico': (r) => publico(r, deps), aparelho: (r) => aparelho(r, deps), 'promo-ia': (r) => promoIa(r, deps),
    'whatsapp-conexao': (r) => conexao(r, deps), atendente: (r) => simular(r, deps),
  };
  for (const m of Object.values(extras)) Object.assign(funcoes, m.default(deps));

  const quemE = (aut) => {
    const t = (aut ?? '').replace(/^Bearer /i, '');
    if (t === 'servico') return { papel: 'service_role' };
    try { const sub = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; if (sub) return { papel: 'authenticated', usuario: sub }; } catch { /* anônimo */ }
    return { papel: 'anon' };
  };
  const sessao = (papel) => {
    const id = PESSOAS[papel] ?? PESSOAS.dono, exp = Math.floor(Date.now() / 1000) + 86400 * 365;
    const user = { id, aud: 'authenticated', role: 'authenticated', email: `${papel}@teste.invalid`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
    return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: id, exp, role: 'authenticated', aud: 'authenticated' })}.copia`, token_type: 'bearer', expires_in: 86400 * 365, expires_at: exp, refresh_token: 'copia', user };
  };
  if (como !== 'ninguem') localStorage.setItem('sb-copia-auth-token', JSON.stringify(sessao(como)));
  else localStorage.removeItem('sb-copia-auth-token');

  window.fetch = window.copiaFetch = async (alvo, init) => {
    if (alvo instanceof Object && !(alvo instanceof Request) && !(alvo instanceof URL)) alvo = alvo.url ?? String(alvo);
    const req = new Request(alvo, init ? { ...init, signal: undefined } : undefined);
    if (/supabase\.(co|in)/.test(new URL(req.url).hostname)) throw new Error('a cópia de teste não fala com o banco de verdade');
    if (!req.url.startsWith(URL_COPIA)) return original(alvo, init);
    const u = new URL(req.url), c = u.pathname;
    const json = (v, s = 200) => new Response(s === 204 ? null : JSON.stringify(v), { status: s, headers: { 'Content-Type': 'application/json' } });
    if (c.startsWith('/auth/v1/')) {
      if (c.endsWith('/logout')) return json(null, 204);
      if (c.endsWith('/user')) return json(sessao(como).user);
      if (c.endsWith('/token')) return json(sessao(como));
      return json({});
    }
    if (c.startsWith('/rest/v1/')) {
      const texto = ['GET', 'HEAD'].includes(req.method) ? '' : await req.text();
      return rest(req.method, c.slice(9), u.searchParams, texto ? JSON.parse(texto) : null, req.headers, quemE(req.headers.get('authorization')));
    }
    const f = c.startsWith('/functions/v1/') && funcoes[c.slice(14)];
    if (!f) return json({ erro: 'Não existe na cópia de teste.' }, 404);
    try { return await f(req); } catch (e) { console.error('[copia]', c, e); return json({ erro: String(e?.message ?? e) }, 500); }
  };
}
