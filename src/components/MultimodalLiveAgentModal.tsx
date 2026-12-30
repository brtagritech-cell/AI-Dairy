import { useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import {
  ArrowUpSquare,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mic,
  MicOff,
  Radio,
  Send,
  Video,
  VideoOff,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppData,
  CalendarEventPreview,
  NoteItem,
  ReminderCategory,
  ReminderItem,
  ShoppingCategory,
  ShoppingItem,
  TodoPriority,
} from '../types';
import { getLanguageOption } from '../data/languages';
import {
  MultimodalLiveClient,
  buildSpecialAgentSystemPrompt,
  type LiveConnectionState,
  type LiveToolCallRequest,
} from '../services/multimodalLive';
import { talkBackToAgent } from '../services/aiAgent';
import { buildDateTimeOnDate, toLocalDateKey } from '../utils/dateUtils';
import { CalendarEventCard } from './CalendarEventCard';

interface SpecialAgentMessage {
  id: string;
  role: 'user' | 'agent';
  text: string;
  timestamp: string;
  imagePreview?: string;
  badge?: string;
  calendarEvent?: CalendarEventPreview;
}

interface MultimodalLiveAgentModalProps {
  open: boolean;
  onClose: () => void;
  data: AppData;
  selectedDateKey: string;
  isSpeechListening: boolean;
  isSpeechSpeaking: boolean;
  liveTranscript: string;
  onStartSpeechMic: (onFinal: (txt: string) => void) => void;
  onStopSpeechMic: () => void;
  onSpeakText: (text: string, lang?: string) => void;
  onStopSpeaking: () => void;
  onSaveApiKey: (key: string) => void;
  onLanguageChange: (lang: string) => void;
  onApplyAgentTask: (title: string, dueDate?: string, dueTime?: string, priority?: TodoPriority) => void;
  onApplyAgentReminder?: (rem: ReminderItem) => void;
  onApplyAgentShopping?: (item: ShoppingItem) => void;
  onApplyAgentNote?: (note: NoteItem) => void;
  onSelectCalendarDate?: (dateKey: string) => void;
}

function getOpeningGreeting(langCode: string): string {
  const base = (langCode || 'en-IN').toLowerCase().split('-')[0];
  switch (base) {
    case 'te':
      return 'నమస్కారం! నేను మీకు ఎలా సహాయం చేయగలను? మీ AI డైరీ క్యాలెండర్‌లో ఏదైనా జోడించమన్నా, ప్రపంచంలోని ఏ విషయం గురించి అయినా అడగండి.';
    case 'hi':
      return 'नमस्ते! मैं आपकी क्या मदद कर सकता हूँ? अपने AI डायरी कैलेंडर में कुछ जोड़ना हो या दुनिया के बारे में कुछ पूछना हो, बस बोलिए।';
    case 'ta':
      return 'வணக்கம்! நான் உங்களுக்கு எப்படி உதவ முடியும்? உங்கள் AI டைரி காலெண்டரில் சேர்க்கவோ எதைப் பற்றியும் கேட்கவோ சொல்லுங்கள்.';
    case 'kn':
      return 'ನಮಸ್ಕಾರ! ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ? ನಿಮ್ಮ AI ಡೈರಿ ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸಲು ಅಥವಾ ಏನನ್ನಾದರೂ ಕೇಳಲು ಹೇಳಿ.';
    case 'ml':
      return 'നമസ്കാരം! ഞാൻ നിങ്ങൾക്ക് എങ്ങനെ സഹായിക്കണം? AI ഡയറി കലണ്ടറിലേക്കോ ലോകത്തെക്കുറിച്ചോ എന്തും ചോദിക്കാം.';
    case 'bn':
      return 'নমস্কার! আমি আপনাকে কীভাবে সাহায্য করতে পারি? আপনার AI ডায়েরি ক্যালেন্ডারে কিছু যোগ করতে বা যেকোনো কিছু জানতে বলুন।';
    default:
      return 'What can I help you with today? Ask me anything about AI Dairy or the world — or say "Add Campus Sustainability Day to my calendar tomorrow at 9 AM".';
  }
}

function answerAppGuideQuestion(query: string, data: AppData, selectedDateKey: string): string | null {
  const lower = query.toLowerCase().trim();

  // Never intercept action commands (adding/scheduling/creating events or tasks)
  if (/^(add|schedule|put|book|save|create|make|remind|switch|change|set)\b/.test(lower)) {
    return null;
  }

  if (/(what can you help|what can you do|who are you|capabilities|help me)/.test(lower)) {
    return 'I can add events and tasks right onto your calendar with a live confirmation card, explain everything inside AI Dairy, switch across all 22 Scheduled Indian languages, answer live world news, weather, time zones, and facts, and connect over WebSocket via the @google/genai Multimodal Live API for real-time audio and camera vision.';
  }

  if (/(how (does|do) (this|the|ai dairy)|about (this|the) app|guide|tutorial|explain (the )?app|features)/.test(lower)) {
    return 'AI Dairy keeps Live Voice Chat above your interactive Month/Week Calendar, with all reminders, tasks, shopping items, and notes for the selected date right below. Tap + anytime to open this Gemini Live-style agent with calendar cards, camera snapshots, and image uploads.';
  }

  if (/(summarize|overview|status|what'?s on my (diary|calendar|schedule)|show my (diary|calendar|schedule))/.test(lower)) {
    const openT = data.todos.filter((t) => !t.completed).length;
    const openR = data.reminders.filter((r) => !r.completed).length;
    const openS = data.shopping.filter((s) => !s.bought).length;
    return `You have ${openT} open tasks, ${openR} active reminders, ${openS} shopping items, and ${data.notes.length} linked notes as of ${selectedDateKey}.`;
  }

  return null;
}

const GEMINI_TEXT_MODELS = ['gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-flash-latest'];

function formatFriendlyError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Gemini connection error');
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) return String(parsed.error.message);
  } catch {
    const match = raw.match(/"message"\s*:\s*"([^"]+)"/);
    if (match?.[1]) return match[1];
  }
  return raw.slice(0, 220);
}

