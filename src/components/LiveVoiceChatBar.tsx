import { ArrowRight, Mic, Sparkles, Globe2 } from 'lucide-react';
import type { ChatMessage } from '../types';

interface LiveVoiceChatBarProps {
  onOpenLiveTranslation: () => void;
  messages?: ChatMessage[];
  selectedDateLabel?: string;
  isListening?: boolean;
  isSpeaking?: boolean;
  isThinking?: boolean;
  liveTranscript?: string;
  voiceOutputEnabled?: boolean;
  autoListenAfterReply?: boolean;
  hasGeminiKey?: boolean;
  activeVoiceLang?: string;
  onToggleVoiceOutput?: () => void;
  onToggleAutoListen?: () => void;
  onStartVoice?: () => void;
  onStopVoice?: () => void;
  onStopSpeaking?: () => void;
  onSendMessage?: (text: string) => void;
  onReplay?: (text: string, lang?: string) => void;
  onOpenVoiceDump?: () => void;
  onSaveAsTask?: (title: string) => void;
  onOpenFullChat?: () => void;
  language?: string;
  autoDetectLanguage?: boolean;
  onLanguageChange?: (code: string) => void;
  onToggleAutoDetect?: () => void;
  liveCallActive?: boolean;
  onStartLiveCall?: () => void;
  onEndLiveCall?: () => void;
}

const QUICK_LANGS = [
  { code: 'en-IN', label: 'EN' },
  { code: 'te-IN', label: 'తెలుగు' },
  { code: 'hi-IN', label: 'हिन्दी' },
  { code: 'ta-IN', label: 'தமிழ்' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ' },
  { code: 'bn-IN', label: 'বাংলা' },
];

const EQ_DELAYS = [0, 0.12, 0.24, 0.08, 0.3, 0.16, 0.22, 0.04, 0.18];

/**
 * Flagship iridescent Gemini Live Translation hero card with live waveform,
 * quick Indian language selector pills, and dual voice actions.
 */
export function LiveVoiceChatBar({
  onOpenLiveTranslation,
  onOpenVoiceDump,
  language = 'en-IN',
  onLanguageChange,
}: LiveVoiceChatBarProps) {
  return (
    <section aria-label="Gemini Live Translation">
      <div className="hero-mesh-card group relative flex w-full flex-col gap-5 overflow-hidden rounded-[28px] p-6 text-white shadow-[0_24px_56px_-18px_rgba(91,77,251,0.58)] ring-1 ring-white/25 transition-all duration-300 hover:shadow-[0_30px_68px_-14px_rgba(168,85,247,0.65)] sm:p-7">
        {/* Specular Light Orbs */}
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-pink-300/30 blur-3xl transition-transform duration-700 group-hover:scale-110" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-300/25 blur-3xl transition-transform duration-700 group-hover:scale-110" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />

        {/* Top Row: Glowing Orb + Live Equalizer + LIVE pill */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenLiveTranslation}
            className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/18 shadow-lg ring-1 ring-white/40 backdrop-blur-md transition-transform duration-300 hover:scale-105"
            aria-label="Launch Gemini Live"
          >
            <Sparkles className="h-8 w-8 text-white transition-transform duration-300 group-hover:rotate-12" />
            <span className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-sm font-extrabold leading-none text-[#5B4DFB] shadow-md">
              +
            </span>
          </button>

          <div className="flex flex-col items-end gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white ring-1 ring-white/25 backdrop-blur-md">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300 shadow-[0_0_8px_#6ee7b7]" />
              Live • 22+ Languages
            </span>

            {/* Subtle Ambient Equalizer Preview */}
            <div className="flex h-5 items-end gap-[3px] pr-1 opacity-85" aria-hidden="true">
              {EQ_DELAYS.map((delay, i) => (
                <span
                  key={i}
                  className="w-[3px] rounded-full bg-white/85"
                  style={{
                    height: '100%',
                    animation: `wave-bar ${0.95 + (i % 3) * 0.18}s ease-in-out ${delay}s infinite`,
                    transformOrigin: 'bottom center',
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Center Title & Description */}
        <div className="relative z-10 space-y-1.5">
          <h2 className="font-[var(--font-display)] text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[32px]">
            Gemini Live Translation
          </h2>
          <p className="max-w-md text-[13px] leading-relaxed text-white/85 sm:text-sm">
            Speak naturally in any Indian or world language, ask anything around the globe, or schedule events directly onto your calendar.
          </p>
        </div>

        {/* Quick Indian Language Pills */}
        {onLanguageChange && (
          <div className="relative z-10 flex flex-wrap items-center gap-1.5">
            <Globe2 className="mr-0.5 h-3.5 w-3.5 text-white/75" />
            {QUICK_LANGS.map((ql) => {
              const active = language.toLowerCase() === ql.code.toLowerCase();
              return (
                <button
                  key={ql.code}
                  type="button"
                  onClick={() => onLanguageChange(ql.code)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-white text-[#4F46E5] shadow-sm'
                      : 'bg-white/15 text-white/90 ring-1 ring-white/20 backdrop-blur-sm hover:bg-white/25'
                  }`}
                >
                  {ql.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Dual Action Buttons */}
        <div className="relative z-10 flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onOpenLiveTranslation}
            className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#4F46E5] shadow-[0_10px_24px_-6px_rgba(0,0,0,0.22)] transition duration-200 hover:scale-[1.03] active:scale-[0.98] sm:text-sm"
          >
            Open Gemini Live
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </button>

          {onOpenVoiceDump && (
            <button
              type="button"
              onClick={onOpenVoiceDump}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-4 py-2.5 text-xs font-semibold text-white ring-1 ring-white/30 backdrop-blur-md transition hover:bg-white/25 active:scale-[0.98] sm:text-sm"
            >
              <Mic className="h-3.5 w-3.5" />
              15s Voice Dump
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
