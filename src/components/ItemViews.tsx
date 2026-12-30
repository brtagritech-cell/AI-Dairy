import { useMemo, useState } from 'react';
import {
  BellRing,
  Cake,
  CalendarClock,
  Check,
  CheckSquare,
  Copy,
  Flower2,
  Gift,
  Heart,
  Link2,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  StickyNote,
  Trash2,
  Activity,
  Phone,
  Receipt,
  Stethoscope,
  Users,
  Clock,
} from 'lucide-react';
import type {
  AgentActivity,
  NoteItem,
  ReminderCategory,
  ReminderItem,
  ShoppingCategory,
  ShoppingItem,
  SmartSuggestion,
  TodoItem,
  TodoPriority,
} from '../types';

function formatRelativeTime(iso: string): string {
  const diffMs = new Date(iso).getTime() - Date.now();
  const absMin = Math.round(Math.abs(diffMs) / 60_000);
  if (absMin < 1) return diffMs >= 0 ? 'Due now' : 'Just passed';
  if (absMin < 60) return diffMs >= 0 ? `In ${absMin}m` : `${absMin}m ago`;
  const hrs = Math.round(absMin / 60);
  if (hrs < 24) return diffMs >= 0 ? `In ${hrs}h` : `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return diffMs >= 0 ? `In ${days}d` : `${days}d ago`;
}

function SuggestionChips({
  suggestions,
  onApply,
}: {
  suggestions: SmartSuggestion[];
  onApply: (sug: SmartSuggestion) => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  if (!suggestions.length) return null;

  return (
    <div className="mt-3 space-y-2 border-t border-slate-200/60 pt-3 dark:border-white/[0.07]">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <Sparkles className="h-3 w-3 text-[#5B4DFB] dark:text-indigo-400" />
        Smart suggestions
      </div>
      <div className="space-y-1.5">
        {suggestions.map((sug) => {
          const isFlower = sug.kind === 'flower';
          const isGift = sug.kind === 'gift';
          const isMemory = sug.kind === 'memory';
          const isWish = sug.kind === 'wish' || sug.kind === 'follow_up';

          return (
            <div
              key={sug.id}
              className="flex flex-col gap-2 rounded-2xl border border-indigo-100/80 bg-indigo-50/45 px-3.5 py-2.5 text-xs dark:border-white/[0.06] dark:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-2">
                <span className="mt-0.5 shrink-0 text-[#5B4DFB]">
                  {isFlower ? (
                    <Flower2 className="h-3.5 w-3.5 text-pink-500" />
                  ) : isGift ? (
                    <Gift className="h-3.5 w-3.5 text-amber-500" />
                  ) : isMemory ? (
                    <Link2 className="h-3.5 w-3.5 text-violet-500" />
                  ) : isWish ? (
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#5B4DFB]" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F1222] dark:text-white">{sug.label}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                    {sug.detail}
                  </p>
                </div>
              </div>

              {sug.actionPayload && (
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {sug.actionPayload.type === 'whatsapp' && sug.actionPayload.message && (
                    <>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(sug.actionPayload.message)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-emerald-700"
                      >
                        <Send className="h-2.5 w-2.5" />
                        Wish
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(sug.actionPayload!.message!).catch(() => {});
                          setCopiedId(sug.id);
                          setTimeout(() => setCopiedId(null), 1800);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                      >
                        {copiedId === sug.id ? (
                          <Check className="h-2.5 w-2.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-2.5 w-2.5" />
                        )}
                        {copiedId === sug.id ? 'Copied' : 'Copy'}
                      </button>
                    </>
                  )}
                  {sug.actionPayload.type === 'copy_text' && sug.actionPayload.message && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(sug.actionPayload!.message!).catch(() => {});
                        setCopiedId(sug.id);
                        setTimeout(() => setCopiedId(null), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                    >
                      {copiedId === sug.id ? (
                        <Check className="h-2.5 w-2.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-2.5 w-2.5" />
                      )}
                      {copiedId === sug.id ? 'Copied' : 'Copy draft'}
                    </button>
                  )}
                  {(sug.actionPayload.type === 'add_shopping' ||
                    sug.actionPayload.type === 'add_todo' ||
                    sug.actionPayload.type === 'add_reminder') && (
                    <button
                      type="button"
                      disabled={sug.applied}
                      onClick={() => onApply(sug)}
                      className="aurora-btn inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold text-white transition disabled:opacity-65"
                    >
                      {sug.applied ? (
                        <>
                          <Check className="h-2.5 w-2.5" />
                          Added
                        </>
                      ) : (
                        <>
                          <Plus className="h-2.5 w-2.5" />
                          {sug.actionPayload.type === 'add_shopping'
                            ? 'Add to list'
                            : sug.actionPayload.type === 'add_todo'
                              ? 'Add task'
                              : 'Set reminder'}
                        </>
                      )}
                    </button>
                  )}
                  {sug.actionPayload.type === 'snooze' && (
                    <button
                      type="button"
                      onClick={() => onApply(sug)}
                      className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
                    >
                      <Clock className="h-2.5 w-2.5" />
                      Snooze
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== TODOS VIEW ==================== */
export function TodosView({
  todos,
  onToggle,
  onDelete,
  onAdd,
  onApplySuggestion,
}: {
  todos: TodoItem[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onAdd: (title: string, priority: TodoPriority) => void;
  onApplySuggestion: (todoId: string, sug: SmartSuggestion) => void;
}) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('medium');
  const [filter, setFilter] = useState<'open' | 'done' | 'all'>('all');

  const visible = useMemo(() => {
    const list = todos.filter((t) =>
      filter === 'all' ? true : filter === 'open' ? !t.completed : t.completed
    );
    return [...list].sort((a, b) => Number(a.completed) - Number(b.completed));
  }, [todos, filter]);

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#0F1222] dark:text-white">
            To-Dos & Follow-ups
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Prioritized tasks with drafted follow-ups and smart checklists.
          </p>
        </div>
        <div className="glass-pill flex gap-1 rounded-full p-1">
          {(['all', 'open', 'done'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                filter === f
                  ? 'bg-[#5B4DFB] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Quick add */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onAdd(title.trim(), priority);
          setTitle('');
        }}
        className="glass-card flex flex-wrap gap-2 rounded-2xl p-2.5"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task or follow-up…"
          className="min-w-[180px] flex-1 bg-transparent px-3 py-1.5 text-sm outline-none dark:text-white"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as TodoPriority)}
          className="rounded-xl border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-semibold dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
        >
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <button
          type="submit"
          className="aurora-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      {/* Cards */}
      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="glass-card rounded-[24px] border-dashed p-10 text-center text-sm text-slate-400">
            No tasks here yet — tap the Voice Dump button to capture some!
          </div>
        ) : (
          visible.map((todo) => (
            <div
              key={todo.id}
              className={`glass-card rounded-2xl p-4 transition hover:-translate-y-0.5 ${
                todo.completed ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => onToggle(todo.id)}
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                    todo.completed
                      ? 'border-[#4F5D95] bg-[#4F5D95] text-white'
                      : 'border-stone-300 hover:border-[#4F5D95] dark:border-stone-600'
                  }`}
                >
                  {todo.completed && <Check className="h-3.5 w-3.5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3
                      className={`text-sm font-semibold ${
                        todo.completed
                          ? 'line-through text-stone-400'
                          : 'text-stone-900 dark:text-stone-100'
                      }`}
                    >
                      {todo.title}
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          todo.priority === 'high'
                            ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : todo.priority === 'medium'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
                        }`}
                      >
                        {todo.priority}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDelete(todo.id)}
                        className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-rose-600 dark:hover:bg-stone-800"
                        aria-label="Delete task"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
                    {todo.dueTime && <span>Due {todo.dueTime}</span>}
                    {todo.estimatedMinutes && <span>~{todo.estimatedMinutes} min</span>}
                    {todo.person && <span className="text-[#4F5D95] font-medium">@{todo.person}</span>}
                  </div>
                  {!todo.completed && (
                    <SuggestionChips
                      suggestions={todo.suggestions}
                      onApply={(sug) => onApplySuggestion(todo.id, sug)}
                    />
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ==================== REMINDERS VIEW ==================== */
function getReminderIcon(category: ReminderCategory) {
  switch (category) {
    case 'birthday':
      return <Cake className="h-4 w-4 text-rose-500" />;
    case 'anniversary':
      return <Heart className="h-4 w-4 text-rose-500" />;
    case 'bill':
      return <Receipt className="h-4 w-4 text-amber-600" />;
    case 'appointment':
      return <Stethoscope className="h-4 w-4 text-sky-600" />;
    case 'call':
      return <Phone className="h-4 w-4 text-emerald-600" />;
    case 'meeting':
      return <Users className="h-4 w-4 text-indigo-600" />;
    default:
      return <CalendarClock className="h-4 w-4 text-[#C68B2C]" />;
  }
}

export function RemindersView({
  reminders,
  onToggle,
  onDelete,
  onTriggerAlert,
  onAddReminder,
  onApplySuggestion,
}: {
  reminders: ReminderItem[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onTriggerAlert: (rem: ReminderItem) => void;
  onAddReminder: (title: string, category: ReminderCategory, dateTime: string, person?: string) => void;
  onApplySuggestion: (reminderId: string, sug: SmartSuggestion) => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ReminderCategory>('birthday');
  const [person, setPerson] = useState('');
  const [when, setWhen] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    return d.toISOString().slice(0, 16);
  });

  const sorted = useMemo(
    () =>
      [...reminders].sort(
        (a, b) =>
          Number(a.completed) - Number(b.completed) ||
          new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime()
      ),
    [reminders]
  );

  return (
    <div className="animate-fade-up space-y-5">
      <div>
        <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#0F1222] dark:text-white">
          Calendar Reminders
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Tap <strong>Speak Alert</strong> on any reminder to hear the proactive agent suggest wishes, gifts & flowers.
        </p>
      </div>

      {/* Add reminder form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          onAddReminder(
            title.trim(),
            category,
            new Date(when).toISOString(),
            person.trim() || undefined
          );
          setTitle('');
          setPerson('');
        }}
        className="glass-card grid grid-cols-1 gap-2 rounded-2xl p-3 sm:grid-cols-12"
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Reminder title (e.g., Arjun's Birthday)"
          className="rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-xs outline-none focus:border-[#5B4DFB] dark:border-white/10 dark:bg-[#0D101E] dark:text-white sm:col-span-4"
        />
        <input
          value={person}
          onChange={(e) => setPerson(e.target.value)}
          placeholder="Person (optional)"
          className="rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-xs outline-none focus:border-[#5B4DFB] dark:border-white/10 dark:bg-[#0D101E] dark:text-white sm:col-span-2"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ReminderCategory)}
          className="rounded-xl border border-slate-200/80 bg-white/85 px-2.5 py-2 text-xs dark:border-white/10 dark:bg-[#0D101E] dark:text-slate-200 sm:col-span-2"
        >
          <option value="birthday">Birthday</option>
          <option value="anniversary">Anniversary</option>
          <option value="bill">Bill</option>
          <option value="appointment">Appointment</option>
          <option value="call">Call</option>
          <option value="meeting">Meeting</option>
          <option value="general">General</option>
        </select>
        <input
          type="datetime-local"
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          className="rounded-xl border border-slate-200/80 bg-white/85 px-2.5 py-2 text-xs dark:border-white/10 dark:bg-[#0D101E] dark:text-slate-200 sm:col-span-2"
        />
        <button
          type="submit"
          className="aurora-btn inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold text-white sm:col-span-2"
        >
          <Plus className="h-3.5 w-3.5" />
          Save
        </button>
      </form>

      <div className="space-y-3">
        {sorted.map((rem) => {
          const isCelebration = rem.category === 'birthday' || rem.category === 'anniversary';
          return (
            <div
              key={rem.id}
              className={`rounded-2xl border p-4 shadow-sm backdrop-blur-xl transition hover:-translate-y-0.5 ${
                isCelebration && !rem.completed
                  ? 'border-rose-200/80 bg-gradient-to-br from-white/95 via-rose-50/75 to-amber-50/60 dark:border-rose-500/35 dark:from-[#171226]/90 dark:to-[#24141d]/90'
                  : 'glass-card'
              } ${rem.completed ? 'opacity-55' : ''}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 dark:bg-stone-800">
                    {getReminderIcon(rem.category)}
                  </div>
                  <div>
                    <h3
                      className={`text-sm font-semibold ${
                        rem.completed
                          ? 'line-through text-stone-400'
                          : 'text-stone-900 dark:text-stone-100'
                      }`}
                    >
                      {rem.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-medium text-[#C68B2C]">
                        {formatRelativeTime(rem.dateTime)}
                      </span>
                      <span>•</span>
                      <span>
                        {new Date(rem.dateTime).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {rem.recurring && rem.recurring !== 'none' && (
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] capitalize dark:bg-stone-800">
                          {rem.recurring}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!rem.completed && (
                    <button
                      type="button"
                      onClick={() => onTriggerAlert(rem)}
                      className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-rose-500 to-orange-500 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm shadow-rose-500/25 transition hover:brightness-105"
                    >
                      <BellRing className="h-3 w-3" />
                      Speak Alert
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggle(rem.id)}
                    className={`rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition ${
                      rem.completed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300'
                    }`}
                  >
                    {rem.completed ? 'Done' : 'Check off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(rem.id)}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-rose-600 dark:hover:bg-stone-800"
                    aria-label="Delete reminder"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {!rem.completed && (
                <SuggestionChips
                  suggestions={rem.suggestions}
                  onApply={(sug) => onApplySuggestion(rem.id, sug)}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== SHOPPING VIEW ==================== */
export function ShoppingView({
  items,
  onToggle,
  onDelete,
  onAdd,
  onApplySuggestion,
}: {
  items: ShoppingItem[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onAdd: (name: string, category: ShoppingCategory, quantity?: string) => void;
  onApplySuggestion: (itemId: string, sug: SmartSuggestion) => void;
}) {
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [category, setCategory] = useState<ShoppingCategory>('Groceries');

  const grouped = useMemo(() => {
    const map = new Map<string, ShoppingItem[]>();
    for (const item of items) {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    }
    return Array.from(map.entries());
  }, [items]);

  return (
    <div className="animate-fade-up space-y-5">
      <div>
        <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#0F1222] dark:text-white">
          Smart Shopping List
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Auto-grouped items with complementary pairings and linked birthday gifts & flowers.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          onAdd(name.trim(), category, quantity.trim() || undefined);
          setName('');
          setQuantity('');
        }}
        className="glass-card flex flex-wrap gap-2 rounded-2xl p-2.5"
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add item (e.g., White lilies, Bread)…"
          className="min-w-[160px] flex-1 bg-transparent px-3 py-1.5 text-sm outline-none dark:text-white"
        />
        <input
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          placeholder="Qty"
          className="w-24 rounded-xl border border-slate-200/80 bg-white/85 px-2.5 py-1.5 text-xs outline-none dark:border-white/10 dark:bg-[#0D101E] dark:text-white"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as ShoppingCategory)}
          className="rounded-xl border border-slate-200/80 bg-white/85 px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-[#0D101E] dark:text-slate-200"
        >
          <option value="Groceries">Groceries</option>
          <option value="Gifts & Flowers">Gifts & Flowers</option>
          <option value="Pharmacy">Pharmacy</option>
          <option value="Home & Care">Home & Care</option>
          <option value="Electronics">Electronics</option>
          <option value="Other">Other</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-1.5 text-xs font-semibold text-white shadow-sm shadow-emerald-500/25 hover:brightness-105"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </form>

      <div className="space-y-5">
        {grouped.map(([cat, list]) => (
          <div key={cat} className="space-y-2.5">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <ShoppingBag className="h-3.5 w-3.5" />
              {cat} ({list.filter((i) => !i.bought).length} left)
            </h2>
            {list.map((item) => (
              <div
                key={item.id}
                className={`glass-card rounded-2xl p-4 transition hover:-translate-y-0.5 ${
                  item.bought ? 'opacity-55' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onToggle(item.id)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      item.bought
                        ? 'border-[#2F7D5C] bg-[#2F7D5C] text-white'
                        : 'border-stone-300 hover:border-[#2F7D5C] dark:border-stone-600'
                    }`}
                  >
                    {item.bought && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            item.bought
                              ? 'line-through text-stone-400'
                              : 'text-stone-900 dark:text-stone-100'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.quantity && (
                          <span className="rounded-full bg-[#2F7D5C]/10 px-2 py-0.5 text-[11px] font-medium text-[#2F7D5C]">
                            {item.quantity}
                          </span>
                        )}
                        {item.forPerson && (
                          <span className="rounded-full bg-rose-500/12 px-2 py-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                            For {item.forPerson}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {item.estimatedPrice && (
                          <span className="text-xs font-medium text-stone-500">
                            {item.estimatedPrice}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onDelete(item.id)}
                          className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-rose-600 dark:hover:bg-stone-800"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {!item.bought && (
                      <SuggestionChips
                        suggestions={item.suggestions}
                        onApply={(sug) => onApplySuggestion(item.id, sug)}
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== NOTES VIEW ==================== */
export function NotesView({
  notes,
  onDelete,
  onAdd,
  onApplySuggestion,
  onAskAgent,
}: {
  notes: NoteItem[];
  onDelete: (id: string) => void;
  onAdd: (title: string, content: string) => void;
  onApplySuggestion: (noteId: string, sug: SmartSuggestion) => void;
  onAskAgent: (prompt: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const tags = useMemo(() => {
    const s = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => s.add(t)));
    return ['all', ...Array.from(s)];
  }, [notes]);

  const filtered = useMemo(() => {
    return notes.filter((n) => {
      const tagOk = activeTag === 'all' || n.tags.includes(activeTag);
      const q = query.trim().toLowerCase();
      const searchOk =
        !q ||
        `${n.title} ${n.content} ${n.tags.join(' ')} ${n.people.join(' ')} ${n.preferences.join(' ')}`
          .toLowerCase()
          .includes(q);
      return tagOk && searchOk;
    });
  }, [notes, query, activeTag]);

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#0F1222] dark:text-white">
            Personal Notes Vault
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Searchable memories automatically connected to your birthday & event reminders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="aurora-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-3.5 w-3.5" />
          New note
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newContent.trim()) return;
            onAdd(newTitle.trim() || 'Personal note', newContent.trim());
            setNewTitle('');
            setNewContent('');
            setShowAdd(false);
          }}
          className="glass-card space-y-2.5 rounded-2xl p-4"
        >
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Note title (e.g., Arjun's favorites)"
            className="w-full rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-sm outline-none focus:border-[#5B4DFB] dark:border-white/10 dark:bg-[#0D101E] dark:text-white"
          />
          <textarea
            rows={3}
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="e.g., Arjun loves cold brew coffee, leather notebooks, and sunflowers."
            className="w-full resize-none rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-sm outline-none focus:border-[#5B4DFB] dark:border-white/10 dark:bg-[#0D101E] dark:text-white"
          />
          <button
            type="submit"
            className="aurora-btn rounded-xl px-4 py-2 text-xs font-semibold text-white"
          >
            Save & Index Memory
          </button>
        </form>
      )}

      {/* Search + tag chips */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, gifts, flowers, tags, memories…"
            className="glass-card w-full rounded-2xl py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[#5B4DFB] dark:text-white"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTag(t)}
              className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                activeTag === t
                  ? 'bg-[#5B4DFB] text-white shadow-sm'
                  : 'glass-pill text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {t === 'all' ? 'All notes' : `#${t}`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((note) => (
          <div
            key={note.id}
            className="glass-card flex flex-col rounded-2xl p-4 transition hover:-translate-y-0.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {note.pinned && <Pin className="h-3.5 w-3.5 text-[#7C5A8A]" />}
                <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {note.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onDelete(note.id)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-rose-600 dark:hover:bg-stone-800"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
              {note.content}
            </p>

            {note.preferences.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {note.preferences.map((pref) => (
                  <span
                    key={pref}
                    className="rounded-full bg-[#7C5A8A]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#7C5A8A] dark:text-purple-300"
                  >
                    ♥ {pref}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1">
                {note.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-stone-500 dark:bg-stone-800 dark:text-stone-400"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  onAskAgent(
                    `What do you know about ${note.people[0] || note.title}?`
                  )
                }
                className="text-[11px] font-semibold text-[#5B4DFB] hover:underline dark:text-indigo-300"
              >
                Ask Agent →
              </button>
            </div>

            <SuggestionChips
              suggestions={note.suggestions}
              onApply={(sug) => onApplySuggestion(note.id, sug)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== AGENT LOG VIEW ==================== */
export function AgentLogView({
  activities,
  dumpsCount,
}: {
  activities: AgentActivity[];
  dumpsCount: number;
}) {
  return (
    <div className="animate-fade-up space-y-5">
      <div>
        <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-[#0F1222] dark:text-white">
          Agent Monitor Log
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Live audit of everything AI Dairy parsed, linked across memories, monitored, and suggested ({dumpsCount} voice dump{dumpsCount === 1 ? '' : 's'} processed).
        </p>
      </div>

      <div className="space-y-2.5">
        {activities.map((act) => (
          <div
            key={act.id}
            className="glass-card flex items-start gap-3 rounded-2xl p-4 transition hover:-translate-y-0.5"
          >
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/12 text-[#5B4DFB] dark:bg-indigo-400/20 dark:text-indigo-300">
              {act.kind === 'link' ? (
                <Link2 className="h-4 w-4" />
              ) : act.kind === 'suggest' ? (
                <Sparkles className="h-4 w-4" />
              ) : act.kind === 'monitor' ? (
                <Activity className="h-4 w-4" />
              ) : (
                <CheckSquare className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-[#0F1222] dark:text-white">
                  {act.title}
                </p>
                <span className="text-[11px] tabular-nums text-slate-400">
                  {new Date(act.timestamp).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{act.detail}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
