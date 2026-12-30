import type { NoteItem, ReminderItem, ShoppingItem, TodoItem } from '../types';

export function toLocalDateKey(input: Date | string): string {
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getTodayKey(): string {
  return toLocalDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function formatSelectedDateHeading(dateKey: string): {
  title: string;
  subtitle: string;
  badge?: string;
} {
  const today = getTodayKey();
  const target = parseDateKey(dateKey);
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);

  const badge =
    dateKey === today
      ? 'Today'
      : dateKey === toLocalDateKey(tomorrowDate)
        ? 'Tomorrow'
        : dateKey === toLocalDateKey(yesterdayDate)
          ? 'Yesterday'
          : undefined;

  return {
    title: target.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    }),
    subtitle: target.toLocaleDateString(undefined, { year: 'numeric' }),
    badge,
  };
}

export interface CalendarCell {
  dateKey: string;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  weekdayShort: string;
}

export function getMonthMatrix(year: number, month: number): CalendarCell[] {
  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay(); // 0=Sun
  const startDate = new Date(year, month, 1 - startWeekday);
  const todayKey = getTodayKey();

  const cells: CalendarCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    const dateKey = toLocalDateKey(d);
    cells.push({
      dateKey,
      day: d.getDate(),
      inCurrentMonth: d.getMonth() === month,
      isToday: dateKey === todayKey,
      weekdayShort: d.toLocaleDateString(undefined, { weekday: 'short' }),
    });
  }
  // Drop trailing week if it's completely in next month
  const lastRow = cells.slice(35);
  if (lastRow.every((c) => !c.inCurrentMonth)) {
    return cells.slice(0, 35);
  }
  return cells;
}

export function getWeekStrip(selectedDateKey: string): CalendarCell[] {
  const selected = parseDateKey(selectedDateKey);
  const start = new Date(
    selected.getFullYear(),
    selected.getMonth(),
    selected.getDate() - selected.getDay()
  );
  const todayKey = getTodayKey();
  const cells: CalendarCell[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const dateKey = toLocalDateKey(d);
    cells.push({
      dateKey,
      day: d.getDate(),
      inCurrentMonth: true,
      isToday: dateKey === todayKey,
      weekdayShort: d.toLocaleDateString(undefined, { weekday: 'short' }),
    });
  }
  return cells;
}

export function doesReminderMatchDate(rem: ReminderItem, dateKey: string): boolean {
  const remDate = new Date(rem.dateTime);
  if (Number.isNaN(remDate.getTime())) return false;
  const remKey = toLocalDateKey(remDate);
  if (remKey === dateKey) return true;

  const target = parseDateKey(dateKey);
  if (rem.recurring === 'yearly') {
    return remDate.getMonth() === target.getMonth() && remDate.getDate() === target.getDate();
  }
  if (rem.recurring === 'weekly' && target.getTime() >= remDate.getTime()) {
    return remDate.getDay() === target.getDay();
  }
  if (rem.recurring === 'daily' && target.getTime() >= remDate.getTime() - 86_400_000) {
    return true;
  }
  return false;
}

export function doesTodoMatchDate(todo: TodoItem, dateKey: string): boolean {
  if (todo.dueDate) {
    // Handles both YYYY-MM-DD and full ISO strings
    return todo.dueDate.length === 10
      ? todo.dueDate === dateKey
      : toLocalDateKey(todo.dueDate) === dateKey;
  }
  return toLocalDateKey(todo.createdAt) === dateKey;
}

export function doesShoppingMatchDate(item: ShoppingItem, dateKey: string): boolean {
  if (item.dueDate) {
    return item.dueDate.length === 10
      ? item.dueDate === dateKey
      : toLocalDateKey(item.dueDate) === dateKey;
  }
  return toLocalDateKey(item.createdAt) === dateKey;
}

export function doesNoteMatchDate(note: NoteItem, dateKey: string): boolean {
  if (note.date) {
    return note.date.length === 10
      ? note.date === dateKey
      : toLocalDateKey(note.date) === dateKey;
  }
  return toLocalDateKey(note.createdAt) === dateKey;
}

export function buildDateTimeOnDate(dateKey: string, timeHHMM = '09:00'): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const [hh, mm] = timeHHMM.split(':').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, Number.isFinite(hh) ? hh : 9, Number.isFinite(mm) ? mm : 0, 0).toISOString();
}
