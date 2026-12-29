import { depsDoAmbiente, env } from "../_comum/ambiente.ts";
import { publico } from "./logica.ts";

const deps = { banco: depsDoAmbiente().banco, chaveResumo: env("SUPABASE_SERVICE_ROLE_KEY") };

Deno.serve((req) => publico(req, deps));
