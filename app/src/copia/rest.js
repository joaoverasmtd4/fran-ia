// Cópia de teste: responde como a API do banco (PostgREST), mas sobre um Postgres dentro do navegador.
// Recebe `rodar(sql, {papel, usuario})` que devolve a primeira coluna da primeira linha.
export const lit = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const nome = (c) => `"${String(c).trim().replace(/"/g, '""')}"`;
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=', like: 'like', ilike: 'ilike', cs: '@>', cd: '<@' };

// separa por vírgula respeitando parênteses e aspas
export function separar(t) {
  const r = []; let n = 0, asp = false, a = '';
  for (const c of t) {
    if (c === '"') asp = !asp;
    if (!asp && c === '(') n++;
    if (!asp && c === ')') n--;
    if (c === ',' && !n && !asp) { r.push(a); a = ''; } else a += c;
  }
  if (a.trim()) r.push(a);
  return r.map((x) => x.trim());
}

function condicao(alvo, expr) {
  let nega = false;
  if (expr.startsWith('not.')) { nega = true; expr = expr.slice(4); }
  const p = expr.indexOf('.'), op = expr.slice(0, p), v = expr.slice(p + 1);
  let s;
  if (op === 'is') s = `${alvo} is ${/^(null|true|false|unknown)$/i.test(v) ? v : 'null'}`;
  else if (op === 'in') {
    const itens = separar(v.slice(1, -1)).map((x) => lit(x.replace(/^"|"$/g, '')));
    s = itens.length ? `${alvo} in (${itens.join(',')})` : 'false';
  } else if (OPS[op]) s = `${alvo} ${OPS[op]} ${lit(op.endsWith('like') ? v.replace(/\*/g, '%') : v)}`;
  else throw { code: 'PGRST100', message: `operador ${op} não suportado` };
  return nega ? `not (${s})` : s;
}
function grupo(tab, expr, junta) {
  return '(' + separar(expr.slice(1, -1)).map((x) => {
    const m = x.match(/^(and|or)(\(.*\))$/s);
    if (m) return grupo(tab, m[2], m[1]);
    const p = x.indexOf('.');
    return condicao(`${tab}.${nome(x.slice(0, p))}`, x.slice(p + 1));
  }).join(` ${junta} `) + ')';
}

