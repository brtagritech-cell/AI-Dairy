export type ItemType = 'todo' | 'reminder' | 'shopping' | 'note';

export type ReminderCategory =
  | 'birthday'
  | 'anniversary'
  | 'bill'
  | 'appointment'
  | 'meeting'
  | 'call'
  | 'general';

export type TodoPriority = 'high' | 'medium' | 'low';

export type ShoppingCategory =
  | 'Groceries'
  | 'Gifts & Flowers'
  | 'Pharmacy'
  | 'Home & Care'
  | 'Electronics'
  | 'Other';

export interface SmartSuggestion {
  id: string;
  label: string;
  detail: string;
  kind:
    | 'wish'
    | 'gift'
    | 'flower'
    | 'add_shopping'
    | 'add_todo'
    | 'add_reminder'
    | 'follow_up'
    | 'prep'
    | 'pairing'
    | 'memory'
    | 'reschedule';
  actionPayload?: {
    type: 'add_shopping' | 'add_todo' | 'add_reminder' | 'copy_text' | 'whatsapp' | 'snooze' | 'mark_done';
    title?: string;
    category?: string;
    quantity?: string;
    priceEstimate?: string;
    message?: string;
    person?: string;
    minutes?: number;
  };
  applied?: boolean;
}

export interface TodoItem {
  id: string;
  type: 'todo';
  title: string;
  priority: TodoPriority;
  dueDate?: string; // ISO string or YYYY-MM-DD
  dueTime?: string; // HH:mm
  completed: boolean;
  estimatedMinutes?: number;
  person?: string;
  sourceDump?: string;
  createdAt: string;
  suggestions: SmartSuggestion[];
}

export interface ReminderItem {
  id: string;
  type: 'reminder';
  title: string;
  category: ReminderCategory;
  person?: string;
  dateTime: string; // ISO string
  recurring?: 'none' | 'daily' | 'weekly' | 'yearly';
  completed: boolean;
  triggered?: boolean;
  snoozedUntil?: string;
  wishMessage?: string;
  sourceDump?: string;
  createdAt: string;
  suggestions: SmartSuggestion[];
}

export interface ShoppingItem {
  id: string;
  type: 'shopping';
  name: string;
  quantity?: string;
  category: ShoppingCategory;
  bought: boolean;
  estimatedPrice?: string;
  dueDate?: string; // YYYY-MM-DD
  forPerson?: string;
  linkedReminderId?: string;
  sourceDump?: string;
  createdAt: string;
  suggestions: SmartSuggestion[];
}

export interface NoteItem {
  id: string;
  type: 'note';
  title: string;
  content: string;
  tags: string[];
  people: string[];
  preferences: string[]; // e.g., ["white lilies", "dark chocolate"]
  pinned?: boolean;
  date?: string; // YYYY-MM-DD
  sourceDump?: string;
  createdAt: string;
  suggestions: SmartSuggestion[];
}

export interface VoiceDumpEntry {
  id: string;
  transcript: string;
  language: string;
  createdAt: string;
  extractedCount: {
    todos: number;
    reminders: number;
    shopping: number;
    notes: number;
  };
  agentSummary: string;
}

export interface CalendarEventPreview {
  title: string;
  dateKey: string; // YYYY-MM-DD
  time?: string; // HH:mm
  endTime?: string; // HH:mm
  kind: 'task' | 'reminder';
  category?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  timestamp: string;
  language?: string;
  quickReplies?: string[];
  relatedReminderId?: string;
  actionsTaken?: string[];
  spoken?: boolean;
  sourceLabel?: string;
  sourceUrl?: string;
  suggestedTaskTitle?: string;
  calendarEvent?: CalendarEventPreview;
}

export interface AgentActivity {
  id: string;
  timestamp: string;
  kind: 'parse' | 'monitor' | 'link' | 'suggest' | 'action' | 'talk';
  title: string;
  detail: string;
}

export interface AppSettings {
  language: string;
  autoDetectLanguage: boolean;
  preferFemaleVoice: boolean;
  voiceOutputEnabled: boolean;
  autoListenAfterReply: boolean;
  speechRate: number;
  voiceURI: string;
  geminiApiKey: string;
  darkMode: boolean;
  userName: string;
  proactiveMonitoring: boolean;
  dumpDurationSeconds: number;
}

export interface AppData {
  todos: TodoItem[];
  reminders: ReminderItem[];
  shopping: ShoppingItem[];
  notes: NoteItem[];
  dumps: VoiceDumpEntry[];
  messages: ChatMessage[];
  activities: AgentActivity[];
  settings: AppSettings;
}

export type ActiveView = 'home' | 'todos' | 'reminders' | 'shopping' | 'notes' | 'agent' | 'log';

export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  shortCode: string;
  group?: 'indian' | 'world';
  sampleDump: string;
}
