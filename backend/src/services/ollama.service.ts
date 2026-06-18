import logger from '../utils/logger';
import { EmailCategory } from '../models/email.model';
import { TriageInput, TriageResult, DraftReplyInput, ReplyTone } from './gemini.service';

const VALID: EmailCategory[] = ['urgent','important','newsletter','social','spam','other'];

function getOllamaBase(): string {
  return (process.env.OLLAMA_HOST || 'http://localhost:11434').replace(/\/$/, '');
}

function getOllamaModel(): string {
  return process.env.OLLAMA_MODEL || 'llama3.1';
}

async function ollamaGenerate(prompt: string): Promise<string> {
  const base = getOllamaBase();
  const model = getOllamaModel();

  const res = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, prompt, stream: false }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Ollama request failed (${res.status}): ${text}`);
  }

  const data = await res.json() as { response: string };
  return data.response?.trim() || '';
}

/** Extract the first valid JSON object/array from a string that may have prose around it. */
function extractJson(raw: string): string {
  // Try finding {...} block
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) return raw.slice(start, end + 1);
  throw new Error(`No JSON found in Ollama response: ${raw.slice(0, 300)}`);
}

export async function triageBatchOllama(emails: TriageInput[]): Promise<TriageResult[]> {
  if (emails.length === 0) return [];

  // Ollama handles smaller context better — process in smaller sub-batches if needed
  const trimmed = emails.map((e) => ({
    id: e.id,
    from: e.fromName ? `${e.fromName} <${e.from}>` : e.from,
    subject: e.subject,
    body: e.bodyText.slice(0, 800), // smaller than Gemini to keep prompts tight
  }));

  const prompt = `You are an email triage assistant. Classify each email below.

For each email return EXACTLY:
- category: one of urgent, important, newsletter, social, spam, other
  (urgent=needs action within hours; important=needs attention not urgent; newsletter=subscriptions/digests; social=platform notifications; spam=junk; other=everything else)
- summary: ONE sentence, max 20 words, what is this email about
- urgencyScore: number 0-100

Emails to classify:
${JSON.stringify(trimmed)}

Respond with ONLY a JSON object like this, no explanation, no markdown:
{"results":[{"id":"...","category":"...","summary":"...","urgencyScore":0}]}`;

  let raw: string;
  try {
    raw = await ollamaGenerate(prompt);
    logger.debug(`Ollama raw triage response (first 500): ${raw.slice(0, 500)}`);
  } catch (err: any) {
    logger.error(`Ollama triage failed: ${err.message}`);
    throw err;
  }

  let parsed: { results: TriageResult[] };
  try {
    parsed = JSON.parse(extractJson(raw));
  } catch (err) {
    logger.error(`Failed to parse Ollama triage JSON: ${raw.slice(0, 500)}`);
    throw new Error('Invalid JSON from Ollama during triage');
  }

  if (!Array.isArray(parsed.results)) throw new Error('Ollama triage response missing results array');

  return parsed.results.map((r) => ({
    id: r.id,
    category: VALID.includes(r.category) ? r.category : 'other',
    summary: (r.summary || '').slice(0, 300),
    urgencyScore: Math.max(0, Math.min(100, Math.round(Number(r.urgencyScore) || 0))),
  }));
}

export async function draftReplyOllama(email: DraftReplyInput, tone: ReplyTone = 'professional'): Promise<string> {
  const tones: Record<ReplyTone, string> = {
    professional: 'Professional and courteous, suitable for a work context.',
    friendly: 'Warm and conversational, like replying to a familiar colleague.',
    brief: 'As short as possible while being polite — 2-3 sentences max.',
    decline: 'Politely decline what is being asked, while staying courteous.',
  };

  const prompt = `Draft a reply to the following email. Tone: ${tones[tone]}

From: ${email.fromName ? `${email.fromName} <${email.from}>` : email.from}
Subject: ${email.subject}
Body:
${email.bodyText.slice(0, 2000)}

Write ONLY the reply body text. No subject line, no "Dear X" unless natural, no [Your Name] placeholder, no explanation.`;

  return ollamaGenerate(prompt);
}

/** Check if Ollama is reachable and the configured model is available. */
export async function checkOllamaHealth(): Promise<{ ok: boolean; model: string; error?: string }> {
  const model = getOllamaModel();
  const base = getOllamaBase();
  try {
    const res = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { ok: false, model, error: `Ollama responded with ${res.status}` };
    const data = await res.json() as { models: { name: string }[] };
    const names = (data.models || []).map((m) => m.name);
    const modelAvailable = names.some((n) => n === model || n.startsWith(model + ':'));
    if (!modelAvailable) {
      return { ok: false, model, error: `Model "${model}" not found. Run: ollama pull ${model}. Available: ${names.slice(0,5).join(', ')}` };
    }
    return { ok: true, model };
  } catch (err: any) {
    return { ok: false, model, error: `Cannot reach Ollama at ${base} — is it running? (ollama serve)` };
  }
}
