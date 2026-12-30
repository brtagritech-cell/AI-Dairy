import { useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import {
  ArrowLeftRight,
  Bot,
  Check,
  Copy,
  KeyRound,
  Languages,
  Loader2,
  Mic,
  Radio,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { INDIAN_LANGUAGES, WORLD_LANGUAGES, getLanguageOption } from '../data/languages';
import type { AppData } from '../types';
import {
  MultimodalLiveClient,
  type LiveConnectionState,
} from '../services/multimodalLive';

type ModalMode = 'translate' | 'agent';

interface Entry {
  id: string;
  mode: ModalMode;
  sourceText: string;
  outputText: string;
  sourceLang: string;
  targetLang: string;
  modelUsed: string;
  timestamp: string;
  isLiveWs?: boolean;
}

interface GeminiLiveTranslationModalProps {
  open: boolean;
  onClose: () => void;
  data: AppData;
  selectedDateKey: string;
  initialSourceLang: string;
  geminiApiKey: string;
  isListening: boolean;
  isSpeaking: boolean;
  liveTranscript: string;
  onStartMic: (langCode: string, onFinal: (text: string) => void) => void;
  onStopMic: () => void;
  onSpeakText: (text: string, langCode: string) => void;
  onStopSpeaking: () => void;
  onSaveApiKey: (key: string) => void;
  onOpenFullAgent: () => void;
}

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-flash-latest'];

const SAMPLE_TRANSLATE_PHRASES = [
  'Hello! How are you doing today?',
  'Can you please help me with directions?',
  'What time does the meeting start tomorrow?',
  'Thank you so much for your kindness.',
];

const SAMPLE_AGENT_PROMPTS = [
  "What's on my schedule today?",
  'Summarize my reminders and shopping list',
  'Tell me the latest global news in brief',
  'Suggest a birthday wish & gift idea',
];

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown Gemini API error');
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
  } catch {
    const match = raw.match(/"message"\s*:\s*"([^"]+)"/);
    if (match?.[1]) return match[1];
  }
  return raw.slice(0, 260);
}

function buildDiarySnapshot(data: AppData, selectedDateKey: string): string {
  const openTodos = data.todos
    .filter((t) => !t.completed)
    .slice(0, 12)
    .map((t) => `${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''}`);
  const openReminders = data.reminders
    .filter((r) => !r.completed)
    .slice(0, 12)
    .map((r) => `${r.title} (${r.category}, ${new Date(r.dateTime).toLocaleString()})`);
  const shopping = data.shopping
    .filter((s) => !s.bought)
    .slice(0, 12)
    .map((s) => `${s.quantity ? `${s.quantity} ` : ''}${s.name}`);
  const notes = data.notes
    .slice(0, 8)
    .map((n) => `${n.title}: ${n.content}`);

  return `Active date: ${selectedDateKey}
Open tasks: ${openTodos.join('; ') || 'None'}
Active reminders: ${openReminders.join('; ') || 'None'}
Shopping list: ${shopping.join('; ') || 'None'}
Personal notes & preferences: ${notes.join(' | ') || 'None'}`;
}

