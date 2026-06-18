export type EmailCategory = 'urgent' | 'important' | 'newsletter' | 'social' | 'spam' | 'other';

export interface Email {
  _id: string;
  uid: number;
  account: string;
  messageId: string;
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  receivedAt: string;
  category?: EmailCategory;
  summary?: string;
  urgencyScore?: number;
  suggestedReply?: string;
  triagedAt?: string;
  isRead: boolean;
  isArchived: boolean;
  isStarred: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmailListResponse {
  emails: Email[];
  total: number;
  page: number;
  totalPages: number;
  categoryCounts: Record<string, number>;
}

export type ReplyTone = 'professional' | 'friendly' | 'brief' | 'decline';

export const CATEGORY_LABELS: Record<EmailCategory | 'all', string> = {
  all: 'All Mail',
  urgent: 'Urgent',
  important: 'Important',
  newsletter: 'Newsletters',
  social: 'Social',
  spam: 'Spam',
  other: 'Other',
};

export const CATEGORY_COLORS: Record<EmailCategory, string> = {
  urgent: '#FF5E5B',
  important: '#FFB454',
  newsletter: '#5FA8D3',
  social: '#9D8CFF',
  spam: '#6B7480',
  other: '#5C6770',
};
