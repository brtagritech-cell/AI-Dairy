import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Globe,
  Mic,
  Sparkles,
  Square,
  Wand2,
  X,
  CalendarClock,
  CheckSquare,
  ShoppingBag,
  StickyNote,
  Link2,
} from 'lucide-react';
import { INDIAN_LANGUAGES, WORLD_LANGUAGES, getLanguageOption } from '../data/languages';
import type { ParsedDumpResult } from '../services/aiAgent';

interface VoiceDumpModalProps {
  open: boolean;
  onClose: () => void;
  language: string;
  onLanguageChange: (lang: string) => void;
  durationSeconds: number;
  isListening: boolean;
  liveTranscript: string;
  speechError: string | null;
  speechSupported: boolean;
  onStartListening: () => void;
  onStopListening: () => void;
  onProcessDump: (transcript: string) => Promise<ParsedDumpResult>;
  onResetTranscript: () => void;
}

export function VoiceDumpModal({
  open,
  onClose,
  language,
  onLanguageChange,
  durationSeconds,
  isListening,
  liveTranscript,
  speechError,
  speechSupported,
  onStartListening,
  onStopListening,
  onProcessDump,
  onResetTranscript,
}: VoiceDumpModalProps) {
  const [text, setText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(durationSeconds);
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<ParsedDumpResult | null>(null);
  const timerRef = useRef<number | null>(null);
  const autoSubmittedRef = useRef(false);

  const langOption = getLanguageOption(language);

  useEffect(() => {
    if (!open) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      setResult(null);
      setIsProcessing(false);
      setText('');
      setSecondsLeft(durationSeconds);
      autoSubmittedRef.current = false;
    }
  }, [open, durationSeconds]);

  useEffect(() => {
    if (open && liveTranscript) {
      setText(liveTranscript);
    }
  }, [open, liveTranscript]);

  useEffect(() => {
    if (!isListening || !open) {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    setSecondsLeft(durationSeconds);
    autoSubmittedRef.current = false;
    timerRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          onStopListening();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isListening, open, durationSeconds, onStopListening]);

  // Auto-sort when 15s countdown naturally hits 0 and text exists
  useEffect(() => {
    if (
      open &&
      secondsLeft === 0 &&
      !isListening &&
      text.trim().length > 3 &&
      !isProcessing &&
      !result &&
      !autoSubmittedRef.current
    ) {
      autoSubmittedRef.current = true;
      handleOrganize(text);
    }
  }, [secondsLeft, isListening, open]);

  if (!open) return null;

  const handleOrganize = async (dumpText: string) => {
    const clean = dumpText.trim();
    if (!clean) return;
    if (isListening) onStopListening();
    setIsProcessing(true);
    try {
      const parsed = await onProcessDump(clean);
      setResult(parsed);
    } finally {
      setIsProcessing(false);
    }
  };

  const progress = Math.max(0, Math.min(1, secondsLeft / durationSeconds));
  const circumference = 2 * Math.PI * 58;
  const strokeDashoffset = circumference * (1 - (isListening ? progress : 1));

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#070911]/60 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-card relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/60 bg-white/40 px-6 py-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <div className="aurora-btn flex h-9 w-9 items-center justify-center rounded-xl text-white">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-[var(--font-display)] text-base font-bold text-[#0F1222] dark:text-white">
                15-Second Voice Dump
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Speak naturally — AI sorts everything & links your notes
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              if (isListening) onStopListening();
              onClose();
            }}
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200/60 hover:text-slate-900 dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Close voice dump"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {!result ? (
            <>
              {/* Language picker */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 shadow-xs dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200">
                  <Globe className="h-3.5 w-3.5 text-[#5B4DFB]" />
                  <select
                    value={language}
                    onChange={(e) => onLanguageChange(e.target.value)}
                    className="bg-transparent pr-1 outline-none"
                    aria-label="Select voice language"
                  >
                    <optgroup label="Indian Languages (All 22 Scheduled + English)" className="text-stone-900">
                      {INDIAN_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code} className="text-stone-900">
                          {l.label} — {l.nativeLabel}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="World Languages" className="text-stone-900">
                      {WORLD_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code} className="text-stone-900">
                          {l.label} — {l.nativeLabel}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isListening) onStopListening();
                    setText(langOption.sampleDump);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-indigo-300/60 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-[#5B4DFB] transition hover:bg-indigo-500/18 dark:border-indigo-400/30 dark:text-indigo-200"
                >
                  <Wand2 className="h-3.5 w-3.5" />
                  Try {langOption.shortCode} sample dump
                </button>
              </div>

              {/* Orb with 15s ring */}
              <div className="mb-5 flex flex-col items-center">
                <div className="relative flex h-36 w-36 items-center justify-center">
                  <svg className="h-36 w-36 -rotate-90" viewBox="0 0 132 132">
                    <circle
                      cx="66"
                      cy="66"
                      r="58"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      className="text-stone-200 dark:text-stone-800"
                    />
                    <circle
                      cx="66"
                      cy="66"
                      r="58"
                      fill="none"
                      stroke="#5B4DFB"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      className="transition-all duration-300"
                    />
                  </svg>

                  <button
                    type="button"
                    onClick={() => {
                      if (isListening) {
                        onStopListening();
                      } else {
                        onResetTranscript();
                        setText('');
                        onStartListening();
                      }
                    }}
                    className={`absolute flex h-24 w-24 items-center justify-center rounded-full text-white transition ${
                      isListening
                        ? 'animate-orb-listening bg-gradient-to-br from-rose-500 via-orange-400 to-amber-300'
                        : 'animate-orb-breathe bg-gradient-to-br from-[#5B4DFB] via-[#8B5CF6] to-[#EC4899] hover:scale-105'
                    }`}
                    aria-label={isListening ? 'Stop recording' : 'Start voice dump'}
                  >
                    {isListening ? (
                      <Square className="h-8 w-8 fill-white" />
                    ) : (
                      <Mic className="h-9 w-9" />
                    )}
                  </button>
                </div>

                {/* Live waveform */}
                {isListening ? (
                  <div className="mt-3 flex h-8 items-center gap-1">
                    {[0, 0.15, 0.3, 0.1, 0.25, 0.05, 0.2, 0.35, 0.12].map((delay, idx) => (
                      <span
                        key={idx}
                        className="w-1 rounded-full bg-rose-500"
                        style={{
                          animation: `wave-bar 0.75s ease-in-out ${delay}s infinite`,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 text-center">
                    <p className="text-sm font-medium text-stone-800 dark:text-stone-100">
                      {isProcessing
                        ? 'Dairy Agent is organizing your thoughts…'
                        : 'Tap the orb & speak freely'}
                    </p>
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      {durationSeconds}s auto-capture • Mix English & {langOption.label}
                    </p>
                  </div>
                )}

                {isListening && (
                  <p className="mt-1 text-xs font-semibold tabular-nums text-rose-500">
                    Listening… {secondsLeft}s remaining (tap square to finish early)
                  </p>
                )}
              </div>

              {speechError && (
                <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-200">
                  {speechError}
                </div>
              )}

              {!speechSupported && (
                <div className="mb-4 rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-xs text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300">
                  Tip: Your browser doesn’t support Web Speech mic capture here — click{' '}
                  <strong>Try {langOption.shortCode} sample dump</strong> or type naturally below.
                </div>
              )}

              {/* Transcript editor */}
              <div>
                <label className="mb-1.5 flex items-center justify-between text-xs font-medium text-stone-600 dark:text-stone-400">
                  <span>Live transcript / quick text dump</span>
                  {text && (
                    <button
                      type="button"
                      onClick={() => {
                        setText('');
                        onResetTranscript();
                      }}
                      className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                    >
                      Clear
                    </button>
                  )}
                </label>
                <textarea
                  rows={4}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="e.g., Tomorrow is Kiran's birthday at 9am. Buy milk, bread and white lilies. Finish client deck by 5pm. Note: Kiran loves dark chocolate."
                  className="w-full resize-none rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 text-sm leading-relaxed text-slate-800 outline-none ring-indigo-500/20 transition placeholder:text-slate-400 focus:border-[#5B4DFB] focus:ring-4 dark:border-white/10 dark:bg-[#0D101E] dark:text-white"
                />
              </div>

              <button
                type="button"
                disabled={!text.trim() || isProcessing}
                onClick={() => handleOrganize(text)}
                className="aurora-btn mt-4 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Sparkles className="h-4 w-4" />
                {isProcessing ? 'Sorting with AI Agent…' : 'Organize My Dump'}
              </button>
            </>
          ) : (
            /* Sorted result summary */
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 dark:border-emerald-800/50 dark:bg-emerald-950/35">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
                    {result.agentSummary}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-emerald-800/85 dark:text-emerald-200/85">
                    {result.spokenResponse}
                  </p>
                  {result.usedGemini && (
                    <span className="mt-2 inline-block rounded-full bg-emerald-200/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-900">
                      Gemini Live AI
                    </span>
                  )}
                </div>
              </div>

              {result.linkedInsights.length > 0 && (
                <div className="rounded-2xl border border-[#C68B2C]/30 bg-[#C68B2C]/8 px-4 py-3">
                  {result.linkedInsights.map((ins, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 text-xs font-medium text-[#8a5d14] dark:text-amber-300"
                    >
                      <Link2 className="h-3.5 w-3.5 shrink-0" />
                      <span>{ins}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {result.reminders.length > 0 && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#C68B2C]">
                      <CalendarClock className="h-3.5 w-3.5" />
                      Reminders ({result.reminders.length})
                    </div>
                    <ul className="space-y-1.5">
                      {result.reminders.map((r) => (
                        <li key={r.id} className="text-xs text-stone-700 dark:text-stone-200">
                          • <span className="font-medium">{r.title}</span>{' '}
                          <span className="text-stone-400">({r.category})</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.todos.length > 0 && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#4F5D95]">
                      <CheckSquare className="h-3.5 w-3.5" />
                      To-Dos ({result.todos.length})
                    </div>
                    <ul className="space-y-1.5">
                      {result.todos.map((t) => (
                        <li key={t.id} className="text-xs text-stone-700 dark:text-stone-200">
                          • <span className="font-medium">{t.title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.shopping.length > 0 && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#2F7D5C]">
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Shopping ({result.shopping.length})
                    </div>
                    <ul className="space-y-1.5">
                      {result.shopping.map((s) => (
                        <li key={s.id} className="text-xs text-stone-700 dark:text-stone-200">
                          • {s.quantity ? `${s.quantity} ` : ''}
                          <span className="font-medium">{s.name}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.notes.length > 0 && (
                  <div className="rounded-2xl border border-stone-200 bg-white p-3.5 dark:border-stone-800 dark:bg-stone-900">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#7C5A8A]">
                      <StickyNote className="h-3.5 w-3.5" />
                      Notes ({result.notes.length})
                    </div>
                    <ul className="space-y-1.5">
                      {result.notes.map((n) => (
                        <li key={n.id} className="text-xs text-stone-700 dark:text-stone-200">
                          • <span className="font-medium">{n.title}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResult(null);
                    setText('');
                    onResetTranscript();
                  }}
                  className="flex-1 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                >
                  Dump another thought
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="aurora-btn flex-1 rounded-2xl px-4 py-3 text-sm font-semibold text-white transition"
                >
                  View Organized Board
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
