import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
export const supabaseAnonKey = (
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ??
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)
)?.trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseUrl.length > 0 && supabaseAnonKey && supabaseAnonKey.length > 0
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

export interface StorageBackendStatus {
  mode: 'supabase-ready' | 'local';
  label: string;
  details: string;
}

export function getStorageBackendStatus(): StorageBackendStatus {
  if (isSupabaseConfigured) {
    return {
      mode: 'supabase-ready',
      label: 'Supabase Configured',
      details: 'Environment keys detected. Local cache stays synced and Supabase client is initialized.',
    };
  }
  return {
    mode: 'local',
    label: 'Local Persistence',
    details:
      'Running with instant browser storage. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable Supabase.',
  };
}
