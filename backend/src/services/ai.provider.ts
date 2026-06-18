/**
 * ai.provider.ts — unified AI layer
 *
 * Set AI_PROVIDER=ollama in .env to use a local Ollama model (no API keys,
 * no rate limits). Leave unset or set to "gemini" to use Google Gemini.
 *
 * Ollama is attempted first if AI_PROVIDER=ollama; if the Ollama call fails
 * and FALLBACK_TO_GEMINI=true is set, it automatically falls back to Gemini.
 */
import logger from '../utils/logger';
import { triageBatch as triageGemini, draftReply as draftGemini, TriageInput, TriageResult, DraftReplyInput, ReplyTone } from './gemini.service';
import { triageBatchOllama, draftReplyOllama, checkOllamaHealth } from './ollama.service';

export function getActiveProvider(): 'ollama' | 'gemini' {
  const val = (process.env.AI_PROVIDER || 'gemini').toLowerCase();
  return val === 'ollama' ? 'ollama' : 'gemini';
}

export async function triageBatch(emails: TriageInput[]): Promise<TriageResult[]> {
  const provider = getActiveProvider();

  if (provider === 'ollama') {
    try {
      return await triageBatchOllama(emails);
    } catch (err: any) {
      if (process.env.FALLBACK_TO_GEMINI === 'true') {
        logger.warn(`Ollama triage failed, falling back to Gemini: ${err.message}`);
        return triageGemini(emails);
      }
      throw err;
    }
  }

  return triageGemini(emails);
}

export async function draftReply(email: DraftReplyInput, tone: ReplyTone = 'professional'): Promise<string> {
  const provider = getActiveProvider();

  if (provider === 'ollama') {
    try {
      return await draftReplyOllama(email, tone);
    } catch (err: any) {
      if (process.env.FALLBACK_TO_GEMINI === 'true') {
        logger.warn(`Ollama draft failed, falling back to Gemini: ${err.message}`);
        return draftGemini(email, tone);
      }
      throw err;
    }
  }

  return draftGemini(email, tone);
}

export async function getProviderStatus(): Promise<{
  active: string;
  gemini: { configured: boolean };
  ollama: { ok: boolean; model: string; error?: string };
}> {
  const ollamaStatus = await checkOllamaHealth();
  return {
    active: getActiveProvider(),
    gemini: { configured: !!process.env.GEMINI_API_KEY },
    ollama: ollamaStatus,
  };
}

// Re-export types so other files can import from one place
export type { TriageInput, TriageResult, DraftReplyInput, ReplyTone };
