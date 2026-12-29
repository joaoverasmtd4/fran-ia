// Uso: npm i (nesta pasta) && node rodar.mjs
import { PGlite } from '@electric-sql/pglite';
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { unaccent } from '@electric-sql/pglite/contrib/unaccent';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFileSync, readdirSync } from 'node:fs';

const aqui = new URL('.', import.meta.url);
const ler = (c) => readFileSync(new URL(c, aqui), 'utf8');
const db = new PGlite({ extensions: { btree_gist, pgcrypto, unaccent, pg_trgm } });

await db.exec(ler('_ambiente.sql'));
const migracoes = readdirSync(new URL('../migrations/', aqui)).filter((f) => f.endsWith('.sql')).sort();
// duas vezes: confere que as migrações podem ser repetidas
for (let vez = 0; vez < 2; vez++) for (const f of migracoes) await db.exec(ler('../migrations/' + f));
await db.exec(ler('_dados.sql'));

const contar = async () =>
  Number((await db.query("select case when is_called then last_value else 0 end n from t.contagem")).rows[0].n);
const testes = readdirSync(aqui).filter((f) => /^\d.*\.sql$/.test(f)).sort();
let falhas = 0;
for (const f of testes) {
  const antes = await contar();
  try {
    await db.exec('begin');
    await db.exec(ler(f));
    console.log(`ok    ${f} (${(await contar()) - antes} verificações)`);
  } catch (e) {
    falhas++;
    console.log(`FALHA ${f}: ${e.message}${e.where ? '\n      ' + e.where : ''}`);
  } finally {
    await db.exec('rollback');
  }
}
console.log(`\n${testes.length - falhas} arquivos ok, ${falhas} com falha, ${await contar()} verificações feitas`);
process.exit(falhas ? 1 : 0);
