import { depsDoAmbiente } from "../_comum/ambiente.ts";
import { aparelho } from "./logica.ts";


Deno.serve(async (req) => aparelho(req, { banco: (await depsDoAmbiente()).banco }));
