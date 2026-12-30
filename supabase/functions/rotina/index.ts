import { depsDoAmbiente } from "../_comum/ambiente.ts";
import { rotina } from "./logica.ts";

Deno.serve(async (req) => rotina(req, await depsDoAmbiente()));
