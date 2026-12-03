// LifeTrack AI — Secure Server-Side Gemini API Edge Function (Supabase / Deno)
// Store your API key ONLY on the server:
//   supabase secrets set GEMINI_API_KEY=your_key_here
//   supabase functions deploy lifetrack-ai

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const allowedOrigin = Deno.env.get('ALLOWED_ORIGIN') || '*';

const corsHeaders = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    // Verify authenticated Supabase user before invoking Gemini API
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseAnonKey =
      Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
    const authHeader = req.headers.get('Authorization');

    if (supabaseUrl && supabaseAnonKey) {
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return new Response(JSON.stringify({ error: 'Authentication required.' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const userClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const {
        data: { user },
        error: userErr,
      } = await userClient.auth.getUser();
      if (userErr || !user) {
        return new Response(JSON.stringify({ error: 'Invalid or expired session.' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured on the server.',
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { prompt, context } = await req.json();
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length > 4000) {
      return new Response(JSON.stringify({ error: 'Invalid prompt.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const systemInstruction = [
      'You are LifeTrack AI, a practical personal productivity, study, fitness, nutrition, and sleep assistant.',
      'Strictly base every metric, habit, calorie target, workout, and deadline on the provided JSON context.',
      'Never invent or fabricate statistics, completed activities, or numbers that are not present in the context.',
      'Keep responses concise, actionable, and formatted in clean Markdown.',
    ].join(' ');

    const geminiResp = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `User Context JSON:\n${JSON.stringify(context)}\n\nUser Request:\n${prompt}`,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!geminiResp.ok) {
      return new Response(
        JSON.stringify({ error: 'Upstream AI provider error.' }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const json = await geminiResp.json();
    const reply =
      json?.candidates?.[0]?.content?.parts?.[0]?.text ??
      'I could not generate a response from the model.';

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
