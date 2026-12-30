import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  ListPlus,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Radio,
} from 'lucide-react';
import type { ChatMessage } from '../types';
import { CalendarEventCard } from './CalendarEventCard';

interface TalkBackPanelProps {
  messages: ChatMessage[];
  isListening: boolean;
  isSpeaking: boolean;
  liveTranscript: string;
  activeVoiceName: string;
  activeVoiceLang: string;
  autoDetectLanguage: boolean;
  preferFemaleVoice: boolean;
  voiceOutputEnabled: boolean;
  autoListenAfterReply: boolean;
  onToggleAutoDetect: () => void;
  onToggleVoiceOutput: () => void;
  onToggleAutoListen: () => void;
  onSendMessage: (text: string) => void;
  onStartVoiceReply: () => void;
  onStopVoiceReply: () => void;
  onStopSpeaking: () => void;
  onReplayMessage: (text: string, lang?: string) => void;
  onTriggerDemoBirthday: () => void;
  onSaveAsTask?: (title: string) => void;
}

export function TalkBackPanel({
  messages,
  isListening,
  isSpeaking,
  liveTranscript,
  activeVoiceName,
  activeVoiceLang,
  autoDetectLanguage,
  preferFemaleVoice,
  voiceOutputEnabled,
  autoListenAfterReply,
  onToggleAutoDetect,
  onToggleVoiceOutput,
  onToggleAutoListen,
  onSendMessage,
  onStartVoiceReply,
  onStopVoiceReply,
  onStopSpeaking,
  onReplayMessage,
  onTriggerDemoBirthday,
  onSaveAsTask,
}: TalkBackPanelProps) {
  const [input, setInput] = useState('');
  const [savedTitles, setSavedTitles] = useState<Set<string>>(new Set());
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveTranscript]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="glass-card animate-fade-up flex h-[calc(100vh-148px)] min-h-[540px] flex-col overflow-hidden rounded-[28px]">
      {/* Agent Status Header */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-gradient-to-r from-[#0C1022] via-[#151835] to-[#1D1230] px-5 py-4 text-white">
        <div className="flex items-center gap-3.5">
          <div className="relative flex h-12 w-12 items-center justify-center">
            <div className="aurora-orb-ring absolute inset-0 rounded-full opacity-75 blur-[4px]" />
            <div
              className={`relative flex h-11 w-11 items-center justify-center rounded-full text-white transition ${
                isListening
                  ? 'animate-orb-listening bg-gradient-to-br from-rose-500 to-orange-400'
                  : isSpeaking
                    ? 'animate-orb-speaking bg-gradient-to-br from-emerald-500 to-teal-400'
                    : 'bg-gradient-to-br from-[#5B4DFB] via-[#8B5CF6] to-[#EC4899]'
              }`}
            >
              <Sparkles className="h-5 w-5" />
            </div>
          </div>
          <div>
            <h2 className="font-[var(--font-display)] text-lg font-bold tracking-tight text-white">
              AI Dairy Voice Studio
            </h2>
            <p className="text-xs text-indigo-200/80">
              {isListening
                ? 'Listening in your language…'
                : isSpeaking
                  ? `Speaking (${activeVoiceLang || 'live'})…`
                  : `${preferFemaleVoice ? 'Female voice' : 'Natural voice'}${activeVoiceName ? ` • ${activeVoiceName.replace(/^Microsoft\s+|^Google\s+/i, '').slice(0, 28)}` : ''}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleAutoDetect}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              autoDetectLanguage
                ? 'border-violet-400/40 bg-violet-500/25 text-violet-100'
                : 'border-white/15 bg-white/5 text-slate-300'
            }`}
            title="Automatically detect your language and reply only in that same language"
          >
            <Globe className="h-3.5 w-3.5" />
            Auto-match {autoDetectLanguage ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={onToggleAutoListen}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              autoListenAfterReply
                ? 'border-pink-400/40 bg-pink-500/25 text-pink-100'
                : 'border-white/15 bg-white/5 text-slate-300'
            }`}
            title="Automatically turn mic back on after agent finishes speaking"
          >
            <Radio className="h-3.5 w-3.5" />
            Hands-free {autoListenAfterReply ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={isSpeaking ? onStopSpeaking : onToggleVoiceOutput}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              voiceOutputEnabled
                ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                : 'border-white/15 bg-white/5 text-slate-400'
            }`}
          >
            {voiceOutputEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                Voice ON
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" />
                Muted
              </>
            )}
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {messages.map((msg) => {
          const isAgent = msg.role === 'agent';
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isAgent ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[76%] ${
                  isAgent
                    ? 'rounded-tl-md border border-slate-200/75 bg-white/90 text-slate-800 shadow-sm dark:border-white/10 dark:bg-white/[0.07] dark:text-slate-100'
                    : 'rounded-tr-md bg-gradient-to-br from-[#5B4DFB] to-[#8B5CF6] text-white shadow-md shadow-indigo-500/20'
                }`}
              >
                <p>{msg.text}</p>

                {isAgent && msg.calendarEvent && (
                  <div className="mt-2.5">
                    <CalendarEventCard event={msg.calendarEvent} />
                  </div>
                )}

                {msg.actionsTaken && msg.actionsTaken.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {msg.actionsTaken.map((act, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {act}
                      </span>
                    ))}
                  </div>
                )}

                {isAgent && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] text-stone-400">
                        {new Date(msg.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {msg.language ? ` • ${msg.language}` : ''}
                      </span>
                      {msg.sourceLabel && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-200">
                          <Globe className="h-2.5 w-2.5" />
                          {msg.sourceLabel}
                        </span>
                      )}
                      {msg.sourceUrl && (
                        <a
                          href={msg.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-[10px] font-medium text-indigo-600 hover:underline dark:text-indigo-300"
                        >
                          Source <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {msg.suggestedTaskTitle && onSaveAsTask && (
                        <button
                          type="button"
                          disabled={savedTitles.has(msg.suggestedTaskTitle)}
                          onClick={() => {
                            onSaveAsTask(msg.suggestedTaskTitle!);
                            setSavedTitles((prev) => new Set(prev).add(msg.suggestedTaskTitle!));
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60 dark:bg-emerald-500/20 dark:text-emerald-300"
                        >
                          <ListPlus className="h-3 w-3" />
                          {savedTitles.has(msg.suggestedTaskTitle) ? 'Saved' : 'Make Task'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onReplayMessage(msg.text, msg.language)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 transition hover:text-indigo-600 dark:text-stone-400"
                      >
                        <Volume2 className="h-3 w-3" />
                        Speak
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {isAgent && msg.quickReplies && msg.quickReplies.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {msg.quickReplies.map((qr) => (
                    <button
                      key={qr}
                      type="button"
                      onClick={() => {
                        if (qr.toLowerCase().includes("trigger priya's birthday")) {
                          onTriggerDemoBirthday();
                        } else {
                          onSendMessage(qr);
                        }
                      }}
                      className="rounded-full border border-indigo-200/80 bg-white/85 px-3 py-1 text-xs font-semibold text-[#5B4DFB] transition hover:border-[#5B4DFB] hover:bg-indigo-50 dark:border-indigo-400/25 dark:bg-white/5 dark:text-indigo-200 dark:hover:bg-indigo-500/20"
                    >
                      {qr}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {isListening && liveTranscript && (
          <div className="flex justify-end">
            <div className="max-w-[80%] rounded-2xl rounded-tr-sm border border-dashed border-indigo-400/50 bg-indigo-500/10 px-4 py-2.5 text-sm italic text-[#5B4DFB] dark:text-indigo-200">
              “{liveTranscript}…”
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2.5 border-t border-slate-200/60 bg-white/60 px-4 py-3.5 backdrop-blur-md dark:border-white/[0.07] dark:bg-white/[0.03]"
      >
        <button
          type="button"
          onClick={isListening ? onStopVoiceReply : onStartVoiceReply}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-md transition active:scale-95 ${
            isListening
              ? 'animate-orb-listening bg-gradient-to-br from-rose-500 to-orange-500'
              : 'aurora-btn'
          }`}
          aria-label={isListening ? 'Stop listening' : 'Speak to agent'}
        >
          {isListening ? <Square className="h-4 w-4 fill-white" /> : <Mic className="h-5 w-5" />}
        </button>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Talk or type back… e.g. 'Add flowers for Priya' or 'What do I know about Dad?'"
          className="flex-1 rounded-full border border-slate-200/80 bg-white/90 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#5B4DFB] focus:ring-2 focus:ring-indigo-500/20 dark:border-white/10 dark:bg-[#0D101E] dark:text-white"
        />

        <button
          type="submit"
          disabled={!input.trim()}
          className="aurora-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white transition active:scale-95 disabled:opacity-40"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
