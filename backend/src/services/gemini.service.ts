import { GoogleGenerativeAI } from '@google/generative-ai';
import logger from '../utils/logger';
import { EmailCategory } from '../models/email.model';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const DEFAULT_MODEL = 'gemini-1.5-flash';

function getJsonModel() {
  return genAI.getGenerativeModel({
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    generationConfig: { responseMimeType: 'application/json', temperature: 0.3 },
  });
}
function getTextModel() {
  return genAI.getGenerativeModel({
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    generationConfig: { temperature: 0.6 },
  });
}

async function withRetry(fn: () => Promise<string>, maxRetries = 3): Promise<string> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try { return await fn(); }
    catch (err: any) {
      const is429 = err?.message?.includes('429') || err?.status === 429;
      if (is429 && attempt < maxRetries) {
        const match = err.message?.match(/retry in (\d+(\.\d+)?)s/i);
        const waitMs = match ? Math.ceil(parseFloat(match[1])) * 1000 : 30000;
        logger.warn(`Gemini 429 – waiting ${waitMs / 1000}s (attempt ${attempt}/${maxRetries})`);
        await new Promise((res) => setTimeout(res, waitMs));
      } else throw err;
    }
  }
  throw new Error('Gemini failed after max retries');
}

export interface TriageInput { id: string; from: string; fromName?: string; subject: string; bodyText: string; }
export interface TriageResult { id: string; category: EmailCategory; summary: string; urgencyScore: number; }

const VALID: EmailCategory[] = ['urgent','important','newsletter','social','spam','other'];

export async function triageBatch(emails: TriageInput[]): Promise<TriageResult[]> {
  if (emails.length === 0) return [];
  const trimmed = emails.map((e) => ({
    id: e.id,
    from: e.fromName ? `${e.fromName} <${e.from}>` : e.from,
    subject: e.subject,
    body: e.bodyText.slice(0, 1500),
  }));

  const prompt = `You are an email triage assistant. For each email return:
- category: "urgent"|"important"|"newsletter"|"social"|"spam"|"other"
  urgent=needs action within hours; important=needs attention, not urgent; newsletter=subscriptions; social=platform notifications; spam=junk; other=everything else
- summary: ONE sentence max 25 words
- urgencyScore: 0-100

Emails:
${JSON.stringify(trimmed, null, 2)}

Return ONLY JSON: { "results": [{ "id":"...","category":"...","summary":"...","urgencyScore":0 }] }`;

  const text = await withRetry(() => getJsonModel().generateContent(prompt).then((r) => r.response.text()));
  const parsed: { results: TriageResult[] } = JSON.parse(text);
  if (!Array.isArray(parsed.results)) throw new Error('Invalid triage response');
  return parsed.results.map((r) => ({
    id: r.id,
    category: VALID.includes(r.category) ? r.category : 'other',
    summary: (r.summary || '').slice(0, 300),
    urgencyScore: Math.max(0, Math.min(100, Math.round(Number(r.urgencyScore) || 0))),
  }));
}

export interface DraftReplyInput { from: string; fromName?: string; subject: string; bodyText: string; }
export type ReplyTone = 'professional' | 'friendly' | 'brief' | 'decline';

export async function draftReply(email: DraftReplyInput, tone: ReplyTone = 'professional'): Promise<string> {
  const tones: Record<ReplyTone, string> = {
    professional: 'Professional and courteous, suitable for a work context.',
    friendly: 'Warm and conversational, like replying to a familiar colleague.',
    brief: 'As short as possible while being polite — 2-3 sentences max.',
    decline: 'Politely decline what is being asked, while staying courteous.',
  };
  const prompt = `Draft a reply to this email. Tone: ${tones[tone]}

From: ${email.fromName ? `${email.fromName} <${email.from}>` : email.from}
Subject: ${email.subject}
Body:
${email.bodyText.slice(0, 3000)}

Write ONLY the reply body. No subject line, no [Your Name] placeholder.`;
  return withRetry(() => getTextModel().generateContent(prompt).then((r) => r.response.text().trim()));
}
