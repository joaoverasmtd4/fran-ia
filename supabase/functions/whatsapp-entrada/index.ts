import { depois, depsDoAmbiente } from "../_comum/ambiente.ts";
import { receber } from "./logica.ts";

Deno.serve((req) => receber(req, depsDoAmbiente(), depois));
