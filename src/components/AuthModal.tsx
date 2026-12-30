import { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';
import type { CloudSyncState } from '../hooks/usePersistedAppData';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  syncState: CloudSyncState;
  syncError: string | null;
  lastSyncedAt: string | null;
  onSyncNow: () => Promise<void>;
  onSignedInName?: (name: string) => void;
}

export function AuthModal({
  open,
  onClose,
  user,
  syncState,
  syncError,
  lastSyncedAt,
  onSyncNow,
  onSignedInName,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  if (!open) return null;

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const cleanEmail = email.trim();
    if (!cleanEmail || password.length < 6) {
      setFeedback({ kind: 'error', text: 'Enter a valid email and password (at least 6 characters).' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { user_name: displayName.trim() },
          },
        });
        if (error) {
          setFeedback({ kind: 'error', text: error.message });
          return;
        }
        if (displayName.trim() && onSignedInName) {
          onSignedInName(displayName.trim());
        }
        if (data.session) {
          setFeedback({ kind: 'success', text: 'Account created! Syncing your AI Dairy to Supabase…' });
        } else {
          setFeedback({
            kind: 'success',
            text: 'Account created! Check your email to confirm your signup, then sign in.',
          });
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setFeedback({ kind: 'error', text: error.message });
          return;
        }
        setFeedback({ kind: 'success', text: 'Signed in! Your diary is now syncing with Supabase.' });
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      await supabase.auth.signOut();
      setFeedback({ kind: 'success', text: 'Signed out. Data remains saved locally on this device.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Supabase Cloud Sync"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/80 bg-white/95 shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-[#111522]/95">
        <div className="flex items-center justify-between border-b border-slate-200/70 px-6 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
              {isSupabaseConfigured ? <Cloud className="h-4.5 w-4.5" /> : <CloudOff className="h-4.5 w-4.5" />}
            </div>
            <div>
              <h2 className="font-[var(--font-display)] text-base font-bold text-[#0F1222] dark:text-white">
                Supabase Cloud Sync
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Table: <code className="font-mono">public.ai_dairy_accounts</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-slate-500 transition hover:bg-slate-100 dark:hover:bg-white/10"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {!isSupabaseConfigured ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
              <p className="font-semibold">Supabase environment variables not found in this build.</p>
              <p className="mt-1">
                Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to{' '}
                <code className="font-mono">.env.local</code> (or GitHub Actions Secrets for GitHub Pages), then restart/rebuild.
              </p>
            </div>
          ) : user ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-4 dark:border-emerald-500/25 dark:bg-emerald-500/10">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  Signed in &amp; Cloud Sync Active
                </div>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                  {user.email}
                </p>
                <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                  Status:{' '}
                  <strong className="capitalize">
                    {syncState === 'saving'
                      ? 'Saving to Supabase…'
                      : syncState === 'loading'
                        ? 'Loading from Supabase…'
                        : syncState === 'error'
                          ? 'Sync error'
                          : 'Synced'}
                  </strong>
                  {lastSyncedAt && (
                    <> • {new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</>
                  )}
                </p>
              </div>

              {syncError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200">
                  <strong>Sync error:</strong> {syncError}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={syncState === 'saving' || submitting}
                  onClick={() => {
                    onSyncNow().catch(() => {});
                  }}
                  className="aurora-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-semibold text-white transition disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncState === 'saving' ? 'animate-spin' : ''}`} />
                  Sync Now
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSignOut}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              <div className="flex rounded-full bg-slate-100 p-1 dark:bg-white/10">
                {(['signin', 'signup'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setMode(m);
                      setFeedback(null);
                    }}
                    className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition ${
                      mode === m
                        ? 'bg-white text-[#5B4DFB] shadow-2xs dark:bg-[#5B4DFB] dark:text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m === 'signin' ? 'Sign In' : 'Create Account'}
                  </button>
                ))}
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Your name (optional)
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g., Raviteja"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#191E30] dark:text-white"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#191E30] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#5B4DFB] dark:border-white/15 dark:bg-[#191E30] dark:text-white"
                />
              </div>

              {feedback && (
                <div
                  className={`rounded-xl px-3.5 py-2.5 text-xs ${
                    feedback.kind === 'error'
                      ? 'border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200'
                      : 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="aurora-btn flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-sm font-semibold text-white transition disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {mode === 'signin' ? 'Sign In & Sync' : 'Create Account & Sync'}
              </button>

              <p className="flex items-start gap-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                Your Gemini API key stays strictly in your browser and is never uploaded to Supabase.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