export function criarRest(rodar) {
  let fks = null, funcoes = null;
  const interno = { papel: 'postgres' };
  const pegarFks = async () => (fks ??= JSON.parse(await rodar(`select coalesce(json_agg(json_build_object('de',c.conrelid::regclass::text,'para',c.confrelid::regclass::text,'nome',c.conname,
    'cols',(select json_agg(a.attname order by k.o) from unnest(c.conkey) with ordinality k(n,o) join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.n),
    'refs',(select json_agg(a.attname order by k.o) from unnest(c.confkey) with ordinality k(n,o) join pg_attribute a on a.attrelid=c.confrelid and a.attnum=k.n))),'[]')::text from pg_constraint c where contype='f'`, interno)));
  const pegarFuncoes = async () => (funcoes ??= JSON.parse(await rodar(`select json_agg(json_build_object('nome',p.proname,'conjunto',p.proretset,'vazio',p.prorettype='void'::regtype,
    'args',coalesce((select json_agg(json_build_object('n',p.proargnames[i],'t',format_type((coalesce(p.proallargtypes,p.proargtypes::oid[]))[i],null))) from generate_subscripts(p.proargnames,1) i where p.proargmodes is null or p.proargmodes[i] in ('i','b')),'[]'),'padrao',p.pronargdefaults))::text
    from pg_proc p where p.pronamespace='public'::regnamespace`, interno)));
  let n = 0;

  // monta a lista de colunas, com os relacionamentos embutidos
  async function colunas(tab, apelido, texto, filtros) {
    const partes = [], exige = [];
    for (const c of separar(texto || '*')) {
      const m = c.match(/^(?:(\w+):)?(\w+)((?:!\w+)*)\((.*)\)$/s);
      if (!m) {
        if (c === '*') { partes.push(`${apelido}.*`); continue; }
        const k = c.match(/^(?:(\w+):)?([\w]+)(?:::(\w+))?$/);
        if (!k) throw { code: 'PGRST100', message: `coluna não entendida: ${c}` };
        partes.push(`${apelido}.${nome(k[2])}${k[3] ? '::' + k[3] : ''} as ${nome(k[1] ?? k[2])}`);
        continue;
      }
      const [, ap, outra, dicas, dentro] = m, lista = await pegarFks();
      const dica = dicas.split('!').filter((d) => d && d !== 'inner' && d !== 'left')[0];
      const serve = (f) => !dica || f.nome === dica || f.cols.includes(dica);
      const um = lista.filter((f) => f.de === tab && f.para === outra && serve(f));
      const varios = lista.filter((f) => f.de === outra && f.para === tab && serve(f));
      const curtas = (l) => { const s = l.filter((f) => f.cols.length === 1); return s.length ? s : l; };
      const total = new Set([...um.map((f) => 'u' + f.cols.at(-1)), ...varios.map((f) => 'v' + f.cols.at(-1))]);
      if (!total.size) throw { code: 'PGRST200', message: `sem relação entre ${tab} e ${outra}` };
      if (total.size > 1) throw { code: 'PGRST201', message: `mais de uma relação entre ${tab} e ${outra}` };
      const f = curtas(um.length ? um : varios)[0], t = `e${++n}`, rotulo = ap ?? outra;
      const liga = f.cols.map((col, i) => um.length ? `${t}.${nome(f.refs[i])} = ${apelido}.${nome(col)}` : `${t}.${nome(col)} = ${apelido}.${nome(f.refs[i])}`).join(' and ');
      const meus = filtros.filter(([k]) => k.startsWith(rotulo + '.') || k.startsWith(outra + '.')).map(([k, v]) => [k.slice(k.indexOf('.') + 1), v]);
      const conds = meus.filter(([k]) => !['order', 'limit'].includes(k) && !k.includes('.')).map(([k, v]) => condicao(`${t}.${nome(k)}`, v));
      const sub = await colunas(outra, t, dentro, meus);
      const onde = [liga, ...conds, ...sub.exige].join(' and ');
      partes.push(um.length
        ? `(select row_to_json(x) from (select ${sub.sql} from ${nome(outra)} ${t} where ${onde} limit 1) x) as ${nome(rotulo)}`
        : `(select coalesce(json_agg(x),'[]') from (select ${sub.sql} from ${nome(outra)} ${t} where ${onde}) x) as ${nome(rotulo)}`);
      if (dicas.includes('!inner')) exige.push(`exists (select 1 from ${nome(outra)} ${t} where ${onde})`);
    }
    return { sql: partes.join(', '), exige };
  }

  const RESERV = ['select', 'order', 'limit', 'offset', 'on_conflict', 'columns', 'and', 'or', 'not.and', 'not.or'];
  function filtrosDe(pares, apelido) {
    const s = [];
    for (const [k, v] of pares) {
      if (k === 'or' || k === 'and') s.push(grupo(apelido, v, k));
      else if (!RESERV.includes(k) && !k.includes('.')) s.push(condicao(`${apelido}.${nome(k)}`, v));
    }
    return s;
  }
  function ordemDe(q, apelido) {
    const o = q.get('order');
    const s = o ? ' order by ' + o.split(',').map((p) => {
      const [c, ...r] = p.split('.');
      return `${apelido}.${nome(c)}${r.includes('desc') ? ' desc' : ''}${r.includes('nullsfirst') ? ' nulls first' : r.includes('nullslast') ? ' nulls last' : ''}`;
    }).join(', ') : '';
    return s + (q.get('limit') ? ` limit ${Number(q.get('limit'))}` : '') + (q.get('offset') ? ` offset ${Number(q.get('offset'))}` : '');
  }

  function valorArg(tipo, v) {
    if (v === null || v === undefined) return 'null';
    if (/^jsonb?$/.test(tipo)) return `${lit(JSON.stringify(v))}::${tipo}`;
    if (tipo.endsWith('[]')) return Array.isArray(v) ? `array[${v.map(lit).join(',')}]::${tipo}` : `${lit(v)}::${tipo}`;
    return `${lit(typeof v === 'object' ? JSON.stringify(v) : v)}::${tipo}`;
  }

  async function executar(metodo, caminho, q, corpo, cab, quem) {
    const pares = [...q.entries()], prefer = cab.get('prefer') ?? '';
    if (caminho.startsWith('rpc/')) {
      const f = caminho.slice(4), args = corpo ?? {}, chaves = Object.keys(args);
      const c = (await pegarFuncoes()).filter((x) => x.nome === f && chaves.every((k) => x.args.some((a) => a.n === k)) && x.args.length - x.padrao <= chaves.length)
        .sort((a, b) => a.args.length - b.args.length)[0];
      if (!c) throw { code: 'PGRST202', message: `função ${f}(${chaves}) não existe` };
      const ch = `public.${nome(f)}(${chaves.map((k) => `${nome(k)} => ${valorArg(c.args.find((a) => a.n === k).t, args[k])}`).join(', ')})`;
      if (c.vazio) { await rodar(`select ${ch}::text`, quem); return null; }
      if (!c.conjunto) return JSON.parse((await rodar(`select to_json(x)::text from ${ch} x`, quem)) ?? 'null');
      const conds = filtrosDe(pares, 'x');
      return JSON.parse(await rodar(`select coalesce(json_agg(y),'[]')::text from (select x.* from ${ch} x${conds.length ? ' where ' + conds.join(' and ') : ''}${ordemDe(q, 'x')}) y`, quem)
        .catch(async (e) => { if (!/column|type/i.test(e.message)) throw e; return rodar(`select coalesce(json_agg(x),'[]')::text from ${ch} x`, quem); }));
    }
    const tab = caminho, sel = q.get('select') ?? '*';
    if (metodo === 'GET' || metodo === 'HEAD') {
      const c = await colunas(tab, 't', sel, pares), conds = [...filtrosDe(pares, 't'), ...c.exige];
      return JSON.parse(await rodar(`select coalesce(json_agg(y),'[]')::text from (select ${c.sql} from ${nome(tab)} t${conds.length ? ' where ' + conds.join(' and ') : ''}${ordemDe(q, 't')}) y`, quem));
    }
    const volta = prefer.includes('return=representation'), c = volta ? await colunas(tab, 't', sel, pares) : null;
    const fecha = (cte) => volta ? `with t as (${cte} returning *) select coalesce(json_agg(y),'[]')::text from (select ${c.sql} from t) y` : `with t as (${cte} returning 1) select '[]'`;
    let sql;
    if (metodo === 'POST') {
      const linhas = Array.isArray(corpo) ? corpo : [corpo];
      if (!linhas.length) return [];
      const cols = [...new Set(linhas.flatMap(Object.keys))].map(nome);
      const conflito = q.get('on_conflict');
      const up = prefer.includes('resolution=merge-duplicates') ? ` on conflict${conflito ? ` (${conflito.split(',').map(nome).join(',')})` : ' (id)'} do update set ${cols.map((x) => `${x} = excluded.${x}`).join(', ')}`
        : prefer.includes('resolution=ignore-duplicates') ? ` on conflict${conflito ? ` (${conflito.split(',').map(nome).join(',')})` : ''} do nothing` : '';
      sql = `insert into ${nome(tab)} (${cols.join(',')}) select ${cols.join(',')} from json_populate_recordset(null::${nome(tab)}, ${lit(JSON.stringify(linhas))}::json)${up}`;
      return JSON.parse(await rodar(volta ? fecha(sql) : `${sql}`, quem) ?? '[]');
    }
    const conds = filtrosDe(pares, nome(tab)), onde = conds.length ? ' where ' + conds.join(' and ') : '';
    if (metodo === 'PATCH') {
      const cols = Object.keys(corpo);
      sql = `update ${nome(tab)} set ${cols.map((x) => `${nome(x)} = n_.${nome(x)}`).join(', ')} from json_populate_record(null::${nome(tab)}, ${lit(JSON.stringify(corpo))}::json) n_${onde}`;
      return JSON.parse(await rodar(volta ? `with t as (${sql} returning ${nome(tab)}.*) select coalesce(json_agg(y),'[]')::text from (select ${c.sql} from t) y` : sql, quem) ?? '[]');
    }
    sql = `delete from ${nome(tab)}${onde}`;
    return JSON.parse(await rodar(volta ? fecha(sql) : sql, quem) ?? '[]');
  }

  return async function responder(metodo, caminho, q, corpo, cab, quem) {
    const json = (v, s = 200) => new Response(s === 204 ? null : JSON.stringify(v), { status: s, headers: { 'Content-Type': 'application/json' } });
    try {
      const r = await executar(metodo, caminho, q, corpo, cab, quem);
      if ((cab.get('accept') ?? '').includes('vnd.pgrst.object') && Array.isArray(r)) {
        if (r.length !== 1) return json({ code: 'PGRST116', message: 'esperava uma linha', details: `The result contains ${r.length} rows` }, 406);
        return json(r[0]);
      }
      return metodo !== 'GET' && !caminho.startsWith('rpc/') && !(cab.get('prefer') ?? '').includes('return=representation') ? json(null, 204) : json(r, metodo === 'POST' && !caminho.startsWith('rpc/') ? 201 : 200);
    } catch (e) {
      const c = e.code ?? 'XX000';
      if (c !== 'P0001') console.warn(`[copia] ${metodo} ${caminho}: ${c} ${e.message}`);
      return json({ code: c, message: e.message, details: e.detail ?? null, hint: null }, c === '42501' ? 403 : c === '23505' ? 409 : 400);
    }
  };
}
