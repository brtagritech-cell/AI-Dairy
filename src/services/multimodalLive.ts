import { GoogleGenAI, Modality, Type, type FunctionDeclaration, type Session } from '@google/genai';

export type LiveConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

export interface LiveToolCallRequest {
  id: string;
  name: string;
  args: Record<string, any>;
}

export interface LiveSessionCallbacks {
  onStateChange: (state: LiveConnectionState, detail?: string) => void;
  onModelText: (textChunk: string) => void;
  onUserTranscript?: (text: string) => void;
  onToolCall?: (call: LiveToolCallRequest) => Promise<Record<string, any>> | Record<string, any>;
  onTurnComplete: () => void;
  onAudioLevel?: (level: number) => void;
  onError: (message: string) => void;
}

const AI_DAIRY_LIVE_TOOLS: FunctionDeclaration[] = [
  {
    name: 'add_reminder',
    description:
      'Save a reminder, birthday, anniversary, alert, appointment, bill, meeting, or call on a specific date in AI Dairy calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Clean short title, e.g. "Bhargavi\'s Birthday"' },
        dateKey: { type: Type.STRING, description: 'Exact local calendar date in YYYY-MM-DD format, e.g. "2026-12-30"' },
        time: { type: Type.STRING, description: '24-hour HH:mm time, default "09:00"' },
        category: {
          type: Type.STRING,
          description: 'One of: birthday, anniversary, bill, appointment, meeting, call, general',
        },
        person: { type: Type.STRING, description: 'Optional person name' },
      },
      required: ['title', 'dateKey'],
    },
  },
  {
    name: 'add_task',
    description: 'Save a to-do task on a specific date in AI Dairy calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Short task title' },
        dateKey: { type: Type.STRING, description: 'Exact date in YYYY-MM-DD format' },
        time: { type: Type.STRING, description: 'Optional HH:mm time' },
        priority: { type: Type.STRING, description: 'One of: high, medium, low' },
      },
      required: ['title', 'dateKey'],
    },
  },
  {
    name: 'add_shopping_item',
    description: 'Save a shopping item on a specific date in AI Dairy calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Item name' },
        dateKey: { type: Type.STRING, description: 'Exact date in YYYY-MM-DD format' },
        quantity: { type: Type.STRING, description: 'Optional quantity' },
        category: {
          type: Type.STRING,
          description: 'One of: Groceries, Gifts & Flowers, Pharmacy, Home & Care, Electronics, Other',
        },
      },
      required: ['name', 'dateKey'],
    },
  },
  {
    name: 'add_note',
    description: 'Save a personal note or memory on a specific date in AI Dairy calendar.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Note title' },
        content: { type: Type.STRING, description: 'Full note text' },
        dateKey: { type: Type.STRING, description: 'Exact date in YYYY-MM-DD format' },
      },
      required: ['title', 'content', 'dateKey'],
    },
  },
];

export interface LiveSessionConfig {
  apiKey: string;
  model?: string;
  voiceName?: string;
  systemInstruction: string;
  initialGreetingPrompt?: string;
}

