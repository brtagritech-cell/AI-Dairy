import type {
  AppData,
  CalendarEventPreview,
  NoteItem,
  ReminderCategory,
  ReminderItem,
  ShoppingCategory,
  ShoppingItem,
  TodoItem,
  TodoPriority,
} from '../types';
import {
  buildBirthdayWish,
  buildNoteSuggestions,
  buildReminderSuggestions,
  buildShoppingSuggestions,
  buildTodoSuggestions,
  extractPeople,
  extractPreferences,
  findRelatedNotes,
} from './suggestions';
import {
  detectLanguage,
  localizedReply,
  type DetectedLanguage,
} from './languageDetect';
import { answerGlobalQuery, detectGlobalQuery } from './globalKnowledge';
import { buildDateTimeOnDate, toLocalDateKey } from '../utils/dateUtils';

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export interface ParsedDumpResult {
  todos: TodoItem[];
  reminders: ReminderItem[];
  shopping: ShoppingItem[];
  notes: NoteItem[];
  agentSummary: string;
  spokenResponse: string;
  detectedLanguage: DetectedLanguage;
  linkedInsights: string[];
  usedGemini: boolean;
}

export interface TalkBackResult {
  replyText: string;
  detectedLanguage: DetectedLanguage;
  quickReplies: string[];
  actionsTaken: string[];
  sourceLabel?: string;
  sourceUrl?: string;
  suggestedTaskTitle?: string;
  calendarEvent?: CalendarEventPreview;
  mutations: {
    addTodos?: TodoItem[];
    addReminders?: ReminderItem[];
    addShopping?: ShoppingItem[];
    addNotes?: NoteItem[];
    completeShoppingIds?: string[];
    completeTodoIds?: string[];
    completeReminderIds?: string[];
    snoozeReminder?: { id: string; minutes: number };
  };
  usedGemini: boolean;
}

function parseTimeHint(text: string): { hours: number; minutes: number } | null {
  const m = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (m) {
    let h = parseInt(m[1], 10);
    const min = m[2] ? parseInt(m[2], 10) : 0;
    const ap = m[3].toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
    return { hours: h, minutes: min };
  }
  const h24 = text.match(/\b(\d{1,2})\s*(?:h|mani|baje)\b/i);
  if (h24) {
    const h = parseInt(h24[1], 10);
    if (h >= 0 && h <= 23) return { hours: h, minutes: 0 };
  }
  if (/\bmorning|subah|kaalai\b/i.test(text)) return { hours: 9, minutes: 0 };
  if (/\bafternoon|dopahar\b/i.test(text)) return { hours: 14, minutes: 0 };
  if (/\bevening|shaam|tonight\b/i.test(text)) return { hours: 18, minutes: 30 };
  return null;
}

function parseDateTimeFromClause(clause: string): string {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0, 0);
  const lower = clause.toLowerCase();
  let hasExplicitDate = false;

  if (/\bday after tomorrow|parson|ellundi\b/.test(lower)) {
    d.setDate(d.getDate() + 2);
    hasExplicitDate = true;
  } else if (/\btomorrow|kal|repu|naalaiku|naale|mañana|demain|morgen|amanhã|domani|कल|రేపు|நாளை|ನಾಳೆ|നാളെ|কাল|उद्या|કાલે|ਕੱਲ੍ਹ|غداً|明日|내일|明天|завтра\b/.test(lower)) {
    d.setDate(d.getDate() + 1);
    hasExplicitDate = true;
  } else if (/\bnext week\b/.test(lower)) {
    d.setDate(d.getDate() + 7);
    hasExplicitDate = true;
  } else if (/\bnext friday\b/.test(lower)) {
    const delta = (5 - d.getDay() + 7) % 7 || 7;
    d.setDate(d.getDate() + delta);
    hasExplicitDate = true;
  } else {
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const m1 = lower.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(20\d{2}))?\b/);
    const m2 = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*(20\d{2}))?\b/);
    const ordinalOnly = lower.match(/\b(\d{1,2})(?:st|nd|rd|th)\b(?:\s+(?:of\s+)?(this|next)\s+month)?/);

    if (m1) {
      const mo = months.indexOf(m1[1].slice(0, 3));
      const day = Math.min(31, Math.max(1, parseInt(m1[2], 10)));
      const explicitYear = m1[3] ? parseInt(m1[3], 10) : null;
      d.setFullYear(explicitYear ?? now.getFullYear(), mo, 1);
      const daysInMo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(day, daysInMo));
      if (!explicitYear && d.getTime() < now.getTime() - 86_400_000) {
        d.setFullYear(d.getFullYear() + 1);
      }
      hasExplicitDate = true;
    } else if (m2) {
      const mo = months.indexOf(m2[2].slice(0, 3));
      const day = Math.min(31, Math.max(1, parseInt(m2[1], 10)));
      const explicitYear = m2[3] ? parseInt(m2[3], 10) : null;
      d.setFullYear(explicitYear ?? now.getFullYear(), mo, 1);
      const daysInMo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      d.setDate(Math.min(day, daysInMo));
      if (!explicitYear && d.getTime() < now.getTime() - 86_400_000) {
        d.setFullYear(d.getFullYear() + 1);
      }
      hasExplicitDate = true;
    } else if (ordinalOnly) {
      const day = parseInt(ordinalOnly[1], 10);
      if (day >= 1 && day <= 31) {
        const monthMod = ordinalOnly[2];
        const targetYear = now.getFullYear();
        let targetMonth = now.getMonth();
        if (monthMod === 'next' || (!monthMod && day < now.getDate())) {
          targetMonth += 1;
        }
        d.setFullYear(targetYear, targetMonth, 1);
        const daysInTargetMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        d.setDate(Math.min(day, daysInTargetMonth));
        hasExplicitDate = true;
      }
    }
  }

  const time = parseTimeHint(clause);
  if (time) {
    d.setHours(time.hours, time.minutes, 0, 0);
  } else if (/\btoday|aaj|eeroju|innaiku|ivattu\b/.test(lower)) {
    d.setHours(Math.min(now.getHours() + 2, 21), 0, 0, 0);
  } else {
    d.setHours(9, 0, 0, 0);
  }

  // Only bump to tomorrow if NO explicit date was given and the time already passed today
  if (!hasExplicitDate && d.getTime() < now.getTime() && !/\btoday|aaj\b/.test(lower)) {
    d.setDate(d.getDate() + 1);
  }
  return d.toISOString();
}

function classifyShoppingCategory(name: string): ShoppingCategory {
  const l = name.toLowerCase();
  if (/rose|lil|tulip|orchid|flower|bouquet|gift|cake|chocolate|card|perfume|ceramic|vinyl|book|scarf|candle|cheesecake|फूल|పువ్వు|పూల|பூ|ಹೂವು|fleur|flores|blumen/.test(l)) {
    return 'Gifts & Flowers';
  }
  if (/medicine|tablet|vitamin|balm|syrup|band|prescription|mask|pharmacy/.test(l)) {
    return 'Pharmacy';
  }
  if (/soap|shampoo|detergent|tissue|clean|brush|paste|oil|cream|lotion/.test(l)) {
    return 'Home & Care';
  }
  if (/cable|charger|battery|bulb|headphone|mouse|adapter/.test(l)) {
    return 'Electronics';
  }
  if (/milk|doodh|paal|bread|egg|apple|banana|fruit|veg|tomato|onion|rice|paneer|coffee|tea|butter|cheese|sugar|salt|avocado|almond|pasta|flour|yogurt|pazham|दूध|పాలు|பால்|ಹಾಲು|lait|leche|milch/.test(l)) {
    return 'Groceries';
  }
  return 'Other';
}