async function askGeminiLiveAgent(
  apiKey: string,
  query: string,
  langLabel: string,
  data: AppData,
  selectedDateKey: string,
  history: SpecialAgentMessage[]
): Promise<{ text: string; modelUsed: string }> {
  const ai = new GoogleGenAI({ apiKey: apiKey.trim() });
  const openTodos = data.todos.filter((t) => !t.completed).slice(0, 12).map((t) => t.title);
  const openReminders = data.reminders
    .filter((r) => !r.completed)
    .slice(0, 12)
    .map((r) => `${r.title} (${r.category})`);
  const openShopping = data.shopping.filter((s) => !s.bought).slice(0, 12).map((s) => s.name);
  const notes = data.notes.slice(0, 8).map((n) => `${n.title}: ${n.content}`);
  const recent = history
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'User' : 'Gemini'}: ${m.text}`)
    .join('\n');

  const prompt = `You are "Gemini Live • AI Dairy", a real-time multimodal voice & live translation assistant powered exclusively by Gemini.
You can:
- Translate ANY speech/text seamlessly between any languages in real time when asked (or reply in the exact language the user writes/speaks; active language: ${langLabel}).
- Answer ANYTHING about the user's AI Dairy below.
- Answer ANY question worldwide (with Google Search grounding).
Keep replies warm, crisp, natural aloud (no markdown stars, no emojis).

Live AI Dairy snapshot (${selectedDateKey}):
- Open Tasks: ${openTodos.join('; ') || 'None'}
- Upcoming Reminders: ${openReminders.join('; ') || 'None'}
- Shopping List: ${openShopping.join('; ') || 'None'}
- Notes: ${notes.join(' | ') || 'None'}

