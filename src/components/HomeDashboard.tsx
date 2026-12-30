import {
  BellRing,
  Cake,
  CalendarClock,
  CheckSquare,
  ChevronRight,
  Flower2,
  Gift,
  MessageSquareHeart,
  Mic,
  ShoppingBag,
  Sparkles,
  StickyNote,
  Volume2,
} from 'lucide-react';
import type { ActiveView, AppData, ReminderItem } from '../types';

interface HomeDashboardProps {
  data: AppData;
  isListening: boolean;
  isSpeaking: boolean;
  onOpenVoiceDump: () => void;
  onNavigate: (view: ActiveView) => void;
  onTriggerReminder: (rem: ReminderItem) => void;
  onSpeakBriefing: () => void;
}

export function HomeDashboard({
  data,
  isListening,
  isSpeaking,
  onOpenVoiceDump,
  onNavigate,
  onTriggerReminder,
  onSpeakBriefing,
}: HomeDashboardProps) {
  const openTodos = data.todos.filter((t) => !t.completed);
  const openRems = data.reminders.filter((r) => !r.completed);
  const openShop = data.shopping.filter((s) => !s.bought);
  const spotlightBirthday =
    openRems.find((r) => r.category === 'birthday') || openRems[0] || null;

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="space-y-6">
      {/* Hero Voice-First Card */}
      <div className="relative overflow-hidden rounded-3xl border border-[#D95D39]/20 bg-gradient-to-br from-[#FFF9F4] via-white to-[#FCEEE5] p-6 shadow-sm dark:border-[#D95D39]/25 dark:from-[#231b17] dark:via-[#1c1815] dark:to-[#281c16] sm:p-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-[#D95D39]/25 bg-white/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D95D39] dark:bg-stone-900/70">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Dairy Agent Active • Monitoring {openRems.length} Reminders
            </div>
            <h1 className="font-serif text-3xl font-medium tracking-tight text-stone-900 dark:text-stone-50 sm:text-4xl">
              {greeting}. Dump your mind in 15 seconds.
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              Speak naturally in English or your local language. I sort everything into to-dos,
              reminders, shopping items, and searchable notes — and talk back with smart
              wishes, gift ideas, and timely nudges.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onSpeakBriefing}
                className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-700 shadow-2xs transition hover:border-[#D95D39]/40 hover:text-[#D95D39] dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {isSpeaking ? 'Speaking briefing…' : 'Hear daily briefing'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('agent')}
                className="inline-flex items-center gap-2 rounded-full border border-[#D95D39]/25 bg-[#D95D39]/10 px-4 py-2 text-xs font-semibold text-[#B84A2A] transition hover:bg-[#D95D39]/18 dark:text-[#f39e82]"
              >
                <MessageSquareHeart className="h-3.5 w-3.5" />
                Open Talk-Back Agent
              </button>
            </div>
          </div>

          {/* Primary Tap-to-Dump Orb */}
          <div className="flex flex-col items-center self-center md:self-auto">
            <button
              type="button"
              onClick={onOpenVoiceDump}
              className={`flex h-28 w-28 flex-col items-center justify-center gap-1 rounded-full bg-gradient-to-br from-[#D95D39] to-[#E88D4F] text-white transition hover:scale-105 ${
                isListening ? 'animate-orb-listening' : 'animate-orb-breathe'
              }`}
              aria-label="Start 15 second voice dump"
            >
              <Mic className="h-9 w-9" />
              <span className="text-[10px] font-bold uppercase tracking-wider">15s Dump</span>
            </button>
            <span className="mt-3 text-xs font-medium text-stone-500 dark:text-stone-400">
              One tap • Multilingual
            </span>
          </div>
        </div>
      </div>

      {/* Proactive Birthday Spotlight */}
      {spotlightBirthday && (
        <div className="rounded-3xl border border-[#D95D39]/30 bg-white p-5 shadow-xs dark:border-[#D95D39]/35 dark:bg-[#1B1815]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#D95D39]/15 text-[#D95D39]">
                {spotlightBirthday.category === 'birthday' ? (
                  <Cake className="h-6 w-6" />
                ) : (
                  <CalendarClock className="h-6 w-6" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#D95D39]">
                    Proactive Reminder Spotlight
                  </span>
                </div>
                <h2 className="mt-0.5 text-base font-semibold text-stone-900 dark:text-stone-100">
                  {spotlightBirthday.title}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                  {spotlightBirthday.category === 'birthday'
                    ? "I linked your personal notes for this birthday — ready to speak wishes aloud and recommend flowers & gifts!"
                    : "Ready with proactive suggestions, prep steps, and snooze controls."}
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-medium">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                    <Sparkles className="h-3 w-3" /> Wish draft ready
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-2.5 py-0.5 text-pink-700 dark:bg-pink-950/50 dark:text-pink-300">
                    <Flower2 className="h-3 w-3" /> Flowers matched
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                    <Gift className="h-3 w-3" /> Gift ideas linked
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onTriggerReminder(spotlightBirthday)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#D95D39] px-5 py-3 text-xs font-semibold text-white shadow-md shadow-[#D95D39]/25 transition hover:bg-[#c54f2d]"
            >
              <BellRing className="h-4 w-4" />
              Test Proactive Alert
            </button>
          </div>
        </div>
      )}

      {/* 4 Organized Pillar Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('todos')}
          className="group rounded-2xl border border-stone-200/80 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#4F5D95]/40 hover:shadow-md dark:border-stone-800 dark:bg-[#1B1815]"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F5D95]/12 text-[#4F5D95]">
              <CheckSquare className="h-4 w-4" />
            </div>
            <ChevronRight className="h-4 w-4 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-[#4F5D95]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-stone-900 dark:text-stone-100">
            {openTodos.length}
          </p>
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">To-Dos</p>
          <p className="mt-1 truncate text-[11px] text-stone-400">
            {openTodos[0]?.title || 'All clear!'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reminders')}
          className="group rounded-2xl border border-stone-200/80 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#C68B2C]/40 hover:shadow-md dark:border-stone-800 dark:bg-[#1B1815]"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C68B2C]/14 text-[#C68B2C]">
              <CalendarClock className="h-4 w-4" />
            </div>
            <ChevronRight className="h-4 w-4 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-[#C68B2C]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-stone-900 dark:text-stone-100">
            {openRems.length}
          </p>
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">Reminders</p>
          <p className="mt-1 truncate text-[11px] text-stone-400">
            {openRems[0]?.title || 'Nothing scheduled'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('shopping')}
          className="group rounded-2xl border border-stone-200/80 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#2F7D5C]/40 hover:shadow-md dark:border-stone-800 dark:bg-[#1B1815]"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2F7D5C]/12 text-[#2F7D5C]">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <ChevronRight className="h-4 w-4 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-[#2F7D5C]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-stone-900 dark:text-stone-100">
            {openShop.length}
          </p>
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">Shopping</p>
          <p className="mt-1 truncate text-[11px] text-stone-400">
            {openShop[0]?.name || 'List is empty'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('notes')}
          className="group rounded-2xl border border-stone-200/80 bg-white p-4 text-left transition hover:-translate-y-0.5 hover:border-[#7C5A8A]/40 hover:shadow-md dark:border-stone-800 dark:bg-[#1B1815]"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7C5A8A]/12 text-[#7C5A8A]">
              <StickyNote className="h-4 w-4" />
            </div>
            <ChevronRight className="h-4 w-4 text-stone-300 transition group-hover:translate-x-0.5 group-hover:text-[#7C5A8A]" />
          </div>
          <p className="mt-3 text-2xl font-bold text-stone-900 dark:text-stone-100">
            {data.notes.length}
          </p>
          <p className="text-xs font-semibold text-stone-700 dark:text-stone-200">Notes</p>
          <p className="mt-1 truncate text-[11px] text-stone-400">
            {data.notes[0]?.title || 'Start capturing memories'}
          </p>
        </button>
      </div>

      {/* Recent Voice Dumps */}
      <div className="rounded-3xl border border-stone-200/80 bg-white p-5 dark:border-stone-800 dark:bg-[#1B1815]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            Recent Voice Dumps
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('log')}
            className="text-xs font-medium text-[#D95D39] hover:underline"
          >
            Agent log →
          </button>
        </div>
        <div className="space-y-3">
          {data.dumps.slice(0, 3).map((d) => (
            <div
              key={d.id}
              className="rounded-2xl bg-[#FAF8F5] p-3.5 dark:bg-[#231f1b]"
            >
              <p className="text-xs italic leading-relaxed text-stone-700 dark:text-stone-200">
                “{d.transcript}”
              </p>
              <p className="mt-2 text-[11px] font-medium text-[#2F7D5C] dark:text-emerald-400">
                ✓ {d.agentSummary}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
