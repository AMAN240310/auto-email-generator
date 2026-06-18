import { Request, Response } from 'express';
import { Email } from '../models/email.model';
import { initialSync, incrementalSync, triageUntriagedEmails } from '../services/sync.service';
import { draftReply, ReplyTone, getProviderStatus } from '../services/ai.provider';
import { sendReply } from '../services/smtp.service';
import logger from '../utils/logger';

export async function listEmails(req: Request, res: Response) {
  const { category, archived, page = '1', limit = '50' } = req.query;
  const filter: Record<string, unknown> = {};
  if (category && category !== 'all') filter.category = category;
  filter.isArchived = archived === 'true';
  const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
  const [emails, total, categoryCounts] = await Promise.all([
    Email.find(filter).sort({ urgencyScore: -1, receivedAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
    Email.countDocuments(filter),
    Email.aggregate([{ $match: { isArchived: false } }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const counts: Record<string, number> = {};
  for (const c of categoryCounts) counts[c._id || 'untriaged'] = c.count;
  res.json({ emails, total, page: pageNum, totalPages: Math.ceil(total / limitNum), categoryCounts: counts });
}

export async function getEmail(req: Request, res: Response) {
  const email = await Email.findById(req.params.id).lean();
  if (!email) return res.status(404).json({ error: 'Email not found' });
  res.json(email);
}

export async function updateEmail(req: Request, res: Response) {
  const allowed = ['isRead', 'isArchived', 'isStarred'];
  const updates: Record<string, unknown> = {};
  for (const key of allowed) { if (key in req.body) updates[key] = req.body[key]; }
  const email = await Email.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true }).lean();
  if (!email) return res.status(404).json({ error: 'Email not found' });
  res.json(email);
}

export async function triggerSync(req: Request, res: Response) {
  try {
    const isFirstSync = (await Email.countDocuments()) === 0;
    const result = isFirstSync ? await initialSync(25) : await incrementalSync();
    res.json({ success: true, ...result });
  } catch (err: any) {
    logger.error(`Manual sync failed: ${err}`);
    res.status(502).json({ error: 'Sync failed', message: err.message });
  }
}

export async function triagePending(req: Request, res: Response) {
  try { const triaged = await triageUntriagedEmails(); res.json({ success: true, triaged }); }
  catch (err: any) { logger.error(`Triage failed: ${err}`); res.status(502).json({ error: 'Triage failed', message: err.message }); }
}

export async function generateDraft(req: Request, res: Response) {
  const email = await Email.findById(req.params.id).lean();
  if (!email) return res.status(404).json({ error: 'Email not found' });
  const tone = (req.body.tone || 'professional') as ReplyTone;
  try {
    const draft = await draftReply({ from: email.from, fromName: email.fromName, subject: email.subject, bodyText: email.bodyText }, tone);
    await Email.findByIdAndUpdate(req.params.id, { $set: { suggestedReply: draft } });
    res.json({ draft });
  } catch (err: any) {
    logger.error(`Draft generation failed: ${err}`);
    res.status(502).json({ error: 'Draft failed', message: err.message });
  }
}

export async function sendEmailReply(req: Request, res: Response) {
  const email = await Email.findById(req.params.id).lean();
  if (!email) return res.status(404).json({ error: 'Email not found' });
  const body = (req.body.body || email.suggestedReply || '').trim();
  if (!body) return res.status(400).json({ error: 'Reply body is empty' });
  try {
    const result = await sendReply({ to: email.from, subject: email.subject, body, inReplyToMessageId: email.messageId });
    res.json({ success: true, ...result });
  } catch (err: any) {
    logger.error(`Send reply failed: ${err}`);
    res.status(502).json({ error: 'Send failed', message: err.message });
  }
}

export async function getAiProviderStatus(req: Request, res: Response) {
  try {
    const status = await getProviderStatus();
    res.json(status);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to get provider status', message: err.message });
  }
}