${recent ? `Conversation so far:\n${recent}\n\n` : ''}User: ${query}`;

  let lastErr: unknown = null;
  for (const model of GEMINI_TEXT_MODELS) {
    try {
      const res = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { tools: [{ googleSearch: {} }] },
      });
      const text = res.text?.trim();
      if (text) return { text, modelUsed: model };
    } catch (err) {
      lastErr = err;
      try {
        const plainRes = await ai.models.generateContent({ model, contents: prompt });
        const text = plainRes.text?.trim();
        if (text) return { text, modelUsed: model };
      } catch (plainErr) {
        lastErr = plainErr;
      }
    }
  }
  throw lastErr ?? new Error('Unable to reach Gemini right now.');
}

const STARTER_CHIPS = [
  'Add Campus Sustainability Day to my calendar tomorrow at 9am',
  'What can you help me with?',
  'How does AI Dairy work?',
  'World news today',
  'Switch to Telugu',
];

export function MultimodalLiveAgentModal({
  open,
  onClose,
  data,
  selectedDateKey,
  isSpeechListening,
  isSpeechSpeaking,
  liveTranscript,
  onStartSpeechMic,
  onStopSpeechMic,
  onSpeakText,
  onStopSpeaking,
  onSaveApiKey,
  onLanguageChange,
  onApplyAgentTask,
  onApplyAgentReminder,
  onApplyAgentShopping,
  onApplyAgentNote,
  onSelectCalendarDate,
}: MultimodalLiveAgentModalProps) {
  const clientRef = useRef<MultimodalLiveClient | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const streamingMsgIdRef = useRef<string | null>(null);
  const handleSendRef = useRef<(rawText: string) => void>(() => {});
  const executeLiveToolCallRef = useRef<(call: LiveToolCallRequest) => Record<string, any>>(() => ({ ok: true }));

  const [messages, setMessages] = useState<SpecialAgentMessage[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const [connState, setConnState] = useState<LiveConnectionState>('idle');
  const [connDetail, setConnDetail] = useState('Multimodal Live Ready');
  const [apiKeyDraft, setApiKeyDraft] = useState(data.settings.geminiApiKey || '');
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [liveModel, setLiveModel] = useState('gemini-live-1');
  const [audioLevel, setAudioLevel] = useState(0);
  const [cameraOn, setCameraOn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const activeLang = getLanguageOption(data.settings.language);

  useEffect(() => {
    setApiKeyDraft(data.settings.geminiApiKey || '');
  }, [data.settings.geminiApiKey]);

  useEffect(() => {
    if (!open) {
      clientRef.current?.disconnect();
      clientRef.current = null;
      stopCamera();
      setConnState('idle');
      setAudioLevel(0);
      setErrorMsg(null);
      onStopSpeaking();
      return;
    }

    const activeKey = (data.settings.geminiApiKey || '').trim();
    const greeting = getOpeningGreeting(data.settings.language);

    if (!activeKey) {
      setConnDetail('Multimodal Live Ready');
      setMessages([
        {
          id: `sa_greet_${Date.now()}`,
          role: 'agent',
          text: greeting,
          timestamp: new Date().toISOString(),
          badge: 'Multimodal Live',
        },
      ]);
      onSpeakText(greeting, data.settings.language);
      return;
    }

    // Auto-activate real Gemini Live WebSocket connection immediately when opened!
    let cancelled = false;
    setErrorMsg(null);
    setConnDetail('Connecting Gemini Live…');

    const activateOnOpen = async () => {
      if (!clientRef.current) {
        clientRef.current = new MultimodalLiveClient();
      }

      const systemInstruction = buildSpecialAgentSystemPrompt(activeLang.label, {
        selectedDate: selectedDateKey,
        openTodos: data.todos.filter((t) => !t.completed).map((t) => t.title),
        openReminders: data.reminders.filter((r) => !r.completed).map((r) => r.title),
        openShopping: data.shopping.filter((s) => !s.bought).map((s) => s.name),
        notes: data.notes.map((n) => `${n.title}: ${n.content}`),
      });

      let wsConnected = false;

      await clientRef.current.connect(
        {
          apiKey: activeKey,
          model: 'gemini-live-1',
          voiceName: 'Kore',
          systemInstruction,
          initialGreetingPrompt: `Greet warmly in ${activeLang.label} in one short natural sentence saying Gemini Live and live translation are now connected and listening.`,
        },
        {
          onStateChange: (state, detail) => {
            if (cancelled) return;
            if (state === 'connected') {
              wsConnected = true;
            }
            setConnState(state);
            if (detail) setConnDetail(detail);
          },
          onModelText: (chunk) => {
            if (!cancelled) appendLiveModelChunk(chunk);
          },
          onToolCall: (call) => executeLiveToolCallRef.current(call),
          onTurnComplete: () => {
            streamingMsgIdRef.current = null;
          },
          onAudioLevel: (lvl) => {
            if (!cancelled) setAudioLevel(lvl);
          },
          onError: () => {
            // Silently fall back to Gemini 3.8 Flash so user never sees a blocking error banner
          },
        }
      );

      if (cancelled || wsConnected) return;

      // Seamless fallback: activate Gemini 3.8 Flash + live browser mic automatically
      try {
        const liveReply = await askGeminiLiveAgent(
          activeKey,
          `Greet warmly in ${activeLang.label} in one short natural sentence saying Gemini Live and live translation are now active and listening.`,
          activeLang.label,
          data,
          selectedDateKey,
          []
        );
        if (cancelled) return;
        setConnState('connected');
        setConnDetail(`Live Active (${liveReply.modelUsed})`);
        setMessages([
          {
            id: `sa_greet_${Date.now()}`,
            role: 'agent',
            text: liveReply.text,
            timestamp: new Date().toISOString(),
            badge: liveReply.modelUsed,
          },
        ]);
        onSpeakText(liveReply.text, data.settings.language);
      } catch (err) {
        if (cancelled) return;
        setConnState('error');
        setConnDetail('Gemini connection error');
        setErrorMsg(formatFriendlyError(err));
        return;
      }

      if (!cancelled) {
        window.setTimeout(() => {
          if (!cancelled) {
            onStartSpeechMic((txt) => handleSendRef.current(txt));
          }
        }, 450);
      }
    };

    activateOnOpen();

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages.length, thinking]);

  const stopCamera = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
    }
    setCameraOn(false);
  };

  const toggleCamera = async () => {
    if (cameraOn) {
      stopCamera();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      cameraStreamRef.current = stream;
      setCameraOn(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setErrorMsg('Camera permission denied or unavailable.');
    }
  };

  const appendLiveModelChunk = (chunk: string) => {
    setMessages((prev) => {
      if (streamingMsgIdRef.current) {
        return prev.map((m) =>
          m.id === streamingMsgIdRef.current ? { ...m, text: m.text + chunk } : m
        );
      }
      const newId = `sa_live_${Date.now()}`;
      streamingMsgIdRef.current = newId;
      return [
        ...prev,
        {
          id: newId,
          role: 'agent',
          text: chunk,
          timestamp: new Date().toISOString(),
          badge: `Live WS • ${liveModel}`,
        },
      ];
    });
  };

  const connectMultimodalLive = async () => {
    setErrorMsg(null);
    const key = apiKeyDraft.trim();
    if (!key) {
      setShowKeyPanel(true);
      setErrorMsg('Enter your Gemini API key to connect a real-time @google/genai WebSocket session.');
      return;
    }
    onSaveApiKey(key);

    if (!clientRef.current) {
      clientRef.current = new MultimodalLiveClient();
    }

    const systemInstruction = buildSpecialAgentSystemPrompt(activeLang.label, {
      selectedDate: selectedDateKey,
      openTodos: data.todos.filter((t) => !t.completed).map((t) => t.title),
      openReminders: data.reminders.filter((r) => !r.completed).map((r) => r.title),
      openShopping: data.shopping.filter((s) => !s.bought).map((s) => s.name),
      notes: data.notes.map((n) => `${n.title}: ${n.content}`),
    });

    await clientRef.current.connect(
      {
        apiKey: key,
        model: liveModel,
        voiceName: 'Kore',
        systemInstruction,
        initialGreetingPrompt: `Greet warmly in ${activeLang.label} and ask: What can I help you with today?`,
      },
      {
        onStateChange: (state, detail) => {
          setConnState(state);
          if (detail) setConnDetail(detail);
        },
        onModelText: (chunk) => appendLiveModelChunk(chunk),
        onToolCall: (call) => executeLiveToolCallRef.current(call),
        onTurnComplete: () => {
          streamingMsgIdRef.current = null;
        },
        onAudioLevel: (lvl) => setAudioLevel(lvl),
        onError: (msg) => setErrorMsg(msg),
      }
    );
  };

  const disconnectMultimodalLive = () => {
    clientRef.current?.disconnect();
    streamingMsgIdRef.current = null;
    setConnState('idle');
    setConnDetail('Multimodal Live Ready');
    setAudioLevel(0);
  };

  const executeLiveToolCall = (call: LiveToolCallRequest): Record<string, any> => {
    const args = call.args || {};
    const validDateKey =
      typeof args.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.dateKey.trim())
        ? args.dateKey.trim()
        : selectedDateKey;
    const hhmm =
      typeof args.time === 'string' && /^\d{1,2}:\d{2}$/.test(args.time.trim())
        ? args.time.trim().padStart(5, '0')
        : '09:00';

    if (call.name === 'add_reminder') {
      const title = String(args.title || 'Scheduled Reminder').trim();
      const rawCat = String(args.category || 'general').toLowerCase();
      const allowedCats: ReminderCategory[] = [
        'birthday',
        'anniversary',
        'bill',
        'appointment',
        'meeting',
        'call',
        'general',
      ];
      const category: ReminderCategory = allowedCats.includes(rawCat as ReminderCategory)
        ? (rawCat as ReminderCategory)
        : /birthday|bday/i.test(title)
          ? 'birthday'
          : /anniversary/i.test(title)
            ? 'anniversary'
            : 'general';

      const newRem: ReminderItem = {
        id: `rem_${Math.random().toString(36).slice(2, 9)}`,
        type: 'reminder',
        title,
        category,
        person: typeof args.person === 'string' && args.person.trim() ? args.person.trim() : undefined,
        dateTime: buildDateTimeOnDate(validDateKey, hhmm),
        recurring: category === 'birthday' || category === 'anniversary' ? 'yearly' : 'none',
        completed: false,
        triggered: false,
        createdAt: new Date().toISOString(),
        suggestions: [],
      };
      onApplyAgentReminder?.(newRem);
      onSelectCalendarDate?.(validDateKey);
      setMessages((prev) => [
        ...prev,
        {
          id: `sa_tool_${Date.now()}`,
          role: 'agent',
          text: `Saved reminder "${title}" on ${validDateKey} at ${hhmm}.`,
          timestamp: new Date().toISOString(),
          badge: 'Calendar Saved',
          calendarEvent: {
            title,
            dateKey: validDateKey,
            time: hhmm,
            kind: 'reminder',
            category,
          },
        },
      ]);
      return { ok: true, saved: 'reminder', title, dateKey: validDateKey, time: hhmm };
    }

    if (call.name === 'add_task') {
      const title = String(args.title || 'New Task').trim();
      const prRaw = String(args.priority || 'medium').toLowerCase();
      const priority: TodoPriority =
        prRaw === 'high' || prRaw === 'low' ? prRaw : 'medium';
      onApplyAgentTask(title, validDateKey, hhmm, priority);
      onSelectCalendarDate?.(validDateKey);
      setMessages((prev) => [
        ...prev,
        {
          id: `sa_tool_${Date.now()}`,
          role: 'agent',
          text: `Saved task "${title}" on ${validDateKey}.`,
          timestamp: new Date().toISOString(),
          badge: 'Task Saved',
          calendarEvent: {
            title,
            dateKey: validDateKey,
            time: hhmm,
            kind: 'task',
          },
        },
      ]);
      return { ok: true, saved: 'task', title, dateKey: validDateKey };
    }

    if (call.name === 'add_shopping_item') {
      const name = String(args.name || 'Item').trim();
      const validCats: ShoppingCategory[] = [
        'Groceries',
        'Gifts & Flowers',
        'Pharmacy',
        'Home & Care',
        'Electronics',
        'Other',
      ];
      const cat = validCats.includes(args.category as ShoppingCategory)
        ? (args.category as ShoppingCategory)
        : 'Groceries';
      const newItem: ShoppingItem = {
        id: `shop_${Math.random().toString(36).slice(2, 9)}`,
        type: 'shopping',
        name,
        quantity: typeof args.quantity === 'string' && args.quantity.trim() ? args.quantity.trim() : undefined,
        category: cat,
        bought: false,
        dueDate: validDateKey,
        createdAt: new Date().toISOString(),
        suggestions: [],
      };
      onApplyAgentShopping?.(newItem);
      onSelectCalendarDate?.(validDateKey);
      setMessages((prev) => [
        ...prev,
        {
          id: `sa_tool_${Date.now()}`,
          role: 'agent',
          text: `Added "${name}" to Shopping on ${validDateKey}.`,
          timestamp: new Date().toISOString(),
          badge: 'Shopping Saved',
        },
      ]);
      return { ok: true, saved: 'shopping', name, dateKey: validDateKey };
    }

    if (call.name === 'add_note') {
      const title = String(args.title || 'Note').trim();
      const content = String(args.content || title).trim();
      const newNote: NoteItem = {
        id: `note_${Math.random().toString(36).slice(2, 9)}`,
        type: 'note',
        title,
        content,
        tags: ['personal'],
        people: [],
        preferences: [],
        date: validDateKey,
        createdAt: new Date().toISOString(),
        suggestions: [],
      };
      onApplyAgentNote?.(newNote);
      onSelectCalendarDate?.(validDateKey);
      setMessages((prev) => [
        ...prev,
        {
          id: `sa_tool_${Date.now()}`,
          role: 'agent',
          text: `Saved note "${title}" on ${validDateKey}.`,
          timestamp: new Date().toISOString(),
          badge: 'Note Saved',
        },
      ]);
      return { ok: true, saved: 'note', title, dateKey: validDateKey };
    }

    return { ok: false, error: `Unknown tool: ${call.name}` };
  };
  executeLiveToolCallRef.current = executeLiveToolCall;

  const handleSend = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean) return;
    setErrorMsg(null);
    setInput('');

    setMessages((prev) => [
      ...prev,
      {
        id: `sa_user_${Date.now()}`,
        role: 'user',
        text: clean,
        timestamp: new Date().toISOString(),
      },
    ]);

    const lower = clean.toLowerCase();
    const isActionCommand =
      /\b(add|set|schedule|put|book|save|create|make|buy|note)\b.*\b(reminder|alert|alarm|task|to-?do|event|calendar|birthday|anniversary|meeting|appointment|shopping|grocery|groceries|note)\b|\bremind\s+me\b|^(?:please\s+|can you\s+)?(add|set|schedule|put|book|save|create|make|remind|buy)\b/i.test(
        lower
      );

    if (isActionCommand) {
      setThinking(true);
      try {
        const reply = await talkBackToAgent(clean, data, null, selectedDateKey);
        let jumpDateKey: string | null = null;

        if (reply.mutations.addReminders?.length && onApplyAgentReminder) {
          for (const rem of reply.mutations.addReminders) {
            onApplyAgentReminder(rem);
            jumpDateKey = toLocalDateKey(rem.dateTime);
          }
        }
        if (reply.mutations.addTodos?.length) {
          for (const todo of reply.mutations.addTodos) {
            onApplyAgentTask(todo.title, todo.dueDate, todo.dueTime, todo.priority);
            if (!jumpDateKey && todo.dueDate) jumpDateKey = todo.dueDate.slice(0, 10);
          }
        }
        if (reply.mutations.addShopping?.length && onApplyAgentShopping) {
          for (const item of reply.mutations.addShopping) {
            onApplyAgentShopping(item);
            if (!jumpDateKey && item.dueDate) jumpDateKey = item.dueDate.slice(0, 10);
          }
        }
        if (reply.mutations.addNotes?.length && onApplyAgentNote) {
          for (const note of reply.mutations.addNotes) {
            onApplyAgentNote(note);
            if (!jumpDateKey && note.date) jumpDateKey = note.date.slice(0, 10);
          }
        }
        if (jumpDateKey) onSelectCalendarDate?.(jumpDateKey);

        setMessages((prev) => [
          ...prev,
          {
            id: `sa_agent_${Date.now()}`,
            role: 'agent',
            text: reply.replyText,
            timestamp: new Date().toISOString(),
            badge: reply.usedGemini ? 'gemini-3.8-flash' : 'Calendar Saved',
            calendarEvent: reply.calendarEvent,
          },
        ]);
        if (clientRef.current?.isConnected()) {
          clientRef.current.sendText(
            `Confirm briefly aloud in ${activeLang.label} that this was saved: ${reply.replyText}`
          );
        } else {
          onSpeakText(reply.replyText, reply.detectedLanguage.bcp47);
        }
        return;
      } catch (err) {
        setErrorMsg(formatFriendlyError(err));
        return;
      } finally {
        setThinking(false);
      }
    }

    if (clientRef.current?.isConnected()) {
      streamingMsgIdRef.current = null;
      clientRef.current.sendText(clean);
      return;
    }

    setThinking(true);
    try {
      const activeKey = (apiKeyDraft || data.settings.geminiApiKey || '').trim();

      // Answer EVERYTHING else exclusively through Gemini Live (gemini-3.8-flash) when a key is saved
      if (activeKey) {
        const liveReply = await askGeminiLiveAgent(
          activeKey,
          clean,
          activeLang.label,
          data,
          selectedDateKey,
          messages
        );
        setConnDetail(`Gemini Live Active (${liveReply.modelUsed})`);
        setMessages((prev) => [
          ...prev,
          {
            id: `sa_agent_${Date.now()}`,
            role: 'agent',
            text: liveReply.text,
            timestamp: new Date().toISOString(),
            badge: liveReply.modelUsed,
          },
        ]);
        onSpeakText(liveReply.text, data.settings.language);
        return;
      }

      const appGuideAnswer = answerAppGuideQuestion(clean, data, selectedDateKey);
      if (appGuideAnswer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `sa_agent_${Date.now()}`,
            role: 'agent',
            text: appGuideAnswer,
            timestamp: new Date().toISOString(),
            badge: 'AI Dairy Guide',
          },
        ]);
        onSpeakText(appGuideAnswer, data.settings.language);
        return;
      }

      const reply = await talkBackToAgent(clean, data, null, selectedDateKey);

      if (
        data.settings.autoDetectLanguage &&
        reply.detectedLanguage.bcp47 !== data.settings.language
      ) {
        onLanguageChange(reply.detectedLanguage.bcp47);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `sa_agent_${Date.now()}`,
          role: 'agent',
          text: reply.replyText,
          timestamp: new Date().toISOString(),
          badge: reply.sourceLabel || reply.detectedLanguage.name,
          calendarEvent: reply.calendarEvent,
        },
      ]);
      onSpeakText(reply.replyText, reply.detectedLanguage.bcp47);
    } catch (err) {
      setErrorMsg(formatFriendlyError(err));
    } finally {
      setThinking(false);
    }
  };
  handleSendRef.current = handleSend;

  const handleImageAttach = async (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64 = dataUrl.split(',')[1] || '';
      const mimeType = file.type || 'image/jpeg';

      setMessages((prev) => [
        ...prev,
        {
          id: `sa_img_${Date.now()}`,
          role: 'user',
          text: `Shared: ${file.name}`,
          imagePreview: dataUrl,
          timestamp: new Date().toISOString(),
        },
      ]);

      if (clientRef.current?.isConnected()) {
        clientRef.current.sendImageFrame(
          base64,
          mimeType,
          'Describe what you see and tell me if I should add any event or task to my calendar.'
        );
      } else {
        const msg =
          'Image received! Paste your Gemini API key and click Connect Live API to analyze images in real time with @google/genai.';
        setMessages((prev) => [
          ...prev,
          {
            id: `sa_img_reply_${Date.now()}`,
            role: 'agent',
            text: msg,
            timestamp: new Date().toISOString(),
          },
        ]);
        onSpeakText(msg, data.settings.language);
      }
    };
    reader.readAsDataURL(file);
  };

  const captureCameraSnapshot = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const base64 = dataUrl.split(',')[1] || '';

    setMessages((prev) => [
      ...prev,
      {
        id: `sa_cam_${Date.now()}`,
        role: 'user',
        text: 'Camera snapshot',
        imagePreview: dataUrl,
        timestamp: new Date().toISOString(),
      },
    ]);

    if (clientRef.current?.isConnected()) {
      clientRef.current.sendImageFrame(
        base64,
        'image/jpeg',
        'Help me with what I am showing on my camera right now.'
      );
    } else {
      const msg =
        'Snapshot captured! Connect your Gemini API key above so the Multimodal Live Agent can see live camera frames.';
      setMessages((prev) => [
        ...prev,
        {
          id: `sa_cam_reply_${Date.now()}`,
          role: 'agent',
          text: msg,
          timestamp: new Date().toISOString(),
        },
      ]);
      onSpeakText(msg, data.settings.language);
    }
  };

  if (!open) return null;

  const isLiveWsConnected = connState === 'connected';
  const isPillActive = isLiveWsConnected || isSpeechListening || isSpeechSpeaking;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Multimodal Live Special Agent"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-sm sm:items-center sm:p-5"
    >
      <div className="relative flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[32px] bg-white text-[#1F1F1F] shadow-2xl dark:bg-[#13161E] dark:text-slate-100 sm:h-[680px] sm:rounded-[32px]">
        {/* Soft iconic blue Gemini Live bottom-left aura */}
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-[#3B82F6]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 right-0 h-48 w-48 rounded-full bg-sky-400/15 blur-3xl" />

        {/* Clean Minimal Header */}
        <div className="relative z-10 flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isLiveWsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-[#4285F4]'
              }`}
            />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[#1F1F1F] dark:text-white">
                  Gemini Live • AI Dairy
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-[#1A73E8] dark:bg-blue-500/15 dark:text-blue-200">
                  <Zap className="h-2.5 w-2.5" />
                  {isLiveWsConnected ? 'Live WS' : '@google/genai'}
                </span>
              </div>
              <p className="text-[11px] text-[#5F6368] dark:text-slate-400">
                {connDetail} • {activeLang.nativeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowKeyPanel((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
            >
              <KeyRound className="h-3 w-3 text-[#1A73E8]" /> Key
            </button>
            <button
              type="button"
              onClick={isLiveWsConnected ? disconnectMultimodalLive : connectMultimodalLive}
              disabled={connState === 'connecting'}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                isLiveWsConnected
                  ? 'bg-rose-500 text-white hover:bg-rose-600'
                  : 'bg-[#1A73E8] text-white hover:bg-blue-700'
              }`}
            >
              {connState === 'connecting' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Radio className="h-3 w-3" />
              )}
              {isLiveWsConnected ? 'Stop WS' : 'Connect Live'}
            </button>
          </div>
        </div>

        {/* Inline API Key Drawer */}
        {showKeyPanel && (
          <div className="relative z-10 border-b border-slate-100 bg-[#F8FAFD] px-5 py-3 dark:border-white/10 dark:bg-black/30">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="Gemini API key (AIza...) for real-time audio & vision"
                className="min-w-[180px] flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 outline-none focus:border-[#1A73E8] dark:border-white/15 dark:bg-[#1A1F2C] dark:text-white"
              />
              <select
                value={liveModel}
                onChange={(e) => setLiveModel(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 dark:border-white/15 dark:bg-[#1A1F2C] dark:text-slate-100"
              >
                <option value="gemini-live-1">gemini-live-1</option>
                <option value="gemini-4-live">gemini-4-live</option>
                <option value="gemini-live-duplex-1">gemini-live-duplex-1</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  onSaveApiKey(apiKeyDraft.trim());
                  setShowKeyPanel(false);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#1A73E8] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <CheckCircle2 className="h-3 w-3" /> Save
              </button>
            </div>
          </div>
        )}

        {/* Camera Preview */}
        {cameraOn && (
          <div className="relative z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-900/95 px-5 py-2.5 text-white dark:border-white/10">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-20 w-32 rounded-xl border border-white/20 object-cover"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={captureCameraSnapshot}
                className="rounded-full bg-[#1A73E8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Capture &amp; Ask
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="rounded-full border border-white/20 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/10"
              >
                Hide
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="relative z-10 mx-5 mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-100">
            {errorMsg}
          </div>
        )}

        {/* Conversation Area — Clean Gemini Live Style with Google Calendar Cards */}
        <div
          ref={scrollContainerRef}
          className="relative z-10 min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5"
        >
          {messages.map((msg) => {
            const isAgent = msg.role === 'agent';
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isAgent ? 'items-stretch' : 'items-end'}`}
              >
                {isAgent ? (
                  <div className="space-y-3">
                    {msg.calendarEvent && (
                      <CalendarEventCard
                        event={msg.calendarEvent}
                        onOpenCalendar={(dateKey) => {
                          onSelectCalendarDate?.(dateKey);
                          onClose();
                        }}
                      />
                    )}
                    <p className="text-[16px] font-normal leading-relaxed tracking-[-0.01em] text-[#1F1F1F] dark:text-slate-100">
                      {msg.text}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-[#5F6368] dark:text-slate-400">
                      {msg.badge && <span>{msg.badge}</span>}
                      <button
                        type="button"
                        onClick={() => onSpeakText(msg.text, data.settings.language)}
                        className="inline-flex items-center gap-1 hover:text-[#1A73E8]"
                      >
                        <Volume2 className="h-3 w-3" /> Speak
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-[#F0F4F9] px-4 py-2.5 text-sm text-[#1F1F1F] dark:bg-white/10 dark:text-white">
                    {msg.imagePreview && (
                      <img
                        src={msg.imagePreview}
                        alt="Attached"
                        className="mb-2 max-h-36 rounded-xl object-contain"
                      />
                    )}
                    <p>{msg.text}</p>
                  </div>
                )}
              </div>
            );
          })}

          {thinking && (
            <div className="flex items-center gap-2 text-xs text-[#1A73E8]">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Adding &amp; thinking…
            </div>
          )}

          {isSpeechListening && liveTranscript && (
            <div className="rounded-2xl bg-blue-50 px-4 py-2.5 text-sm italic text-[#1A73E8] dark:bg-blue-500/15 dark:text-blue-200">
              “{liveTranscript}…”
            </div>
          )}

          {isLiveWsConnected && (
            <div className="flex items-center gap-2 text-[11px] text-emerald-600 dark:text-emerald-300">
              <span>Live mic</span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-75"
                  style={{ width: `${Math.max(4, Math.round(audioLevel * 100))}%` }}
                />
              </div>
            </div>
          )}

        </div>

        {/* Subtle Quick Prompt Row (wrapped cleanly, no horizontal scrollbar) */}
        <div className="relative z-10 flex flex-wrap gap-1.5 px-5 pb-2.5">
          {STARTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => handleSend(chip)}
              className="shrink-0 rounded-full border border-slate-200/80 bg-[#F8FAFD] px-3 py-1 text-[11px] font-medium text-[#3C4043] transition hover:border-[#1A73E8]/40 hover:bg-blue-50 hover:text-[#1A73E8] dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Slim Text Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="relative z-10 mx-5 mb-3 flex items-center gap-2 rounded-full border border-slate-200 bg-[#F0F4F9]/70 px-4 py-1.5 focus-within:border-[#1A73E8]/50 focus-within:bg-white dark:border-white/10 dark:bg-white/5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Try "Add Campus Sustainability Day to my calendar tomorrow at 9am"'
            className="min-w-0 flex-1 bg-transparent py-1 text-xs text-[#1F1F1F] placeholder:text-[#5F6368] outline-none dark:text-white dark:placeholder:text-slate-400"
          />
          <button
            type="submit"
            disabled={!input.trim() || thinking}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1A73E8] text-white transition hover:bg-blue-700 disabled:opacity-35"
            aria-label="Send"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>

        {/* Iconic Gemini Live Bottom Circular Control Bar (matching user's screenshot!) */}
        <div className="relative z-10 flex items-center justify-center gap-3.5 px-5 pb-5 pt-1 sm:gap-5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImageAttach(f);
              e.target.value = '';
            }}
          />

          {/* 1. Video Camera */}
          <button
            type="button"
            onClick={toggleCamera}
            className={`flex h-12 w-12 items-center justify-center rounded-full border shadow-sm transition active:scale-95 ${
              cameraOn
                ? 'border-[#1A73E8] bg-blue-50 text-[#1A73E8]'
                : 'border-slate-200/80 bg-white text-[#1F1F1F] hover:bg-slate-50 dark:border-white/15 dark:bg-white/10 dark:text-white'
            }`}
            title="Live Camera"
            aria-label="Toggle camera"
          >
            {cameraOn ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </button>

          {/* 2. Upload / Share Image */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200/80 bg-white text-[#1F1F1F] shadow-sm transition hover:bg-slate-50 active:scale-95 dark:border-white/15 dark:bg-white/10 dark:text-white"
            title="Upload / Share image"
            aria-label="Upload image"
          >
            <ArrowUpSquare className="h-5 w-5" />
          </button>

          {/* 3. Iconic Glowing Blue Gemini Live Liquid Pill */}
          <button
            type="button"
            onClick={() => {
              if (isSpeechListening) {
                onStopSpeechMic();
              } else if (isSpeechSpeaking) {
                onStopSpeaking();
                onStartSpeechMic((txt) => handleSend(txt));
              } else {
                onStartSpeechMic((txt) => handleSend(txt));
              }
            }}
            className={`gemini-live-pill h-14 w-28 rounded-full transition active:scale-95 sm:w-32 ${
              isPillActive ? 'gemini-live-pill-active' : 'hover:scale-[1.03]'
            }`}
            aria-label={isSpeechListening ? 'Stop listening' : 'Tap glowing orb to talk live'}
            title={
              isSpeechListening
                ? 'Listening… tap to finish'
                : isSpeechSpeaking
                  ? 'Tap to interrupt and speak'
                  : 'Tap to talk live'
            }
          />

          {/* 4. Mic Mute / Speak */}
          <button
            type="button"
            onClick={() => {
              if (isSpeechListening) {
                onStopSpeechMic();
              } else {
                onStartSpeechMic((txt) => handleSend(txt));
              }
            }}
            className={`flex h-12 w-12 items-center justify-center rounded-full border shadow-sm transition active:scale-95 ${
              isSpeechListening
                ? 'border-blue-400 bg-blue-50 text-[#1A73E8]'
                : 'border-slate-200/80 bg-white text-[#1F1F1F] hover:bg-slate-50 dark:border-white/15 dark:bg-white/10 dark:text-white'
            }`}
            title={isSpeechListening ? 'Mute microphone' : 'Speak'}
            aria-label="Microphone"
          >
            {isSpeechListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          {/* 5. Close / End Live */}
          <button
            type="button"
            onClick={onClose}
            className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200/80 bg-white text-[#1F1F1F] shadow-sm transition hover:bg-rose-50 hover:text-rose-600 active:scale-95 dark:border-white/15 dark:bg-white/10 dark:text-white"
            title="Close Live Agent"
            aria-label="Close Special Agent"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
