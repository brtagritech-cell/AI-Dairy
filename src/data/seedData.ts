import type {
  AppData,
  NoteItem,
  ReminderItem,
  ShoppingItem,
  TodoItem,
} from '../types';
import {
  buildNoteSuggestions,
  buildReminderSuggestions,
  buildShoppingSuggestions,
  buildTodoSuggestions,
} from '../services/suggestions';
import { toLocalDateKey } from '../utils/dateUtils';

function isoFromNow(minutesOffset: number): string {
  return new Date(Date.now() + minutesOffset * 60_000).toISOString();
}

function dateKeyOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toLocalDateKey(d);
}

export function createSeedData(): AppData {
  const nowIso = new Date().toISOString();

  const notesBase: Omit<NoteItem, 'suggestions'>[] = [
    {
      id: 'note_priya',
      type: 'note',
      title: "Priya's favorites & gift ideas",
      content:
        'Priya loves white lilies, Belgian dark chocolate, and mystery novels. She mentioned wanting a ceramic pour-over coffee mug last weekend. Prefers quiet rooftop dinners over loud clubs.',
      tags: ['gifts', 'friends', 'preferences', 'birthday'],
      people: ['Priya'],
      preferences: ['white lilies', 'Belgian dark chocolate', 'mystery novels'],
      pinned: true,
      date: dateKeyOffset(0),
      createdAt: isoFromNow(-60 * 24 * 6),
    },
    {
      id: 'note_dad',
      type: 'note',
      title: "Mom & Dad's Anniversary & health notes",
      content:
        'Dad prefers cardamom green tea and enjoys reading historical biographies. Mom loves soft pastel orchids and silk scarves. Dad’s BP reading last week was 122/78.',
      tags: ['family', 'health', 'anniversary', 'preferences'],
      people: ['Mom', 'Dad'],
      preferences: ['pastel orchids', 'cardamom green tea', 'historical biographies'],
      pinned: true,
      createdAt: isoFromNow(-60 * 24 * 12),
    },
    {
      id: 'note_project',
      type: 'note',
      title: 'Product launch talking points',
      content:
        'Keep the onboarding flow to one voice button. Show instant sorting across 4 tabs. Emphasize multilingual voice support and proactive follow-ups with Arjun.',
      tags: ['work', 'ideas', 'launch'],
      people: ['Arjun'],
      preferences: [],
      createdAt: isoFromNow(-60 * 18),
    },
  ];

  // Priya's birthday is due right now (1 min from creation or triggerable immediately)
  const remindersBase: Omit<ReminderItem, 'suggestions'>[] = [
    {
      id: 'rem_priya_bday',
      type: 'reminder',
      title: "Priya's Birthday",
      category: 'birthday',
      person: 'Priya',
      dateTime: isoFromNow(2), // Triggers proactively soon — or immediately via "Test Alert"
      recurring: 'yearly',
      completed: false,
      triggered: false,
      wishMessage:
        "Happy Birthday, Priya! Wishing you a joyful year filled with laughter, white lilies & Belgian dark chocolate. Let's celebrate soon!",
      sourceDump:
        "Priya's birthday is today, remind me to send wishes and grab something thoughtful.",
      createdAt: isoFromNow(-60 * 24 * 2),
    },
    {
      id: 'rem_parents_anniv',
      type: 'reminder',
      title: "Mom & Dad's Anniversary",
      category: 'anniversary',
      person: 'Mom & Dad',
      dateTime: isoFromNow(60 * 24 * 3),
      recurring: 'yearly',
      completed: false,
      triggered: false,
      createdAt: isoFromNow(-60 * 24 * 5),
    },
    {
      id: 'rem_ebill',
      type: 'reminder',
      title: 'Pay electricity bill',
      category: 'bill',
      dateTime: isoFromNow(60 * 5),
      recurring: 'none',
      completed: false,
      triggered: false,
      createdAt: isoFromNow(-60 * 10),
    },
    {
      id: 'rem_dentist',
      type: 'reminder',
      title: 'Dental checkup with Dr. Rao',
      category: 'appointment',
      person: 'Dr. Rao',
      dateTime: isoFromNow(60 * 27),
      recurring: 'none',
      completed: false,
      triggered: false,
      createdAt: isoFromNow(-60 * 30),
    },
  ];

  const reminders: ReminderItem[] = remindersBase.map((r) => ({
    ...r,
    suggestions: buildReminderSuggestions(r, notesBase as NoteItem[]),
  }));

  const notes: NoteItem[] = notesBase.map((n) => ({
    ...n,
    suggestions: buildNoteSuggestions(n, reminders),
  }));

  const todosBase: Omit<TodoItem, 'suggestions'>[] = [
    {
      id: 'todo_deck',
      type: 'todo',
      title: 'Send Q4 presentation deck to Arjun',
      priority: 'high',
      dueDate: dateKeyOffset(0),
      dueTime: '17:00',
      estimatedMinutes: 20,
      person: 'Arjun',
      completed: false,
      createdAt: isoFromNow(-60 * 4),
    },
    {
      id: 'todo_call_priya',
      type: 'todo',
      title: 'Call Priya after work to plan dinner',
      priority: 'medium',
      dueDate: dateKeyOffset(0),
      dueTime: '19:30',
      estimatedMinutes: 10,
      person: 'Priya',
      completed: false,
      createdAt: isoFromNow(-60 * 3),
    },
    {
      id: 'todo_insurance',
      type: 'todo',
      title: 'Review car insurance renewal quote',
      priority: 'low',
      dueDate: dateKeyOffset(1),
      estimatedMinutes: 15,
      completed: false,
      createdAt: isoFromNow(-60 * 22),
    },
  ];

  const todos: TodoItem[] = todosBase.map((t) => ({
    ...t,
    suggestions: buildTodoSuggestions(t, notes, reminders),
  }));

  const shoppingBase: Omit<ShoppingItem, 'suggestions'>[] = [
    {
      id: 'shop_milk',
      type: 'shopping',
      name: 'Fresh milk',
      quantity: '2 liters',
      category: 'Groceries',
      dueDate: dateKeyOffset(0),
      bought: false,
      estimatedPrice: '₹130',
      createdAt: isoFromNow(-60 * 6),
    },
    {
      id: 'shop_apples',
      type: 'shopping',
      name: 'Shimla apples',
      quantity: '1 kg',
      category: 'Groceries',
      dueDate: dateKeyOffset(0),
      bought: false,
      estimatedPrice: '₹180',
      createdAt: isoFromNow(-60 * 5),
    },
    {
      id: 'shop_tea',
      type: 'shopping',
      name: 'Cardamom green tea',
      quantity: '1 box',
      category: 'Groceries',
      dueDate: dateKeyOffset(3),
      forPerson: 'Dad',
      bought: false,
      estimatedPrice: '₹260',
      createdAt: isoFromNow(-60 * 20),
    },
  ];

  const shopping: ShoppingItem[] = shoppingBase.map((s) => ({
    ...s,
    suggestions: buildShoppingSuggestions(s, reminders, shoppingBase),
  }));

  return {
    todos,
    reminders,
    shopping,
    notes,
    dumps: [
      {
        id: 'dump_seed_1',
        transcript:
          "Today is Priya's birthday — remind me to wish her. Also buy 2 liters milk and 1kg apples, send the Q4 presentation deck to Arjun by 5pm, and pay the electricity bill tonight.",
        language: 'en-IN',
        createdAt: isoFromNow(-60 * 4),
        extractedCount: { todos: 1, reminders: 2, shopping: 2, notes: 0 },
        agentSummary:
          "Sorted 5 items and automatically linked Priya's birthday to your saved note about white lilies & Belgian dark chocolate.",
      },
    ],
    messages: [
      {
        id: 'msg_welcome',
        role: 'agent',
        text: "Hey! I'm Dairy Live — ask me anything around the globe (world news, live weather, time zones, facts) or talk naturally to add tasks & reminders directly to your calendar. Heads up: Priya's birthday is today!",
        timestamp: nowIso,
        relatedReminderId: 'rem_priya_bday',
        sourceLabel: 'AI Dairy Live',
        quickReplies: [
          'Global briefing',
          'World news today',
          'Weather in London',
          'Time in Tokyo',
        ],
      },
    ],
    activities: [
      {
        id: 'act_1',
        timestamp: isoFromNow(-60 * 4),
        kind: 'link',
        title: "Connected Priya's Birthday ↔ Personal Note",
        detail: 'Matched preferences: white lilies, Belgian dark chocolate, mystery novels.',
      },
      {
        id: 'act_2',
        timestamp: isoFromNow(-60 * 3),
        kind: 'suggest',
        title: 'Prepared proactive wish & gift suggestions',
        detail: 'Ready to speak back when the birthday reminder triggers.',
      },
      {
        id: 'act_3',
        timestamp: isoFromNow(-30),
        kind: 'monitor',
        title: 'Agent monitor active',
        detail: 'Watching 4 upcoming reminders, 3 open tasks, and 3 shopping items.',
      },
    ],
    settings: {
      language: 'en-IN',
      autoDetectLanguage: true,
      preferFemaleVoice: true,
      voiceOutputEnabled: true,
      autoListenAfterReply: true,
      speechRate: 1.0,
      voiceURI: '',
      geminiApiKey: '',
      darkMode: false,
      userName: '',
      proactiveMonitoring: true,
      dumpDurationSeconds: 15,
    },
  };
}
