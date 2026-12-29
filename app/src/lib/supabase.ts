import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './banco.types';

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const chaveAnon: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Sem as duas variáveis o app continua abrindo; as telas mostram o aviso de ambiente.
export const ambienteConfigurado: boolean = Boolean(url && chaveAnon);

// banco.types.ts é gerado do Supabase (projeto Fran IA); não editar à mão.
export const supabase: SupabaseClient<Database> | null =
  url && chaveAnon ? createClient<Database>(url, chaveAnon) : null;
