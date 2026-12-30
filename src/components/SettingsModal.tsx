import { Moon, RotateCcw, ShieldCheck, Sun, Volume2, X } from 'lucide-react';
import { INDIAN_LANGUAGES, WORLD_LANGUAGES } from '../data/languages';
import { isLikelyFemaleVoice } from '../hooks/useSpeechEngine';
import type { AppSettings } from '../types';

interface SettingsModalProps {
  open: boolean;
  settings: AppSettings;
  voices: SpeechSynthesisVoice[];
  onClose: () => void;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onResetDemoData: () => void;
}

export function SettingsModal({
  open,
  settings,
  voices,
  onClose,
  onUpdate,
  onResetDemoData,
}: SettingsModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070911]/60 p-4 backdrop-blur-md">
      <div className="glass-card flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-[28px]">
        <div className="flex items-center justify-between border-b border-slate-200/60 bg-white/40 px-6 py-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
          <h2 className="font-[var(--font-display)] text-base font-bold text-[#0F1222] dark:text-white">
            AI Dairy & Voice Settings
          </h2>
          <button
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-200/70 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
          {/* Language */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Voice Recognition & Reply Language
            </label>
            <select
              value={settings.language}
              onChange={(e) => onUpdate({ language: e.target.value })}
              className="w-full rounded-2xl border border-slate-200/80 bg-white/85 px-3.5 py-2.5 text-sm outline-none focus:border-[#5B4DFB] dark:border-white/10 dark:bg-[#0D101E] dark:text-white"
            >
              {INDIAN_LANGUAGES.length > 0 && (
                <optgroup label="Indian Languages (All 22 Scheduled + English)">
                  {INDIAN_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label} — {l.nativeLabel}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="World Languages">
                {WORLD_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} — {l.nativeLabel}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          {/* Dump duration */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Voice Dump Auto-Timer
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[10, 15, 30].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onUpdate({ dumpDurationSeconds: sec })}
                  className={`rounded-2xl border py-2 text-xs font-semibold transition ${
                    settings.dumpDurationSeconds === sec
                      ? 'border-[#5B4DFB] bg-indigo-500/12 text-[#5B4DFB] dark:border-indigo-400 dark:text-indigo-200'
                      : 'border-slate-200/80 bg-white/80 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                  }`}
                >
                  {sec} seconds
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-3 rounded-2xl border border-slate-200/75 bg-white/75 p-4 dark:border-white/10 dark:bg-white/[0.04]">
            <label className="flex cursor-pointer items-center justify-between">
              <span className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                <Volume2 className="h-4 w-4 text-[#5B4DFB]" />
                Speak agent replies aloud (Talk-Back)
              </span>
              <input
                type="checkbox"
                checked={settings.voiceOutputEnabled}
                onChange={(e) => onUpdate({ voiceOutputEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#5B4DFB]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-slate-800 dark:text-slate-100">
                Female live voice (Gemini Live style)
              </span>
              <input
                type="checkbox"
                checked={settings.preferFemaleVoice}
                onChange={(e) => onUpdate({ preferFemaleVoice: e.target.checked })}
                className="h-4 w-4 accent-[#5B4DFB]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-slate-800 dark:text-slate-100">
                Auto-detect & reply in my exact language
              </span>
              <input
                type="checkbox"
                checked={settings.autoDetectLanguage}
                onChange={(e) => onUpdate({ autoDetectLanguage: e.target.checked })}
                className="h-4 w-4 accent-[#5B4DFB]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-slate-800 dark:text-slate-100">
                Hands-free loop (listen after speaking)
              </span>
              <input
                type="checkbox"
                checked={settings.autoListenAfterReply}
                onChange={(e) => onUpdate({ autoListenAfterReply: e.target.checked })}
                className="h-4 w-4 accent-[#5B4DFB]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between">
              <span className="text-slate-800 dark:text-slate-100">
                Proactive reminder monitor
              </span>
              <input
                type="checkbox"
                checked={settings.proactiveMonitoring}
                onChange={(e) => onUpdate({ proactiveMonitoring: e.target.checked })}
                className="h-4 w-4 accent-[#5B4DFB]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between">
              <span className="flex items-center gap-2 text-slate-800 dark:text-slate-100">
                {settings.darkMode ? <Moon className="h-4 w-4 text-amber-300" /> : <Sun className="h-4 w-4 text-amber-500" />}
                Obsidian dark mode
              </span>
              <input
                type="checkbox"
                checked={settings.darkMode}
                onChange={(e) => onUpdate({ darkMode: e.target.checked })}
                className="h-4 w-4 accent-[#5B4DFB]"
              />
            </label>
          </div>

          {/* Speech rate & voice */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-500">
                Voice speed ({settings.speechRate.toFixed(1)}×)
              </label>
              <input
                type="range"
                min={0.8}
                max={1.4}
                step={0.1}
                value={settings.speechRate}
                onChange={(e) => onUpdate({ speechRate: parseFloat(e.target.value) })}
                className="w-full accent-[#5B4DFB]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-stone-500">
                Preferred voice
              </label>
              <select
                value={settings.voiceURI}
                onChange={(e) => onUpdate({ voiceURI: e.target.value })}
                className="w-full rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
              >
                <option value="">Auto-pick best female voice per language</option>
                {voices.slice(0, 60).map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {isLikelyFemaleVoice(v.name) ? '♀ ' : ''}{v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Optional Gemini API Key */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-stone-900">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-stone-100">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Optional Gemini API Key (Enhanced Multilingual AI)
            </div>
            <p className="mb-2.5 text-xs text-stone-500 dark:text-stone-400">
              Official <strong>@google/genai</strong> Multimodal Live API is installed! Add your own Gemini key (saved locally in your browser only) to unlock real-time WebSocket audio/vision inside the top-left <strong>+</strong> Special Agent and live Google Search grounding.
            </p>
            <input
              type="password"
              value={settings.geminiApiKey}
              onChange={(e) => onUpdate({ geminiApiKey: e.target.value })}
              placeholder="AIza..."
              className="w-full rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-xs outline-none focus:border-[#5B4DFB] dark:border-white/10 dark:bg-[#0D101E] dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              onResetDemoData();
              onClose();
            }}
            className="inline-flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset demo diary & birthday alert
          </button>
        </div>
      </div>
    </div>
  );
}
