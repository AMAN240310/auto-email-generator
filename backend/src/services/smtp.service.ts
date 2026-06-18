import nodemailer, { Transporter } from 'nodemailer';
import logger from '../utils/logger';

let _transporter: Transporter | null = null;
function getTransporter(): Transporter {
  if (_transporter) return _transporter;
  const { SMTP_HOST, SMTP_PORT, EMAIL_USER, EMAIL_PASS } = process.env;
  if (!SMTP_HOST || !EMAIL_USER || !EMAIL_PASS) throw new Error('SMTP_HOST, EMAIL_USER, EMAIL_PASS must be set');
  _transporter = nodemailer.createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT) || 587, secure: Number(SMTP_PORT) === 465,
    auth: { user: EMAIL_USER, pass: EMAIL_PASS },
  });
  return _transporter;
}

export interface SendReplyOptions { to: string; subject: string; body: string; inReplyToMessageId?: string; }
export interface SendReplyResult { dryRun: boolean; messageId?: string; }

export async function sendReply(options: SendReplyOptions): Promise<SendReplyResult> {
  const dryRun = (process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
  if (dryRun) {
    logger.info('[DRY RUN] Would send email', { to: options.to, subject: options.subject, bodyPreview: options.body.slice(0, 200) });
    return { dryRun: true };
  }
  const t = getTransporter();
  const subject = options.subject.toLowerCase().startsWith('re:') ? options.subject : `Re: ${options.subject}`;
  const headers: Record<string, string> = {};
  if (options.inReplyToMessageId) { headers['In-Reply-To'] = options.inReplyToMessageId; headers['References'] = options.inReplyToMessageId; }
  const info = await t.sendMail({ from: process.env.EMAIL_USER, to: options.to, subject, text: options.body, headers });
  logger.info(`Email sent to ${options.to}`, { messageId: info.messageId });
  return { dryRun: false, messageId: info.messageId };
}
