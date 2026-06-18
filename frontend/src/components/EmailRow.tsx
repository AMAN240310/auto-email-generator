import { Email, CATEGORY_COLORS } from '../types';
import UrgencyMeter from './UrgencyMeter';

interface EmailRowProps {
  email: Email;
  isSelected: boolean;
  onClick: () => void;
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  if (isToday) return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const isThisYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString([], { month: 'short', day: 'numeric', ...(isThisYear ? {} : { year: '2-digit' }) });
}

export default function EmailRow({ email, isSelected, onClick }: EmailRowProps) {
  const displayName = email.fromName || email.from.split('@')[0];
  const accentColor = email.category ? CATEGORY_COLORS[email.category] : 'transparent';

  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-4 py-3 border-b border-base-border flex gap-3 transition-colors relative ${
        isSelected ? 'bg-base-panelLight' : 'hover:bg-base-panel/40'
      }`}
    >
      {isSelected && (
        <div className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r" style={{ backgroundColor: accentColor }} />
      )}

      <div className="pt-0.5 shrink-0">
        <UrgencyMeter score={email.urgencyScore} category={email.category} />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <span className={`text-sm truncate ${!email.isRead ? 'font-semibold text-base-text' : 'text-base-muted font-medium'}`}>
            {displayName}
          </span>
          <span className="font-mono text-[10px] text-base-faint shrink-0">{formatDate(email.receivedAt)}</span>
        </div>
        <div className={`text-xs truncate mt-0.5 ${!email.isRead ? 'text-base-text' : 'text-base-muted'}`}>
          {email.subject}
        </div>
        <div className="text-[11px] text-base-faint truncate mt-0.5 leading-snug">
          {email.summary || (!email.triagedAt ? 'Awaiting AI triage…' : '')}
        </div>
      </div>

      {email.isStarred && (
        <span className="text-signal-important text-xs shrink-0 self-start pt-0.5">★</span>
      )}
    </button>
  );
}
