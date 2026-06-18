import { Schema, model, Document, Types } from 'mongoose';
export type EmailCategory = 'urgent' | 'important' | 'newsletter' | 'social' | 'spam' | 'other';

export interface IEmail extends Document {
  _id: Types.ObjectId;
  uid: number;
  account: string;
  messageId: string;
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  receivedAt: Date;
  category?: EmailCategory;
  summary?: string;
  urgencyScore?: number;
  suggestedReply?: string;
  triagedAt?: Date;
  isRead: boolean;
  isArchived: boolean;
  isStarred: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const emailSchema = new Schema<IEmail>(
  {
    uid: { type: Number, required: true },
    account: { type: String, required: true, index: true },
    messageId: { type: String, required: true, unique: true },
    from: { type: String, required: true },
    fromName: { type: String },
    to: { type: String, required: true },
    subject: { type: String, default: '(no subject)' },
    bodyText: { type: String, default: '' },
    bodyHtml: { type: String },
    receivedAt: { type: Date, required: true, index: true },
    category: { type: String, enum: ['urgent','important','newsletter','social','spam','other'] },
    summary: { type: String },
    urgencyScore: { type: Number, min: 0, max: 100 },
    suggestedReply: { type: String },
    triagedAt: { type: Date },
    isRead: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    isStarred: { type: Boolean, default: false },
  },
  { timestamps: true }
);
emailSchema.index({ account: 1, receivedAt: -1 });
emailSchema.index({ category: 1, isArchived: 1 });
export const Email = model<IEmail>('Email', emailSchema);
