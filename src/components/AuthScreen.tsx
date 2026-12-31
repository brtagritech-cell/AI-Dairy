import { useState } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Globe2,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../services/supabaseClient';

interface AuthScreenProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSignedUpName?: (name: string) => void;
}

const FEATURES = [
  {
    icon: Globe2,
    title: 'All 22 Indian Languages',
    detail: 'Speak naturally in Telugu, Hindi, Tamil & more with auto-switching.',
  },
  {
    icon: CalendarClock,
    title: 'Smart Calendar & Alerts',
    detail: 'Proactive birthday wishes, reminders, tasks & linked memories.',
  },
  {
    icon: Cloud,
    title: 'Synced to Supabase',
    detail: 'Access your diary securely across every device you sign in on.',
  },
];

const EQ_DELAYS = [0, 0.14, 0.28, 0.08, 0.32, 0.18, 0.24, 0.04, 0.2];

export function AuthScreen({
  darkMode,
  onToggleDarkMode,
  onSignedUpName,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signInFailed, setSignInFailed] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setFeedback(null);
    setSignInFailed(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setFeedback({
        kind: 'error',
        text: 'Supabase is not configured in this build. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.local (or GitHub Actions Secrets), then restart/rebuild to sign in.',
      });
      return;
    }

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setFeedback({ kind: 'error', text: 'Please enter your email address.' });
      return;
    }
    if (password.length < 6) {
      setFeedback({ kind: 'error', text: 'Password must be at least 6 characters.' });
      return;
    }
    if (mode === 'signup' && password !== confirmPassword) {
      setFeedback({ kind: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    setSignInFailed(false);

    try {
      if (mode === 'signup') {
        const cleanName = fullName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { user_name: cleanName },
          },
        });
        if (error) {
          setFeedback({ kind: 'error', text: error.message });
          return;
        }
        if (cleanName && onSignedUpName) {
          onSignedUpName(cleanName);
        }
        if (data.session) {
          setFeedback({
            kind: 'success',
            text: 'Account created! Launching your AI Dairy…',
          });
        } else {
          setFeedback({
            kind: 'success',
            text: 'Account created! Please check your email to verify, then sign in.',
          });
          setMode('signin');
          setPassword('');
          setConfirmPassword('');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          setSignInFailed(true);
          setFeedback({
            kind: 'error',
            text: `${error.message}. New to AI Dairy? Create an account to get started.`,
          });
          return;
        }
        setFeedback({ kind: 'success', text: 'Welcome back! Loading your diary…' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="aurora-canvas relative flex min-h-screen flex-col items-center justify-center px-4 py-8 text-[#0F1222] transition-colors dark:text-[#F4F6FF] sm:px-6">
      {/* Top-right Theme Toggle */}
      <button
        type="button"
        onClick={onToggleDarkMode}
        className="glass-pill fixed right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full text-slate-600 transition hover:text-[#5B4DFB] dark:text-slate-200"
        aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      >
        {darkMode ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
      </button>

      <div className="animate-fade-up grid w-full max-w-[1040px] grid-cols-1 overflow-hidden rounded-[32px] border border-white/80 bg-white/70 shadow-[0_32px_90px_-24px_rgba(15,23,42,0.18)] backdrop-blur-2xl dark:border-white/10 dark:bg-[#0E1220]/80 lg:grid-cols-12">
        {/* Left Hero Brand Panel */}
        <div className="hero-mesh-card relative flex flex-col justify-between gap-8 overflow-hidden p-8 text-white sm:p-10 lg:col-span-6">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-pink-300/30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-300/25 blur-3xl" />

          {/* Brand */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20 shadow-lg ring-1 ring-white/40 backdrop-blur-md">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="font-[var(--font-display)] text-xl font-bold leading-none">
                  AI Dairy
                </p>
                <p className="mt-1 text-[11px] font-medium text-white/80">
                  Voice-First Life OS
                </p>
              </div>
            </div>

            <div className="flex h-5 items-end gap-[3px] opacity-85" aria-hidden="true">
              {EQ_DELAYS.map((delay, i) => (
                <span
                  key={i}
                  className="w-[3px] rounded-full bg-white/85"
                  style={{
                    height: '100%',
                    animation: `wave-bar ${0.95 + (i % 3) * 0.18}s ease-in-out ${delay}s infinite`,
                    transformOrigin: 'bottom center',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Headline */}
          <div className="relative z-10 space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest ring-1 ring-white/25 backdrop-blur-md">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
              Gemini Live Powered
            </span>
            <h1 className="font-[var(--font-display)] text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              Your thoughts, organized by voice.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-white/85">
              Speak naturally to schedule reminders, manage tasks, translate across Indian languages, and keep everything safely synced to the cloud.
            </p>
          </div>

          {/* Feature List */}
          <div className="relative z-10 space-y-3">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="flex items-start gap-3 rounded-2xl bg-white/12 p-3 ring-1 ring-white/15 backdrop-blur-md"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/20">
                    <Icon className="h-4 w-4 text-white" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">{f.title}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-white/80">
                      {f.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Sign In / Sign Up Form Panel */}
        <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-6">
          <div className="mx-auto w-full max-w-sm space-y-6">
            <div>
              <h2 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[#0F1222] dark:text-white">
                {mode === 'signin' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {mode === 'signin'
                  ? 'Sign in to access your synced reminders, tasks & memories.'
                  : 'Sign up in seconds to sync AI Dairy across all your devices.'}
              </p>
            </div>

            {/* Segmented Mode Switcher */}
            <div className="flex rounded-full bg-slate-200/70 p-1 dark:bg-white/[0.08]">
              {(['signin', 'signup'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  className={`flex-1 rounded-full py-2 text-xs font-bold transition ${
                    mode === m
                      ? 'bg-white text-[#5B4DFB] shadow-sm dark:bg-[#5B4DFB] dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {m === 'signin' ? 'Sign In' : 'Sign Up'}
                </button>
              ))}
            </div>

            {!isSupabaseConfigured && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
                Supabase environment variables aren&apos;t set in this build. Add{' '}
                <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to{' '}
                <code className="font-mono">.env.local</code> (or GitHub Actions Secrets), then
                restart/rebuild to sign in.
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Full name
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Raviteja"
                      className="w-full rounded-2xl border border-slate-200 bg-white/90 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-[#5B4DFB] focus:ring-4 focus:ring-[#5B4DFB]/15 dark:border-white/15 dark:bg-[#171B2C] dark:text-white"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-[#5B4DFB] focus:ring-4 focus:ring-[#5B4DFB]/15 dark:border-white/15 dark:bg-[#171B2C] dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-2xl border border-slate-200 bg-white/90 py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none transition focus:border-[#5B4DFB] focus:ring-4 focus:ring-[#5B4DFB]/15 dark:border-white/15 dark:bg-[#171B2C] dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mode === 'signup' && (
                <div>
                  <label className="mb-1.5 block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-2xl border border-slate-200 bg-white/90 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-[#5B4DFB] focus:ring-4 focus:ring-[#5B4DFB]/15 dark:border-white/15 dark:bg-[#171B2C] dark:text-white"
                    />
                  </div>
                </div>
              )}

              {feedback && (
                <div
                  className={`space-y-2 rounded-2xl px-3.5 py-2.5 text-xs ${
                    feedback.kind === 'error'
                      ? 'border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-200'
                      : 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {feedback.kind === 'success' && (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                  {mode === 'signin' && signInFailed && (
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="inline-flex items-center gap-1 font-bold text-[#5B4DFB] hover:underline dark:text-indigo-300"
                    >
                      Sign up with this email
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="aurora-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold text-white transition active:scale-[0.99] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    {mode === 'signin' ? 'Sign In to AI Dairy' : 'Create Account'}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            {/* Footer toggle */}
            <div className="space-y-3 border-t border-slate-200/70 pt-4 text-center dark:border-white/10">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
                <button
                  type="button"
                  onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                  className="font-bold text-[#5B4DFB] hover:underline dark:text-indigo-300"
                >
                  {mode === 'signin' ? 'Sign Up' : 'Sign In'}
                </button>
              </p>

              <p className="flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
                <ShieldCheck className="h-3 w-3 text-emerald-500" />
                Secured by Supabase Auth • Gemini API key stays local
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
