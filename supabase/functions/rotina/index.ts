import { depsDoAmbiente } from "../_comum/ambiente.ts";
import { rotina } from "./logica.ts";

Deno.serve((req) => rotina(req, depsDoAmbiente()));