function extractShoppingListFromClause(clause: string): Array<{ name: string; quantity?: string }> {
  const stripped = clause
    .replace(/^(?:also\s+|i\s+)?(?:need to\s+|have to\s+|remember to\s+|don'?t forget to\s+)?(?:buy|get|pick\s*up|grab|purchase|order|shop for|comprar|acheter|kaufen)\s+/i, '')
    .replace(/\s+(?:kharidna hai|konali|vaanganum|lenaa? hai|laana hai|togobeku)\s*$/i, '')
    .replace(/^(?:from\s+(?:the\s+)?(?:store|market|supermarket)\s+)/i, '')
    .trim();

  const rawParts = stripped
    .split(/\s*(?:,|\band\b|\baur\b|\bet\b|\by\b|\bund\b|\bmariyu\b|&)\s*/i)
    .map((p) => p.replace(/^(?:a|an|some|the|ek|un|una|du|des)\s+/i, '').trim())
    .filter((p) => p.length >= 2 && p.length <= 60);

  return rawParts.map((part) => {
    const qtyMatch = part.match(/^(\d+(?:\.\d+)?\s*(?:kg|g|gm|grams|l|liters?|litres?|ml|packs?|boxes?|box|bottles?|dozens?|pcs|pieces?)?)\s+(.+)$/i);
    if (qtyMatch && qtyMatch[2].length >= 2) {
      return { quantity: qtyMatch[1].trim(), name: qtyMatch[2].trim() };
    }
    return { name: part };
  });
}

function detectReminderCategory(text: string): ReminderCategory {
  const l = text.toLowerCase();
  if (/birthday|bday|b'day|janamdin|puttinaroju|cumpleaños|anniversaire|geburtstag|aniversário|compleanno|जन्मदिन|పుట్టినరోజు|பிறந்தநாள்|ಹುಟ್ಟುಹಬ್ಬ|ജന്മദിന|জন্মদিন|वाढदिवस|જન્મદિવસ|ਜਨਮਦਿਨ|عيد ميلاد|誕生日|생일|生日|день рождения/.test(l)) {
    return 'birthday';
  }
  if (/anniversary|wedding|pelli/.test(l)) return 'anniversary';
  if (/bill|rent|electricity|water|wifi|tax|emi|payment|pay/.test(l)) return 'bill';
  if (/doctor|dentist|checkup|hospital|clinic|appointment|therapy|salon/.test(l)) return 'appointment';
  if (/meeting|standup|sync|zoom|interview|demo/.test(l)) return 'meeting';
  if (/call|phone|ring|speak with/.test(l)) return 'call';
  return 'general';
}

function titleCase(str: string): string {
  const cleaned = str.trim();
  if (!cleaned) return cleaned;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/** Optional Gemini API helper (used only when user configures their own key in Settings) */
async function callGeminiJSON(apiKey: string, prompt: string): Promise<string | null> {
  if (!apiKey || apiKey.trim().length < 10) return null;
  const models = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-flash-latest'];
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.65,
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (typeof text === 'string' && text.trim()) return text;
    } catch {
      continue;
    }
  }
  return null;
}

export async function parseVoiceDump(
  transcript: string,
  language: string,
  currentData: AppData
): Promise<ParsedDumpResult> {
  const nowIso = new Date().toISOString();
  const detectedLanguage = currentData.settings.autoDetectLanguage
    ? detectLanguage(transcript, language)
    : detectLanguage('', language);

  // Try optional live Gemini API if user provided a key (replies STRICTLY in user's exact language!)
  if (currentData.settings.geminiApiKey) {
    const existingPeople = currentData.notes
      .flatMap((n) => n.people.map((p) => `${p} (${n.preferences.join(', ')})`))
      .join('; ');

    const prompt = `You are "Dairy", a warm, friendly, natural female voice assistant speaking EXACTLY like Gemini Live Chat.
CRITICAL LANGUAGE RULE: The user just spoke in ${detectedLanguage.name} (${detectedLanguage.bcp47}). You MUST write "spokenResponse" and "agentSummary" ONLY in the EXACT same language, script, and casual conversational style the user used (e.g., if Hinglish write Hinglish, if Tenglish write Tenglish, if Telugu script write Telugu script, if Spanish write Spanish). Never mix English if the user didn't. No markdown, no emojis, no robotic lists — sound warm, concise, and natural aloud like Gemini Live!

Known personal note memories: ${existingPeople || 'None'}
Voice transcript: """${transcript}"""

Return ONLY valid JSON:
{
  "todos": [{ "title": string, "priority": "high"|"medium"|"low", "dueTime": "HH:mm" or null, "person": string or null, "estimatedMinutes": number }],
  "reminders": [{ "title": string, "category": "birthday"|"anniversary"|"bill"|"appointment"|"meeting"|"call"|"general", "person": string or null, "dateTime": ISO string, "recurring": "none"|"yearly"|"daily"|"weekly" }],
  "shopping": [{ "name": string, "quantity": string or null, "category": "Groceries"|"Gifts & Flowers"|"Pharmacy"|"Home & Care"|"Electronics"|"Other", "forPerson": string or null }],
  "notes": [{ "title": string, "content": string, "tags": string[], "people": string[], "preferences": string[] }],
  "agentSummary": string,
  "spokenResponse": string
}`;

    const raw = await callGeminiJSON(currentData.settings.geminiApiKey, prompt);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const notes: NoteItem[] = (parsed.notes || []).map((n: any) => {
          const base: Omit<NoteItem, 'suggestions'> = {
            id: makeId('note'),
            type: 'note',
            title: String(n.title || 'Personal note'),
            content: String(n.content || transcript),
            tags: Array.isArray(n.tags) ? n.tags.map(String) : ['voice'],
            people: Array.isArray(n.people) ? n.people.map(String) : extractPeople(String(n.content || '')),
            preferences: Array.isArray(n.preferences) ? n.preferences.map(String) : extractPreferences(String(n.content || '')),
            sourceDump: transcript,
            createdAt: nowIso,
          };
          return { ...base, suggestions: buildNoteSuggestions(base, currentData.reminders) };
        });
        const allNotes = [...notes, ...currentData.notes];

        const reminders: ReminderItem[] = (parsed.reminders || []).map((r: any) => {
          const base: Omit<ReminderItem, 'suggestions'> = {
            id: makeId('rem'),
            type: 'reminder',
            title: String(r.title || 'Reminder'),
            category: (r.category || detectReminderCategory(String(r.title || ''))) as ReminderCategory,
            person: r.person || undefined,
            dateTime: r.dateTime || parseDateTimeFromClause(String(r.title || '')),
            recurring: r.recurring || (r.category === 'birthday' ? 'yearly' : 'none'),
            completed: false,
            triggered: false,
            sourceDump: transcript,
            createdAt: nowIso,
          };
          return { ...base, suggestions: buildReminderSuggestions(base, allNotes) };
        });

        const shopping: ShoppingItem[] = (parsed.shopping || []).map((s: any) => {
          const base: Omit<ShoppingItem, 'suggestions'> = {
            id: makeId('shop'),
            type: 'shopping',
            name: titleCase(String(s.name || 'Item')),
            quantity: s.quantity || undefined,
            category: (s.category || classifyShoppingCategory(String(s.name || ''))) as ShoppingCategory,
            bought: false,
            forPerson: s.forPerson || undefined,
            sourceDump: transcript,
            createdAt: nowIso,
          };
          return {
            ...base,
            suggestions: buildShoppingSuggestions(base, [...reminders, ...currentData.reminders], currentData.shopping),
          };
        });

        const todos: TodoItem[] = (parsed.todos || []).map((t: any) => {
          const base: Omit<TodoItem, 'suggestions'> = {
            id: makeId('todo'),
            type: 'todo',
            title: titleCase(String(t.title || 'Task')),
            priority: (t.priority || 'medium') as TodoPriority,
            dueDate: new Date().toISOString().slice(0, 10),
            dueTime: t.dueTime || undefined,
            estimatedMinutes: Number(t.estimatedMinutes) || 15,
            person: t.person || undefined,
            completed: false,
            sourceDump: transcript,
            createdAt: nowIso,
          };
          return {
            ...base,
            suggestions: buildTodoSuggestions(base, allNotes, [...reminders, ...currentData.reminders]),
          };
        });

        const linkedInsights: string[] = [];
        for (const r of reminders) {
          const matched = findRelatedNotes(r.person, r.title, allNotes);
          if (matched.length > 0) {
            linkedInsights.push(`Linked "${r.title}" ↔ note "${matched[0].title}"`);
          }
        }

        return {
          todos,
          reminders,
          shopping,
          notes,
          agentSummary: parsed.agentSummary || 'Sorted your voice dump into structured items.',
          spokenResponse: parsed.spokenResponse || parsed.agentSummary || localizedReply(detectedLanguage.style, 'dump_sorted', { summary: '' }),
          detectedLanguage,
          linkedInsights,
          usedGemini: true,
        };
      } catch {
        // Fall through to local multilingual parser
      }
    }
  }

  // Smart local multilingual parser (works 100% offline with zero API key!)
  const clauses = transcript
    .split(/(?<=[.!?।])\s+|\s*;\s*|\n+/)
    .map((c) => c.replace(/[.!?।]+$/, '').trim())
    .filter((c) => c.length > 2);

  const newNotesBase: Omit<NoteItem, 'suggestions'>[] = [];
  const newRemindersBase: Omit<ReminderItem, 'suggestions'>[] = [];
  const newShoppingBase: Omit<ShoppingItem, 'suggestions'>[] = [];
  const newTodosBase: Omit<TodoItem, 'suggestions'>[] = [];

  for (const clause of clauses) {
    const lower = clause.toLowerCase();

    if (
      /^(note|nota|remember that|fyi|idea|thought|memo|टीप|नोट|నోట్|குறிப்பு)[:\s-]/i.test(clause) ||
      /\b(loves|likes|prefers|allergic to|pasand|adore|favourite|favorite|gustan|liebt|ishtam|pidikkum|ishta)\b/i.test(lower)
    ) {
      const cleanContent = clause.replace(/^(note|nota|memo|idea|thought|टीप|नोट|నోట్|குறிப்பு)[:\s-]+/i, '').trim();
      const people = extractPeople(cleanContent);
      const preferences = extractPreferences(cleanContent);
      const tags = new Set<string>(['voice-note']);
      if (preferences.length > 0) tags.add('preferences');
      if (/gift|chocolate|flower|rose|lil|novel|ceramic|tea|coffee|perfume|book/i.test(lower)) tags.add('gifts');
      if (/work|launch|project|meeting|client/i.test(lower)) tags.add('work');
      if (/health|doctor|bp|medicine|allergic/i.test(lower)) tags.add('health');

      newNotesBase.push({
        id: makeId('note'),
        type: 'note',
        title:
          people.length > 0 && preferences.length > 0
            ? `${people[0]}'s preferences`
            : titleCase(cleanContent.split(/\s+/).slice(0, 6).join(' ')),
        content: titleCase(cleanContent),
        tags: Array.from(tags),
        people,
        preferences,
        sourceDump: transcript,
        createdAt: nowIso,
      });
      continue;
    }

    if (
      /\b(buy|pick\s*up|grab|purchase|order|shop for|groceries|kharidna|konali|vaanganum|togobeku|comprar|acheter|kaufen)\b/i.test(
        lower
      )
    ) {
      const items = extractShoppingListFromClause(clause);
      for (const it of items) {
        if (!it.name || it.name.length < 2) continue;
        newShoppingBase.push({
          id: makeId('shop'),
          type: 'shopping',
          name: titleCase(it.name),
          quantity: it.quantity,
          category: classifyShoppingCategory(it.name),
          bought: false,
          sourceDump: transcript,
          createdAt: nowIso,
        });
      }
      continue;
    }

    if (
      /\b(birthday|bday|b'day|janamdin|puttinaroju|cumpleaños|anniversaire|geburtstag|anniversary|remind|reminder|appointment|dentist|doctor|checkup|bill|meeting|pay)\b/i.test(
        lower
      ) ||
      (/\b(tomorrow|kal|repu|naalaiku|naale|mañana|demain|morgen|next\s+\w+|\d{1,2}\s*(?:am|pm|baje|mani|h))\b/i.test(
        lower
      ) &&
        !/\b(finish|send|submit|email|review|prepare)\b/i.test(lower))
    ) {
      const category = detectReminderCategory(clause);
      const people = extractPeople(clause);
      const person = people[0];
      let title = clause
        .replace(/^(?:remember to|remind me to|don'?t forget to)\s+/i, '')
        .replace(/,?\s*(?:remember to send wishes?|wish bhejna hai|wishes pampali|wish anuppanum|wish maadbeku)\s*$/i, '')
        .trim();
      title = titleCase(title);

      newRemindersBase.push({
        id: makeId('rem'),
        type: 'reminder',
        title,
        category,
        person,
        dateTime: parseDateTimeFromClause(clause),
        recurring: category === 'birthday' || category === 'anniversary' ? 'yearly' : 'none',
        completed: false,
        triggered: false,
        sourceDump: transcript,
        createdAt: nowIso,
      });
      continue;
    }

    const priority: TodoPriority = /\b(urgent|asap|today|important|by\s+\d|tonight|shaam|evening)\b/i.test(lower)
      ? 'high'
      : /\b(later|someday|whenever|maybe|low)\b/i.test(lower)
        ? 'low'
        : 'medium';
    const time = parseTimeHint(clause);
    const people = extractPeople(clause);

    newTodosBase.push({
      id: makeId('todo'),
      type: 'todo',
      title: titleCase(clause.replace(/^(?:i\s+)?(?:need to|have to|must|should|also)\s+/i, '')),
      priority,
      dueDate: new Date().toISOString().slice(0, 10),
      dueTime: time
        ? `${String(time.hours).padStart(2, '0')}:${String(time.minutes).padStart(2, '0')}`
        : undefined,
      estimatedMinutes: /call|text|wish|email/i.test(lower) ? 10 : 25,
      person: people[0],
      completed: false,
      sourceDump: transcript,
      createdAt: nowIso,
    });
  }

  if (
    newNotesBase.length === 0 &&
    newRemindersBase.length === 0 &&
    newShoppingBase.length === 0 &&
    newTodosBase.length === 0 &&
    transcript.trim().length > 0
  ) {
    newNotesBase.push({
      id: makeId('note'),
      type: 'note',
      title: titleCase(transcript.split(/\s+/).slice(0, 6).join(' ')),
      content: transcript.trim(),
      tags: ['voice-note'],
      people: extractPeople(transcript),
      preferences: extractPreferences(transcript),
      sourceDump: transcript,
      createdAt: nowIso,
    });
  }

  const allNotesForLinking: NoteItem[] = [
    ...newNotesBase.map((n) => ({ ...n, suggestions: [] })),
    ...currentData.notes,
  ];
  const reminders: ReminderItem[] = newRemindersBase.map((r) => ({
    ...r,
    suggestions: buildReminderSuggestions(r, allNotesForLinking),
  }));
  const allReminders = [...reminders, ...currentData.reminders];
  const notes: NoteItem[] = newNotesBase.map((n) => ({
    ...n,
    suggestions: buildNoteSuggestions(n, allReminders),
  }));
  const shopping: ShoppingItem[] = newShoppingBase.map((s) => ({
    ...s,
    suggestions: buildShoppingSuggestions(s, allReminders, [...newShoppingBase, ...currentData.shopping]),
  }));
  const todos: TodoItem[] = newTodosBase.map((t) => ({
    ...t,
    suggestions: buildTodoSuggestions(t, allNotesForLinking, allReminders),
  }));

  const linkedInsights: string[] = [];
  for (const r of reminders) {
    const matched = findRelatedNotes(r.person, r.title, allNotesForLinking);
    if (matched.length > 0 && matched[0].preferences.length > 0) {
      linkedInsights.push(
        `Linked "${r.title}" with ${matched[0].title} (${matched[0].preferences.slice(0, 2).join(', ')})`
      );
    }
  }

  const parts: string[] = [];
  if (todos.length) parts.push(`${todos.length} to-do${todos.length > 1 ? 's' : ''}`);
  if (reminders.length) parts.push(`${reminders.length} reminder${reminders.length > 1 ? 's' : ''}`);
  if (shopping.length) parts.push(`${shopping.length} shopping item${shopping.length > 1 ? 's' : ''}`);
  if (notes.length) parts.push(`${notes.length} note${notes.length > 1 ? 's' : ''}`);

  const summaryCore = parts.length ? `Sorted into ${parts.join(', ')}.` : 'Captured your thought.';
  const insightLine = linkedInsights.length > 0 ? ` ${linkedInsights[0]}.` : '';

  const bdayReminder = reminders.find((r) => r.category === 'birthday');
  let bdayHint = '';
  if (bdayReminder) {
    const who = bdayReminder.person || 'them';
    const matched = findRelatedNotes(bdayReminder.person, bdayReminder.title, allNotesForLinking);
    const prefNote = matched.flatMap((m) => m.preferences).slice(0, 2);
    if (detectedLanguage.style === 'en') {
      bdayHint =
        prefNote.length > 0
          ? ` I saved ${who}'s birthday and noticed from your notes they love ${prefNote.join(' and ')}. Want me to draft wishes or add a bouquet and gift to your shopping list?`
          : ` When ${who}'s birthday arrives, I'll remind you to send wishes and suggest thoughtful gifts and flowers.`;
    } else if (detectedLanguage.style === 'hinglish') {
      bdayHint =
        prefNote.length > 0
          ? ` ${who} ka birthday save ho gaya, aur notes ke hisaab se unhe ${prefNote.join(' aur ')} pasand hai. Flowers ya wish draft kar doon?`
          : ` ${who} ke birthday par main tumhe wishes aur gift ideas yaad dila dungi!`;
    } else if (detectedLanguage.style === 'tenglish') {
      bdayHint =
        prefNote.length > 0
          ? ` ${who} birthday save chesanu, notes lo vallaki ${prefNote.join(' mariyu ')} ishtam ani undi. Flowers leda wish draft cheyamantava?`
          : ` ${who} birthday roju wishes mariyu gift ideas gurtu chestanu!`;
    }
  }

  const spokenResponse = localizedReply(detectedLanguage.style, 'dump_sorted', {
    summary: detectedLanguage.style === 'en' ? summaryCore : '',
    bdayHint,
  });

  return {
    todos,
    reminders,
    shopping,
    notes,
    agentSummary: `${summaryCore}${insightLine}`,
    spokenResponse,
    detectedLanguage,
    linkedInsights,
    usedGemini: false,
  };
}

export async function talkBackToAgent(
  userText: string,
  currentData: AppData,
  activeReminder?: ReminderItem | null,
  selectedDateKey?: string
): Promise<TalkBackResult> {
  const lower = userText.toLowerCase().trim();
  const actionsTaken: string[] = [];
  const mutations: TalkBackResult['mutations'] = {};
  const targetDateKey = selectedDateKey || toLocalDateKey(new Date());

  const detectedLanguage = currentData.settings.autoDetectLanguage
    ? detectLanguage(userText, currentData.settings.language)
    : detectLanguage('', currentData.settings.language);
  const style = detectedLanguage.style;

  // -1. Explicit language switch command (e.g. "switch to Telugu", "speak in Hindi", "change language to Tamil")
  const LANG_SWITCH_MAP: Array<{ aliases: RegExp; bcp47: string; name: string; style: DetectedLanguage['style'] }> = [
    { aliases: /\b(telugu|tenglish)\b|తెలుగు/i, bcp47: 'te-IN', name: 'Telugu (తెలుగు)', style: 'te' },
    { aliases: /\b(hindi|hinglish)\b|हिन्दी|हिंदी/i, bcp47: 'hi-IN', name: 'Hindi (हिन्दी)', style: 'hi' },
    { aliases: /\b(tamil|tanglish)\b|தமிழ்/i, bcp47: 'ta-IN', name: 'Tamil (தமிழ்)', style: 'ta' },
    { aliases: /\b(kannada|kanglish)\b|ಕನ್ನಡ/i, bcp47: 'kn-IN', name: 'Kannada (ಕನ್ನಡ)', style: 'kn' },
    { aliases: /\b(malayalam|manglish)\b|മലയാളം/i, bcp47: 'ml-IN', name: 'Malayalam (മലയാളം)', style: 'ml' },
    { aliases: /\b(bengali|bangla|banglish)\b|বাংলা/i, bcp47: 'bn-IN', name: 'Bengali (বাংলা)', style: 'bn' },
    { aliases: /\b(marathi)\b|मराठी/i, bcp47: 'mr-IN', name: 'Marathi (मराठी)', style: 'mr' },
    { aliases: /\b(gujarati)\b|ગુજરાતી/i, bcp47: 'gu-IN', name: 'Gujarati (ગુજરાતી)', style: 'gu' },
    { aliases: /\b(punjabi)\b|ਪੰਜਾਬੀ/i, bcp47: 'pa-IN', name: 'Punjabi (ਪੰਜਾਬੀ)', style: 'pa' },
    { aliases: /\b(odia|oriya)\b|ଓଡ଼ିଆ/i, bcp47: 'or-IN', name: 'Odia (ଓଡ଼ିଆ)', style: 'or' },
    { aliases: /\b(assamese)\b|অসমীয়া/i, bcp47: 'as-IN', name: 'Assamese (অসমীয়া)', style: 'as' },
    { aliases: /\b(urdu)\b|اردو/i, bcp47: 'ur-IN', name: 'Urdu (اردو)', style: 'ur' },
    { aliases: /\b(sanskrit)\b|संस्कृत/i, bcp47: 'sa-IN', name: 'Sanskrit (संस्कृतम्)', style: 'sa' },
    { aliases: /\b(nepali)\b|नेपाली/i, bcp47: 'ne-IN', name: 'Nepali (नेपाली)', style: 'ne' },
    { aliases: /\b(konkani)\b|कोंकणी/i, bcp47: 'kok-IN', name: 'Konkani (कोंकणी)', style: 'kok' },
    { aliases: /\b(maithili)\b|मैथिली/i, bcp47: 'mai-IN', name: 'Maithili (मैथिली)', style: 'mai' },
    { aliases: /\b(dogri)\b|डोगरी/i, bcp47: 'doi-IN', name: 'Dogri (डोगरी)', style: 'doi' },
    { aliases: /\b(bodo)\b|बड़ो/i, bcp47: 'brx-IN', name: 'Bodo (बड़ो)', style: 'brx' },
    { aliases: /\b(manipuri|meitei)\b|মৈতৈলোন্/i, bcp47: 'mni-IN', name: 'Manipuri (মৈতৈলোন্)', style: 'mni' },
    { aliases: /\b(sindhi)\b|سنڌي/i, bcp47: 'sd-IN', name: 'Sindhi (سنڌي)', style: 'sd' },
    { aliases: /\b(kashmiri)\b|کٲشُر/i, bcp47: 'ks-IN', name: 'Kashmiri (کٲشُر)', style: 'ks' },
    { aliases: /\b(santali)\b|ᱥᱟᱱᱛᱟᱲᱤ/i, bcp47: 'sat-IN', name: 'Santali (ᱥᱟᱱᱛᱟᱲᱤ)', style: 'sat' },
    { aliases: /\b(english)\b/i, bcp47: 'en-IN', name: 'English (India)', style: 'en' },
    { aliases: /\b(spanish|espanol|español)\b/i, bcp47: 'es-ES', name: 'Spanish', style: 'es' },
    { aliases: /\b(french|francais|français)\b/i, bcp47: 'fr-FR', name: 'French', style: 'fr' },
    { aliases: /\b(german|deutsch)\b/i, bcp47: 'de-DE', name: 'German', style: 'de' },
  ];

  const isLangSwitchCmd =
    /\b(switch|change|set|convert|turn|speak|talk|reply|respond|answer)\b.*\b(to|in|into|language)\b/i.test(lower) ||
    /(తెలుగులో మాట్లాడు|हिंदी में बोलो|हिंदी में बात|தமிழில் பேசு|ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡು|മലയാളത്തിൽ സംസാരിക്കൂ|বাংলায় বলো|मराठीत बोल)/.test(userText);

  if (isLangSwitchCmd && userText.split(/\s+/).length <= 10) {
    const matchedLang = LANG_SWITCH_MAP.find((entry) => entry.aliases.test(userText));
    if (matchedLang) {
      const targetDet: DetectedLanguage = {
        bcp47: matchedLang.bcp47,
        name: matchedLang.name,
        style: matchedLang.style,
      };
      return {
        replyText: localizedReply(targetDet.style, 'greeting'),
        detectedLanguage: targetDet,
        quickReplies: ["What's on my plate today?", 'World news today', 'Weather in Hyderabad'],
        actionsTaken: [`Switched to ${matchedLang.name}`],
        mutations,
        usedGemini: false,
      };
    }
  }

  // 0. Explicit "make a task / create a task / add a task" directly for AI Dairy
  const taskCommandMatch = userText.match(
    /^(?:please\s+|can you\s+)?(?:make|create|add|schedule|save)\s+(?:a\s+|an\s+|this\s+|new\s+)?(?:task|to-?do)(?:\s+(?:for|in|to)\s+(?:this\s+|my\s+)?ai\s+dai?ry)?(?:\s+(?:to|for|about|:))?\s+(.+)$/i
  );
  if (taskCommandMatch && taskCommandMatch[1].trim().length >= 2) {
    const rawTitle = taskCommandMatch[1].replace(/[.!?]+$/, '').trim();
    const isTomorrow = /\btomorrow\b/i.test(rawTitle);
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const dueDate = isTomorrow ? toLocalDateKey(tomorrowDate) : targetDateKey;
    const time = parseTimeHint(rawTitle);
    const cleanTitle = titleCase(
      rawTitle.replace(/\s+\b(today|tomorrow)\b/i, '').trim() || rawTitle
    );
    const priority: TodoPriority = /\b(urgent|asap|important|high)\b/i.test(rawTitle)
      ? 'high'
      : 'medium';
    const base: Omit<TodoItem, 'suggestions'> = {
      id: makeId('todo'),
      type: 'todo',
      title: cleanTitle,
      priority,
      dueDate,
      dueTime: time
        ? `${String(time.hours).padStart(2, '0')}:${String(time.minutes).padStart(2, '0')}`
        : undefined,
      estimatedMinutes: 20,
      person: extractPeople(cleanTitle)[0],
      completed: false,
      sourceDump: userText,
      createdAt: buildDateTimeOnDate(dueDate, time ? `${time.hours}:${time.minutes}` : '09:00'),
    };
    const newTodo: TodoItem = {
      ...base,
      suggestions: buildTodoSuggestions(base, currentData.notes, currentData.reminders),
    };
    const timeStr = base.dueTime || '09:00';
    mutations.addTodos = [newTodo];
    actionsTaken.push(`Added task "${cleanTitle}" (${dueDate})`);
    return {
      replyText: localizedReply(style, 'task_created', { date: dueDate, title: cleanTitle }),
      detectedLanguage,
      quickReplies: ["What's on my plate today?", 'World news today', 'Show my shopping list'],
      actionsTaken,
      calendarEvent: {
        title: cleanTitle,
        dateKey: dueDate,
        time: timeStr,
        kind: 'task',
      },
      mutations,
      usedGemini: false,
    };
  }

  // 0a. Explicit "add ... to my calendar" / "schedule ..." event creation
  const calAddMatch = userText.match(
    /^(?:please\s+|can you\s+)?(?:add|schedule|put|book|save)\s+(.+?)\s+(?:to|on|in)\s+(?:my\s+|the\s+|google\s+|ai\s+dai?ry\s+)?calendar(?:\s+(?:for|on|at)?\s*(.+))?$/i
  );
  if (calAddMatch) {
    const combined = `${calAddMatch[1]} ${calAddMatch[2] || ''}`.trim();
    const isTomorrow = /\btomorrow\b/i.test(combined);
    const tomorrowDate = new Date();
    tomorrowDate.setDate(tomorrowDate.getDate() + 1);
    const dateKey = isTomorrow ? toLocalDateKey(tomorrowDate) : targetDateKey;
    const timeHint = parseTimeHint(combined);
    const hh = String(timeHint?.hours ?? 9).padStart(2, '0');
    const mm = String(timeHint?.minutes ?? 0).padStart(2, '0');
    const startTime = `${hh}:${mm}`;
    const cleanEventTitle = titleCase(
      calAddMatch[1]
        .replace(/\b(tomorrow|today|next week|at\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\b/gi, '')
        .replace(/\s{2,}/g, ' ')
        .trim() || calAddMatch[1].trim()
    );
    const cat = detectReminderCategory(cleanEventTitle);
    const base: Omit<ReminderItem, 'suggestions'> = {
      id: makeId('rem'),
      type: 'reminder',
      title: cleanEventTitle,
      category: cat,
      person: extractPeople(cleanEventTitle)[0],
      dateTime: buildDateTimeOnDate(dateKey, startTime),
      recurring: cat === 'birthday' || cat === 'anniversary' ? 'yearly' : 'none',
      completed: false,
      triggered: false,
      sourceDump: userText,
      createdAt: new Date().toISOString(),
    };
    const newRem: ReminderItem = {
      ...base,
      suggestions: buildReminderSuggestions(base, currentData.notes),
    };
    mutations.addReminders = [newRem];
    actionsTaken.push(`Added "${cleanEventTitle}" to Calendar`);
    const timeStr12 = new Date(2000, 0, 1, timeHint?.hours ?? 9, timeHint?.minutes ?? 0).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
    return {
      replyText:
        style === 'en'
          ? `All right, I've added that to your calendar. ${isTomorrow ? 'Tomorrow' : dateKey} at ${timeStr12} for ${cleanEventTitle}.`
          : localizedReply(style, 'task_created', { date: dateKey, title: cleanEventTitle }),
      detectedLanguage,
      quickReplies: ["What's on my plate today?", 'Add another event'],
      actionsTaken,
      calendarEvent: {
        title: cleanEventTitle,
        dateKey,
        time: startTime,
        kind: 'reminder',
        category: cat,
      },
      mutations,
      usedGemini: false,
    };
  }

  // 0b. Worldwide / global live knowledge query (weather, time zones, world news, global briefing, currency, facts)
  const globalKind = detectGlobalQuery(userText);
  if (globalKind) {
    const diaryContext = `Selected date: ${targetDateKey}. Todos: ${currentData.todos
      .filter((t) => !t.completed)
      .slice(0, 6)
      .map((t) => t.title)
      .join('; ')}. Reminders: ${currentData.reminders
      .filter((r) => !r.completed)
      .slice(0, 6)
      .map((r) => r.title)
      .join('; ')}.`;
    const globalRes = await answerGlobalQuery(userText, globalKind, {
      geminiApiKey: currentData.settings.geminiApiKey,
      detectedLanguage,
      diaryContext,
    });
    actionsTaken.push(globalRes.sourceLabel);
    return {
      replyText: globalRes.replyText,
      detectedLanguage,
      quickReplies: globalRes.quickReplies,
      actionsTaken,
      sourceLabel: globalRes.sourceLabel,
      sourceUrl: globalRes.sourceUrl,
      suggestedTaskTitle: globalRes.suggestedTaskTitle,
      mutations,
      usedGemini: globalRes.usedGemini,
    };
  }

  // Native greetings & conversational starters across all Indian + world languages
  const isPureConversation =
    /^(hi|hey|hello|namaste|namaskar|vanakkam|namaskaram|sat sri akal|salaam|assalamualaikum|johar|aadab|hola|bonjour|salut|hallo|ciao|olá|नमस्ते|नमस्कार|హాయ్|నమస్కారం|வணக்கம்|ಹಾಯ್|ನಮಸ್ಕಾರ|നമസ്കാരം|নমস্কার|નમસ્તે|ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ|ନମସ୍କାର|নমস্কাৰ|السلام علیکم|آداب|how are you|kaise ho|kaisi ho|ela unnav|ela unnaru|epdi irukka|epdi irukkinga|hegiddira|thanks|thank you|shukriya|dhanyawad|dhanyavadalu|nandri|gracias|merci|danke)/i.test(
      lower
    );

  if (isPureConversation) {
    if (/how are|kaise|kaisi|ela un|epdi iru|hegiddi|ఎలా ఉన్న|எப்படி இருக்க|कैसे हो|कैसी हो|cómo|comment|wie geht|come stai/.test(lower)) {
      return {
        replyText: localizedReply(style, 'how_are_you'),
        detectedLanguage,
        quickReplies: ["What's on my plate today?", 'Suggest gifts for Priya'],
        actionsTaken,
        mutations,
        usedGemini: false,
      };
    }
    if (/thank|shukriya|dhanyawad|dhanyavadalu|nandri|gracias|merci|danke|धन्यवाद|ధన్యవాదాలు|நன்றி/.test(lower)) {
      return {
        replyText: localizedReply(style, 'thank_you'),
        detectedLanguage,
        quickReplies: ["What's on my plate today?"],
        actionsTaken,
        mutations,
        usedGemini: false,
      };
    }
    if (!/(आज|क्या|काम|பணி|ఈరోజు|shopping|list|birthday|pendiente|hoy)/i.test(lower)) {
      return {
        replyText: localizedReply(style, 'greeting'),
        detectedLanguage,
        quickReplies: ["What's on my plate today?", 'Suggest gifts for Priya', 'Show my shopping list'],
        actionsTaken,
        mutations,
        usedGemini: false,
      };
    }
  }

  // 0b. Explicit "set / add / create a reminder | alert | alarm" command
  const reminderCommandMatch = userText.match(
    /(?:^|\b)(?:please\s+|can you\s+|could you\s+)?(?:set|add|create|make|save|schedule)\s+(?:a\s+|an\s+|new\s+)?(?:reminder|alert|alarm)\s+(.+)$|^(?:please\s+|can you\s+)?remind\s+me\s+(.+)$/i
  );
  if (reminderCommandMatch) {
    const rawRemBody = (reminderCommandMatch[1] || reminderCommandMatch[2] || '')
      .replace(/[.!?]+$/, '')
      .trim();

    if (rawRemBody.length >= 2) {
      const remIso = parseDateTimeFromClause(rawRemBody);
      const remDateObj = new Date(remIso);
      const remDateKey = toLocalDateKey(remDateObj);
      const remTimeStr = `${String(remDateObj.getHours()).padStart(2, '0')}:${String(
        remDateObj.getMinutes()
      ).padStart(2, '0')}`;

      // Strip date/year/connector boilerplate to get a clean reminder title
      let cleanedTitle = rawRemBody
        .replace(/\b(?:on\s+the|for\s+the|on|for)?\s*\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*20\d{2})?\b/gi, ' ')
        .replace(/\b(?:on\s+|for\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:\s*,?\s*20\d{2})?\b/gi, ' ')
        .replace(/\b(?:on\s+the|for\s+the|on|for)?\s*\d{1,2}(?:st|nd|rd|th)(?:\s+(?:of\s+)?(?:this|next)\s+month)?\b/gi, ' ')
        .replace(/\b20\d{2}\b/g, ' ')
        .replace(/\b(?:day after tomorrow|tomorrow|today|next week|next friday|tonight|morning|afternoon|evening|kal|repu|aaj|eeroju)\b/gi, ' ')
        .replace(/\b(?:at\s+)?\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/gi, ' ')
        .replace(/^\s*(?:that|as|about|to|of|is|it's|its|it\s+is|for|on|at|in|,)\s+/i, '')
        .replace(/^\s*(?:that|as|about|to|of|is|it's|its|it\s+is|for|on|at|in|,)\s+/i, '')
        .replace(/^\s*(?:that|as|about|to|of|is|it's|its|it\s+is|for|on|at|in|,)\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (!cleanedTitle) cleanedTitle = 'Scheduled Alert';

      const lowerBody = rawRemBody.toLowerCase();
      let category: ReminderCategory = 'general';
      if (/birthday|bday|b'day|janamdin|puttinroju|pirandhanaal/.test(lowerBody)) {
        category = 'birthday';
      } else if (/anniversary|shaadi|wedding/.test(lowerBody)) {
        category = 'anniversary';
      } else if (/bill|rent|electricity|emi|pay/.test(lowerBody)) {
        category = 'bill';
      } else if (/doctor|dentist|hospital|clinic|appointment/.test(lowerBody)) {
        category = 'appointment';
      } else if (/meeting|standup|sync|zoom|interview/.test(lowerBody)) {
        category = 'meeting';
      } else if (/call|phone|ring/.test(lowerBody)) {
        category = 'call';
      }

      const possessivePerson = cleanedTitle.match(/\b([a-z]+)(?:'s|’s)\s+(?:birthday|anniversary)/i)?.[1];
      const extractedPerson =
        (possessivePerson && possessivePerson.toLowerCase() !== 'my' ? titleCase(possessivePerson) : undefined) ||
        (/wife/i.test(cleanedTitle) ? 'Wife' : undefined) ||
        (/husband/i.test(cleanedTitle) ? 'Husband' : undefined) ||
        extractPeople(cleanedTitle)[0];

      const finalTitle = titleCase(cleanedTitle);

      const base: Omit<ReminderItem, 'suggestions'> = {
        id: makeId('rem'),
        type: 'reminder',
        title: finalTitle,
        category,
        person: extractedPerson,
        dateTime: remIso,
        recurring: category === 'birthday' || category === 'anniversary' ? 'yearly' : 'none',
        completed: false,
        triggered: false,
        sourceDump: userText,
        createdAt: new Date().toISOString(),
      };
      const newReminder: ReminderItem = {
        ...base,
        suggestions: buildReminderSuggestions(base, currentData.notes),
      };

      const prettyDate = remDateObj.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });

      mutations.addReminders = [newReminder];
      actionsTaken.push(`Added reminder "${finalTitle}" (${remDateKey})`);
      return {
        replyText: `Got it! I added a ${category === 'general' ? '' : `${category} `}reminder for ${finalTitle} on ${prettyDate} at ${remTimeStr}.`,
        detectedLanguage,
        quickReplies:
          category === 'birthday' || category === 'anniversary'
            ? [`Suggest gifts for ${extractedPerson || 'them'}`, `Draft birthday wish for ${extractedPerson || 'them'}`, "What's on my plate today?"]
            : ["What's on my plate today?", 'Show remaining reminders'],
        actionsTaken,
        calendarEvent: {
          title: finalTitle,
          dateKey: remDateKey,
          time: remTimeStr,
          kind: 'reminder',
          category,
        },
        mutations,
        usedGemini: false,
      };
    }
  }

  // 1. Add flowers / gift / note preference for active or birthday reminder
  const targetBday =
    activeReminder?.category === 'birthday' || activeReminder?.category === 'anniversary'
      ? activeReminder
      : currentData.reminders.find((r) => r.category === 'birthday' && !r.completed) || null;

  if (
    targetBday &&
    !/\b(reminder|remind|birthday|anniversary|meeting|appointment|bill|tomorrow|next week)\b/i.test(lower) &&
    /\b(add|yes|sure|okay|ok|please|haan|avunu|aama|howdu|sí|oui|ja|जोड़|యాడ్|சேர்)\b/i.test(lower) &&
    /\b(flower|bouquet|lily|lilies|rose|roses|gift|chocolate|cake|card|both|pref|phool|puvvulu|poo|fleurs|flores)\b/i.test(
      lower
    )
  ) {
    const who = targetBday.person || 'them';
    const relatedNotes = findRelatedNotes(who, targetBday.title, currentData.notes);
    const prefs = relatedNotes.flatMap((n) => n.preferences);
    const itemsToAdd: ShoppingItem[] = [];

    if (/flower|bouquet|lily|lilies|rose|roses|both|yes|that|them|haan|avunu|phool|puvvulu|fleurs|flores/.test(lower)) {
      const flowerName =
        prefs.find((p) => /lil|rose|orchid|tulip|flower|sunflower|jasmine/i.test(p)) ||
        'fresh flower bouquet';
      const base: Omit<ShoppingItem, 'suggestions'> = {
        id: makeId('shop'),
        type: 'shopping',
        name: titleCase(flowerName.includes('bouquet') ? flowerName : `Bouquet of ${flowerName}`),
        quantity: '1 bouquet',
        category: 'Gifts & Flowers',
        bought: false,
        estimatedPrice: '₹650',
        forPerson: who,
        linkedReminderId: targetBday.id,
        createdAt: new Date().toISOString(),
      };
      itemsToAdd.push({
        ...base,
        suggestions: buildShoppingSuggestions(base, currentData.reminders, currentData.shopping),
      });
    }

    if (/chocolate|gift|cake|both|yes|that|them|haan|avunu/.test(lower)) {
      const giftName =
        prefs.find((p) => !/lil|rose|orchid|tulip|flower|sunflower|jasmine/i.test(p)) ||
        'Artisan chocolates & card';
      const base: Omit<ShoppingItem, 'suggestions'> = {
        id: makeId('shop'),
        type: 'shopping',
        name: titleCase(giftName),
        quantity: '1',
        category: 'Gifts & Flowers',
        bought: false,
        estimatedPrice: '₹550',
        forPerson: who,
        linkedReminderId: targetBday.id,
        createdAt: new Date().toISOString(),
      };
      itemsToAdd.push({
        ...base,
        suggestions: buildShoppingSuggestions(base, currentData.reminders, currentData.shopping),
      });
    }

    if (itemsToAdd.length > 0) {
      mutations.addShopping = itemsToAdd;
      const names = itemsToAdd.map((i) => i.name).join(' and ');
      actionsTaken.push(`Added ${names} to Shopping`);
      return {
        replyText: localizedReply(style, 'added_gifts', { who, names }),
        detectedLanguage,
        quickReplies: [
          `Draft birthday wish for ${who}`,
          'Remind me again in 1 hour',
          'Show my shopping list',
        ],
        actionsTaken,
        mutations,
        usedGemini: false,
      };
    }
  }

  // 2. Draft birthday wish
  if (
    /\b(wish|wishes|message|greet|draft|funny|sweet|heartfelt|sandesh|subhakankshalu|vaazhthu)\b/i.test(lower) &&
    (targetBday || /birthday|bday/.test(lower))
  ) {
    const who = targetBday?.person || extractPeople(userText)[0] || 'your friend';
    const relatedNotes = findRelatedNotes(who, userText, currentData.notes);
    let wish = buildBirthdayWish(who, relatedNotes);
    if (/funny|joke|playful/.test(lower)) {
      wish = `Happy Birthday, ${who}! Officially older, supposedly wiser, and still my favorite person to celebrate with. Cake first, adulting tomorrow!`;
    } else if (/short|simple/.test(lower)) {
      wish = `Happy Birthday, ${who}! Wishing you an amazing day and a bright year ahead!`;
    }
    actionsTaken.push(`Drafted birthday wish for ${who}`);
    return {
      replyText: localizedReply(style, 'draft_wish', { who, wish }),
      detectedLanguage,
      quickReplies: [
        'Make it funny instead',
        `Add flowers for ${who}`,
        'Remind me in 30 minutes',
      ],
      actionsTaken,
      mutations,
      usedGemini: false,
    };
  }

  // 3. Snooze active reminder
  if (/\bsnooze|later|remind me (?:again )?in|baad mein|tarvata\b/i.test(lower) && (activeReminder || targetBday)) {
    const target = activeReminder || targetBday!;
    const minMatch = lower.match(/(\d+)\s*(min|minute|hr|hour)/);
    let mins = 30;
    if (minMatch) {
      const val = parseInt(minMatch[1], 10);
      mins = /hr|hour/.test(minMatch[2]) ? val * 60 : val;
    }
    mutations.snoozeReminder = { id: target.id, minutes: mins };
    actionsTaken.push(`Snoozed "${target.title}" for ${mins} min`);
    return {
      replyText: localizedReply(style, 'snoozed', { title: target.title, mins }),
      detectedLanguage,
      quickReplies: ["What's on my plate today?", 'Show my shopping list'],
      actionsTaken,
      mutations,
      usedGemini: false,
    };
  }

  // 4. Mark shopping item as bought
  if (/\b(bought|purchased|got the|picked up|mark .* bought|kharid liya)\b/i.test(lower)) {
    const matched = currentData.shopping.filter(
      (s) => !s.bought && lower.includes(s.name.toLowerCase().split(' ')[0])
    );
    if (matched.length > 0) {
      mutations.completeShoppingIds = matched.map((m) => m.id);
      const names = matched.map((m) => m.name).join(' and ');
      const left = Math.max(0, currentData.shopping.filter((s) => !s.bought).length - matched.length);
      actionsTaken.push(`Marked ${names} bought`);
      return {
        replyText: localizedReply(style, 'marked_bought', { names, left }),
        detectedLanguage,
        quickReplies: ['What else do I need to buy?', "What's on my plate today?"],
        actionsTaken,
        mutations,
        usedGemini: false,
      };
    }
  }

  // 5. Mark todo / reminder done
  if (/\b(done|finished|completed|complete|ho gaya|aipoindi)\b/i.test(lower)) {
    const todoMatch = currentData.todos.find(
      (t) =>
        !t.completed &&
        t.title
          .toLowerCase()
          .split(/\s+/)
          .some((w) => w.length >= 4 && lower.includes(w))
    );
    if (todoMatch) {
      mutations.completeTodoIds = [todoMatch.id];
      actionsTaken.push(`Completed "${todoMatch.title}"`);
      return {
        replyText: localizedReply(style, 'marked_done', { title: todoMatch.title }),
        detectedLanguage,
        quickReplies: ["What's next today?", 'Suggest a focus task'],
        actionsTaken,
        mutations,
        usedGemini: false,
      };
    }
    const remMatch = currentData.reminders.find(
      (r) => !r.completed && lower.includes((r.person || r.title.split(' ')[0]).toLowerCase())
    );
    if (remMatch) {
      mutations.completeReminderIds = [remMatch.id];
      actionsTaken.push(`Completed "${remMatch.title}"`);
      return {
        replyText: localizedReply(style, 'marked_done', { title: remMatch.title }),
        detectedLanguage,
        quickReplies: ['Show remaining reminders', 'Check my shopping list'],
        actionsTaken,
        mutations,
        usedGemini: false,
      };
    }
  }

  // 6. Query notes / memory
  if (/\b(note|notes|know about|remember about|what did i|favorite|favourite|likes|loves|pasand|ishtam)\b/i.test(lower)) {
    const matchedNotes = currentData.notes.filter((n) => {
      const words = [...n.people, ...n.tags, n.title].join(' ').toLowerCase();
      return lower
        .split(/\W+/)
        .some(
          (w) =>
            w.length >= 3 &&
            !['the', 'and', 'what', 'did', 'note', 'notes', 'about', 'have', 'know', 'likes', 'loves', 'remember', 'for', 'pasand', 'ishtam'].includes(w) &&
            words.includes(w)
        );
    });
    if (matchedNotes.length > 0) {
      const top = matchedNotes[0];
      return {
        replyText: localizedReply(style, 'note_recall', { title: top.title, content: top.content }),
        detectedLanguage,
        quickReplies: top.preferences.length
          ? [`Add ${top.preferences[0]} to shopping`, "What's on my plate today?"]
          : ["What's on my plate today?", 'Check reminders'],
        actionsTaken: [`Searched ${currentData.notes.length} notes`],
        mutations,
        usedGemini: false,
      };
    }
  }

  // 7. Daily summary
  if (/(\b(plate|today|summary|schedule|pending|left|what's on|overview|status|agenda|aaj|eeroju|innaiku|hoy|pendiente|aujourd'hui)\b|आज|क्या काम|ఈరోజు|ఇవాళ|இன்று|ಇಂದು)/i.test(lower) && !/\b(buy|birthday|remind|call|shopping|list)\b/i.test(lower)) {
    const openTodos = currentData.todos.filter((t) => !t.completed).length;
    const openRems = currentData.reminders.filter((r) => !r.completed);
    const openShop = currentData.shopping.filter((s) => !s.bought).length;
    const bday = openRems.find((r) => r.category === 'birthday');
    const extra = bday && style === 'en' ? ` Most important: ${bday.title}!` : '';
    return {
      replyText: localizedReply(style, 'daily_summary', {
        todos: openTodos,
        rems: openRems.length,
        shop: openShop,
        extra,
      }),
      detectedLanguage,
      quickReplies: bday
        ? [`Suggest gifts for ${bday.person || 'birthday'}`, 'Show my shopping list']
        : ['Show my shopping list', 'Read my notes'],
      actionsTaken: ['Reviewed live organizer state'],
      mutations,
      usedGemini: false,
    };
  }

  if (/\b(shopping|groceries|buy list|to buy)\b/i.test(lower) && !/\b(add|buy|order|pick up)\b/i.test(lower)) {
    const openShop = currentData.shopping.filter((s) => !s.bought);
    if (openShop.length === 0) {
      return {
        replyText: localizedReply(style, 'shopping_empty'),
        detectedLanguage,
        quickReplies: ["What's on my plate today?"],
        actionsTaken,
        mutations,
        usedGemini: false,
      };
    }
    const items = openShop.map((s) => (s.quantity ? `${s.quantity} ${s.name}` : s.name)).join(', ');
    return {
      replyText: localizedReply(style, 'shopping_list', { items }),
      detectedLanguage,
      quickReplies: ['Suggest gift ideas', "What's on my plate today?"],
      actionsTaken,
      mutations,
      usedGemini: false,
    };
  }

  // 8. Gift ideas
  if (/\b(gift|gifts|present|flower|flowers|idea|ideas|suggest|regalo|cadeau)\b/i.test(lower)) {
    const who = targetBday?.person || extractPeople(userText)[0] || 'them';
    const relatedNotes = findRelatedNotes(who, userText, currentData.notes);
    const prefs = relatedNotes.flatMap((n) => n.preferences);
    if (prefs.length > 0) {
      return {
        replyText: localizedReply(style, 'gift_with_prefs', { who, prefs: prefs.join(', ') }),
        detectedLanguage,
        quickReplies: [
          `Yes, add flowers and gift for ${who}`,
          `Draft birthday wish for ${who}`,
          'Remind me in 1 hour',
        ],
        actionsTaken: [`Analyzed personal notes for ${who}`],
        mutations,
        usedGemini: false,
      };
    }
    return {
      replyText: localizedReply(style, 'gift_generic', { who }),
      detectedLanguage,
      quickReplies: [
        `Yes, add flowers and gift for ${who}`,
        `Draft birthday wish for ${who}`,
      ],
      actionsTaken,
      mutations,
      usedGemini: false,
    };
  }

  // 9. Action/dump statements inside chat
  if (
    /\b(buy|remind|birthday|note:|call|finish|send|pay|tomorrow|kal|repu|meeting|appointment|add|kharid|konali|vaanganum|comprar|acheter)\b/i.test(
      lower
    )
  ) {
    const parsed = await parseVoiceDump(
      userText.replace(/^(?:please\s+|can you\s+)?add\s+/i, ''),
      detectedLanguage.bcp47,
      currentData
    );
    if (parsed.todos.length) mutations.addTodos = parsed.todos;
    if (parsed.reminders.length) mutations.addReminders = parsed.reminders;
    if (parsed.shopping.length) mutations.addShopping = parsed.shopping;
    if (parsed.notes.length) mutations.addNotes = parsed.notes;
    actionsTaken.push(parsed.agentSummary);
    const firstRem = parsed.reminders[0];
    const firstTodo = parsed.todos[0];
    const autoCalEvent: CalendarEventPreview | undefined = firstRem
      ? {
          title: firstRem.title,
          dateKey: toLocalDateKey(firstRem.dateTime),
          time: `${String(new Date(firstRem.dateTime).getHours()).padStart(2, '0')}:${String(
            new Date(firstRem.dateTime).getMinutes()
          ).padStart(2, '0')}`,
          kind: 'reminder',
          category: firstRem.category,
        }
      : firstTodo
        ? {
            title: firstTodo.title,
            dateKey: firstTodo.dueDate || targetDateKey,
            time: firstTodo.dueTime || '09:00',
            kind: 'task',
          }
        : undefined;
    return {
      replyText: parsed.spokenResponse,
      detectedLanguage: parsed.detectedLanguage,
      quickReplies: parsed.reminders.some((r) => r.category === 'birthday')
        ? ['Suggest gifts & flowers', 'Draft a birthday wish']
        : ["What's on my plate today?", 'Show my shopping list'],
      actionsTaken,
      calendarEvent: autoCalEvent,
      mutations,
      usedGemini: parsed.usedGemini,
    };
  }

  // 10. Optional Gemini Live Chat API fallback (speaks ANY language in the world naturally!)
  if (currentData.settings.geminiApiKey) {
    const context = `Todos: ${currentData.todos.filter((t) => !t.completed).map((t) => t.title).join('; ')}
Reminders: ${currentData.reminders.filter((r) => !r.completed).map((r) => `${r.title} (${r.category})`).join('; ')}
Shopping: ${currentData.shopping.filter((s) => !s.bought).map((s) => s.name).join('; ')}
Notes: ${currentData.notes.map((n) => `${n.title}: ${n.content}`).join(' | ')}`;

    const prompt = `You are "Dairy", a warm, friendly, natural female voice companion speaking EXACTLY like Gemini Live Chat.
CRITICAL RULE: Detect the exact language, script, and slang/style of the user's message and reply ONLY in that exact language and style! (If Hindi speak Hindi, if Hinglish speak Hinglish, if Telugu speak Telugu, if Tenglish speak Tenglish, if Tamil speak Tamil, if Arabic speak Arabic, if Japanese speak Japanese, etc.)
Keep your answer short (1-2 natural spoken sentences), warm, expressive, zero markdown, zero emojis, zero bullet points.
App state: ${context}
Active reminder: ${activeReminder ? activeReminder.title : 'none'}
User message: "${userText}"
Return JSON: { "replyText": string, "quickReplies": string[] }`;

    const raw = await callGeminiJSON(currentData.settings.geminiApiKey, prompt);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed.replyText) {
          return {
            replyText: String(parsed.replyText),
            detectedLanguage,
            quickReplies: Array.isArray(parsed.quickReplies)
              ? parsed.quickReplies.slice(0, 3).map(String)
              : ["What's on my plate today?"],
            actionsTaken: [`Gemini Live (${detectedLanguage.name})`],
            mutations,
            usedGemini: true,
          };
        }
      } catch {
        // Fallback below
      }
    }
  }

  return {
    replyText: localizedReply(style, 'fallback', { text: userText }),
    detectedLanguage,
    quickReplies: [
      "What's on my plate today?",
      'Suggest gifts for Priya',
      'Draft a birthday wish',
      'Show my shopping list',
    ],
    actionsTaken,
    mutations,
    usedGemini: false,
  };
}
