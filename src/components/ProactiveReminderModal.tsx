import { useState } from 'react';
import {
  Cake,
  Check,
  Clock,
  Copy,
  Flower2,
  Gift,
  Heart,
  MessageCircle,
  Mic,
  Plus,
  Send,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import type { NoteItem, ReminderItem, SmartSuggestion } from '../types';

interface ProactiveReminderModalProps {
  reminder: ReminderItem | null;
  relatedNotes: NoteItem[];
  isSpeaking: boolean;
  isListening: boolean;
  agentPromptText: string;
  onClose: () => void;
  onSpeakAgain: () => void;
  onReplyByVoice: () => void;
  onReplyText: (text: string) => void;
  onApplySuggestion: (reminderId: string, suggestion: SmartSuggestion) => void;
  onSnooze: (reminderId: string, minutes: number) => void;
  onComplete: (reminderId: string) => void;
}

export function ProactiveReminderModal({
  reminder,
  relatedNotes,
  isSpeaking,
  isListening,
  agentPromptText,
  onClose,
  onSpeakAgain,
  onReplyByVoice,
  onReplyText,
  onApplySuggestion,
  onSnooze,
  onComplete,
}: ProactiveReminderModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [quickReply, setQuickReply] = useState('');

  if (!reminder) return null;

  const isBirthday = reminder.category === 'birthday';
  const isAnniversary = reminder.category === 'anniversary';
  const isCelebration = isBirthday || isAnniversary;

  const prefs = relatedNotes.flatMap((n) => n.preferences);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#070911]/60 p-0 backdrop-blur-md sm:items-center sm:p-4">
      <div className="glass-card relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]">
        {/* Festive / Calm Banner */}
        <div
          className={`relative px-6 pb-5 pt-6 text-white ${
            isCelebration
              ? 'bg-gradient-to-br from-rose-500 via-pink-500 to-amber-500'
              : 'bg-gradient-to-br from-[#0C1022] via-[#26235C] to-[#5B4DFB]'
          }`}
        >
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
            aria-label="Dismiss reminder"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide backdrop-blur-xs">
            <Sparkles className="h-3 w-3" />
            Proactive Agent Reminder • {reminder.category}
          </div>

          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 ${
                isSpeaking ? 'animate-orb-speaking' : ''
              }`}
            >
              {isBirthday ? (
                <Cake className="h-6 w-6" />
              ) : isAnniversary ? (
                <Heart className="h-6 w-6" />
              ) : (
                <Clock className="h-6 w-6" />
              )}
            </div>
            <div>
              <h2 className="font-serif text-2xl font-medium leading-tight">
                {reminder.title}
              </h2>
              <p className="mt-1 text-sm text-white/90 leading-relaxed">
                {agentPromptText}
              </p>
              <button
                type="button"
                onClick={onSpeakAgain}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-medium transition hover:bg-white/30"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {isSpeaking ? 'Speaking…' : 'Replay voice prompt'}
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Memory connection badge */}
          {prefs.length > 0 && (
            <div className="rounded-2xl border border-[#7C5A8A]/25 bg-[#7C5A8A]/8 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7C5A8A] dark:text-purple-300">
                Linked from your Personal Notes
              </p>
              <p className="mt-1 text-xs leading-relaxed text-stone-700 dark:text-stone-200">
                I remembered <strong>{reminder.person || 'they'}</strong> love:{' '}
                <strong>{prefs.join(', ')}</strong>.
              </p>
            </div>
          )}

          {/* Suggestions */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Smart Agent Suggestions
            </p>
            {reminder.suggestions.map((sug) => {
              const isWish = sug.kind === 'wish' || sug.kind === 'follow_up';
              const isFlower = sug.kind === 'flower';
              const isGift = sug.kind === 'gift' || sug.kind === 'memory';
              return (
                <div
                  key={sug.id}
                  className="rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-2xs dark:border-stone-800 dark:bg-stone-900"
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                        isFlower
                          ? 'bg-pink-100 text-pink-600 dark:bg-pink-950/50 dark:text-pink-300'
                          : isGift
                            ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                            : isWish
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
                      }`}
                    >
                      {isFlower ? (
                        <Flower2 className="h-4 w-4" />
                      ) : isGift ? (
                        <Gift className="h-4 w-4" />
                      ) : isWish ? (
                        <MessageCircle className="h-4 w-4" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">
                        {sug.label}
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                        {sug.detail}
                      </p>

                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {sug.actionPayload?.type === 'whatsapp' && sug.actionPayload.message && (
                          <>
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(sug.actionPayload.message)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-700"
                            >
                              <Send className="h-3 w-3" />
                              Send on WhatsApp
                            </a>
                            <button
                              type="button"
                              onClick={() => handleCopy(sug.id, sug.actionPayload!.message!)}
                              className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
                            >
                              {copiedId === sug.id ? (
                                <>
                                  <Check className="h-3 w-3 text-emerald-600" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3 w-3" />
                                  Copy wish
                                </>
                              )}
                            </button>
                          </>
                        )}

                        {sug.actionPayload?.type === 'add_shopping' && (
                          <button
                            type="button"
                            disabled={sug.applied}
                            onClick={() => onApplySuggestion(reminder.id, sug)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#2F7D5C] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#25654a] disabled:opacity-50"
                          >
                            {sug.applied ? (
                              <>
                                <Check className="h-3 w-3" />
                                Added to Shopping
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                Add to Shopping
                              </>
                            )}
                          </button>
                        )}

                        {sug.actionPayload?.type === 'add_todo' && (
                          <button
                            type="button"
                            disabled={sug.applied}
                            onClick={() => onApplySuggestion(reminder.id, sug)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#4F5D95] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#3f4b7b] disabled:opacity-50"
                          >
                            {sug.applied ? (
                              <>
                                <Check className="h-3 w-3" />
                                Added To-Do
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" />
                                Add To-Do
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Talk-back input inside reminder alert */}
          <div className="rounded-2xl border border-indigo-200/75 bg-indigo-50/50 p-3 dark:border-indigo-400/25 dark:bg-indigo-500/10">
            <p className="mb-2 text-[11px] font-semibold text-[#5B4DFB] dark:text-indigo-300">
              Talk back to AI Dairy
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onReplyByVoice}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition ${
                  isListening
                    ? 'animate-orb-listening bg-rose-500'
                    : 'aurora-btn'
                }`}
                aria-label="Reply by voice"
              >
                <Mic className="h-4 w-4" />
              </button>
              <input
                type="text"
                value={quickReply}
                onChange={(e) => setQuickReply(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && quickReply.trim()) {
                    onReplyText(quickReply.trim());
                    setQuickReply('');
                  }
                }}
                placeholder='e.g. "Yes, add flowers & chocolate"'
                className="flex-1 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#0D101E] dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!quickReply.trim()) return;
                  onReplyText(quickReply.trim());
                  setQuickReply('');
                }}
                className="aurora-btn rounded-full px-3.5 py-2 text-xs font-semibold text-white"
              >
                Send
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-stone-200/80 bg-white/80 px-6 py-3.5 dark:border-stone-800 dark:bg-stone-900/80">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onSnooze(reminder.id, 30)}
              className="rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              Snooze 30m
            </button>
            <button
              type="button"
              onClick={() => onSnooze(reminder.id, 60)}
              className="rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
            >
              Snooze 1h
            </button>
          </div>
          <button
            type="button"
            onClick={() => onComplete(reminder.id)}
            className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
          >
            <Check className="h-3.5 w-3.5" />
            Mark Done
          </button>
        </div>
      </div>
    </div>
  );
}
