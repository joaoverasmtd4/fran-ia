import { depsDoAmbiente, env } from "../_comum/ambiente.ts";
import { bancoRest } from "../_comum/banco.ts";
import { promoIa } from "./logica.ts";

const bancoDoUsuario = (token: string) =>
  bancoRest(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), (url, init) =>
    fetch(url, { ...init, headers: { ...(init?.headers as Record<string, string>), Authorization: `Bearer ${token}` } }));

Deno.serve(async (req) => promoIa(req, { ...await depsDoAmbiente(), bancoDoUsuario }));