async function runGeminiOnly(
  apiKey: string,
  opts: {
    mode: ModalMode;
    text: string;
    sourceLabel: string;
    targetLabel: string;
    diaryContext: string;
    history: Entry[];
  }
): Promise<{ text: string; modelUsed: string }> {
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });

  const recentHistory = opts.history
    .slice(-6)
    .map((h) => `User (${h.mode}): ${h.sourceText}\nGemini: ${h.outputText}`)
    .join('\n\n');

  const prompt =
    opts.mode === 'translate'
      ? `You are the Gemini Live Translation simultaneous interpreter.
Translate the user's text strictly from ${opts.sourceLabel} into natural, accurate spoken ${opts.targetLabel} (using its native script).
Return ONLY the translated text — no quotes, no commentary, no transliteration notes, no markdown.

Text to translate: ${opts.text}`
      : `You are the AI Dairy Special Agent powered EXCLUSIVELY by Gemini Live.
You know EVERYTHING about the user's personal AI Dairy below AND everything around the world.
Answer strictly in ${opts.targetLabel} in a warm, crisp, natural spoken style (2–4 sentences unless the user asks for detail, no markdown stars or emojis).

User's AI Dairy live snapshot:
${opts.diaryContext}

${recentHistory ? `Recent conversation:\n${recentHistory}\n\n` : ''}User message: ${opts.text}`;

  let lastErr: unknown = null;

  for (const model of GEMINI_MODELS) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        ...(opts.mode === 'agent' ? { config: { tools: [{ googleSearch: {} }] } } : {}),
      });
      const out = res.text?.trim();
      if (out) return { text: out, modelUsed: model };
    } catch (err) {
      lastErr = err;
      // If search tool isn't supported on a fallback model, retry plain generateContent on the same model
      if (opts.mode === 'agent') {
        try {
          const plainRes = await ai.models.generateContent({
            model,
            contents: prompt,
          });
          const out = plainRes.text?.trim();
          if (out) return { text: out, modelUsed: model };
        } catch (plainErr) {
          lastErr = plainErr;
        }
      }
    }
  }

  throw lastErr ?? new Error('No response returned by Gemini.');
}

