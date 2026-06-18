import { useEffect, useState } from 'react';
import { Email, ReplyTone, CATEGORY_COLORS, CATEGORY_LABELS } from '../types';
import * as api from '../api';

interface EmailDetailProps {
  email: Email | null;
  onUpdate: (id: string, updates: Partial<Pick<Email, 'isRead' | 'isArchived' | 'isStarred'>>) => void;
  dryRun: boolean | null;
}

const TONES: { value: ReplyTone; label: string; desc: string }[] = [
  { value: 'professional', label: 'Professional', desc: 'Formal, work-appropriate' },
  { value: 'friendly', label: 'Friendly', desc: 'Warm, conversational' },
  { value: 'brief', label: 'Brief', desc: '2-3 sentences max' },
  { value: 'decline', label: 'Decline', desc: 'Politely say no' },
];

function formatFullDate(iso: string): string {
  return new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function EmailDetail({ email, onUpdate, dryRun }: EmailDetailProps) {
  const [draft, setDraft] = useState('');
  const [tone, setTone] = useState<ReplyTone>('professional');
  const [showReply, setShowReply] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(email?.suggestedReply || '');
    setSendResult(null);
    setError(null);
    setShowReply(false);
  }, [email?._id]);

  if (!email) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center max-w-xs px-8">
          <div className="flex justify-center mb-4">
            <div className="flex items-end gap-1 h-10">
              {[1,2,3,4,5].map(i => (
                <div key={i} className="w-1.5 bg-base-border rounded-sm" style={{ height: `${i * 7}px` }} />
              ))}
            </div>
          </div>
          <p className="font-display text-base-muted text-sm">Select an email to read it</p>
          <p className="text-base-faint text-xs mt-1 leading-relaxed">
            Emails are sorted by AI urgency score. The most time-sensitive arrive at the top.
          </p>
        </div>
      </div>
    );
  }

  const categoryColor = email.category ? CATEGORY_COLORS[email.category] : '#5C6770';

  async function handleGenerateDraft() {
    setDrafting(true);
    setError(null);
    try {
      const { draft: text } = await api.generateDraft(email._id, tone);
      setDraft(text);
      setShowReply(true);
    } catch (err: any) {
      setError(err.message || 'Failed to generate draft');
    } finally {
      setDrafting(false);
    }
  }

  async function handleSend() {
    setSending(true);
    setError(null);
    setSendResult(null);
    try {
      const result = await api.sendReply(email._id, draft);
      setSendResult({ ok: true, msg: result.dryRun ? 'Logged (dry run) — not actually sent.' : 'Sent successfully!' });
    } catch (err: any) {
      setError(err.message || 'Failed to send reply');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <header className="px-6 pt-5 pb-4 border-b border-base-border shrink-0">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-600 leading-snug">{email.subject}</h2>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="text-sm text-base-muted">
                {email.fromName || email.from}
              </span>
              {email.fromName && (
                <span className="font-mono text-[11px] text-base-faint">&lt;{email.from}&gt;</span>
              )}
              <span className="text-base-faint text-[11px]">·</span>
              <span className="font-mono text-[11px] text-base-faint">{formatFullDate(email.receivedAt)}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => onUpdate(email._id, { isStarred: !email.isStarred })}
              title={email.isStarred ? 'Unstar' : 'Star'}
              className={`w-7 h-7 flex items-center justify-center rounded border transition-colors text-sm ${
                email.isStarred ? 'border-signal-important text-signal-important bg-signal-important/10' : 'border-base-border text-base-faint hover:text-base-text'
              }`}
            >★</button>
            <button
              onClick={() => onUpdate(email._id, { isArchived: !email.isArchived })}
              className="h-7 px-2.5 flex items-center rounded border border-base-border text-base-faint hover:text-base-text text-xs transition-colors"
            >
              {email.isArchived ? 'Unarchive' : 'Archive'}
            </button>
          </div>
        </div>

        {/* Category + score badges */}
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          {email.category && (
            <span
              className="text-[11px] font-mono px-2 py-0.5 rounded border"
              style={{ color: categoryColor, borderColor: `${categoryColor}40`, backgroundColor: `${categoryColor}15` }}
            >
              {CATEGORY_LABELS[email.category]}
            </span>
          )}
          {email.urgencyScore !== undefined && (
            <span className="text-[11px] font-mono text-base-faint">
              urgency {email.urgencyScore}/100
            </span>
          )}
          {!email.triagedAt && (
            <span className="text-[11px] font-mono text-base-faint animate-pulse">triage pending…</span>
          )}
        </div>

        {/* AI summary card */}
        {email.summary && (
          <div className="mt-3 bg-base-panelLight border border-base-border rounded-lg px-3 py-2">
            <p className="text-[10px] font-mono text-base-faint uppercase tracking-widest mb-1">AI summary</p>
            <p className="text-sm text-base-text leading-relaxed">{email.summary}</p>
          </div>
        )}
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <p className="text-sm text-base-text whitespace-pre-wrap leading-relaxed">{email.bodyText || '(no content)'}</p>
      </div>

      {/* Reply section */}
      <div className="border-t border-base-border px-6 py-4 shrink-0">
        {!showReply ? (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-base-faint mr-1">Tone:</span>
            {TONES.map((t) => (
              <button
                key={t.value}
                onClick={() => setTone(t.value)}
                title={t.desc}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  tone === t.value
                    ? 'border-signal-newsletter text-signal-newsletter bg-signal-newsletter/10'
                    : 'border-base-border text-base-muted hover:text-base-text'
                }`}
              >
                {t.label}
              </button>
            ))}
            <button
              onClick={handleGenerateDraft}
              disabled={drafting}
              className="ml-auto text-xs px-3 py-1 rounded-full bg-signal-newsletter/10 border border-signal-newsletter/30 text-signal-newsletter hover:bg-signal-newsletter/20 transition-colors disabled:opacity-50"
            >
              {drafting ? 'Generating…' : '✦ Generate reply'}
            </button>
            <button
              onClick={() => setShowReply(true)}
              className="text-xs px-3 py-1 rounded-full border border-base-border text-base-muted hover:text-base-text transition-colors"
            >
              Write manually
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                {TONES.map((t) => (
                  <button
                    key={t.value}
                    onClick={() => setTone(t.value)}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      tone === t.value
                        ? 'border-signal-newsletter text-signal-newsletter bg-signal-newsletter/10'
                        : 'border-base-border text-base-muted hover:text-base-text'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
                <button
                  onClick={handleGenerateDraft}
                  disabled={drafting}
                  className="text-xs px-2.5 py-1 rounded-full border border-base-border text-base-muted hover:text-base-text transition-colors disabled:opacity-50"
                >
                  {drafting ? '…' : '↺ Regenerate'}
                </button>
              </div>
              <button onClick={() => setShowReply(false)} className="text-base-faint hover:text-base-text text-xs">✕</button>
            </div>

            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write your reply here…"
              rows={5}
              className="w-full bg-base-panelLight border border-base-border rounded-lg px-3 py-2.5 text-sm text-base-text placeholder:text-base-faint resize-y focus:border-signal-newsletter outline-none transition-colors"
            />

            <div className="flex items-center gap-3">
              <button
                onClick={handleSend}
                disabled={sending || !draft.trim()}
                className="text-sm px-4 py-1.5 rounded-md bg-signal-sent/10 border border-signal-sent/30 text-signal-sent hover:bg-signal-sent/20 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {sending ? 'Sending…' : dryRun ? 'Send (dry run)' : 'Send reply'}
              </button>
              {sendResult && (
                <span className={`text-xs font-mono ${sendResult.ok ? 'text-signal-sent' : 'text-signal-urgent'}`}>
                  {sendResult.msg}
                </span>
              )}
              {error && <span className="text-xs font-mono text-signal-urgent">{error}</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
