import { ImapFlow, FetchMessageObject } from 'imapflow';
import { simpleParser, ParsedMail } from 'mailparser';
import logger from '../utils/logger';

export interface FetchedEmail {
  uid: number;
  messageId: string;
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  receivedAt: Date;
}

function getAccountConfig() {
  const { IMAP_HOST, IMAP_PORT, EMAIL_USER, EMAIL_PASS } = process.env;
  if (!IMAP_HOST || !EMAIL_USER || !EMAIL_PASS)
    throw new Error('IMAP_HOST, EMAIL_USER, and EMAIL_PASS must be set in .env');
  return { host: IMAP_HOST, port: Number(IMAP_PORT) || 993, user: EMAIL_USER, pass: EMAIL_PASS };
}

function makeClient(account: { host: string; port: number; user: string; pass: string }) {
  return new ImapFlow({
    host: account.host, port: account.port, secure: true,
    auth: { user: account.user, pass: account.pass }, logger: false,
  });
}

export async function fetchRecentEmails(limit = 25): Promise<FetchedEmail[]> {
  const client = makeClient(getAccountConfig());
  const emails: FetchedEmail[] = [];
  await client.connect();
  try {
    const lock = await client.getMailboxLock('INBOX');
    try {
      const mailbox = client.mailbox;
      if (!mailbox || typeof mailbox === 'boolean' || mailbox.exists === 0) return emails;
      const start = Math.max(1, mailbox.exists - limit + 1);
      for await (const msg of client.fetch(`${start}:${mailbox.exists}`, { envelope: true, source: true, uid: true })) {
        const parsed = await parseMessage(msg);
        if (parsed) emails.push(parsed);
      }
    } finally { lock.release(); }
  } finally { await client.logout(); }
  return emails.sort((a, b) => b.receivedAt.getTime() - a.receivedAt.getTime());
}

export async function fetchEmailsSinceUid(sinceUid: number): Promise<FetchedEmail[]> {
  const client = makeClient(getAccountConfig());
  const emails: FetchedEmail[] = [];
  await client.connect();
  try {
    const lock = await client.getMailboxLock('INBOX');
    try {
      const range = sinceUid > 0 ? `${sinceUid + 1}:*` : '1:*';
      for await (const msg of client.fetch(range, { envelope: true, source: true, uid: true })) {
        if (sinceUid > 0 && msg.uid <= sinceUid) continue;
        const parsed = await parseMessage(msg);
        if (parsed) emails.push(parsed);
      }
    } finally { lock.release(); }
  } finally { await client.logout(); }
  return emails.sort((a, b) => a.uid - b.uid);
}

export async function getCurrentMaxUid(): Promise<number> {
  const client = makeClient(getAccountConfig());
  await client.connect();
  try {
    const lock = await client.getMailboxLock('INBOX');
    try {
      const mailbox = client.mailbox;
      if (!mailbox || typeof mailbox === 'boolean' || mailbox.exists === 0) return 0;
      let maxUid = 0;
      for await (const msg of client.fetch(`${mailbox.exists}`, { uid: true })) {
        maxUid = Math.max(maxUid, msg.uid);
      }
      return maxUid;
    } finally { lock.release(); }
  } finally { await client.logout(); }
}

async function parseMessage(msg: FetchMessageObject): Promise<FetchedEmail | null> {
  if (!msg.source) return null;
  let parsed: ParsedMail;
  try { parsed = await simpleParser(msg.source); }
  catch (err) { logger.warn(`Failed to parse message uid=${msg.uid}: ${err}`); return null; }
  const fromAddr = parsed.from?.value?.[0];
  return {
    uid: msg.uid,
    messageId: parsed.messageId || `no-id-${msg.uid}-${Date.now()}`,
    from: fromAddr?.address || 'unknown@unknown',
    fromName: fromAddr?.name,
    to: Array.isArray(parsed.to) ? parsed.to.map((t) => t.text).join(', ') : parsed.to?.text || '',
    subject: parsed.subject || '(no subject)',
    bodyText: (parsed.text || '').slice(0, 10000),
    bodyHtml: parsed.html ? String(parsed.html).slice(0, 20000) : undefined,
    receivedAt: parsed.date || new Date(),
  };
}