export function GeminiLiveTranslationModal({
  open,
  onClose,
  data,
  selectedDateKey,
  initialSourceLang,
  geminiApiKey,
  isListening,
  isSpeaking,
  liveTranscript,
  onStartMic,
  onStopMic,
  onSpeakText,
  onStopSpeaking,
  onSaveApiKey,
  onOpenFullAgent,
}: GeminiLiveTranslationModalProps) {
  const [mode, setMode] = useState<ModalMode>('translate');
  const [sourceLang, setSourceLang] = useState(initialSourceLang || 'en-IN');
  const [targetLang, setTargetLang] = useState(
    initialSourceLang?.toLowerCase().startsWith('te') ? 'en-IN' : 'te-IN'
  );
  const [inputText, setInputText] = useState('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [isWorking, setIsWorking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [continuousLoop, setContinuousLoop] = useState(true);
  const [showKeyBox, setShowKeyBox] = useState(!geminiApiKey);
  const [keyDraft, setKeyDraft] = useState(geminiApiKey || '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [agentStatus, setAgentStatus] = useState<'idle' | 'starting' | 'active' | 'error'>('idle');
  const [activeModel, setActiveModel] = useState('gemini-3.8-flash');
  const [liveWsState, setLiveWsState] = useState<LiveConnectionState>('idle');

  const liveClientRef = useRef<MultimodalLiveClient | null>(null);
  const streamTextRef = useRef('');
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const startedForOpenRef = useRef(false);
  const modeRef = useRef<ModalMode>(mode);
  modeRef.current = mode;

  const sourceOpt = getLanguageOption(sourceLang);
  const targetOpt = getLanguageOption(targetLang);

  useEffect(() => {
    setKeyDraft(geminiApiKey || '');
    if (geminiApiKey) setShowKeyBox(false);
  }, [geminiApiKey]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [entries.length, isWorking]);

  // Auto-start Gemini Special Agent + Live Translation session immediately when opened
  useEffect(() => {
    if (!open) {
      startedForOpenRef.current = false;
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      setLiveWsState('idle');
      setAgentStatus('idle');
      setErrorMsg(null);
      onStopMic();
      onStopSpeaking();
      return;
    }

    if (startedForOpenRef.current) return;
    startedForOpenRef.current = true;

    const activeKey = geminiApiKey.trim();
    if (!activeKey) {
      setShowKeyBox(true);
      setAgentStatus('idle');
      return;
    }

    let cancelled = false;
    setAgentStatus('starting');
    setErrorMsg(null);

    const bootGeminiSession = async () => {
      try {
        const greetingPrompt = `In ONE short warm sentence in ${targetOpt.label}, confirm that Gemini Live Translation and the AI Dairy Special Agent are now live and listening (no markdown, no emojis).`;
        const ai = new GoogleGenAI({ apiKey: activeKey });
        let bootedText = '';
        let usedModel = GEMINI_MODELS[0];

        for (const model of GEMINI_MODELS) {
          try {
            const res = await ai.models.generateContent({
              model,
              contents: greetingPrompt,
            });
            if (res.text?.trim()) {
              bootedText = res.text.trim();
              usedModel = model;
              break;
            }
          } catch {
            continue;
          }
        }

        if (cancelled) return;

        if (!bootedText) {
          throw new Error('Could not start Gemini 3.8 Flash session. Please verify your API key.');
        }

        setActiveModel(usedModel);
        setAgentStatus('active');
        setEntries([
          {
            id: `boot_${Date.now()}`,
            mode: 'agent',
            sourceText: 'Session auto-started',
            outputText: bootedText,
            sourceLang,
            targetLang,
            modelUsed: usedModel,
            timestamp: new Date().toISOString(),
          },
        ]);

        if (autoSpeak) {
          onSpeakText(bootedText, targetLang);
        }

        // Automatically start listening for live voice translation
        window.setTimeout(() => {
          if (!cancelled) {
            onStartMic(sourceLang, (spoken) => handleSubmit(spoken));
          }
        }, 400);
      } catch (err) {
        if (cancelled) return;
        setAgentStatus('error');
        setErrorMsg(formatGeminiError(err));
      }
    };

    bootGeminiSession();

    return () => {
      cancelled = true;
    };
  }, [open, geminiApiKey]);

  if (!open) return null;

  const handleSwap = () => {
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
  };

  const handleSubmit = async (rawText: string, overrideMode?: ModalMode) => {
    const clean = rawText.trim();
    if (!clean) return;
    const useMode = overrideMode || modeRef.current;

    setErrorMsg(null);
    setInputText('');

    const activeKey = (keyDraft || geminiApiKey).trim();
    if (!activeKey) {
      setShowKeyBox(true);
      setErrorMsg('Paste your Gemini API key above — this box is powered exclusively by Gemini.');
      return;
    }

    if (activeKey !== geminiApiKey.trim()) {
      onSaveApiKey(activeKey);
    }

    // If native WebSocket live audio stream is connected, send directly through it
    if (liveClientRef.current?.isConnected()) {
      streamTextRef.current = '';
      liveClientRef.current.sendText(clean);
      setEntries((prev) => [
        ...prev,
        {
          id: `ws_${Date.now()}`,
          mode: useMode,
          sourceText: clean,
          outputText: 'Responding live…',
          sourceLang,
          targetLang,
          modelUsed: 'gemini-live-ws',
          timestamp: new Date().toISOString(),
          isLiveWs: true,
        },
      ]);
      return;
    }

    setIsWorking(true);
    try {
      const diaryContext = buildDiarySnapshot(data, selectedDateKey);
      const result = await runGeminiOnly(activeKey, {
        mode: useMode,
        text: clean,
        sourceLabel: sourceOpt.label,
        targetLabel: targetOpt.label,
        diaryContext,
        history: entries,
      });

      setActiveModel(result.modelUsed);
      setAgentStatus('active');

      const newEntry: Entry = {
        id: `gm_${Date.now()}`,
        mode: useMode,
        sourceText: clean,
        outputText: result.text,
        sourceLang,
        targetLang,
        modelUsed: result.modelUsed,
        timestamp: new Date().toISOString(),
      };
      setEntries((prev) => [...prev, newEntry]);

      if (autoSpeak) {
        onSpeakText(result.text, targetLang);
      }

      if (continuousLoop) {
        window.setTimeout(() => {
          onStartMic(sourceLang, (spoken) => handleSubmit(spoken));
        }, 700);
      }
    } catch (err) {
      setAgentStatus('error');
      setErrorMsg(formatGeminiError(err));
    } finally {
      setIsWorking(false);
    }
  };

  const toggleLiveAudioSession = async () => {
    if (liveWsState === 'connected' || liveWsState === 'connecting') {
      liveClientRef.current?.disconnect();
      liveClientRef.current = null;
      setLiveWsState('idle');
      return;
    }

    const activeKey = (keyDraft || geminiApiKey).trim();
    if (!activeKey) {
      setShowKeyBox(true);
      setErrorMsg('Enter your Gemini API key to connect live WebSocket audio.');
      return;
    }
    if (activeKey !== geminiApiKey.trim()) {
      onSaveApiKey(activeKey);
    }

    setErrorMsg(null);
    const client = new MultimodalLiveClient();
    liveClientRef.current = client;

    const diaryContext = buildDiarySnapshot(data, selectedDateKey);
    const systemInstruction =
      mode === 'translate'
        ? `You are Gemini Live Translation. Listen to speech in ${sourceOpt.label} and IMMEDIATELY speak ONLY the accurate, natural translation in ${targetOpt.label}. No extra commentary.`
        : `You are the AI Dairy Special Agent powered exclusively by Gemini Live. Speak naturally in ${targetOpt.label}. Live diary context:\n${diaryContext}`;

    await client.connect(
      {
        apiKey: activeKey,
        model: 'gemini-live-1',
        voiceName: 'Kore',
        systemInstruction,
      },
      {
        onStateChange: (st) => {
          setLiveWsState(st);
          if (st === 'connected') setAgentStatus('active');
        },
        onModelText: (chunk) => {
          streamTextRef.current += chunk;
          const textNow = streamTextRef.current;
          setEntries((prev) => {
            if (prev.length > 0 && prev[prev.length - 1].isLiveWs) {
              const updated = [...prev];
              updated[updated.length - 1] = {
                ...updated[updated.length - 1],
                outputText: textNow,
              };
              return updated;
            }
            return [
              ...prev,
              {
                id: `ws_${Date.now()}`,
                mode,
                sourceText: `Live Audio (${sourceOpt.shortCode})`,
                outputText: textNow,
                sourceLang,
                targetLang,
                modelUsed: 'gemini-live-ws',
                timestamp: new Date().toISOString(),
                isLiveWs: true,
              },
            ];
          });
        },
        onTurnComplete: () => {
          streamTextRef.current = '';
        },
        onError: (msg) => {
          setErrorMsg(
            `${formatGeminiError(msg)} — Continuing smoothly on ${activeModel}.`
          );
          setLiveWsState('idle');
        },
      }
    );
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  };

  const handleSaveKey = () => {
    const clean = keyDraft.trim();
    onSaveApiKey(clean);
    if (clean) {
      setShowKeyBox(false);
      setErrorMsg(null);
      startedForOpenRef.current = false;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#070911]/65 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-card relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]">
        {/* Header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-[#4F46E5] via-[#7C3AED] to-[#EC4899] px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/20 ring-1 ring-white/35 backdrop-blur-md">
                <Sparkles className="h-5 w-5 text-white" />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[10px] font-bold text-[#635BFF] shadow-sm">
                  +
                </span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-[var(--font-display)] text-lg font-bold tracking-tight">
                    Gemini Live • Special Agent
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${
                      agentStatus === 'active'
                        ? 'bg-emerald-400/30 text-white'
                        : agentStatus === 'starting'
                          ? 'bg-amber-300/30 text-white'
                          : 'bg-white/20 text-white/90'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        agentStatus === 'active'
                          ? 'animate-pulse bg-emerald-300'
                          : agentStatus === 'starting'
                            ? 'animate-ping bg-amber-200'
                            : 'bg-white/70'
                      }`}
                    />
                    {agentStatus === 'active'
                      ? activeModel
                      : agentStatus === 'starting'
                        ? 'Starting…'
                        : 'Gemini Only'}
                  </span>
                </div>
                <p className="text-[11px] text-white/85">
                  {liveWsState === 'connected'
                    ? 'Native Live Audio WebSocket active'
                    : `Auto-started • Everything answered exclusively by Gemini (${sourceOpt.shortCode} ⇄ ${targetOpt.shortCode})`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowKeyBox((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/30"
                title="Configure Gemini API key"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{geminiApiKey ? 'Key ✓' : 'Add Key'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullAgent();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/30"
                title="Open full camera/vision Multimodal Live Agent"
              >
                <Bot className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Vision</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-white/15 p-1.5 text-white transition hover:bg-white/25"
                aria-label="Close live translation"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Inline API Key Bar */}
        {showKeyBox && (
          <div className="border-b border-indigo-200/70 bg-indigo-50/80 px-5 py-3 dark:border-indigo-400/20 dark:bg-indigo-500/10">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                placeholder="Paste your Gemini API key (AIza…) from Google AI Studio"
                className="min-w-[200px] flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#0D101E] dark:text-white"
              />
              <button
                type="button"
                onClick={handleSaveKey}
                className="aurora-btn rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white"
              >
                Start Gemini
              </button>
              <a
                href="https://aistudio.google.com/api-keys"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] font-semibold text-[#5B4DFB] hover:underline dark:text-indigo-300"
              >
                Get key →
              </a>
            </div>
          </div>
        )}

        {/* Mode Switcher + Language Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/60 bg-white/55 px-5 py-3 dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex rounded-full bg-slate-900/[0.06] p-1 dark:bg-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode('translate')}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                mode === 'translate'
                  ? 'bg-[#5B4DFB] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Languages className="h-3.5 w-3.5" />
              Live Translate
            </button>
            <button
              type="button"
              onClick={() => setMode('agent')}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                mode === 'agent'
                  ? 'bg-[#5B4DFB] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Special Agent
            </button>
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:max-w-[340px]">
            <select
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
              aria-label="Source language"
              className="min-w-0 flex-1 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-900 outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#0D101E] dark:text-white"
            >
              <optgroup label="Indian Languages (23)" className="text-slate-900">
                {INDIAN_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">
                    {l.shortCode} — {l.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="World Languages" className="text-slate-900">
                {WORLD_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">
                    {l.shortCode} — {l.label}
                  </option>
                ))}
              </optgroup>
            </select>

            <button
              type="button"
              onClick={handleSwap}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-indigo-200 bg-white text-[#5B4DFB] shadow-sm transition hover:rotate-180 dark:border-indigo-400/30 dark:bg-white/10 dark:text-indigo-300"
              aria-label="Swap languages"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
            </button>

            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              aria-label="Target language"
              className="min-w-0 flex-1 rounded-xl border border-slate-200/90 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-900 outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#0D101E] dark:text-white"
            >
              <optgroup label="Indian Languages (23)" className="text-slate-900">
                {INDIAN_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">
                    {l.shortCode} — {l.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="World Languages" className="text-slate-900">
                {WORLD_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} className="text-slate-900">
                    {l.shortCode} — {l.label}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <button
            type="button"
            onClick={() => (isSpeaking ? onStopSpeaking() : setAutoSpeak((v) => !v))}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition ${
              autoSpeak
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400'
            }`}
          >
            {autoSpeak ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Feed */}
        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {errorMsg && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {entries.length === 0 && agentStatus === 'starting' && (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-indigo-500/10 px-4 py-8 text-xs font-semibold text-[#5B4DFB] dark:text-indigo-200">
              <Loader2 className="h-4 w-4 animate-spin" />
              Starting Gemini 3.8 Flash Special Agent & Live Translation…
            </div>
          )}

          {entries.length === 0 && agentStatus !== 'starting' && (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/45 px-6 py-8 text-center dark:border-white/12 dark:bg-white/[0.02]">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-[#5B4DFB] dark:bg-indigo-400/15 dark:text-indigo-300">
                {mode === 'translate' ? (
                  <Languages className="h-6 w-6" />
                ) : (
                  <Sparkles className="h-6 w-6" />
                )}
              </div>
              <h3 className="mt-3 font-[var(--font-display)] text-base font-bold text-[#0F1222] dark:text-white">
                {mode === 'translate'
                  ? `Speak in ${sourceOpt.label}, hear in ${targetOpt.label}`
                  : 'Ask your Gemini Special Agent anything'}
              </h3>
              <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
                Everything inside this window is answered exclusively by Gemini ({activeModel}). Try a prompt below:
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {(mode === 'translate' ? SAMPLE_TRANSLATE_PHRASES : SAMPLE_AGENT_PROMPTS).map(
                  (phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => handleSubmit(phrase)}
                      className="rounded-full border border-indigo-200/80 bg-white px-3 py-1 text-[11px] font-medium text-slate-700 transition hover:border-[#5B4DFB] hover:bg-indigo-50 hover:text-[#5B4DFB] dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-indigo-500/20"
                    >
                      {phrase}
                    </button>
                  )
                )}
              </div>
            </div>
          )}

          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-2xl border border-slate-200/75 bg-white/85 p-3.5 shadow-sm dark:border-white/10 dark:bg-white/[0.05]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {entry.mode === 'translate'
                    ? getLanguageOption(entry.sourceLang).label
                    : 'You'}
                </span>
                <span className="rounded-full bg-indigo-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#5B4DFB] dark:text-indigo-300">
                  {entry.modelUsed} • {entry.mode === 'translate' ? 'Translate' : 'Special Agent'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                {entry.sourceText}
              </p>

              <div className="my-2.5 h-px bg-slate-200/70 dark:bg-white/[0.08]" />

              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#5B4DFB] dark:text-indigo-300">
                    {entry.mode === 'translate'
                      ? getLanguageOption(entry.targetLang).label
                      : `Gemini (${getLanguageOption(entry.targetLang).shortCode})`}
                  </span>
                  <p className="mt-0.5 text-sm font-semibold leading-relaxed text-[#0F1222] dark:text-white">
                    {entry.outputText}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSpeakText(entry.outputText, entry.targetLang)}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-[#5B4DFB] dark:hover:bg-white/10"
                    aria-label="Play audio"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(entry.id, entry.outputText)}
                    className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-[#5B4DFB] dark:hover:bg-white/10"
                    aria-label="Copy response"
                  >
                    {copiedId === entry.id ? (
                      <Check className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}

          {isListening && (
            <div className="rounded-2xl border border-dashed border-indigo-400/60 bg-indigo-500/10 px-4 py-2.5 text-xs italic text-[#5B4DFB] dark:text-indigo-200">
              {liveTranscript
                ? `Listening (${sourceOpt.label}): “${liveTranscript}…”`
                : `Listening in ${sourceOpt.label}… speak clearly`}
            </div>
          )}

          {isWorking && (
            <div className="flex items-center gap-2 rounded-2xl bg-indigo-500/10 px-4 py-2.5 text-xs font-medium text-[#5B4DFB] dark:text-indigo-200">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {mode === 'translate'
                ? `Translating into ${targetOpt.label} with ${activeModel}…`
                : `Gemini Special Agent thinking (${activeModel})…`}
            </div>
          )}

          <div ref={scrollRef} />
        </div>

        {/* Bottom Composer */}
        <div className="space-y-2.5 border-t border-slate-200/60 bg-white/65 px-5 py-3.5 backdrop-blur-md dark:border-white/[0.08] dark:bg-white/[0.03]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={toggleLiveAudioSession}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                liveWsState === 'connected'
                  ? 'animate-pulse bg-rose-500 text-white shadow-sm'
                  : liveWsState === 'connecting'
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              {liveWsState === 'connected'
                ? 'Stop Live Audio'
                : liveWsState === 'connecting'
                  ? 'Connecting…'
                  : 'Gemini Live Audio (WS)'}
            </button>

            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={continuousLoop}
                onChange={(e) => setContinuousLoop(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#5B4DFB]"
              />
              Auto-listen after reply
            </label>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSubmit(inputText);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => {
                if (isListening) {
                  onStopMic();
                } else {
                  onStartMic(sourceLang, (spoken) => handleSubmit(spoken));
                }
              }}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-md transition active:scale-95 ${
                isListening ? 'animate-orb-listening bg-rose-500' : 'aurora-btn'
              }`}
              aria-label={isListening ? 'Stop listening' : 'Speak'}
            >
              {isListening ? (
                <Square className="h-4 w-4 fill-white" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                mode === 'translate'
                  ? `Speak or type in ${sourceOpt.label} to translate into ${targetOpt.label}…`
                  : `Ask your Gemini Special Agent anything (in ${targetOpt.label})…`
              }
              className="min-w-0 flex-1 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-900 outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#0D101E] dark:text-white sm:text-sm"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || isWorking}
              className="aurora-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition active:scale-95 disabled:opacity-40"
              aria-label="Send to Gemini"
            >
              {isWorking ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
