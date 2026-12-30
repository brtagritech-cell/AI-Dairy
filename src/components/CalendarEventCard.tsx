import { ExternalLink } from 'lucide-react';
import type { CalendarEventPreview } from '../types';
import { parseDateKey } from '../utils/dateUtils';

function formatTime12h(hhmm?: string): string {
  if (!hhmm) return '9:00am';
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = Number.isFinite(hRaw) ? hRaw : 9;
  const m = Number.isFinite(mRaw) ? mRaw : 0;
  const period = h >= 12 ? 'pm' : 'am';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')}${period}`;
}

function addOneHour(hhmm?: string): string {
  if (!hhmm) return '10:00';
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = ((Number.isFinite(hRaw) ? hRaw : 9) + 1) % 24;
  const m = Number.isFinite(mRaw) ? mRaw : 0;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function buildGoogleCalendarUrl(ev: CalendarEventPreview): string {
  const [y, m, d] = ev.dateKey.split('-');
  const startTime = (ev.time || '09:00').replace(':', '');
  const endTime = (ev.endTime || addOneHour(ev.time)).replace(':', '');
  const dates = `${y}${m}${d}T${startTime}00/${y}${m}${d}T${endTime}00`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates,
    details: 'Added via AI Dairy Multimodal Live Agent',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Gemini / Google Calendar style inline confirmation card shown inside live
 * chat responses whenever a reminder, event, or task is added to AI Dairy.
 */
export function CalendarEventCard({
  event,
  dark = false,
  onOpenCalendar,
}: {
  event: CalendarEventPreview;
  dark?: boolean;
  onOpenCalendar?: (dateKey: string) => void;
}) {
  const dateObj = parseDateKey(event.dateKey);
  const dayNum = dateObj.getDate();
  const shortDate = dateObj.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const startLabel = formatTime12h(event.time);
  const endLabel = formatTime12h(event.endTime || addOneHour(event.time));

  return (
    <div
      className={`overflow-hidden rounded-2xl border transition ${
        dark
          ? 'border-white/15 bg-white/[0.08] text-slate-100 backdrop-blur-md'
          : 'border-indigo-200/70 bg-white/85 text-[#0F1222] shadow-sm backdrop-blur-md'
      }`}
    >
      {/* Top Header Strip — Google Calendar Style */}
      <div
        className={`flex items-center justify-between border-b px-4 py-2.5 ${
          dark ? 'border-white/10' : 'border-white/90'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {/* Colorful mini calendar icon with real day number */}
          <div className="relative flex h-6 w-6 flex-col overflow-hidden rounded-[5px] bg-white shadow-2xs ring-1 ring-slate-200/80">
            <div className="h-1.5 w-full bg-[#4285F4]" />
            <div className="flex flex-1 items-center justify-center text-[9px] font-bold leading-none text-[#1A73E8]">
              {dayNum}
            </div>
            <div className="flex h-[2px] w-full">
              <span className="flex-1 bg-[#34A853]" />
              <span className="flex-1 bg-[#FBBC04]" />
              <span className="flex-1 bg-[#EA4335]" />
            </div>
          </div>
          <span
            className={`text-xs font-medium ${
              dark ? 'text-slate-200' : 'text-[#3C4043]'
            }`}
          >
            {event.kind === 'reminder' ? 'Google Calendar' : 'AI Dairy Calendar'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onOpenCalendar && (
            <button
              type="button"
              onClick={() => onOpenCalendar(event.dateKey)}
              className={`text-[10px] font-medium hover:underline ${
                dark ? 'text-sky-300' : 'text-[#1A73E8]'
              }`}
            >
              View date
            </button>
          )}
          <a
            href={buildGoogleCalendarUrl(event)}
            target="_blank"
            rel="noreferrer"
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition ${
              dark
                ? 'bg-white/10 text-slate-200 hover:bg-white/20'
                : 'bg-white text-[#1A73E8] shadow-2xs hover:bg-blue-50'
            }`}
            title="Add to Google Calendar"
          >
            Save <ExternalLink className="h-2.5 w-2.5" />
          </a>
        </div>
      </div>

      {/* Event Details Body */}
      <div className="px-4 py-3.5">
        <p
          className={`text-[15px] font-semibold leading-snug tracking-tight ${
            dark ? 'text-white' : 'text-[#1F1F1F]'
          }`}
        >
          {event.title}
        </p>
        <p
          className={`mt-1 text-xs ${
            dark ? 'text-slate-400' : 'text-[#5F6368]'
          }`}
        >
          {shortDate} • {startLabel} – {endLabel}
        </p>
      </div>
    </div>
  );
}
