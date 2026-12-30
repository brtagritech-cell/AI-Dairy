import { ArrowRight, Sparkles } from 'lucide-react';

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

/**
 * Clean, spacious Gemini Live Translation banner card.
 * Tapping anywhere on the banner opens the Gemini Live • AI Dairy experience.
 */
export function LiveVoiceChatBar({
  onOpenLiveTranslation,
}: LiveVoiceChatBarProps) {
  return (
    <section aria-label="Gemini Live Translation">
      <button
        type="button"
        onClick={onOpenLiveTranslation}
        className="group relative flex w-full flex-col items-start justify-between gap-6 overflow-hidden rounded-[32px] bg-gradient-to-br from-[#4F46E5] via-[#7C3AED] to-[#EC4899] p-7 text-left text-white shadow-[0_24px_60px_-18px_rgba(99,91,255,0.55)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_30px_70px_-16px_rgba(124,58,237,0.65)] active:scale-[0.99] sm:p-9"
      >
        {/* Soft Ambient Light Orbs */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/15 blur-3xl transition-transform duration-500 group-hover:scale-110" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-sky-300/20 blur-3xl transition-transform duration-500 group-hover:scale-110" />

        {/* Top Row: Exact Sparkles + Badge Icon */}
        <div className="relative z-10 flex w-full items-center justify-between gap-4">
          <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white/20 shadow-lg ring-2 ring-white/35 backdrop-blur-md transition-transform duration-300 group-hover:scale-105">
            <Sparkles className="h-9 w-9 text-white transition-transform duration-300 group-hover:rotate-12" />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-white text-lg font-bold leading-none text-[#5B4DFB] shadow-md">
              +
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" />
            Live
          </span>
        </div>

        {/* Center Heading */}
        <div className="relative z-10 space-y-2">
          <h2 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Gemini Live Translation
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-white/85 sm:text-[15px]">
            Tap to launch live voice translation, ask anything worldwide, or add reminders &amp; birthdays straight to your calendar.
          </p>
        </div>

        {/* Bottom Primary CTA Pill */}
        <div className="relative z-10 inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#4F46E5] shadow-md transition-transform duration-200 group-hover:scale-[1.03]">
          Open Gemini Live
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
        </div>
      </button>
    </section>
  );
}
