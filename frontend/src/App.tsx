import { useCallback, useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import EmailList from './components/EmailList';
import EmailDetail from './components/EmailDetail';
import { Email, EmailCategory } from './types';
import * as api from './api';
import { ProviderStatus } from './api';

export default function App() {
  const [category, setCategory] = useState<EmailCategory | 'all'>('all');
  const [showArchived, setShowArchived] = useState(false);
  const [emails, setEmails] = useState<Email[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<Email | null>(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [dryRun, setDryRun] = useState<boolean | null>(null);
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const loadEmails = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.fetchEmails(category, showArchived);
      setEmails(res.emails);
      setCategoryCounts(res.categoryCounts);
      setSelected((prev) => prev ? (res.emails.find((e) => e._id === prev._id) || prev) : prev);
    } catch (err: any) {
      showToast(err.message || 'Failed to load emails');
    } finally {
      setLoading(false);
    }
  }, [category, showArchived]);

  useEffect(() => { loadEmails(); }, [loadEmails]);

  useEffect(() => {
    api.checkHealth().then((h) => setDryRun(h.dryRun)).catch(() => setDryRun(null));
    api.fetchProviderStatus().then(setProviderStatus).catch(() => {});
  }, []);

  // Poll for updates every 30s
  useEffect(() => {
    const id = setInterval(loadEmails, 30000);
    return () => clearInterval(id);
  }, [loadEmails]);

  // Re-check provider status every 60s (useful if Ollama starts up after the app)
  useEffect(() => {
    const id = setInterval(() => {
      api.fetchProviderStatus().then(setProviderStatus).catch(() => {});
    }, 60000);
    return () => clearInterval(id);
  }, []);

  async function handleSelect(email: Email) {
    setSelected(email);
    if (!email.isRead) {
      try {
        await api.updateEmail(email._id, { isRead: true });
        setEmails((prev) => prev.map((e) => e._id === email._id ? { ...e, isRead: true } : e));
      } catch { /* non-critical */ }
    }
  }

  async function handleUpdate(id: string, updates: Partial<Pick<Email, 'isRead' | 'isArchived' | 'isStarred'>>) {
    try {
      const updated = await api.updateEmail(id, updates);
      if (updates.isArchived !== undefined && updates.isArchived !== showArchived) {
        setEmails((prev) => prev.filter((e) => e._id !== id));
        if (selected?._id === id) setSelected(null);
      } else {
        setEmails((prev) => prev.map((e) => e._id === id ? updated : e));
        setSelected((prev) => prev?._id === id ? updated : prev);
      }
    } catch (err: any) {
      showToast(err.message || 'Update failed');
    }
  }

  async function handleSync() {
    setSyncing(true);
    try {
      const result = await api.triggerSync();
      await loadEmails();
      showToast(`Synced — ${result.stored} new, ${result.triaged} triaged`);
    } catch (err: any) {
      showToast(err.message || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  }

  return (
    <div className="flex h-screen font-body text-base-text overflow-hidden">
      <Sidebar
        selectedCategory={category}
        onSelectCategory={(c) => { setCategory(c); setSelected(null); setShowArchived(false); }}
        categoryCounts={categoryCounts}
        showArchived={showArchived}
        onToggleArchived={() => { setShowArchived((v) => !v); setSelected(null); }}
        onSync={handleSync}
        syncing={syncing}
        dryRun={dryRun}
        providerStatus={providerStatus}
      />

      <EmailList
        emails={emails}
        selectedId={selected?._id || null}
        onSelect={handleSelect}
        category={category}
        loading={loading}
        showArchived={showArchived}
      />

      <EmailDetail email={selected} onUpdate={handleUpdate} dryRun={dryRun} />

      {toast && (
        <div className="fixed bottom-5 right-5 bg-base-panelLight border border-base-border text-base-text text-sm px-4 py-2.5 rounded-lg shadow-lg font-mono max-w-xs z-50">
          {toast}
        </div>
      )}
    </div>
  );
}
