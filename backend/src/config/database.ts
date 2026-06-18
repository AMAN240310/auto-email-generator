import mongoose from 'mongoose';
import logger from '../utils/logger';
export async function connectDatabase(): Promise<void> {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/ai_email_triage';
  mongoose.connection.on('connected', () => logger.info('MongoDB connected'));
  mongoose.connection.on('error', (err) => logger.error(`MongoDB error: ${err}`));
  await mongoose.connect(uri);
}
