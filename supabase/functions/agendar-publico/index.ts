import { depsDoAmbiente, env } from "../_comum/ambiente.ts";
import { publico } from "./logica.ts";


Deno.serve(async (req) => {
  const { banco, evo } = await depsDoAmbiente();
  return publico(req, { banco, evo, chaveResumo: env("SUPABASE_SERVICE_ROLE_KEY") });
});
