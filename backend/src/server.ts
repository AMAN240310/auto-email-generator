import dotenv from 'dotenv';
dotenv.config();
import { createApp } from './app';
import { connectDatabase } from './config/database';
import { startEmailSyncJob } from './jobs/emailSync.job';
import logger from './utils/logger';

async function main() {
  await connectDatabase();
  const app = createApp();
  const port = Number(process.env.PORT) || 5000;
  const dryRun = (process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false';
  if (dryRun) logger.warn('DRY_RUN enabled — replies will be logged only. Set DRY_RUN=false in .env to send for real.');
  app.listen(port, () => { logger.info(`Server running on port ${port}`); startEmailSyncJob(); });
}
main().catch((err) => { console.error(err); process.exit(1); });
