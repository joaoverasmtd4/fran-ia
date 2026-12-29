import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url: string | undefined = import.meta.env.VITE_SUPABASE_URL;
const chaveAnon: string | undefined = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Sem as duas variáveis o app continua abrindo; as telas mostram o aviso de ambiente.
export const ambienteConfigurado: boolean = Boolean(url && chaveAnon);

export const supabase: SupabaseClient | null =
  url && chaveAnon ? createClient(url, chaveAnon) : null;
