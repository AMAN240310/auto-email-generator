import { EmailCategory, CATEGORY_LABELS, CATEGORY_COLORS } from '../types';
import { ProviderStatus } from '../api';

interface SidebarProps {
  selectedCategory: EmailCategory | 'all';
  onSelectCategory: (cat: EmailCategory | 'all') => void;
  categoryCounts: Record<string, number>;
  showArchived: boolean;
  onToggleArchived: () => void;
  onSync: () => void;
  syncing: boolean;
  dryRun: boolean | null;
  providerStatus: ProviderStatus | null;
}

const CATEGORIES: (EmailCategory | 'all')[] = ['all','urgent','important','newsletter','social','spam','other'];

function ProviderChip({ status }: { status: ProviderStatus | null }) {
  if (!status) return null;

  const isOllama = status.active === 'ollama';
  const ollamaOk = status.ollama.ok;

  if (isOllama && ollamaOk) {
    return (
      <div className="flex items-center gap-1.5 text-[10px] font-mono bg-signal-sent/10 border border-signal-sent/25 text-signal-sent rounded px-2 py-1">
        <span className="w-1.5 h-1.5 rounded-full bg-signal-sent animate-pulse" />
        Ollama · {status.ollama.model}
      </div>
    );
  }

  if (isOllama && !ollamaOk) {
    return (
      <div className="text-[10px] font-mono bg-signal-urgent/10 border border-signal-urgent/25 text-signal-urgent rounded px-2 py-1 leading-snug" title={status.ollama.error}>
        ⚠ Ollama offline
        <div className="text-[9px] text-signal-urgent/70 mt-0.5 truncate max-w-[180px]">{status.ollama.error?.slice(0, 60)}</div>
      </div>
    );
  }

  // Gemini
  return (
    <div className="flex items-center gap-1.5 text-[10px] font-mono bg-signal-newsletter/10 border border-signal-newsletter/25 text-signal-newsletter rounded px-2 py-1">
      <span className="w-1.5 h-1.5 rounded-full bg-signal-newsletter" />
      Gemini · {status.gemini.configured ? 'ready' : 'no key'}
    </div>
  );
}

export default function Sidebar({ selectedCategory, onSelectCategory, categoryCounts, showArchived, onToggleArchived, onSync, syncing, dryRun, providerStatus }: SidebarProps) {
  const totalCount = Object.values(categoryCounts).reduce((a, b) => a + b, 0);

  return (
    <aside className="w-60 shrink-0 border-r border-base-border bg-base-panel flex flex-col h-full select-none">
      <div className="px-5 pt-6 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded bg-signal-newsletter/20 border border-signal-newsletter/40 flex items-center justify-center">
            <div className="flex items-end gap-[2px] h-3.5 w-3.5">
              {[1,2,3,4,5].map(i => (
                <div key={i} className="w-[2px] rounded-sm bg-signal-newsletter" style={{ height: `${i * 2.5}px` }} />
              ))}
            </div>
          </div>
          <span className="font-display font-600 text-base tracking-tight">Triage</span>
        </div>
        <p className="text-[11px] text-base-faint font-mono mt-2">AI-powered inbox sorting</p>
      </div>

      <nav className="flex-1 px-2 space-y-0.5 overflow-y-auto">
        {CATEGORIES.map((cat) => {
          const count = cat === 'all' ? totalCount : (categoryCounts[cat] || 0);
          const isActive = selectedCategory === cat && !showArchived;
          const dotColor = cat === 'all' ? '#8C99A6' : CATEGORY_COLORS[cat];
          return (
            <button
              key={cat}
              onClick={() => onSelectCategory(cat)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                isActive ? 'bg-base-panelLight text-base-text' : 'text-base-muted hover:bg-base-panelLight/60 hover:text-base-text'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
                {CATEGORY_LABELS[cat]}
              </span>
              {count > 0 && (
                <span className="font-mono text-[11px] text-base-faint tabular-nums">{count}</span>
              )}
            </button>
          );
        })}

        <div className="pt-1 border-t border-base-border mt-1">
          <button
            onClick={onToggleArchived}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
              showArchived ? 'bg-base-panelLight text-base-text' : 'text-base-muted hover:bg-base-panelLight/60 hover:text-base-text'
            }`}
          >
            <span className="w-2 h-2 rounded-full shrink-0 bg-base-faint" />
            Archived
          </button>
        </div>
      </nav>

      <div className="border-t border-base-border p-3 space-y-2">
        <ProviderChip status={providerStatus} />

        {dryRun && (
          <div className="text-[10px] font-mono text-signal-important bg-signal-important/10 border border-signal-important/20 rounded px-2 py-1.5 leading-snug">
            DRY RUN — replies are logged, not sent
          </div>
        )}
        <button
          onClick={onSync}
          disabled={syncing}
          className="w-full flex items-center justify-center gap-2 bg-base-panelLight hover:bg-base-border border border-base-border text-base-muted hover:text-base-text font-medium text-sm py-2 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <svg className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M4 9a9 9 0 0114.13-3.36M20 15A9 9 0 015.87 18.36" />
          </svg>
          {syncing ? 'Syncing…' : 'Sync inbox'}
        </button>
      </div>
    </aside>
  );
}
