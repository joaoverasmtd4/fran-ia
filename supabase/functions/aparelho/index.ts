import { depsDoAmbiente } from "../_comum/ambiente.ts";
import { aparelho } from "./logica.ts";

const { banco } = depsDoAmbiente();

Deno.serve((req) => aparelho(req, { banco }));
