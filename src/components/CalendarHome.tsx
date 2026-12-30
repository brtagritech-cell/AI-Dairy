import { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Cake,
  Calendar as CalendarIcon,
  CalendarClock,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Phone,
  Plus,
  Receipt,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  StickyNote,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  ActiveView,
  AppData,
  NoteItem,
  ReminderCategory,
  ReminderItem,
  ShoppingCategory,
  ShoppingItem,
  TodoItem,
  TodoPriority,
} from '../types';
import { findRelatedNotes } from '../services/suggestions';
import {
  buildDateTimeOnDate,
  doesNoteMatchDate,
  doesReminderMatchDate,
  doesShoppingMatchDate,
  doesTodoMatchDate,
  formatSelectedDateHeading,
  getMonthMatrix,
  getTodayKey,
  getWeekStrip,
  parseDateKey,
} from '../utils/dateUtils';

interface CalendarHomeProps {
  data: AppData;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onTriggerReminder: (rem: ReminderItem) => void;
  onToggleShopping: (id: string) => void;
  onDeleteShopping: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onAddTask: (title: string, priority: TodoPriority, dueDate: string, dueTime?: string) => void;
  onAddReminder: (title: string, category: ReminderCategory, dateTime: string, person?: string) => void;
  onAddShopping: (name: string, category: ShoppingCategory, dueDate: string, quantity?: string) => void;
  onAddNote: (title: string, content: string, date: string) => void;
  onNavigate: (view: ActiveView) => void;
}

type AgendaTab = 'all' | 'reminders' | 'todos' | 'shopping' | 'notes';
type QuickAddMode = 'task' | 'reminder' | 'shopping' | 'note';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function ReminderIcon({ category }: { category: ReminderCategory }) {
  switch (category) {
    case 'birthday':
      return <Cake className="h-4 w-4 text-rose-500" />;
    case 'anniversary':
      return <Heart className="h-4 w-4 text-pink-500" />;
    case 'bill':
      return <Receipt className="h-4 w-4 text-amber-600" />;
    case 'appointment':
      return <Stethoscope className="h-4 w-4 text-sky-600" />;
    case 'call':
      return <Phone className="h-4 w-4 text-emerald-600" />;
    case 'meeting':
      return <Users className="h-4 w-4 text-indigo-600" />;
    default:
      return <CalendarClock className="h-4 w-4 text-amber-600" />;
  }
}

