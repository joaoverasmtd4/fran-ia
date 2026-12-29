import { depsDoAmbiente } from "../_comum/ambiente.ts";
import { conexao } from "./logica.ts";

Deno.serve((req) => conexao(req, depsDoAmbiente()));