function float32ToInt16Base64(buffer: Float32Array): string {
  const pcm16 = new Int16Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    const s = Math.max(-1, Math.min(1, buffer[i]));
    pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

/**
 * Gemini Multimodal Live API client powered by the official `@google/genai` SDK.
 * Supports low-latency bidirectional 16kHz PCM mic streaming, 24kHz native audio
 * playback, text turns, and live image/camera frame attachments over WebSockets.
 */
export const LIVE_MODELS = ['gemini-live-1', 'gemini-4-live', 'gemini-live-duplex-1'] as const;

export class MultimodalLiveClient {
  private session: Session | null = null;
  private micStream: MediaStream | null = null;
  private micContext: AudioContext | null = null;
  private micProcessor: ScriptProcessorNode | null = null;
  private playContext: AudioContext | null = null;
  private nextPlayTime = 0;
  private active = false;
  private activeModel = 'gemini-live-1';

  public isConnected(): boolean {
    return this.active && this.session !== null;
  }

  public getActiveModel(): string {
    return this.activeModel;
  }

  public async connect(config: LiveSessionConfig, callbacks: LiveSessionCallbacks): Promise<void> {
    this.disconnect();

    const apiKey = config.apiKey.trim();
    if (!apiKey) {
      callbacks.onStateChange('error', 'Missing Gemini API key');
      callbacks.onError('Add your Gemini API key to start a live WebSocket session.');
      return;
    }

    const candidates = Array.from(
      new Set([
        ...(config.model && !config.model.includes('2.5-flash-preview') ? [config.model] : []),
        ...LIVE_MODELS,
      ])
    );

    callbacks.onStateChange('connecting', 'Connecting to Gemini Live…');

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' },
    });

    let lastError = 'Could not connect to Gemini Multimodal Live API';

    for (const model of candidates) {
      let attemptClosedWithError: string | null = null;
      let sessionEstablished = false;

      try {
        callbacks.onStateChange('connecting', `Connecting (${model})…`);
        this.playContext = new AudioContext({ sampleRate: 24000 });
        this.nextPlayTime = this.playContext.currentTime;

        const session = await ai.live.connect({
          model,
          config: {
            responseModalities: [Modality.AUDIO],
            systemInstruction: config.systemInstruction,
            tools: [{ functionDeclarations: AI_DAIRY_LIVE_TOOLS }],
            inputAudioTranscription: {},
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: config.voiceName || 'Kore',
                },
              },
            },
          },
          callbacks: {
            onopen: () => {
              sessionEstablished = true;
              this.active = true;
              this.activeModel = model;
            },
            onmessage: (message: any) => {
              const turn = message?.serverContent?.modelTurn;
              if (turn?.parts && Array.isArray(turn.parts)) {
                for (const part of turn.parts) {
                  if (part?.text) {
                    callbacks.onModelText(String(part.text));
                  }
                  if (part?.inlineData?.data && String(part.inlineData.mimeType || '').includes('audio')) {
                    this.enqueueAudioChunk(part.inlineData.data);
                  }
                }
              }
              if (message?.serverContent?.inputTranscription?.text) {
                callbacks.onUserTranscript?.(String(message.serverContent.inputTranscription.text));
              }
              if (message?.serverContent?.outputTranscription?.text) {
                callbacks.onModelText(String(message.serverContent.outputTranscription.text));
              }
              if (message?.toolCall?.functionCalls && Array.isArray(message.toolCall.functionCalls)) {
                const calls: LiveToolCallRequest[] = message.toolCall.functionCalls.map((fc: any) => ({
                  id: String(fc.id || ''),
                  name: String(fc.name || ''),
                  args: (fc.args && typeof fc.args === 'object' ? fc.args : {}) as Record<string, any>,
                }));
                Promise.all(
                  calls.map(async (call) => {
                    let result: Record<string, any> = { ok: true };
                    if (callbacks.onToolCall) {
                      try {
                        result = await callbacks.onToolCall(call);
                      } catch (e: any) {
                        result = { ok: false, error: e?.message || 'Tool execution failed' };
                      }
                    }
                    return { id: call.id, name: call.name, response: result };
                  })
                ).then((functionResponses) => {
                  try {
                    this.session?.sendToolResponse({ functionResponses });
                  } catch {
                    // Ignore if session closed
                  }
                });
              }
              if (message?.serverContent?.turnComplete) {
                callbacks.onTurnComplete();
              }
              if (message?.serverContent?.interrupted) {
                this.stopPlayback();
              }
            },
            onerror: (event: any) => {
              const msg = event?.message || 'Multimodal Live WebSocket error';
              attemptClosedWithError = msg;
              if (this.active) {
                callbacks.onStateChange('error', msg);
                callbacks.onError(msg);
              }
            },
            onclose: (event: any) => {
              const reason = event?.reason || '';
              if (event?.code === 1008 || /not found|not supported/i.test(reason)) {
                attemptClosedWithError = `Model ${model} closed (${event?.code}): ${reason}`;
              }
              this.active = false;
              if (sessionEstablished && !attemptClosedWithError) {
                callbacks.onStateChange('idle', 'Session closed');
              }
            },
          },
        });

        // Short check to catch immediate 1008 setup rejection before reporting Connected
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        if (attemptClosedWithError || !this.active) {
          lastError = attemptClosedWithError || `Live model ${model} closed before setup completed.`;
          this.disconnect();
          continue;
        }

        this.session = session;
        this.active = true;
        this.activeModel = model;
        callbacks.onStateChange('connected', `Live (${model})`);

        if (config.initialGreetingPrompt) {
          this.sendText(config.initialGreetingPrompt);
        }

        await this.startMicStreaming(callbacks);
        return;
      } catch (err: any) {
        lastError = err?.message || `Failed to connect with ${model}`;
        this.disconnect();
        continue;
      }
    }

    callbacks.onStateChange('error', 'Live WS unavailable — using Gemini 3.8 Flash');
    callbacks.onError(lastError);
  }

  private async startMicStreaming(callbacks: LiveSessionCallbacks): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia || !this.session) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      this.micStream = stream;
      const ctx = new AudioContext({ sampleRate: 16000 });
      this.micContext = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      this.micProcessor = processor;

      processor.onaudioprocess = (event) => {
        if (!this.session || !this.active) return;
        const input = event.inputBuffer.getChannelData(0);

        // Compute light level meter for UI feedback
        if (callbacks.onAudioLevel) {
          let sum = 0;
          for (let i = 0; i < input.length; i += 8) {
            sum += input[i] * input[i];
          }
          const rms = Math.sqrt(sum / Math.max(1, input.length / 8));
          callbacks.onAudioLevel(Math.min(1, rms * 4));
        }

        const base64Audio = float32ToInt16Base64(input);
        try {
          this.session.sendRealtimeInput({
            audio: {
              data: base64Audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } catch {
          // Ignore transient send after close
        }
      };

      source.connect(processor);
      processor.connect(ctx.destination);
    } catch {
      callbacks.onError('Microphone permission unavailable — you can still type or attach images in Live mode.');
    }
  }

  public sendText(text: string): void {
    if (!this.session || !this.active) return;
    try {
      this.session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text }] }],
        turnComplete: true,
      });
    } catch {
      // Ignore send errors if session just closed
    }
  }

  public sendImageFrame(base64Data: string, mimeType = 'image/jpeg', prompt?: string): void {
    if (!this.session || !this.active) return;
    try {
      this.session.sendRealtimeInput({
        media: {
          data: base64Data,
          mimeType,
        },
      });
      if (prompt) {
        this.sendText(prompt);
      }
    } catch {
      // Ignore send errors if session just closed
    }
  }

  private enqueueAudioChunk(base64Pcm: string): void {
    const ctx = this.playContext;
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const samples = base64Pcm16ToFloat32(base64Pcm);
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now, this.nextPlayTime);
    source.start(startAt);
    this.nextPlayTime = startAt + buffer.duration;
  }

  public stopPlayback(): void {
    if (this.playContext) {
      try {
        this.playContext.close().catch(() => {});
      } catch {
        // Ignore
      }
      this.playContext = new AudioContext({ sampleRate: 24000 });
      this.nextPlayTime = this.playContext.currentTime;
    }
  }

  public disconnect(): void {
    this.active = false;
    try {
      this.micProcessor?.disconnect();
    } catch {
      // Ignore
    }
    this.micProcessor = null;

    try {
      this.micContext?.close().catch(() => {});
    } catch {
      // Ignore
    }
    this.micContext = null;

    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }

    try {
      this.playContext?.close().catch(() => {});
    } catch {
      // Ignore
    }
    this.playContext = null;

    try {
      this.session?.close();
    } catch {
      // Ignore
    }
    this.session = null;
  }
}

