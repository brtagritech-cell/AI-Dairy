import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BellRing,
  Cake,
  Calendar,
  CalendarClock,
  Check,
  CheckSquare,
  Cloud,
  Gift,
  MessageSquareHeart,
  Mic,
  Moon,
  Plus,
  Settings,
  ShoppingBag,
  Sparkles,
  StickyNote,
  Sun,
} from 'lucide-react';
import type {
  ActiveView,
  AgentActivity,
  ChatMessage,
  NoteItem,
  ReminderCategory,
  ReminderItem,
  ShoppingCategory,
  ShoppingItem,
  SmartSuggestion,
  TodoItem,
  TodoPriority,
} from './types';
import { usePersistedAppData } from './hooks/usePersistedAppData';
import { useSpeechEngine } from './hooks/useSpeechEngine';
import { getLanguageOption } from './data/languages';
import { createSeedData } from './data/seedData';
import { parseVoiceDump, talkBackToAgent } from './services/aiAgent';
import {
  buildNoteSuggestions,
  buildReminderSuggestions,
  buildShoppingSuggestions,
  buildTodoSuggestions,
  extractPeople,
  extractPreferences,
  findRelatedNotes,
} from './services/suggestions';
import { LiveVoiceChatBar } from './components/LiveVoiceChatBar';
import { CalendarHome } from './components/CalendarHome';
import {
  AgentLogView,
  NotesView,
  RemindersView,
  ShoppingView,
  TodosView,
} from './components/ItemViews';
import { VoiceDumpModal } from './components/VoiceDumpModal';
import { ProactiveReminderModal } from './components/ProactiveReminderModal';
import { TalkBackPanel } from './components/TalkBackPanel';
import { SettingsModal } from './components/SettingsModal';
import { MultimodalLiveAgentModal } from './components/MultimodalLiveAgentModal';
import { GeminiLiveTranslationModal } from './components/GeminiLiveTranslationModal';
import { AuthModal } from './components/AuthModal';
import { AuthScreen } from './components/AuthScreen';
import { isSupabaseConfigured } from './services/supabaseClient';
import {
  formatSelectedDateHeading,
  getTodayKey,
  toLocalDateKey,
} from './utils/dateUtils';

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function App() {
  const [data, setData, cloud] = usePersistedAppData();
  const [view, setView] = useState<ActiveView>('home');
  const [dumpOpen, setDumpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [activeAlertId, setActiveAlertId] = useState<string | null>(null);
  const [alertPromptText, setAlertPromptText] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => getTodayKey());
  const [isThinking, setIsThinking] = useState(false);
  const [liveCallActive, setLiveCallActive] = useState(false);
  const [specialAgentOpen, setSpecialAgentOpen] = useState(false);
  const [translationOpen, setTranslationOpen] = useState(false);
  const [guestMode, setGuestMode] = useState(false);

  const selectedDateRef = useRef(selectedDateKey);
  selectedDateRef.current = selectedDateKey;

  const liveCallRef = useRef(liveCallActive);
  liveCallRef.current = liveCallActive;

  const dataRef = useRef(data);
  dataRef.current = data;

  const speech = useSpeechEngine({
    language: data.settings.language,
    preferFemaleVoice: data.settings.preferFemaleVoice,
    voiceOutputEnabled: data.settings.voiceOutputEnabled,
    speechRate: data.settings.speechRate,
    voiceURI: data.settings.voiceURI,
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const addActivity = useCallback(
    (kind: AgentActivity['kind'], title: string, detail: string) => {
      setData((prev) => ({
        ...prev,
        activities: [
          {
            id: makeId('act'),
            timestamp: new Date().toISOString(),
            kind,
            title,
            detail,
          },
          ...prev.activities.slice(0, 49),
        ],
      }));
    },
    [setData]
  );

  const activeAlertReminder = useMemo(
    () => data.reminders.find((r) => r.id === activeAlertId) ?? null,
    [data.reminders, activeAlertId]
  );

  const activeAlertNotes = useMemo(() => {
    if (!activeAlertReminder) return [];
    return findRelatedNotes(
      activeAlertReminder.person,
      activeAlertReminder.title,
      data.notes
    );
  }, [activeAlertReminder, data.notes]);

  const buildSpokenReminderPrompt = useCallback(
    (rem: ReminderItem, notes: NoteItem[]): string => {
      const related = findRelatedNotes(rem.person, rem.title, notes);
      const prefs = related.flatMap((n) => n.preferences).slice(0, 2);
      const who = rem.person || rem.title.replace(/'s birthday/i, '');

      if (rem.category === 'birthday') {
        if (prefs.length > 0) {
          return `Hey! It's ${who}'s birthday! Should I help you send birthday wishes? From your personal notes, ${who} loves ${prefs.join(' and ')}. Want me to suggest flowers and a gift, or add them straight to your shopping list?`;
        }
        return `Hey! It's ${who}'s birthday! Would you like to send birthday wishes right now? I also picked out fresh flower and gift ideas for you.`;
      }
      if (rem.category === 'anniversary') {
        return `Happy reminder — ${rem.title}! Would you like to send anniversary wishes or add flowers and a cake to your shopping list?`;
      }
      if (rem.category === 'bill') {
        return `Friendly heads-up: it's time to ${rem.title.toLowerCase()}. Keep your account details handy, or tell me to snooze it for an hour.`;
      }
      if (rem.category === 'appointment') {
        return `Reminder for ${rem.title}. I've listed prep tips and any linked notes below. Want me to snooze it or add a pharmacy check?`;
      }
      return `Hey, it's time for ${rem.title}. Want to act on it now, send a quick message, or snooze for 30 minutes?`;
    },
    []
  );

  const triggerReminderAlert = useCallback(
    (rem: ReminderItem, opts?: { speakForce?: boolean }) => {
      const prompt = buildSpokenReminderPrompt(rem, dataRef.current.notes);
      setAlertPromptText(prompt);
      setActiveAlertId(rem.id);

      setData((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === rem.id
            ? {
                ...r,
                triggered: true,
                suggestions: buildReminderSuggestions(r, prev.notes),
              }
            : r
        ),
        messages: [
          ...prev.messages,
          {
            id: makeId('msg'),
            role: 'agent',
            text: prompt,
            timestamp: new Date().toISOString(),
            relatedReminderId: rem.id,
            quickReplies:
              rem.category === 'birthday' || rem.category === 'anniversary'
                ? [
                    `Yes, add flowers and gift for ${rem.person || 'them'}`,
                    `Draft birthday wish for ${rem.person || 'them'}`,
                    'Remind me in 30 minutes',
                  ]
                : ['Remind me in 30 minutes', `Mark ${rem.title} done`],
          },
        ],
        activities: [
          {
            id: makeId('act'),
            timestamp: new Date().toISOString(),
            kind: 'monitor',
            title: `Proactive alert triggered: ${rem.title}`,
            detail: 'Agent spoke aloud with contextual wish, gift, or prep suggestions.',
          },
          ...prev.activities.slice(0, 49),
        ],
      }));

      speech.speak(prompt, { force: opts?.speakForce });
    },
    [buildSpokenReminderPrompt, setData, speech]
  );

  // Continuous Proactive Background Reminder Monitor (every 10 seconds)
  useEffect(() => {
    if (!data.settings.proactiveMonitoring) return;
    const id = window.setInterval(() => {
      if (activeAlertId) return;
      const now = Date.now();
      const due = dataRef.current.reminders.find((r) => {
        if (r.completed || r.triggered) return false;
        const targetTime = r.snoozedUntil
          ? new Date(r.snoozedUntil).getTime()
          : new Date(r.dateTime).getTime();
        return targetTime <= now && now - targetTime < 1000 * 60 * 60 * 12;
      });
      if (due) {
        triggerReminderAlert(due);
      }
    }, 10_000);
    return () => window.clearInterval(id);
  }, [data.settings.proactiveMonitoring, activeAlertId, triggerReminderAlert]);

  const handleProcessDump = useCallback(
    async (transcript: string) => {
      const result = await parseVoiceDump(
        transcript,
        dataRef.current.settings.language,
        dataRef.current
      );

      setData((prev) => {
        const mergedNotes = [...result.notes, ...prev.notes];
        const mergedReminders = [...result.reminders, ...prev.reminders].map((r) => ({
          ...r,
          suggestions: buildReminderSuggestions(r, mergedNotes),
        }));
        const refreshedNotes = mergedNotes.map((n) => ({
          ...n,
          suggestions: buildNoteSuggestions(n, mergedReminders),
        }));
        const shouldAutoSwitch =
          prev.settings.autoDetectLanguage &&
          result.detectedLanguage.bcp47 !== prev.settings.language;

        return {
          ...prev,
          settings: shouldAutoSwitch
            ? { ...prev.settings, language: result.detectedLanguage.bcp47 }
            : prev.settings,
          todos: [...result.todos, ...prev.todos],
          reminders: mergedReminders,
          shopping: [...result.shopping, ...prev.shopping],
          notes: refreshedNotes,
          dumps: [
            {
              id: makeId('dump'),
              transcript,
              language: prev.settings.language,
              createdAt: new Date().toISOString(),
              extractedCount: {
                todos: result.todos.length,
                reminders: result.reminders.length,
                shopping: result.shopping.length,
                notes: result.notes.length,
              },
              agentSummary: result.agentSummary,
            },
            ...prev.dumps,
          ],
          messages: [
            ...prev.messages,
            {
              id: makeId('msg'),
              role: 'user',
              text: transcript,
              timestamp: new Date().toISOString(),
            },
            {
              id: makeId('msg'),
              role: 'agent',
              text: result.spokenResponse,
              language: result.detectedLanguage.bcp47,
              timestamp: new Date().toISOString(),
              actionsTaken: [
                result.agentSummary,
                `Language: ${result.detectedLanguage.name}`,
                ...result.linkedInsights,
              ],
              quickReplies: result.reminders.some((r) => r.category === 'birthday')
                ? ['Suggest gifts & flowers', 'Draft a birthday wish', "What's on my plate today?"]
                : ["What's on my plate today?", 'Show my shopping list'],
            },
          ],
          activities: [
            {
              id: makeId('act'),
              timestamp: new Date().toISOString(),
              kind: 'parse',
              title: 'Voice dump organized',
              detail: result.agentSummary,
            },
            ...result.linkedInsights.map((ins) => ({
              id: makeId('act'),
              timestamp: new Date().toISOString(),
              kind: 'link' as const,
              title: 'Cross-item memory linked',
              detail: ins,
            })),
            ...prev.activities.slice(0, 45),
          ],
        };
      });

      speech.speak(result.spokenResponse, { lang: result.detectedLanguage.bcp47 });
      showToast(`${result.detectedLanguage.name} • ${result.agentSummary}`);
      return result;
    },
    [setData, speech, showToast]
  );

  const handleTalkBackMessage = useCallback(
    async (userText: string) => {
      const clean = userText.trim();
      if (!clean) return;

      const userMsg: ChatMessage = {
        id: makeId('msg'),
        role: 'user',
        text: clean,
        timestamp: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        messages: [...prev.messages, userMsg],
      }));

      setIsThinking(true);
      let reply;
      try {
        reply = await talkBackToAgent(
          clean,
          dataRef.current,
          activeAlertReminder,
          selectedDateRef.current
        );
      } finally {
        setIsThinking(false);
      }

      setData((prev) => {
        let nextTodos = prev.todos;
        let nextReminders = prev.reminders;
        let nextShopping = prev.shopping;
        let nextNotes = prev.notes;

        if (reply.mutations.addNotes?.length) {
          nextNotes = [...reply.mutations.addNotes, ...nextNotes];
        }
        if (reply.mutations.addReminders?.length) {
          nextReminders = [...reply.mutations.addReminders, ...nextReminders];
        }
        if (reply.mutations.addTodos?.length) {
          nextTodos = [...reply.mutations.addTodos, ...nextTodos];
        }
        if (reply.mutations.addShopping?.length) {
          nextShopping = [...reply.mutations.addShopping, ...nextShopping];
        }
        if (reply.mutations.completeShoppingIds?.length) {
          nextShopping = nextShopping.map((s) =>
            reply.mutations.completeShoppingIds!.includes(s.id)
              ? { ...s, bought: true }
              : s
          );
        }
        if (reply.mutations.completeTodoIds?.length) {
          nextTodos = nextTodos.map((t) =>
            reply.mutations.completeTodoIds!.includes(t.id)
              ? { ...t, completed: true }
              : t
          );
        }
        if (reply.mutations.completeReminderIds?.length) {
          nextReminders = nextReminders.map((r) =>
            reply.mutations.completeReminderIds!.includes(r.id)
              ? { ...r, completed: true }
              : r
          );
        }
        if (reply.mutations.snoozeReminder) {
          const { id, minutes } = reply.mutations.snoozeReminder;
          const snoozedIso = new Date(Date.now() + minutes * 60_000).toISOString();
          nextReminders = nextReminders.map((r) =>
            r.id === id
              ? { ...r, snoozedUntil: snoozedIso, dateTime: snoozedIso, triggered: false }
              : r
          );
        }

        const agentMsg: ChatMessage = {
          id: makeId('msg'),
          role: 'agent',
          text: reply.replyText,
          language: reply.detectedLanguage.bcp47,
          timestamp: new Date().toISOString(),
          quickReplies: reply.quickReplies,
          actionsTaken: reply.actionsTaken,
          sourceLabel: reply.sourceLabel,
          sourceUrl: reply.sourceUrl,
          suggestedTaskTitle: reply.suggestedTaskTitle,
          calendarEvent: reply.calendarEvent,
        };

        const shouldAutoSwitch =
          prev.settings.autoDetectLanguage &&
          reply.detectedLanguage.bcp47 !== prev.settings.language;

        return {
          ...prev,
          settings: shouldAutoSwitch
            ? { ...prev.settings, language: reply.detectedLanguage.bcp47 }
            : prev.settings,
          todos: nextTodos,
          reminders: nextReminders,
          shopping: nextShopping,
          notes: nextNotes,
          messages: [...prev.messages, agentMsg],
          activities: reply.actionsTaken.length
            ? [
                {
                  id: makeId('act'),
                  timestamp: new Date().toISOString(),
                  kind: 'talk',
                  title: 'Talk-back action completed',
                  detail: reply.actionsTaken.join(' • '),
                },
                ...prev.activities.slice(0, 49),
              ]
            : prev.activities,
        };
      });

      if (reply.mutations.snoozeReminder && activeAlertId) {
        setActiveAlertId(null);
      }

      if (activeAlertId) {
        setAlertPromptText(reply.replyText);
      }

      if (
        dataRef.current.settings.autoDetectLanguage &&
        reply.detectedLanguage.bcp47 !== dataRef.current.settings.language
      ) {
        showToast(`Switched to ${reply.detectedLanguage.name}`);
      } else if (reply.actionsTaken.length > 0) {
        showToast(reply.actionsTaken[0]);
      }

      speech.speak(reply.replyText, {
        lang: reply.detectedLanguage.bcp47,
        onEnd: () => {
          const shouldContinueListening =
            liveCallRef.current ||
            (dataRef.current.settings.autoListenAfterReply &&
              (view === 'agent' || view === 'home'));
          if (shouldContinueListening) {
            speech.startListening({
              langOverride: dataRef.current.settings.autoDetectLanguage
                ? reply.detectedLanguage.bcp47
                : dataRef.current.settings.language,
              continuous: false,
              onFinalText: (txt) => handleTalkBackMessage(txt),
            });
          }
        },
      });
    },
    [setData, activeAlertReminder, activeAlertId, speech, showToast, view]
  );

  const applySuggestion = useCallback(
    (
      ownerType: 'todo' | 'reminder' | 'shopping' | 'note',
      ownerId: string,
      sug: SmartSuggestion
    ) => {
      const payload = sug.actionPayload;
      if (!payload) return;

      if (payload.type === 'add_shopping' && payload.title) {
        const base: Omit<ShoppingItem, 'suggestions'> = {
          id: makeId('shop'),
          type: 'shopping',
          name: payload.title,
          quantity: payload.quantity,
          category: (payload.category as ShoppingCategory) || 'Gifts & Flowers',
          estimatedPrice: payload.priceEstimate,
          forPerson: payload.person,
          bought: false,
          createdAt: new Date().toISOString(),
        };
        setData((prev) => ({
          ...prev,
          shopping: [
            {
              ...base,
              suggestions: buildShoppingSuggestions(base, prev.reminders, prev.shopping),
            },
            ...prev.shopping,
          ],
        }));
        showToast(`Added "${payload.title}" to Shopping`);
        addActivity('action', 'Suggestion applied → Shopping', `Added "${payload.title}"`);
      } else if (payload.type === 'add_todo' && payload.title) {
        const base: Omit<TodoItem, 'suggestions'> = {
          id: makeId('todo'),
          type: 'todo',
          title: payload.title,
          priority: 'medium',
          dueDate: new Date().toISOString().slice(0, 10),
          person: payload.person,
          completed: false,
          estimatedMinutes: 15,
          createdAt: new Date().toISOString(),
        };
        setData((prev) => ({
          ...prev,
          todos: [
            {
              ...base,
              suggestions: buildTodoSuggestions(base, prev.notes, prev.reminders),
            },
            ...prev.todos,
          ],
        }));
        showToast(`Added task "${payload.title}"`);
        addActivity('action', 'Suggestion applied → To-Do', `Added "${payload.title}"`);
      } else if (payload.type === 'add_reminder' && payload.title) {
        const base: Omit<ReminderItem, 'suggestions'> = {
          id: makeId('rem'),
          type: 'reminder',
          title: payload.title,
          category: payload.person ? 'call' : 'general',
          person: payload.person,
          dateTime: new Date(Date.now() + 2 * 3600_000).toISOString(),
          recurring: 'none',
          completed: false,
          triggered: false,
          createdAt: new Date().toISOString(),
        };
        setData((prev) => ({
          ...prev,
          reminders: [
            {
              ...base,
              suggestions: buildReminderSuggestions(base, prev.notes),
            },
            ...prev.reminders,
          ],
        }));
        showToast(`Reminder set: "${payload.title}"`);
      } else if (payload.type === 'snooze' && ownerType === 'reminder') {
        const mins = payload.minutes || 30;
        const nextIso = new Date(Date.now() + mins * 60_000).toISOString();
        setData((prev) => ({
          ...prev,
          reminders: prev.reminders.map((r) =>
            r.id === ownerId
              ? { ...r, dateTime: nextIso, snoozedUntil: nextIso, triggered: false }
              : r
          ),
        }));
        showToast(`Snoozed for ${mins} minutes`);
        return;
      }

      // Mark suggestion applied
      const markApplied = (list: SmartSuggestion[]) =>
        list.map((s) => (s.id === sug.id ? { ...s, applied: true } : s));

      setData((prev) => ({
        ...prev,
        todos:
          ownerType === 'todo'
            ? prev.todos.map((t) =>
                t.id === ownerId ? { ...t, suggestions: markApplied(t.suggestions) } : t
              )
            : prev.todos,
        reminders:
          ownerType === 'reminder'
            ? prev.reminders.map((r) =>
                r.id === ownerId ? { ...r, suggestions: markApplied(r.suggestions) } : r
              )
            : prev.reminders,
        shopping:
          ownerType === 'shopping'
            ? prev.shopping.map((s) =>
                s.id === ownerId ? { ...s, suggestions: markApplied(s.suggestions) } : s
              )
            : prev.shopping,
        notes:
          ownerType === 'note'
            ? prev.notes.map((n) =>
                n.id === ownerId ? { ...n, suggestions: markApplied(n.suggestions) } : n
              )
            : prev.notes,
      }));
    },
    [setData, showToast, addActivity]
  );

  const handleAddTaskForDate = useCallback(
    (title: string, priority: TodoPriority, dueDate: string, dueTime?: string) => {
      const base: Omit<TodoItem, 'suggestions'> = {
        id: makeId('todo'),
        type: 'todo',
        title,
        priority,
        dueDate,
        dueTime,
        completed: false,
        person: extractPeople(title)[0],
        estimatedMinutes: 20,
        createdAt: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        todos: [
          {
            ...base,
            suggestions: buildTodoSuggestions(base, prev.notes, prev.reminders),
          },
          ...prev.todos,
        ],
      }));
      showToast(`Task added for ${dueDate}`);
    },
    [setData, showToast]
  );

  const selectedDateHeading = formatSelectedDateHeading(selectedDateKey);

  const currentLang = getLanguageOption(data.settings.language);

  const openTodosCount = useMemo(
    () => data.todos.filter((t) => !t.completed).length,
    [data.todos]
  );
  const openRemindersCount = useMemo(
    () => data.reminders.filter((r) => !r.completed).length,
    [data.reminders]
  );
  const openShoppingCount = useMemo(
    () => data.shopping.filter((s) => !s.bought).length,
    [data.shopping]
  );
  const notesCount = data.notes.length;

  const greetingLabel = useMemo(() => {
    const hr = new Date().getHours();
    if (hr < 12) return 'Good morning';
    if (hr < 17) return 'Good afternoon';
    return 'Good evening';
  }, []);

  const navItems: Array<{ id: ActiveView; label: string; icon: typeof Calendar }> = [
    { id: 'home', label: 'Today', icon: Calendar },
    { id: 'reminders', label: 'Alerts', icon: CalendarClock },
    { id: 'todos', label: 'Tasks', icon: CheckSquare },
    { id: 'shopping', label: 'Shopping', icon: ShoppingBag },
    { id: 'notes', label: 'Notes', icon: StickyNote },
    { id: 'agent', label: 'Studio', icon: MessageSquareHeart },
    { id: 'log', label: 'Log', icon: Activity },
  ];

  if (!cloud.authReady) {
    return (
      <div className="aurora-canvas flex min-h-screen items-center justify-center">
        <div className="glass-card flex items-center gap-3 rounded-full px-5 py-3 text-sm font-semibold text-[#5B4DFB] dark:text-indigo-200">
          <Sparkles className="h-4 w-4 animate-pulse" />
          Loading AI Dairy…
        </div>
      </div>
    );
  }

  if (isSupabaseConfigured && !cloud.user && !guestMode) {
    return (
      <AuthScreen
        darkMode={data.settings.darkMode}
        onToggleDarkMode={() =>
          setData((prev) => ({
            ...prev,
            settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
          }))
        }
        onContinueAsGuest={() => setGuestMode(true)}
        onSignedUpName={(name) =>
          setData((prev) => ({
            ...prev,
            settings: { ...prev.settings, userName: name },
          }))
        }
      />
    );
  }

  return (
    <div className="aurora-canvas min-h-screen text-[#0F1222] transition-colors duration-300 dark:text-[#F4F6FF]">
      {/* Floating Glass Header */}
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-6 sm:pt-4">
        <div className="glass-pill mx-auto flex max-w-[1320px] items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 sm:rounded-full sm:px-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setView('home')}
              className="aurora-btn group flex h-9 w-9 items-center justify-center rounded-full text-white transition hover:scale-105 active:scale-95"
              aria-label="AI Dairy Home"
              title="AI Dairy Home"
            >
              <Sparkles className="h-4 w-4 transition group-hover:rotate-12" />
            </button>
            <button
              type="button"
              onClick={() => setView('home')}
              className="flex flex-col text-left leading-none"
            >
              <span className="font-[var(--font-display)] text-lg font-bold tracking-tight text-[#0F1222] dark:text-white">
                AI Dairy
              </span>
              <span className="hidden text-[10px] font-medium text-slate-500 dark:text-slate-400 sm:block">
                Voice-first Life OS
              </span>
            </button>
          </div>

          {/* Desktop Segmented Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full bg-slate-900/[0.045] p-1 dark:bg-white/[0.06] lg:flex"
          >
            {navItems.map((it) => {
              const Icon = it.icon;
              const active = view === it.id;
  return (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => setView(it.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-white text-[#5B4DFB] shadow-sm shadow-slate-900/10 dark:bg-[#5B4DFB] dark:text-white'
                      : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {it.label}
                </button>
              );
            })}
          </nav>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setDumpOpen(true)}
              className="aurora-btn hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white transition active:scale-95 sm:inline-flex"
            >
              <Mic className="h-3.5 w-3.5" />
              15s Dump
            </button>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-semibold transition ${
                cloud.user
                  ? cloud.syncState === 'error'
                    ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200'
                    : 'border-emerald-300/80 bg-emerald-50/90 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                  : 'border-slate-200/80 bg-white/80 text-slate-700 hover:bg-white hover:text-[#5B4DFB] dark:border-white/10 dark:bg-white/5 dark:text-slate-200'
              }`}
              aria-label="Supabase Cloud Sync"
              title={
                cloud.user
                  ? `Synced to Supabase (${cloud.user.email})`
                  : 'Sign in to sync data with Supabase'
              }
            >
              <Cloud className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {cloud.user
                  ? cloud.syncState === 'saving'
                    ? 'Saving…'
                    : cloud.syncState === 'error'
                      ? 'Sync Error'
                      : 'Synced'
                  : 'Sign In'}
              </span>
            </button>

            <span className="rounded-full border border-slate-200/80 bg-white/80 px-2.5 py-1 text-[11px] font-bold tracking-wide text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200">
              {currentLang.shortCode}
            </span>

            <button
              type="button"
              onClick={() =>
                setData((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
                }))
              }
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-600 transition hover:bg-white hover:text-[#5B4DFB] dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              aria-label={data.settings.darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={data.settings.darkMode ? 'Light mode' : 'Obsidian dark mode'}
            >
              {data.settings.darkMode ? (
                <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/80 text-slate-600 transition hover:bg-white hover:text-[#5B4DFB] dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
              aria-label="Settings"
              title="Settings & Gemini Key"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-[1320px] px-3 pb-32 pt-4 sm:px-6 sm:pt-6 lg:pb-14">
        {view === 'home' && (
          <div className="animate-fade-up space-y-5">
            {/* Hero Welcome & Interactive Daily Pulse Bento Strip */}
            <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-white/75 px-3 py-1 text-[11px] font-semibold text-[#5B4DFB] backdrop-blur-md dark:border-indigo-400/20 dark:bg-indigo-500/10 dark:text-indigo-300">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                  {selectedDateHeading.badge
                    ? `${selectedDateHeading.badge} • ${selectedDateHeading.title}`
                    : selectedDateHeading.title}
                </div>
                <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#0F1222] dark:text-white sm:text-4xl">
                  {greetingLabel},{' '}
                  <span className="aurora-text">
                    {data.settings.userName || 'there'}
                  </span>
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Speak freely in {currentLang.label} — AI organizes reminders, tasks, shopping & linked memories.
                </p>
              </div>

              {/* Quick Bento Stat Cards */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  {
                    id: 'reminders' as ActiveView,
                    label: 'Alerts',
                    sub: 'upcoming',
                    value: openRemindersCount,
                    iconBg: 'bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300',
                    hoverBorder: 'hover:border-rose-300/70',
                    icon: CalendarClock,
                  },
                  {
                    id: 'todos' as ActiveView,
                    label: 'Tasks',
                    sub: 'open',
                    value: openTodosCount,
                    iconBg: 'bg-[#5B4DFB]/12 text-[#5B4DFB] dark:bg-indigo-500/20 dark:text-indigo-300',
                    hoverBorder: 'hover:border-indigo-300/70',
                    icon: CheckSquare,
                  },
                  {
                    id: 'shopping' as ActiveView,
                    label: 'Shopping',
                    sub: 'to buy',
                    value: openShoppingCount,
                    iconBg: 'bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
                    hoverBorder: 'hover:border-emerald-300/70',
                    icon: ShoppingBag,
                  },
                  {
                    id: 'notes' as ActiveView,
                    label: 'Memories',
                    sub: 'linked',
                    value: notesCount,
                    iconBg: 'bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300',
                    hoverBorder: 'hover:border-violet-300/70',
                    icon: StickyNote,
                  },
                ].map((stat) => {
                  const Icon = stat.icon;
  return (
                    <button
                      key={stat.id}
                      type="button"
                      onClick={() => setView(stat.id)}
                      className={`kpi-glass group flex min-w-[126px] items-center justify-between gap-2.5 rounded-2xl p-3 text-left transition-all duration-200 hover:-translate-y-0.5 ${stat.hoverBorder}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${stat.iconBg}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-[var(--font-display)] text-xl font-bold tabular-nums leading-none text-[#0F1222] dark:text-white">
                            {stat.value}
                          </p>
                          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {stat.label}
                          </p>
                        </div>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 self-start text-slate-300 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-slate-600 dark:text-slate-600 dark:group-hover:text-slate-200" />
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Desktop Split Command Center: Voice Companion (Right 5 cols sticky) + Calendar & Agenda (Left 7 cols) */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
              {/* Right on desktop, Top on mobile: Balanced Bento Companion Stack */}
              <div className="order-1 space-y-4 lg:sticky lg:top-24 lg:order-2 lg:col-span-5">
                <LiveVoiceChatBar
                  messages={data.messages}
                  selectedDateLabel={selectedDateHeading.badge || selectedDateHeading.title}
                  isListening={speech.isListening}
                  isSpeaking={speech.isSpeaking}
                  isThinking={isThinking}
                  liveTranscript={speech.liveTranscript}
                  voiceOutputEnabled={data.settings.voiceOutputEnabled}
                  autoListenAfterReply={data.settings.autoListenAfterReply}
                  hasGeminiKey={Boolean(data.settings.geminiApiKey)}
                  activeVoiceLang={speech.activeVoiceLang}
                  onToggleVoiceOutput={() =>
                    setData((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        voiceOutputEnabled: !prev.settings.voiceOutputEnabled,
                      },
                    }))
                  }
                  onToggleAutoListen={() =>
                    setData((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        autoListenAfterReply: !prev.settings.autoListenAfterReply,
                      },
                    }))
                  }
                  onStartVoice={() =>
                    speech.startListening({
                      langOverride: dataRef.current.settings.language,
                      continuous: false,
                      onFinalText: (txt) => handleTalkBackMessage(txt),
                    })
                  }
                  onStopVoice={() => speech.stopListening()}
                  onStopSpeaking={() => speech.stopSpeaking()}
                  onSendMessage={handleTalkBackMessage}
                  onReplay={(txt, lang) => speech.speak(txt, { lang, force: true })}
                  onOpenVoiceDump={() => setDumpOpen(true)}
                  onOpenLiveTranslation={() => setSpecialAgentOpen(true)}
                  onSaveAsTask={(title) => handleAddTaskForDate(title, 'medium', selectedDateKey)}
                  onOpenFullChat={() => setView('agent')}
                  language={data.settings.language}
                  autoDetectLanguage={data.settings.autoDetectLanguage}
                  onLanguageChange={(lang) => {
                    setData((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, language: lang },
                    }));
                    showToast(`Listening & speaking in ${getLanguageOption(lang).label}`);
                  }}
                  onToggleAutoDetect={() =>
                    setData((prev) => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        autoDetectLanguage: !prev.settings.autoDetectLanguage,
                      },
                    }))
                  }
                  liveCallActive={liveCallActive}
                  onStartLiveCall={() => {
                    setLiveCallActive(true);
                    liveCallRef.current = true;
                    speech.startListening({
                      langOverride: dataRef.current.settings.language,
                      continuous: false,
                      onFinalText: (txt) => handleTalkBackMessage(txt),
                    });
                    showToast(
                      `Live call started (${getLanguageOption(dataRef.current.settings.language).nativeLabel})`
                    );
                  }}
                  onEndLiveCall={() => {
                    setLiveCallActive(false);
                    liveCallRef.current = false;
                    speech.stopListening();
                    speech.stopSpeaking();
                    showToast('Live call ended');
                  }}
                />

                {/* Spotlight Reminder Card (eliminates dead right-column space!) */}
                {(() => {
                  const spotlight =
                    data.reminders.find((r) => !r.completed && (r.category === 'birthday' || r.category === 'anniversary')) ||
                    data.reminders.find((r) => !r.completed);
                  if (!spotlight) return null;
                  const relatedPrefs = findRelatedNotes(spotlight.person, spotlight.title, data.notes)
                    .flatMap((n) => n.preferences)
                    .slice(0, 3);
  return (
                    <div className="glass-card relative overflow-hidden rounded-[24px] p-5 transition duration-200 hover:-translate-y-0.5">
                      <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-rose-400/15 blur-2xl" />
                      <div className="relative z-10 flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-orange-400 text-white shadow-md shadow-rose-500/25">
                            {spotlight.category === 'birthday' || spotlight.category === 'anniversary' ? (
                              <Cake className="h-5 w-5" />
                            ) : (
                              <CalendarClock className="h-5 w-5" />
                            )}
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-widest text-rose-500 dark:text-rose-300">
                              Spotlight Alert
                            </span>
                            <h3 className="font-[var(--font-display)] text-base font-bold text-[#0F1222] dark:text-white">
                              {spotlight.title}
                            </h3>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {new Date(spotlight.dateTime).toLocaleString([], {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => triggerReminderAlert(spotlight, { speakForce: true })}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 px-3.5 py-2 text-[11px] font-bold text-white shadow-md shadow-rose-500/25 transition hover:brightness-105 active:scale-95"
                        >
                          <BellRing className="h-3.5 w-3.5" />
                          Speak Alert
                        </button>
                      </div>

                      {relatedPrefs.length > 0 && (
                        <div className="relative z-10 mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-slate-200/60 pt-3 dark:border-white/[0.06]">
                          <span className="mr-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            <Gift className="h-3 w-3 text-rose-500" />
                            From notes:
                          </span>
                          {relatedPrefs.map((pref) => (
                            <span
                              key={pref}
                              className="rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-semibold text-rose-600 ring-1 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-200 dark:ring-rose-400/20"
                            >
                              {pref}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Daily Progress & Quick Focus Tasks Card */}
                {(() => {
                  const totalTasks = data.todos.length;
                  const doneTasks = data.todos.filter((t) => t.completed).length;
                  const pct = totalTasks === 0 ? 0 : Math.round((doneTasks / totalTasks) * 100);
                  const topOpen = data.todos.filter((t) => !t.completed).slice(0, 3);
  return (
                    <div className="glass-card rounded-[24px] p-5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-widest text-[#5B4DFB] dark:text-indigo-300">
                            Daily Focus
                          </span>
                          <h3 className="font-[var(--font-display)] text-base font-bold text-[#0F1222] dark:text-white">
                            {doneTasks} of {totalTasks} tasks complete
                          </h3>
                        </div>
                        <span className="font-[var(--font-display)] text-xl font-bold tabular-nums aurora-text">
                          {pct}%
                        </span>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#5B4DFB] via-[#8B5CF6] to-[#EC4899] transition-all duration-500"
                          style={{ width: `${Math.max(pct, totalTasks > 0 && doneTasks === 0 ? 4 : pct)}%` }}
                        />
                      </div>

                      <div className="mt-4 space-y-2">
                        {topOpen.map((todo) => (
                          <div
                            key={todo.id}
                            className="flex items-center justify-between gap-2.5 rounded-xl bg-white/70 px-3 py-2.5 ring-1 ring-slate-200/60 transition hover:bg-white dark:bg-white/[0.04] dark:ring-white/[0.06] dark:hover:bg-white/[0.08]"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setData((prev) => ({
                                    ...prev,
                                    todos: prev.todos.map((t) =>
                                      t.id === todo.id ? { ...t, completed: !t.completed } : t
                                    ),
                                  }))
                                }
                                className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white transition hover:border-[#5B4DFB] dark:border-white/25 dark:bg-transparent"
                                aria-label={`Complete ${todo.title}`}
                              >
                                {todo.completed && <Check className="h-3 w-3 text-[#5B4DFB]" />}
                              </button>
                              <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                                {todo.title}
                              </span>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                                todo.priority === 'high'
                                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300'
                                  : todo.priority === 'medium'
                                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                                    : 'bg-slate-200/80 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                              }`}
                            >
                              {todo.priority}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="mt-3 flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => setView('todos')}
                          className="text-[11px] font-semibold text-slate-500 transition hover:text-[#5B4DFB] dark:text-slate-400"
                        >
                          View all tasks →
                        </button>
                        <button
                          type="button"
                          onClick={() => setDumpOpen(true)}
                          className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-[#5B4DFB] transition hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-200"
                        >
                          <Plus className="h-3 w-3" /> Quick voice task
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Left on desktop, Below on mobile: Calendar + Selected Date Agenda */}
              <div className="order-2 lg:order-1 lg:col-span-7">
                <CalendarHome
                  data={data}
                  selectedDateKey={selectedDateKey}
                  onSelectDate={setSelectedDateKey}
                  onToggleTodo={(id) =>
                    setData((prev) => ({
                      ...prev,
                      todos: prev.todos.map((t) =>
                        t.id === id ? { ...t, completed: !t.completed } : t
                      ),
                    }))
                  }
                  onDeleteTodo={(id) =>
                    setData((prev) => ({
                      ...prev,
                      todos: prev.todos.filter((t) => t.id !== id),
                    }))
                  }
                  onToggleReminder={(id) =>
                    setData((prev) => ({
                      ...prev,
                      reminders: prev.reminders.map((r) =>
                        r.id === id ? { ...r, completed: !r.completed } : r
                      ),
                    }))
                  }
                  onDeleteReminder={(id) =>
                    setData((prev) => ({
                      ...prev,
                      reminders: prev.reminders.filter((r) => r.id !== id),
                    }))
                  }
                  onTriggerReminder={(rem) => triggerReminderAlert(rem, { speakForce: true })}
                  onToggleShopping={(id) =>
                    setData((prev) => ({
                      ...prev,
                      shopping: prev.shopping.map((s) =>
                        s.id === id ? { ...s, bought: !s.bought } : s
                      ),
                    }))
                  }
                  onDeleteShopping={(id) =>
                    setData((prev) => ({
                      ...prev,
                      shopping: prev.shopping.filter((s) => s.id !== id),
                    }))
                  }
                  onDeleteNote={(id) =>
                    setData((prev) => ({
                      ...prev,
                      notes: prev.notes.filter((n) => n.id !== id),
                    }))
                  }
                  onAddTask={handleAddTaskForDate}
                  onAddReminder={(title, category, dateTime, person) => {
                    const base: Omit<ReminderItem, 'suggestions'> = {
                      id: makeId('rem'),
                      type: 'reminder',
                      title,
                      category,
                      person: person || extractPeople(title)[0],
                      dateTime,
                      recurring:
                        category === 'birthday' || category === 'anniversary' ? 'yearly' : 'none',
                      completed: false,
                      triggered: false,
                      createdAt: new Date().toISOString(),
                    };
                    setData((prev) => ({
                      ...prev,
                      reminders: [
                        {
                          ...base,
                          suggestions: buildReminderSuggestions(base, prev.notes),
                        },
                        ...prev.reminders,
                      ],
                    }));
                    showToast(`Saved reminder "${title}"`);
                  }}
                  onAddShopping={(name, category, dueDate, quantity) => {
                    const base: Omit<ShoppingItem, 'suggestions'> = {
                      id: makeId('shop'),
                      type: 'shopping',
                      name,
                      category,
                      dueDate,
                      quantity,
                      bought: false,
                      createdAt: new Date().toISOString(),
                    };
                    setData((prev) => ({
                      ...prev,
                      shopping: [
                        {
                          ...base,
                          suggestions: buildShoppingSuggestions(base, prev.reminders, prev.shopping),
                        },
                        ...prev.shopping,
                      ],
                    }));
                    showToast(`Added "${name}" to ${dueDate}`);
                  }}
                  onAddNote={(title, content, date) => {
                    const people = extractPeople(`${title} ${content}`);
                    const preferences = extractPreferences(content);
                    const base: Omit<NoteItem, 'suggestions'> = {
                      id: makeId('note'),
                      type: 'note',
                      title,
                      content,
                      date,
                      tags: ['personal', ...(preferences.length ? ['preferences'] : [])],
                      people,
                      preferences,
                      createdAt: new Date().toISOString(),
                    };
                    setData((prev) => {
                      const newNote: NoteItem = {
                        ...base,
                        suggestions: buildNoteSuggestions(base, prev.reminders),
                      };
                      const nextNotes = [newNote, ...prev.notes];
                      return {
                        ...prev,
                        notes: nextNotes,
                        reminders: prev.reminders.map((r) => ({
                          ...r,
                          suggestions: buildReminderSuggestions(r, nextNotes),
                        })),
                      };
                    });
                    showToast('Note saved to calendar!');
                  }}
                  onNavigate={setView}
                />
              </div>
            </div>
          </div>
        )}

          {view === 'todos' && (
            <TodosView
              todos={data.todos}
              onToggle={(id) =>
                setData((prev) => ({
                  ...prev,
                  todos: prev.todos.map((t) =>
                    t.id === id ? { ...t, completed: !t.completed } : t
                  ),
                }))
              }
              onDelete={(id) =>
                setData((prev) => ({
                  ...prev,
                  todos: prev.todos.filter((t) => t.id !== id),
                }))
              }
              onAdd={(title, priority: TodoPriority) => {
                const base: Omit<TodoItem, 'suggestions'> = {
                  id: makeId('todo'),
                  type: 'todo',
                  title,
                  priority,
                  completed: false,
                  person: extractPeople(title)[0],
                  estimatedMinutes: 15,
                  createdAt: new Date().toISOString(),
                };
                setData((prev) => ({
                  ...prev,
                  todos: [
                    {
                      ...base,
                      suggestions: buildTodoSuggestions(base, prev.notes, prev.reminders),
                    },
                    ...prev.todos,
                  ],
                }));
              }}
              onApplySuggestion={(todoId, sug) => applySuggestion('todo', todoId, sug)}
            />
          )}

          {view === 'reminders' && (
            <RemindersView
              reminders={data.reminders}
              onToggle={(id) =>
                setData((prev) => ({
                  ...prev,
                  reminders: prev.reminders.map((r) =>
                    r.id === id ? { ...r, completed: !r.completed } : r
                  ),
                }))
              }
              onDelete={(id) =>
                setData((prev) => ({
                  ...prev,
                  reminders: prev.reminders.filter((r) => r.id !== id),
                }))
              }
              onTriggerAlert={(rem) => triggerReminderAlert(rem, { speakForce: true })}
              onAddReminder={(title, category: ReminderCategory, dateTime, person) => {
                const base: Omit<ReminderItem, 'suggestions'> = {
                  id: makeId('rem'),
                  type: 'reminder',
                  title,
                  category,
                  person: person || extractPeople(title)[0],
                  dateTime,
                  recurring: category === 'birthday' || category === 'anniversary' ? 'yearly' : 'none',
                  completed: false,
                  triggered: false,
                  createdAt: new Date().toISOString(),
                };
                setData((prev) => ({
                  ...prev,
                  reminders: [
                    {
                      ...base,
                      suggestions: buildReminderSuggestions(base, prev.notes),
                    },
                    ...prev.reminders,
                  ],
                }));
                showToast(`Saved reminder "${title}"`);
              }}
              onApplySuggestion={(remId, sug) => applySuggestion('reminder', remId, sug)}
            />
          )}

          {view === 'shopping' && (
            <ShoppingView
              items={data.shopping}
              onToggle={(id) =>
                setData((prev) => ({
                  ...prev,
                  shopping: prev.shopping.map((s) =>
                    s.id === id ? { ...s, bought: !s.bought } : s
                  ),
                }))
              }
              onDelete={(id) =>
                setData((prev) => ({
                  ...prev,
                  shopping: prev.shopping.filter((s) => s.id !== id),
                }))
              }
              onAdd={(name, category: ShoppingCategory, quantity) => {
                const base: Omit<ShoppingItem, 'suggestions'> = {
                  id: makeId('shop'),
                  type: 'shopping',
                  name,
                  category,
                  quantity,
                  bought: false,
                  createdAt: new Date().toISOString(),
                };
                setData((prev) => ({
                  ...prev,
                  shopping: [
                    {
                      ...base,
                      suggestions: buildShoppingSuggestions(base, prev.reminders, prev.shopping),
                    },
                    ...prev.shopping,
                  ],
                }));
              }}
              onApplySuggestion={(itemId, sug) => applySuggestion('shopping', itemId, sug)}
            />
          )}

          {view === 'notes' && (
            <NotesView
              notes={data.notes}
              onDelete={(id) =>
                setData((prev) => ({
                  ...prev,
                  notes: prev.notes.filter((n) => n.id !== id),
                }))
              }
              onAdd={(title, content) => {
                const people = extractPeople(`${title} ${content}`);
                const preferences = extractPreferences(content);
                const base: Omit<NoteItem, 'suggestions'> = {
                  id: makeId('note'),
                  type: 'note',
                  title,
                  content,
                  tags: ['personal', ...(preferences.length ? ['preferences'] : [])],
                  people,
                  preferences,
                  createdAt: new Date().toISOString(),
                };
                setData((prev) => {
                  const newNote: NoteItem = {
                    ...base,
                    suggestions: buildNoteSuggestions(base, prev.reminders),
                  };
                  const nextNotes = [newNote, ...prev.notes];
                  // Re-link reminders so newly noted preferences show up instantly!
                  const refreshedReminders = prev.reminders.map((r) => ({
                    ...r,
                    suggestions: buildReminderSuggestions(r, nextNotes),
                  }));
                  return {
                    ...prev,
                    notes: nextNotes,
                    reminders: refreshedReminders,
                  };
                });
                showToast('Note saved & linked to reminders!');
              }}
              onApplySuggestion={(noteId, sug) => applySuggestion('note', noteId, sug)}
              onAskAgent={(prompt) => {
                setView('agent');
                handleTalkBackMessage(prompt);
              }}
            />
          )}

          {view === 'agent' && (
            <TalkBackPanel
              messages={data.messages}
              isListening={speech.isListening}
              isSpeaking={speech.isSpeaking}
              liveTranscript={speech.liveTranscript}
              activeVoiceName={speech.activeVoiceName}
              activeVoiceLang={speech.activeVoiceLang}
              autoDetectLanguage={data.settings.autoDetectLanguage}
              preferFemaleVoice={data.settings.preferFemaleVoice}
              voiceOutputEnabled={data.settings.voiceOutputEnabled}
              autoListenAfterReply={data.settings.autoListenAfterReply}
              onToggleAutoDetect={() =>
                setData((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    autoDetectLanguage: !prev.settings.autoDetectLanguage,
                  },
                }))
              }
              onToggleVoiceOutput={() =>
                setData((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    voiceOutputEnabled: !prev.settings.voiceOutputEnabled,
                  },
                }))
              }
              onToggleAutoListen={() =>
                setData((prev) => ({
                  ...prev,
                  settings: {
                    ...prev.settings,
                    autoListenAfterReply: !prev.settings.autoListenAfterReply,
                  },
                }))
              }
              onSendMessage={handleTalkBackMessage}
              onStartVoiceReply={() =>
                speech.startListening({
                  continuous: false,
                  onFinalText: (txt) => handleTalkBackMessage(txt),
                })
              }
              onStopVoiceReply={() => speech.stopListening()}
              onStopSpeaking={() => speech.stopSpeaking()}
              onReplayMessage={(txt, lang) =>
                speech.speak(txt, { lang, force: true })
              }
              onTriggerDemoBirthday={() => {
                const bday = data.reminders.find((r) => r.category === 'birthday') || data.reminders[0];
                if (bday) triggerReminderAlert(bday, { speakForce: true });
              }}
              onSaveAsTask={(title) => handleAddTaskForDate(title, 'medium', selectedDateKey)}
            />
          )}

          {view === 'log' && (
            <AgentLogView activities={data.activities} dumpsCount={data.dumps.length} />
          )}
      </main>

      {/* Floating Frosted Mobile/Tablet Navigation Dock with Central Aurora Mic Orb */}
      <nav
        aria-label="Mobile navigation"
        className="pointer-events-none fixed inset-x-0 bottom-3 z-30 px-3 lg:hidden"
      >
        <div className="glass-pill pointer-events-auto mx-auto flex max-w-[440px] items-center justify-around rounded-[28px] px-2 pb-2 pt-2">
          {[
            { id: 'home' as ActiveView, label: 'Today', icon: Calendar },
            { id: 'reminders' as ActiveView, label: 'Alerts', icon: CalendarClock },
          ].map((it) => {
            const Icon = it.icon;
            const active = view === it.id;
  return (
              <button
                key={it.id}
                type="button"
                onClick={() => setView(it.id)}
                className={`flex flex-col items-center gap-0.5 rounded-2xl px-3.5 py-1.5 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-indigo-500/12 text-[#5B4DFB] dark:bg-indigo-400/20 dark:text-indigo-200'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                {it.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setDumpOpen(true)}
            className="aurora-btn -mt-7 flex h-14 w-14 items-center justify-center rounded-full text-white ring-4 ring-white/80 transition hover:scale-105 active:scale-95 dark:ring-[#0C0F1C]"
            aria-label="Tap to voice dump"
            title="15s Voice Dump"
          >
            <Mic className="h-6 w-6" />
          </button>

          {[
            { id: 'todos' as ActiveView, label: 'Tasks', icon: CheckSquare },
            { id: 'agent' as ActiveView, label: 'Studio', icon: MessageSquareHeart },
          ].map((it) => {
            const Icon = it.icon;
            const active = view === it.id;
  return (
              <button
                key={it.id}
                type="button"
                onClick={() => setView(it.id)}
                className={`flex flex-col items-center gap-0.5 rounded-2xl px-3.5 py-1.5 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-indigo-500/12 text-[#5B4DFB] dark:bg-indigo-400/20 dark:text-indigo-200'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                {it.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <VoiceDumpModal
        open={dumpOpen}
        onClose={() => setDumpOpen(false)}
        language={data.settings.language}
        onLanguageChange={(lang) =>
          setData((prev) => ({
            ...prev,
            settings: { ...prev.settings, language: lang },
          }))
        }
        durationSeconds={data.settings.dumpDurationSeconds}
        isListening={speech.isListening}
        liveTranscript={speech.liveTranscript}
        speechError={speech.error}
        speechSupported={speech.speechSupported}
        onStartListening={() => speech.startListening({ continuous: true })}
        onStopListening={() => speech.stopListening()}
        onProcessDump={handleProcessDump}
        onResetTranscript={() => speech.resetTranscript()}
      />

      <ProactiveReminderModal
        reminder={activeAlertReminder}
        relatedNotes={activeAlertNotes}
        isSpeaking={speech.isSpeaking}
        isListening={speech.isListening}
        agentPromptText={alertPromptText}
        onClose={() => {
          speech.stopSpeaking();
          setActiveAlertId(null);
        }}
        onSpeakAgain={() => speech.speak(alertPromptText, { force: true })}
        onReplyByVoice={() =>
          speech.startListening({
            continuous: false,
            onFinalText: (txt) => handleTalkBackMessage(txt),
          })
        }
        onReplyText={(txt) => handleTalkBackMessage(txt)}
        onApplySuggestion={(remId, sug) => applySuggestion('reminder', remId, sug)}
        onSnooze={(remId, mins) => {
          const nextIso = new Date(Date.now() + mins * 60_000).toISOString();
          setData((prev) => ({
            ...prev,
            reminders: prev.reminders.map((r) =>
              r.id === remId
                ? { ...r, dateTime: nextIso, snoozedUntil: nextIso, triggered: false }
                : r
            ),
          }));
          speech.stopSpeaking();
          setActiveAlertId(null);
          showToast(`Snoozed for ${mins} minutes`);
        }}
        onComplete={(remId) => {
          setData((prev) => ({
            ...prev,
            reminders: prev.reminders.map((r) =>
              r.id === remId ? { ...r, completed: true } : r
            ),
          }));
          speech.stopSpeaking();
          setActiveAlertId(null);
          showToast('Reminder marked done!');
        }}
      />

      <GeminiLiveTranslationModal
        open={translationOpen}
        onClose={() => setTranslationOpen(false)}
        data={data}
        selectedDateKey={selectedDateKey}
        initialSourceLang={data.settings.language}
        geminiApiKey={data.settings.geminiApiKey}
        isListening={speech.isListening}
        isSpeaking={speech.isSpeaking}
        liveTranscript={speech.liveTranscript}
        onStartMic={(langCode, onFinal) =>
          speech.startListening({
            langOverride: langCode,
            continuous: false,
            onFinalText: onFinal,
          })
        }
        onStopMic={() => speech.stopListening()}
        onSpeakText={(txt, langCode) => speech.speak(txt, { lang: langCode, force: true })}
        onStopSpeaking={() => speech.stopSpeaking()}
        onSaveApiKey={(key) => {
          setData((prev) => ({
            ...prev,
            settings: { ...prev.settings, geminiApiKey: key },
          }));
          showToast(key ? 'Gemini API key saved!' : 'Gemini key cleared');
        }}
        onOpenFullAgent={() => setSpecialAgentOpen(true)}
      />

      <MultimodalLiveAgentModal
        open={specialAgentOpen}
        onClose={() => setSpecialAgentOpen(false)}
        data={data}
        selectedDateKey={selectedDateKey}
        isSpeechListening={speech.isListening}
        isSpeechSpeaking={speech.isSpeaking}
        liveTranscript={speech.liveTranscript}
        onStartSpeechMic={(onFinal) =>
          speech.startListening({
            langOverride: dataRef.current.settings.language,
            continuous: false,
            onFinalText: onFinal,
          })
        }
        onStopSpeechMic={() => speech.stopListening()}
        onSpeakText={(txt, lang) => speech.speak(txt, { lang, force: true })}
        onStopSpeaking={() => speech.stopSpeaking()}
        onSaveApiKey={(key) => {
          setData((prev) => ({
            ...prev,
            settings: { ...prev.settings, geminiApiKey: key },
          }));
          showToast(key ? 'Gemini Multimodal Live key saved' : 'Gemini key cleared');
        }}
        onLanguageChange={(lang) => {
          setData((prev) => ({
            ...prev,
            settings: { ...prev.settings, language: lang },
          }));
          showToast(`Switched to ${getLanguageOption(lang).label}`);
        }}
        onApplyAgentTask={(title, dueDate, dueTime, priority) => {
          const targetDate = dueDate ? dueDate.slice(0, 10) : selectedDateKey;
          handleAddTaskForDate(title, priority || 'medium', targetDate, dueTime);
          setSelectedDateKey(targetDate);
        }}
        onApplyAgentReminder={(rem) => {
          const targetKey = toLocalDateKey(rem.dateTime);
          setData((prev) => ({
            ...prev,
            reminders: [rem, ...prev.reminders],
          }));
          setSelectedDateKey(targetKey);
          showToast(`Added "${rem.title}" on ${targetKey}`);
        }}
        onApplyAgentShopping={(item) => {
          const targetKey = item.dueDate ? item.dueDate.slice(0, 10) : selectedDateKey;
          setData((prev) => ({
            ...prev,
            shopping: [{ ...item, dueDate: targetKey }, ...prev.shopping],
          }));
          setSelectedDateKey(targetKey);
          showToast(`Added "${item.name}" to Shopping on ${targetKey}`);
        }}
        onApplyAgentNote={(note) => {
          const targetKey = note.date ? note.date.slice(0, 10) : selectedDateKey;
          setData((prev) => ({
            ...prev,
            notes: [{ ...note, date: targetKey }, ...prev.notes],
          }));
          setSelectedDateKey(targetKey);
          showToast(`Saved note "${note.title}" on ${targetKey}`);
        }}
        onSelectCalendarDate={(dateKey) => setSelectedDateKey(dateKey)}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={cloud.user}
        syncState={cloud.syncState}
        syncError={cloud.syncError}
        lastSyncedAt={cloud.lastSyncedAt}
        onSyncNow={cloud.syncNow}
        onSignedInName={(name) =>
          setData((prev) => ({
            ...prev,
            settings: { ...prev.settings, userName: name },
          }))
        }
      />

      <SettingsModal
        open={settingsOpen}
        settings={data.settings}
        voices={speech.voices}
        onClose={() => setSettingsOpen(false)}
        onUpdate={(patch) =>
          setData((prev) => ({
            ...prev,
            settings: { ...prev.settings, ...patch },
          }))
        }
        onResetDemoData={() => {
          setData(createSeedData());
          showToast('Demo diary reset with fresh birthday alert!');
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed left-1/2 top-5 z-[60] max-w-[92vw] -translate-x-1/2 truncate rounded-full border border-slate-700/60 bg-slate-900 px-5 py-2.5 text-xs font-medium text-white shadow-xl dark:border-indigo-400/40 dark:bg-indigo-600">
          {toast}
        </div>
      )}
    </div>
  );
}
