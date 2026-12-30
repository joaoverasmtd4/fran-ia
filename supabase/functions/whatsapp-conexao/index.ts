import { depsDoAmbiente } from "../_comum/ambiente.ts";
import { conexao } from "./logica.ts";

Deno.serve(async (req) => conexao(req, await depsDoAmbiente()));
