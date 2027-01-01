import { depsDoAmbiente, enderecoEvolution } from "../_comum/ambiente.ts";
import { receberChave } from "./logica.ts";

Deno.serve(async (req) => {
  const { banco } = await depsDoAmbiente();
  return receberChave(req, { banco, urlEvolution: await enderecoEvolution(banco) });
});
