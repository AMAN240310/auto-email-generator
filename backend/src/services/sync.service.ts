import { Email } from '../models/email.model';
import { fetchEmailsSinceUid, fetchRecentEmails, getCurrentMaxUid, FetchedEmail } from './imap.service';
import { triageBatch, TriageInput } from './ai.provider';
import logger from '../utils/logger';

const ACCOUNT = () => process.env.EMAIL_USER || 'default';

export async function initialSync(limit = 25): Promise<{ fetched: number; stored: number; triaged: number }> {
  const emails = await fetchRecentEmails(limit);
  const stored = await storeNewEmails(emails);
  const triaged = await triageUntriagedEmails();
  return { fetched: emails.length, stored, triaged };
}

export async function incrementalSync(): Promise<{ fetched: number; stored: number; triaged: number }> {
  const lastStored = await Email.findOne({ account: ACCOUNT() }).sort({ uid: -1 }).select('uid').lean();
  let sinceUid = lastStored?.uid || 0;
  if (sinceUid === 0) { const maxUid = await getCurrentMaxUid(); sinceUid = Math.max(0, maxUid - 25); }
  const emails = await fetchEmailsSinceUid(sinceUid);
  const stored = await storeNewEmails(emails);
  const triaged = await triageUntriagedEmails();
  if (stored > 0) logger.info(`Sync: fetched ${emails.length}, stored ${stored}, triaged ${triaged}`);
  return { fetched: emails.length, stored, triaged };
}

async function storeNewEmails(emails: FetchedEmail[]): Promise<number> {
  let stored = 0;
  for (const e of emails) {
    try {
      if (await Email.findOne({ messageId: e.messageId }).select('_id').lean()) continue;
      await Email.create({ uid: e.uid, account: ACCOUNT(), messageId: e.messageId, from: e.from, fromName: e.fromName, to: e.to, subject: e.subject, bodyText: e.bodyText, bodyHtml: e.bodyHtml, receivedAt: e.receivedAt });
      stored++;
    } catch (err: any) { if (err?.code !== 11000) logger.warn(`Failed to store email uid=${e.uid}: ${err}`); }
  }
  return stored;
}

export async function triageUntriagedEmails(): Promise<number> {
  const batchSize = Number(process.env.TRIAGE_BATCH_SIZE) || 10;
  const untriaged = await Email.find({ triagedAt: { $exists: false } }).sort({ receivedAt: -1 }).limit(batchSize * 3).lean();
  if (untriaged.length === 0) return 0;
  let totalTriaged = 0;
  for (let i = 0; i < untriaged.length; i += batchSize) {
    const batch = untriaged.slice(i, i + batchSize);
    const input: TriageInput[] = batch.map((e) => ({ id: e._id.toString(), from: e.from, fromName: e.fromName, subject: e.subject, bodyText: e.bodyText }));
    try {
      const results = await triageBatch(input);
      for (const r of results) {
        await Email.updateOne({ _id: r.id }, { $set: { category: r.category, summary: r.summary, urgencyScore: r.urgencyScore, triagedAt: new Date() } });
        totalTriaged++;
      }
    } catch (err) { logger.error(`Triage batch failed: ${err}`); }
  }
  return totalTriaged;
}
