import { Email, EmailCategory, CATEGORY_LABELS } from '../types';
import EmailRow from './EmailRow';

interface EmailListProps {
  emails: Email[];
  selectedId: string | null;
  onSelect: (email: Email) => void;
  category: EmailCategory | 'all';
  loading: boolean;
  showArchived: boolean;
}

export default function EmailList({ emails, selectedId, onSelect, category, loading, showArchived }: EmailListProps) {
  const title = showArchived ? 'Archived' : CATEGORY_LABELS[category];

  return (
    <div className="w-[360px] shrink-0 border-r border-base-border flex flex-col h-full">
      <div className="px-4 py-3 border-b border-base-border flex items-center justify-between">
        <h2 className="font-display font-600 text-sm">{title}</h2>
        <span className="font-mono text-[11px] text-base-faint">
          {loading ? '…' : `${emails.length}`}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading && emails.length === 0 && (
          <div className="px-4 py-8 space-y-2">
            {[1,2,3,4,5].map(i => (
              <div key={i} className="animate-pulse">
                <div className="h-3 bg-base-border rounded w-1/3 mb-1" />
                <div className="h-3 bg-base-border rounded w-2/3 mb-1" />
                <div className="h-2.5 bg-base-border rounded w-1/2" />
              </div>
            ))}
          </div>
        )}

        {!loading && emails.length === 0 && (
          <div className="px-4 py-16 text-center">
            <p className="text-base-muted text-sm">No emails here.</p>
            <p className="text-base-faint text-xs mt-1">
              {category === 'all' ? 'Click "Sync inbox" to fetch your emails.' : 'No emails in this category yet.'}
            </p>
          </div>
        )}

        {emails.map((email) => (
          <EmailRow
            key={email._id}
            email={email}
            isSelected={email._id === selectedId}
            onClick={() => onSelect(email)}
          />
        ))}
      </div>
    </div>
  );
}