export function CalendarHome({
  data,
  selectedDateKey,
  onSelectDate,
  onToggleTodo,
  onDeleteTodo,
  onToggleReminder,
  onDeleteReminder,
  onTriggerReminder,
  onToggleShopping,
  onDeleteShopping,
  onDeleteNote,
  onAddTask,
  onAddReminder,
  onAddShopping,
  onAddNote,
  onNavigate,
}: CalendarHomeProps) {
  const selectedObj = parseDateKey(selectedDateKey);
  const [viewYear, setViewYear] = useState(selectedObj.getFullYear());
  const [viewMonth, setViewMonth] = useState(selectedObj.getMonth());

  // Automatically flip calendar month when selectedDateKey jumps (e.g., Dec 2026 -> Jan 2027)
  useEffect(() => {
    const target = parseDateKey(selectedDateKey);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
  }, [selectedDateKey]);
  const [calendarMode, setCalendarMode] = useState<'month' | 'week'>('month');
  const [agendaTab, setAgendaTab] = useState<AgendaTab>('all');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickAddMode, setQuickAddMode] = useState<QuickAddMode>('task');
  const [detailTarget, setDetailTarget] = useState<{
    kind: 'reminder' | 'todo' | 'shopping' | 'note';
    id: string;
  } | null>(null);

  const activeDetailReminder: ReminderItem | null =
    detailTarget?.kind === 'reminder'
      ? data.reminders.find((r) => r.id === detailTarget.id) ?? null
      : null;
  const activeDetailTodo: TodoItem | null =
    detailTarget?.kind === 'todo'
      ? data.todos.find((t) => t.id === detailTarget.id) ?? null
      : null;
  const activeDetailShopping: ShoppingItem | null =
    detailTarget?.kind === 'shopping'
      ? data.shopping.find((s) => s.id === detailTarget.id) ?? null
      : null;
  const activeDetailNote: NoteItem | null =
    detailTarget?.kind === 'note'
      ? data.notes.find((n) => n.id === detailTarget.id) ?? null
      : null;
  const detailRelatedNotes = useMemo(() => {
    if (!activeDetailReminder) return [];
    return findRelatedNotes(
      activeDetailReminder.person,
      activeDetailReminder.title,
      data.notes
    );
  }, [activeDetailReminder, data.notes]);

  // Quick-add form states
  const [titleInput, setTitleInput] = useState('');
  const [detailInput, setDetailInput] = useState('');
  const [timeInput, setTimeInput] = useState('09:00');
  const [priorityInput, setPriorityInput] = useState<TodoPriority>('medium');
  const [remCatInput, setRemCatInput] = useState<ReminderCategory>('general');
  const [shopCatInput, setShopCatInput] = useState<ShoppingCategory>('Groceries');

  const todayKey = getTodayKey();
  const cells = useMemo(
    () =>
      calendarMode === 'month'
        ? getMonthMatrix(viewYear, viewMonth)
        : getWeekStrip(selectedDateKey),
    [calendarMode, viewYear, viewMonth, selectedDateKey]
  );

  // Precompute indicator counts for every visible cell
  const cellCounts = useMemo(() => {
    const map = new Map<
      string,
      { reminders: number; todos: number; shopping: number; notes: number; hasBirthday: boolean }
    >();
    for (const c of cells) {
      const rems = data.reminders.filter((r) => doesReminderMatchDate(r, c.dateKey));
      const todos = data.todos.filter((t) => doesTodoMatchDate(t, c.dateKey));
      const shop = data.shopping.filter((s) => doesShoppingMatchDate(s, c.dateKey));
      const notes = data.notes.filter((n) => doesNoteMatchDate(n, c.dateKey));
      map.set(c.dateKey, {
        reminders: rems.length,
        todos: todos.length,
        shopping: shop.length,
        notes: notes.length,
        hasBirthday: rems.some((r) => r.category === 'birthday' || r.category === 'anniversary'),
      });
    }
    return map;
  }, [cells, data.reminders, data.todos, data.shopping, data.notes]);

  // Items for selected date
  const dayReminders = useMemo(
    () =>
      data.reminders
        .filter((r) => doesReminderMatchDate(r, selectedDateKey))
        .sort(
          (a, b) =>
            Number(a.completed) - Number(b.completed) ||
            new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
        ),
    [data.reminders, selectedDateKey]
  );

  const dayTodos = useMemo(
    () =>
      data.todos
        .filter((t) => doesTodoMatchDate(t, selectedDateKey))
        .sort((a, b) => Number(a.completed) - Number(b.completed)),
    [data.todos, selectedDateKey]
  );

  const dayShopping = useMemo(
    () =>
      data.shopping
        .filter((s) => doesShoppingMatchDate(s, selectedDateKey))
        .sort((a, b) => Number(a.bought) - Number(b.bought)),
    [data.shopping, selectedDateKey]
  );

  const dayNotes = useMemo(
    () => data.notes.filter((n) => doesNoteMatchDate(n, selectedDateKey)),
    [data.notes, selectedDateKey]
  );

  const totalCount =
    dayReminders.length + dayTodos.length + dayShopping.length + dayNotes.length;

  const heading = formatSelectedDateHeading(selectedDateKey);

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const handlePrev = () => {
    if (calendarMode === 'week') {
      const d = parseDateKey(selectedDateKey);
      d.setDate(d.getDate() - 7);
      const nextKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      onSelectDate(nextKey);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    } else if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (calendarMode === 'week') {
      const d = parseDateKey(selectedDateKey);
      d.setDate(d.getDate() + 7);
      const nextKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      onSelectDate(nextKey);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    } else if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(todayKey);
  };

  const handlePickCell = (dateKey: string) => {
    onSelectDate(dateKey);
    const d = parseDateKey(dateKey);
    if (d.getMonth() !== viewMonth || d.getFullYear() !== viewYear) {
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = titleInput.trim();
    if (!clean) return;

    if (quickAddMode === 'task') {
      onAddTask(clean, priorityInput, selectedDateKey, timeInput || undefined);
    } else if (quickAddMode === 'reminder') {
      onAddReminder(
        clean,
        remCatInput,
        buildDateTimeOnDate(selectedDateKey, timeInput || '09:00'),
        detailInput.trim() || undefined
      );
    } else if (quickAddMode === 'shopping') {
      onAddShopping(clean, shopCatInput, selectedDateKey, detailInput.trim() || undefined);
    } else {
      onAddNote(clean, detailInput.trim() || clean, selectedDateKey);
    }

    setTitleInput('');
    setDetailInput('');
    setQuickAddOpen(false);
  };

  const showReminders = agendaTab === 'all' || agendaTab === 'reminders';
  const showTodos = agendaTab === 'all' || agendaTab === 'todos';
  const showShopping = agendaTab === 'all' || agendaTab === 'shopping';
  const showNotes = agendaTab === 'all' || agendaTab === 'notes';

  const visibleCount =
    (showReminders ? dayReminders.length : 0) +
    (showTodos ? dayTodos.length : 0) +
    (showShopping ? dayShopping.length : 0) +
    (showNotes ? dayNotes.length : 0);

  return (
    <div className="space-y-4">
      {/* ========== INTERACTIVE CALENDAR CARD ========== */}
      <section
        aria-label="Calendar"
        className="glass-card rounded-[28px] p-4 sm:p-6"
      >
        {/* Calendar Header */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#0F1222] dark:text-white">
              {monthTitle}
            </h2>
            <button
              type="button"
              onClick={handleJumpToday}
              className="rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-[11px] font-semibold text-[#5B4DFB] transition hover:bg-indigo-100 dark:border-indigo-400/25 dark:bg-indigo-500/15 dark:text-indigo-200 dark:hover:bg-indigo-500/25"
            >
              Today
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Month / Week switch */}
            <div className="flex rounded-full bg-slate-900/[0.05] p-1 dark:bg-white/[0.06]">
              {(['month', 'week'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCalendarMode(m)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition ${
                    calendarMode === m
                      ? 'bg-white text-[#5B4DFB] shadow-sm dark:bg-[#5B4DFB] dark:text-white'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handlePrev}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/70 text-slate-600 transition hover:bg-white hover:text-[#5B4DFB] dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                aria-label="Previous"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200/80 bg-white/70 text-slate-600 transition hover:bg-white hover:text-[#5B4DFB] dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
                aria-label="Next"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Weekday headers */}
        <div className="mb-2 grid grid-cols-7 text-center">
          {WEEKDAYS.map((wd) => (
            <div
              key={wd}
              className="py-1 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500"
            >
              {wd}
            </div>
          ))}
        </div>

        {/* Day Grid */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {cells.map((cell) => {
            const isSelected = cell.dateKey === selectedDateKey;
            const info = cellCounts.get(cell.dateKey);
            const hasAny =
              info && info.reminders + info.todos + info.shopping + info.notes > 0;
            const totalItems = info
              ? info.reminders + info.todos + info.shopping + info.notes
              : 0;

            return (
              <button
                key={cell.dateKey}
                type="button"
                onClick={() => handlePickCell(cell.dateKey)}
                className={`group relative flex min-h-[54px] flex-col items-center justify-between rounded-2xl border p-1.5 transition-all duration-200 sm:min-h-[68px] sm:p-2.5 ${
                  isSelected
                    ? 'border-transparent bg-gradient-to-br from-[#5B4DFB] via-[#7C5CFA] to-[#EC4899] text-white shadow-[0_12px_26px_-8px_rgba(99,91,255,0.58)]'
                    : cell.isToday
                      ? 'border-indigo-300/90 bg-indigo-50/80 text-[#4338CA] hover:bg-indigo-100/70 dark:border-indigo-400/45 dark:bg-indigo-500/15 dark:text-indigo-200'
                      : cell.inCurrentMonth
                        ? 'border-slate-200/50 bg-white/60 text-slate-800 hover:-translate-y-0.5 hover:border-indigo-200 hover:bg-white dark:border-white/[0.04] dark:bg-white/[0.03] dark:text-slate-200 dark:hover:border-white/15 dark:hover:bg-white/[0.08]'
                        : 'border-transparent bg-transparent text-slate-300 hover:bg-white/40 dark:text-slate-600 dark:hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`text-xs font-bold tabular-nums sm:text-sm ${
                      isSelected ? 'text-white' : ''
                    }`}
                  >
                    {cell.day}
                  </span>
                  {info?.hasBirthday && (
                    <Cake
                      className={`h-3 w-3 shrink-0 ${
                        isSelected ? 'text-amber-200' : 'text-rose-500'
                      }`}
                    />
                  )}
                </div>

                {/* Color-coded dots + clean inline count pill (no overlap!) */}
                <div className="mt-auto flex w-full items-center justify-between gap-1 pt-1.5">
                  <div className="flex items-center gap-1">
                    {hasAny ? (
                      <>
                        {info!.reminders > 0 && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-amber-200' : 'bg-rose-500'
                            }`}
                            title={`${info!.reminders} reminder(s)`}
                          />
                        )}
                        {info!.todos > 0 && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-white' : 'bg-[#5B4DFB]'
                            }`}
                            title={`${info!.todos} task(s)`}
                          />
                        )}
                        {info!.shopping > 0 && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-emerald-200' : 'bg-emerald-500'
                            }`}
                            title={`${info!.shopping} shopping item(s)`}
                          />
                        )}
                        {info!.notes > 0 && (
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isSelected ? 'bg-sky-200' : 'bg-violet-500'
                            }`}
                            title={`${info!.notes} note(s)`}
                          />
                        )}
                      </>
                    ) : (
                      <span className="h-1.5 w-1.5 opacity-0" />
                    )}
                  </div>

                  {totalItems > 0 && (
                    <span
                      className={`hidden rounded-full px-1.5 py-[1px] text-[9px] font-bold leading-none sm:inline-flex ${
                        isSelected
                          ? 'bg-white/25 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300'
                      }`}
                    >
                      {totalItems}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-3 text-[11px] text-slate-500 dark:border-white/[0.06] dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3.5 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-rose-500" /> Reminders
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#5B4DFB]" /> Tasks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" /> Shopping
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-violet-500" /> Notes
            </span>
          </div>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            Select a date to view agenda
          </span>
        </div>
      </section>

      {/* ========== SELECTED DATE REMINDERS, TASKS, SHOPPING & NOTES ========== */}
      <section
        aria-label="Selected date schedule"
        className="glass-card rounded-[28px] p-4 sm:p-6"
      >
        {/* Agenda Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/60 pb-4 dark:border-white/[0.06]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#0F1222] dark:text-white">
                {heading.title}
              </h3>
              {heading.badge && (
                <span className="rounded-full bg-indigo-500/12 px-2.5 py-0.5 text-[11px] font-bold text-[#5B4DFB] dark:bg-indigo-400/20 dark:text-indigo-200">
                  {heading.badge}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {totalCount === 0
                ? 'Nothing scheduled yet — clear day ahead.'
                : `${dayReminders.length} ${dayReminders.length === 1 ? 'reminder' : 'reminders'} • ${dayTodos.length} ${dayTodos.length === 1 ? 'task' : 'tasks'} • ${dayShopping.length} shopping • ${dayNotes.length} ${dayNotes.length === 1 ? 'note' : 'notes'}`}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setQuickAddOpen((v) => !v)}
            className={
              quickAddOpen
                ? 'inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/15 dark:bg-white/10 dark:text-white'
                : 'aurora-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition active:scale-95'
            }
          >
            {quickAddOpen ? (
              <>
                <X className="h-3.5 w-3.5" /> Close
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" /> Add to Date
              </>
            )}
          </button>
        </div>

        {/* Inline Quick Add Drawer */}
        {quickAddOpen && (
          <form
            onSubmit={handleQuickAddSubmit}
            className="mt-4 space-y-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 backdrop-blur-sm dark:border-indigo-400/25 dark:bg-indigo-500/10"
          >
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'task', label: 'Task (To-Do)' },
                  { id: 'reminder', label: 'Reminder' },
                  { id: 'shopping', label: 'Shopping' },
                  { id: 'note', label: 'Note' },
                ] as Array<{ id: QuickAddMode; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setQuickAddMode(tab.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    quickAddMode === tab.id
                      ? 'bg-[#5B4DFB] text-white shadow-sm'
                      : 'bg-white/90 text-slate-600 hover:bg-white dark:bg-white/10 dark:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder={
                  quickAddMode === 'task'
                    ? 'Task title (e.g., Plan weekend trip)'
                    : quickAddMode === 'reminder'
                      ? "Reminder title (e.g., Mom's birthday call)"
                      : quickAddMode === 'shopping'
                        ? 'Item to buy (e.g., Fresh roses)'
                        : 'Note title'
                }
                className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs text-slate-800 outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#0D101E] dark:text-white sm:col-span-6"
              />

              {(quickAddMode === 'task' || quickAddMode === 'reminder') && (
                <input
                  type="time"
                  value={timeInput}
                  onChange={(e) => setTimeInput(e.target.value)}
                  className="rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs text-slate-800 outline-none dark:border-white/15 dark:bg-[#0D101E] dark:text-white sm:col-span-2"
                />
              )}

              {quickAddMode === 'task' && (
                <select
                  value={priorityInput}
                  onChange={(e) => setPriorityInput(e.target.value as TodoPriority)}
                  className="rounded-xl border border-slate-200/90 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-white/15 dark:bg-[#0D101E] dark:text-white sm:col-span-2"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              )}

              {quickAddMode === 'reminder' && (
                <select
                  value={remCatInput}
                  onChange={(e) => setRemCatInput(e.target.value as ReminderCategory)}
                  className="rounded-xl border border-slate-200/90 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-white/15 dark:bg-[#0D101E] dark:text-white sm:col-span-2"
                >
                  <option value="general">General</option>
                  <option value="birthday">Birthday</option>
                  <option value="anniversary">Anniversary</option>
                  <option value="bill">Bill</option>
                  <option value="appointment">Appointment</option>
                  <option value="meeting">Meeting</option>
                  <option value="call">Call</option>
                </select>
              )}

              {quickAddMode === 'shopping' && (
                <>
                  <input
                    value={detailInput}
                    onChange={(e) => setDetailInput(e.target.value)}
                    placeholder="Qty (e.g., 1 kg)"
                    className="rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs text-slate-800 outline-none dark:border-white/15 dark:bg-[#0D101E] dark:text-white sm:col-span-2"
                  />
                  <select
                    value={shopCatInput}
                    onChange={(e) => setShopCatInput(e.target.value as ShoppingCategory)}
                    className="rounded-xl border border-slate-200/90 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-white/15 dark:bg-[#0D101E] dark:text-white sm:col-span-2"
                  >
                    <option value="Groceries">Groceries</option>
                    <option value="Gifts & Flowers">Gifts & Flowers</option>
                    <option value="Pharmacy">Pharmacy</option>
                    <option value="Home & Care">Home & Care</option>
                    <option value="Electronics">Electronics</option>
                    <option value="Other">Other</option>
                  </select>
                </>
              )}

              {quickAddMode === 'note' && (
                <input
                  value={detailInput}
                  onChange={(e) => setDetailInput(e.target.value)}
                  placeholder="Write your note…"
                  className="rounded-xl border border-slate-200/90 bg-white px-3 py-2 text-xs text-slate-800 outline-none dark:border-white/15 dark:bg-[#0D101E] dark:text-white sm:col-span-4"
                />
              )}

              <button
                type="submit"
                className="aurora-btn rounded-xl px-4 py-2 text-xs font-semibold text-white transition sm:col-span-2"
              >
                Save
              </button>
            </div>
          </form>
        )}

        {/* Category Filter Tabs */}
        <div className="no-scrollbar mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: 'All', count: totalCount },
              { id: 'reminders', label: 'Reminders', count: dayReminders.length },
              { id: 'todos', label: 'Tasks', count: dayTodos.length },
              { id: 'shopping', label: 'Shopping', count: dayShopping.length },
              { id: 'notes', label: 'Notes', count: dayNotes.length },
            ] as Array<{ id: AgendaTab; label: string; count: number }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setAgendaTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                agendaTab === t.id
                  ? 'bg-[#0F1222] text-white shadow-sm dark:bg-white dark:text-[#0F1222]'
                  : 'bg-slate-900/[0.045] text-slate-600 hover:bg-slate-900/[0.09] dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]'
              }`}
            >
              {t.label}
              <span
                className={`rounded-full px-1.5 text-[10px] font-bold ${
                  agendaTab === t.id
                    ? 'bg-white/20 text-white dark:bg-slate-900/15 dark:text-[#0F1222]'
                    : 'bg-white text-slate-500 dark:bg-white/10 dark:text-slate-300'
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {/* Items List */}
        {visibleCount === 0 ? (
          <div className="mt-5 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300/80 bg-white/40 px-6 py-10 text-center dark:border-white/12 dark:bg-white/[0.02]">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-500/10 text-[#5B4DFB] dark:bg-indigo-400/15 dark:text-indigo-300">
              <CalendarIcon className="h-6 w-6" />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-100">
              No items for {heading.title}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
              Click <strong>Add to Date</strong> or speak into the Voice Studio to schedule reminders and tasks hands-free.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuickAddMode('task');
                setQuickAddOpen(true);
              }}
              className="aurora-btn mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Create task for this date
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            {/* REMINDERS */}
            {showReminders && dayReminders.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                    <CalendarClock className="h-3.5 w-3.5" /> Reminders
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('reminders')}
                    className="text-[11px] font-semibold text-slate-400 hover:text-[#5B4DFB]"
                  >
                    Manage all →
                  </button>
                </div>
                {dayReminders.map((rem) => (
                  <div
                    key={rem.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetailTarget({ kind: 'reminder', id: rem.id })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setDetailTarget({ kind: 'reminder', id: rem.id });
                      }
                    }}
                    className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition hover:-translate-y-0.5 hover:shadow-md ${
                      rem.category === 'birthday' || rem.category === 'anniversary'
                        ? 'border-rose-200/80 bg-gradient-to-r from-rose-50/90 via-pink-50/70 to-amber-50/60 dark:border-rose-500/30 dark:from-rose-500/15 dark:via-pink-500/10 dark:to-amber-500/10'
                        : 'border-slate-200/70 bg-white/75 dark:border-white/10 dark:bg-white/[0.04]'
                    } ${rem.completed ? 'opacity-55' : ''}`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-white/10">
                        <ReminderIcon category={rem.category} />
                      </div>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-semibold ${
                            rem.completed
                              ? 'line-through text-slate-400'
                              : 'text-[#0F1222] dark:text-white'
                          }`}
                        >
                          {rem.title}
                        </p>
                        <p className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {new Date(rem.dateTime).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          <span className="capitalize">{rem.category}</span>
                          {rem.recurring === 'yearly' && (
                            <span className="rounded-full bg-white/90 px-2 text-[10px] font-semibold dark:bg-white/10">
                              Yearly
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!rem.completed && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onTriggerReminder(rem);
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm shadow-rose-500/25 transition hover:brightness-105"
                        >
                          <BellRing className="h-3 w-3" />
                          Speak Alert
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleReminder(rem.id);
                        }}
                        className="rounded-full border border-slate-200/80 bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                      >
                        {rem.completed ? 'Undo' : 'Done'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteReminder(rem.id);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-white/10"
                        aria-label="Delete reminder"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* TASKS (TO-DOS) */}
            {showTodos && dayTodos.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5B4DFB] dark:text-indigo-400">
                    <CheckSquare className="h-3.5 w-3.5" /> Tasks
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('todos')}
                    className="text-[11px] font-semibold text-slate-400 hover:text-[#5B4DFB]"
                  >
                    Manage all →
                  </button>
                </div>
                {dayTodos.map((todo) => (
                  <div
                    key={todo.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetailTarget({ kind: 'todo', id: todo.id })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setDetailTarget({ kind: 'todo', id: todo.id });
                      }
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-slate-200/70 bg-white/75 p-3.5 transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-white/[0.04] ${
                      todo.completed ? 'opacity-55' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleTodo(todo.id);
                        }}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          todo.completed
                            ? 'border-[#5B4DFB] bg-[#5B4DFB] text-white'
                            : 'border-slate-300 bg-white hover:border-[#5B4DFB] dark:border-white/25 dark:bg-transparent'
                        }`}
                        aria-label="Toggle task"
                      >
                        {todo.completed && <Check className="h-3.5 w-3.5" />}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            todo.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {todo.title}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          {todo.dueTime && <span>{todo.dueTime}</span>}
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold uppercase ${
                              todo.priority === 'high'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                : todo.priority === 'medium'
                                  ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                                  : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                            }`}
                          >
                            {todo.priority}
                          </span>
                          {todo.person && (
                            <span className="font-medium text-indigo-600 dark:text-indigo-300">
                              @{todo.person}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTodo(todo.id);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600 dark:hover:bg-white/10"
                      aria-label="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* SHOPPING */}
            {showShopping && dayShopping.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    <ShoppingBag className="h-3.5 w-3.5" /> Shopping
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('shopping')}
                    className="text-[11px] font-medium text-slate-400 hover:text-emerald-600"
                  >
                    Manage all →
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {dayShopping.map((item) => (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setDetailTarget({ kind: 'shopping', id: item.id })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setDetailTarget({ kind: 'shopping', id: item.id });
                        }
                      }}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-white/75 p-3 transition hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-white/[0.04] ${
                        item.bought ? 'opacity-55' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleShopping(item.id);
                          }}
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            item.bought
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white hover:border-emerald-500 dark:border-white/25 dark:bg-transparent'
                          }`}
                        >
                          {item.bought && <Check className="h-3 w-3" />}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-xs font-semibold ${
                              item.bought
                                ? 'line-through text-slate-400'
                                : 'text-slate-800 dark:text-white'
                            }`}
                          >
                            {item.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {item.quantity ? `${item.quantity} • ` : ''}
                            {item.category}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteShopping(item.id);
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                        aria-label="Delete item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* NOTES */}
            {showNotes && dayNotes.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                    <StickyNote className="h-3.5 w-3.5" /> Notes
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('notes')}
                    className="text-[11px] font-medium text-slate-400 hover:text-purple-600"
                  >
                    Vault →
                  </button>
                </div>
                {dayNotes.map((note) => (
                  <div
                    key={note.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setDetailTarget({ kind: 'note', id: note.id })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setDetailTarget({ kind: 'note', id: note.id });
                      }
                    }}
                    className="cursor-pointer rounded-2xl border border-violet-200/75 bg-gradient-to-br from-violet-50/80 to-indigo-50/50 p-3.5 transition hover:-translate-y-0.5 hover:shadow-md dark:border-violet-400/25 dark:from-violet-500/12 dark:to-indigo-500/8"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {note.title}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteNote(note.id);
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                        aria-label="Delete note"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {note.content}
                    </p>
                    {note.preferences.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {note.preferences.map((p) => (
                          <span
                            key={p}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-purple-700 dark:bg-white/10 dark:text-purple-200"
                          >
                            <Sparkles className="h-2.5 w-2.5" /> {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ========== ITEM / REMINDER DETAILS MODAL ========== */}
      {(activeDetailReminder ||
        activeDetailTodo ||
        activeDetailShopping ||
        activeDetailNote) && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#070911]/60 p-0 backdrop-blur-md sm:items-center sm:p-4"
          onClick={() => setDetailTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Item details"
            className="glass-card relative flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/60 bg-white/40 px-6 py-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white shadow-sm dark:bg-white/10">
                  {activeDetailReminder && (
                    <ReminderIcon category={activeDetailReminder.category} />
                  )}
                  {activeDetailTodo && (
                    <CheckSquare className="h-5 w-5 text-[#5B4DFB]" />
                  )}
                  {activeDetailShopping && (
                    <ShoppingBag className="h-5 w-5 text-emerald-500" />
                  )}
                  {activeDetailNote && (
                    <StickyNote className="h-5 w-5 text-violet-500" />
                  )}
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {activeDetailReminder
                      ? `Reminder • ${activeDetailReminder.category}`
                      : activeDetailTodo
                        ? `Task • ${activeDetailTodo.priority} priority`
                        : activeDetailShopping
                          ? `Shopping • ${activeDetailShopping.category}`
                          : 'Personal Note'}
                  </span>
                  <h3 className="truncate font-[var(--font-display)] text-lg font-bold text-[#0F1222] dark:text-white">
                    {activeDetailReminder?.title ||
                      activeDetailTodo?.title ||
                      activeDetailShopping?.name ||
                      activeDetailNote?.title}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
                className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200/70 dark:hover:bg-white/10"
                aria-label="Close details"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm">
              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-2.5">
                {activeDetailReminder && (
                  <>
                    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Date
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#0F1222] dark:text-white">
                        {new Date(activeDetailReminder.dateTime).toLocaleDateString(undefined, {
                          weekday: 'short',
                          month: 'long',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Time &amp; Repeat
                      </p>
                      <p className="mt-0.5 text-xs font-semibold tabular-nums text-[#0F1222] dark:text-white">
                        {new Date(activeDetailReminder.dateTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {activeDetailReminder.recurring && activeDetailReminder.recurring !== 'none'
                          ? ` • ${activeDetailReminder.recurring}`
                          : ''}
                      </p>
                    </div>
                    {activeDetailReminder.person && (
                      <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Person
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-[#5B4DFB] dark:text-indigo-300">
                          {activeDetailReminder.person}
                        </p>
                      </div>
                    )}
                    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Status
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#0F1222] dark:text-white">
                        {activeDetailReminder.completed ? 'Completed' : 'Upcoming / Active'}
                      </p>
                    </div>
                  </>
                )}

                {activeDetailTodo && (
                  <>
                    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Due Date
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#0F1222] dark:text-white">
                        {activeDetailTodo.dueDate || selectedDateKey}
                        {activeDetailTodo.dueTime ? ` • ${activeDetailTodo.dueTime}` : ''}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Status
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#0F1222] dark:text-white">
                        {activeDetailTodo.completed ? 'Done' : 'Open'}
                        {activeDetailTodo.estimatedMinutes
                          ? ` • ~${activeDetailTodo.estimatedMinutes} min`
                          : ''}
                      </p>
                    </div>
                  </>
                )}

                {activeDetailShopping && (
                  <>
                    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Quantity
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#0F1222] dark:text-white">
                        {activeDetailShopping.quantity || '1'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Status
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-[#0F1222] dark:text-white">
                        {activeDetailShopping.bought ? 'Bought' : 'Need to buy'}
                        {activeDetailShopping.estimatedPrice
                          ? ` • ${activeDetailShopping.estimatedPrice}`
                          : ''}
                      </p>
                    </div>
                    {activeDetailShopping.forPerson && (
                      <div className="col-span-2 rounded-2xl border border-slate-200/70 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          For
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                          {activeDetailShopping.forPerson}
                        </p>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Full Note Content */}
              {activeDetailNote && (
                <div className="space-y-2.5 rounded-2xl border border-violet-200/75 bg-violet-50/50 p-4 dark:border-violet-400/25 dark:bg-violet-500/10">
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    {activeDetailNote.content}
                  </p>
                  {activeDetailNote.preferences.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeDetailNote.preferences.map((p) => (
                        <span
                          key={p}
                          className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-purple-700 dark:bg-white/10 dark:text-purple-200"
                        >
                          ♥ {p}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Linked Personal Notes for Reminders */}
              {activeDetailReminder && detailRelatedNotes.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-violet-200/70 bg-violet-50/45 p-3.5 dark:border-violet-400/25 dark:bg-violet-500/10">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-violet-600 dark:text-violet-300">
                    Linked Personal Notes
                  </p>
                  {detailRelatedNotes.map((n) => (
                    <div key={n.id} className="text-xs text-slate-700 dark:text-slate-200">
                      <p className="font-semibold">{n.title}</p>
                      <p className="mt-0.5 text-slate-600 dark:text-slate-300">{n.content}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Original Voice / Text Input */}
              {(activeDetailReminder?.sourceDump ||
                activeDetailTodo?.sourceDump ||
                activeDetailShopping?.sourceDump ||
                activeDetailNote?.sourceDump) && (
                <div className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Original Voice / Text
                  </p>
                  <p className="mt-1 text-xs italic text-slate-600 dark:text-slate-300">
                    “
                    {activeDetailReminder?.sourceDump ||
                      activeDetailTodo?.sourceDump ||
                      activeDetailShopping?.sourceDump ||
                      activeDetailNote?.sourceDump}
                    ”
                  </p>
                </div>
              )}

              {/* Smart Suggestions */}
              {(() => {
                const sugs =
                  activeDetailReminder?.suggestions ||
                  activeDetailTodo?.suggestions ||
                  activeDetailShopping?.suggestions ||
                  activeDetailNote?.suggestions ||
                  [];
                if (!sugs.length) return null;
                return (
                  <div className="space-y-2">
                    <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#5B4DFB] dark:text-indigo-300">
                      <Sparkles className="h-3 w-3" /> Smart Suggestions
                    </p>
                    {sugs.map((sug) => (
                      <div
                        key={sug.id}
                        className="rounded-2xl border border-indigo-100/80 bg-indigo-50/45 p-3 text-xs dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <p className="font-semibold text-[#0F1222] dark:text-white">{sug.label}</p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {sug.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 bg-white/60 px-6 py-3.5 dark:border-white/[0.08] dark:bg-white/[0.03]">
              <button
                type="button"
                onClick={() => {
                  if (activeDetailReminder) onDeleteReminder(activeDetailReminder.id);
                  else if (activeDetailTodo) onDeleteTodo(activeDetailTodo.id);
                  else if (activeDetailShopping) onDeleteShopping(activeDetailShopping.id);
                  else if (activeDetailNote) onDeleteNote(activeDetailNote.id);
                  setDetailTarget(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>

              <div className="flex items-center gap-2">
                {activeDetailReminder && !activeDetailReminder.completed && (
                  <button
                    type="button"
                    onClick={() => {
                      const rem = activeDetailReminder;
                      setDetailTarget(null);
                      onTriggerReminder(rem);
                    }}
                    className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:brightness-105"
                  >
                    <BellRing className="h-3.5 w-3.5" /> Speak Alert
                  </button>
                )}
                {(activeDetailReminder || activeDetailTodo || activeDetailShopping) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeDetailReminder) onToggleReminder(activeDetailReminder.id);
                      else if (activeDetailTodo) onToggleTodo(activeDetailTodo.id);
                      else if (activeDetailShopping) onToggleShopping(activeDetailShopping.id);
                    }}
                    className="aurora-btn rounded-full px-4 py-2 text-xs font-semibold text-white"
                  >
                    {activeDetailReminder
                      ? activeDetailReminder.completed
                        ? 'Mark Active'
                        : 'Mark Done'
                      : activeDetailTodo
                        ? activeDetailTodo.completed
                          ? 'Mark Open'
                          : 'Mark Done'
                        : activeDetailShopping?.bought
                          ? 'Mark Unbought'
                          : 'Mark Bought'}
                  </button>
                )}
                {activeDetailNote && (
                  <button
                    type="button"
                    onClick={() => setDetailTarget(null)}
                    className="aurora-btn rounded-full px-4 py-2 text-xs font-semibold text-white"
                  >
                    Close
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
