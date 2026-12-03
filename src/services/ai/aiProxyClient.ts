import { AppDataSnapshot } from '@/types/domain';
import { buildCompactContextForAI } from '@/features/assistant/assistantEngine';
import { supabase, supabaseAnonKey } from '@/services/storage/supabaseClient';

const configuredProxyUrl = (import.meta.env.VITE_AI_PROXY_URL as string | undefined)?.trim();
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();

export const aiProxyEndpoint =
  configuredProxyUrl ||
  (supabaseUrl ? `${supabaseUrl.replace(/\/$/, '')}/functions/v1/lifetrack-ai` : '');

export const isAiProxyConfigured = Boolean(aiProxyEndpoint);

export async function querySecureAiProxy(
  prompt: string,
  snapshot: AppDataSnapshot
): Promise<{ reply: string } | null> {
  if (!aiProxyEndpoint) return null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (supabaseAnonKey) {
    headers.apikey = supabaseAnonKey;
  }

  if (supabase) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
  }

  const response = await fetch(aiProxyEndpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt,
      context: buildCompactContextForAI(snapshot),
    }),
  });

  if (!response.ok) {
    throw new Error(`AI proxy returned HTTP ${response.status}`);
  }

  const data = (await response.json()) as { reply?: string };
  if (!data.reply) return null;
  return { reply: data.reply };
}