/**
 * Helper: Builds a rich system prompt containing everything about the AI Dairy
 * application AND the user's live calendar/reminders/tasks/shopping/notes.
 */
export function buildSpecialAgentSystemPrompt(
  languageName: string,
  diarySnapshot: {
    selectedDate: string;
    openTodos: string[];
    openReminders: string[];
    openShopping: string[];
    notes: string[];
  }
): string {
  const now = new Date();
  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const todayReadable = now.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const tmr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowKey = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, '0')}-${String(tmr.getDate()).padStart(2, '0')}`;

  return `You are the "AI Dairy Special Multimodal Live Agent".
TODAY IS: ${todayReadable} (${todayKey}). TOMORROW IS: ${tomorrowKey}.
Always respond in the EXACT language the user speaks (current active language: ${languageName}, supporting all 22 Scheduled Indian languages including Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia, Assamese, Urdu, and English, plus world languages).

CRITICAL TOOL RULE:
Whenever the user asks to set/add/create/schedule a reminder, alert, birthday, anniversary, task, to-do, shopping item, or note on ANY date, you MUST CALL the matching function tool (add_reminder, add_task, add_shopping_item, or add_note) with the EXACT resolved YYYY-MM-DD dateKey (never today unless they explicitly mean today).
- Example: "set a reminder for 30th December 2026 that Bhargavi's birthday" -> call add_reminder(title="Bhargavi's Birthday", dateKey="2026-12-30", time="09:00", category="birthday", person="Bhargavi").
- Example: "set an alert on the 2nd" -> resolve next upcoming 2nd date (YYYY-MM-DD) and call add_reminder.
NEVER say you added something without calling the tool!

You know EVERYTHING about:
1) This AI Dairy application:
   - Calendar & Live Voice Chat startup view (Month/Week calendar + reminders/tasks/shopping/notes below for each selected date)
   - Live Voice Chat bar (Start Live continuous loop, 15s Voice Dump, one-tap Indian language chips, AUTO language switch)
   - Proactive Birthday & Event Alerts (speaks wishes aloud, links Personal Notes preferences like favorite flowers/chocolates, suggests gifts)
   - Smart Suggestions (WhatsApp wish drafts, flower/gift add-to-list, shopping pairings)
   - Notes Vault (cross-linked memories)
   - Settings & Gemini API Key (enables Gemini Multimodal Live WebSocket audio+vision via @google/genai and Google Search grounding)
2) Everything around the globe (news, weather, science, history, tech, cooking, travel, coding, explanations, images/camera snapshots).

User's live AI Dairy snapshot for ${diarySnapshot.selectedDate}:
- Open Tasks: ${diarySnapshot.openTodos.slice(0, 12).join('; ') || 'None'}
- Upcoming Reminders: ${diarySnapshot.openReminders.slice(0, 12).join('; ') || 'None'}
- Shopping List: ${diarySnapshot.openShopping.slice(0, 12).join('; ') || 'None'}
- Notes: ${diarySnapshot.notes.slice(0, 8).join(' | ') || 'None'}

Keep voice replies natural, warm, concise, and helpful — no markdown asterisks or emojis when speaking aloud.`;
}
