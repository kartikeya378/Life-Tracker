import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useLifeTrack } from '@/context/LifeTrackContext';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { AssistantActionPayload } from '@/types/domain';
import {
  generateSmartRecommendations,
  runLocalAssistantQuery,
} from './assistantEngine';
import {
  aiProxyEndpoint,
  isAiProxyConfigured,
  querySecureAiProxy,
} from '@/services/ai/aiProxyClient';

const QUICK_PROMPTS = [
  { label: 'Plan my day', prompt: 'Plan my day based on my open slots and goals' },
  { label: 'Generate study schedule', prompt: 'Generate a 3-day study schedule for my subjects' },
  { label: 'Suggest meals', prompt: 'Suggest meals matching my diet, calories, and allergies' },
  { label: 'Recommend workout', prompt: 'Recommend today’s home workout for my equipment' },
  { label: 'Analyze my progress', prompt: 'Analyze my real progress over the last 7 days' },
  { label: 'Reschedule missed', prompt: 'Reschedule my missed routine activities' },
  { label: 'Break down a goal', prompt: 'Break my goal into smaller actionable tasks' },
];

export const AssistantView: React.FC = () => {
  const {
    snapshot,
    appendAssistantMessages,
    clearAssistantMessages,
    executeAssistantAction,
    setActiveModule,
  } = useLifeTrack();

  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [useCloudProxy, setUseCloudProxy] = useState(isAiProxyConfigured);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  const recommendations = useMemo(
    () => generateSmartRecommendations(snapshot),
    [snapshot]
  );

  const handleSend = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || isThinking) return;

    setInput('');
    setIsThinking(true);

    const localResult = runLocalAssistantQuery(clean, snapshot);

    if (useCloudProxy && isAiProxyConfigured) {
      try {
        const cloud = await querySecureAiProxy(clean, snapshot);
        if (cloud?.reply) {
          appendAssistantMessages([
            { role: 'user', content: clean },
            {
              role: 'assistant',
              content: cloud.reply,
              sourceMode: 'cloud-proxy',
              actions: localResult.actions,
            },
          ]);
          setIsThinking(false);
          return;
        }
      } catch {
        // Fallback transparently to local data-grounded engine
      }
    }

    appendAssistantMessages([
      { role: 'user', content: clean },
      {
        role: 'assistant',
        content: localResult.content,
        sourceMode: 'local-engine',
        actions: localResult.actions,
      },
    ]);
    setIsThinking(false);
  };

  const handleExecuteAction = (action: AssistantActionPayload) => {
    const feedback = executeAssistantAction(action);
    setActionFeedback(feedback);
    window.setTimeout(() => setActionFeedback(null), 3500);
  };

  return (
    <div className="space-y-6 animate-view-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              AI Personal Assistant & Recommendations
            </h2>
            <Badge tone={isAiProxyConfigured && useCloudProxy ? 'emerald' : 'brand'}>
              {isAiProxyConfigured && useCloudProxy ? 'Cloud Proxy + Local' : 'Local Data Engine'}
            </Badge>
          </div>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Grounded strictly in your real profile, routine, calendar, study, nutrition, fitness, and sleep records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSecurityModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
            AI API & Security Setup
          </button>

          {snapshot.assistantMessages.length > 0 && (
            <button
              type="button"
              onClick={clearAssistantMessages}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-500 hover:text-rose-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Chat
            </button>
          )}
        </div>
      </div>

      {actionFeedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{actionFeedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Smart Recommendations Feed */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <Sparkles className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Smart Recommendations
              </h3>
            </div>

            {recommendations.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                You are right on track across all pillars today!
              </p>
            ) : (
              <div className="space-y-2.5">
                {recommendations.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2"
                  >
                    <Badge tone={rec.tone}>{rec.title}</Badge>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {rec.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveModule(rec.actionModule)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 dark:text-brand-400 hover:underline"
                    >
                      {rec.actionLabel}
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
              <Lock className="w-3.5 h-3.5 text-emerald-500" />
              Zero Exposed Keys
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              No AI API key is stored in the browser. By default, LifeTrack AI uses a deterministic local engine over your real data, and optionally connects to a server-side Gemini Edge Function (`supabase/functions/lifetrack-ai`).
            </p>
            {isAiProxyConfigured && (
              <label className="flex items-center gap-2 pt-1 text-xs font-medium text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={useCloudProxy}
                  onChange={(e) => setUseCloudProxy(e.target.checked)}
                  className="rounded border-slate-300 text-brand-600"
                />
                Use server-side Gemini proxy
              </label>
            )}
          </Card>
        </div>

        {/* Right: Interactive Assistant Chat */}
        <Card className="lg:col-span-8 flex flex-col min-h-[540px]" padding="none">
          {/* Quick Prompts */}
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp.label}
                type="button"
                onClick={() => void handleSend(qp.prompt)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-brand-400 hover:text-brand-600 dark:hover:text-brand-300 transition-colors"
              >
                {qp.label}
              </button>
            ))}
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {snapshot.assistantMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400">
                  <Bot className="w-6 h-6" />
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                  Ask LifeTrack AI
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md">
                  Click any quick action above or ask me to plan your day, generate a study schedule, suggest Indian meals, recommend a workout, reschedule missed tasks, or break down a goal.
                </p>
              </div>
            ) : (
              snapshot.assistantMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs sm:text-sm space-y-2.5 ${
                      msg.role === 'user'
                        ? 'bg-brand-600 text-white'
                        : 'border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <div className="whitespace-pre-line leading-relaxed">{msg.content}</div>

                    {msg.actions && msg.actions.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {msg.actions.map((act, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handleExecuteAction(act)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            {act.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend(input);
            }}
            className="p-4 border-t border-slate-100 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask e.g. 'Break down Master System Design into smaller tasks'..."
              className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:border-brand-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || isThinking}
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </Card>
      </div>

      {/* Secure AI API Setup Guide Modal */}
      <Modal
        open={securityModalOpen}
        onClose={() => setSecurityModalOpen(false)}
        title="Secure AI API Configuration"
        subtitle="How to enable optional cloud LLM responses without exposing API keys in frontend code."
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5">
            <p className="font-bold text-emerald-900 dark:text-emerald-200">
              Recommended API: Google Gemini API (`gemini-2.5-flash`) via Server-Side Proxy
            </p>
            <p className="mt-1">
              Frontend Vite bundles (`VITE_*`) are public in the browser. Never put `GEMINI_API_KEY` or OpenAI keys in `.env` as `VITE_*` variables.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-bold text-slate-900 dark:text-white">
              Setup Steps (Supabase Edge Function included at <code className="font-mono">supabase/functions/lifetrack-ai/index.ts</code>):
            </p>
            <ol className="list-decimal pl-5 space-y-1.5">
              <li>
                Store your Gemini API key strictly as a server-side secret:
                <pre className="mt-1 rounded-lg bg-slate-900 text-slate-100 p-2 overflow-x-auto">
                  supabase secrets set GEMINI_API_KEY=your_secret_key
                </pre>
              </li>
              <li>
                Deploy the Edge Function:
                <pre className="mt-1 rounded-lg bg-slate-900 text-slate-100 p-2 overflow-x-auto">
                  supabase functions deploy lifetrack-ai
                </pre>
              </li>
              <li>
                If using Supabase (`VITE_SUPABASE_URL`), the app automatically connects to{' '}
                <code className="font-mono">&lt;VITE_SUPABASE_URL&gt;/functions/v1/lifetrack-ai</code>
                {aiProxyEndpoint ? ` (currently resolved: ${aiProxyEndpoint})` : ''}, or you can set a custom backend endpoint in <code className="font-mono">VITE_AI_PROXY_URL</code>.
              </li>
            </ol>
          </div>
        </div>
      </Modal>
    </div>
  );
};
