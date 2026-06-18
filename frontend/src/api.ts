import { Email, EmailListResponse, ReplyTone } from './types';

const API_BASE = (import.meta as any).env?.VITE_API_URL || 'http://localhost:5000/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export function fetchEmails(category: string, archived = false): Promise<EmailListResponse> {
  const params = new URLSearchParams({ category, archived: String(archived) });
  return request<EmailListResponse>(`/emails?${params}`);
}

export function fetchEmail(id: string): Promise<Email> {
  return request<Email>(`/emails/${id}`);
}

export function updateEmail(id: string, updates: Partial<Pick<Email, 'isRead' | 'isArchived' | 'isStarred'>>): Promise<Email> {
  return request<Email>(`/emails/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
}

export function triggerSync(): Promise<{ success: boolean; fetched: number; stored: number; triaged: number }> {
  return request(`/emails/sync`, { method: 'POST' });
}

export function generateDraft(id: string, tone: ReplyTone): Promise<{ draft: string }> {
  return request(`/emails/${id}/draft`, { method: 'POST', body: JSON.stringify({ tone }) });
}

export function sendReply(id: string, body: string): Promise<{ success: boolean; dryRun: boolean }> {
  return request(`/emails/${id}/send`, { method: 'POST', body: JSON.stringify({ body }) });
}

export function checkHealth(): Promise<{ status: string; dryRun: boolean; aiProvider: string }> {
  return request(`/health`);
}

export interface ProviderStatus {
  active: string;
  gemini: { configured: boolean };
  ollama: { ok: boolean; model: string; error?: string };
}

export function fetchProviderStatus(): Promise<ProviderStatus> {
  return request(`/emails/ai-provider`);
}
