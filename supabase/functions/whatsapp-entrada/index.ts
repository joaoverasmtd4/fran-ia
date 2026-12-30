import { depois, depsDoAmbiente } from "../_comum/ambiente.ts";
import { receber } from "./logica.ts";

Deno.serve(async (req) => receber(req, await depsDoAmbiente(), depois));
