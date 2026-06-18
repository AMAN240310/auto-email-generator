import cron, { ScheduledTask } from 'node-cron';
import { incrementalSync } from '../services/sync.service';
import logger from '../utils/logger';

let task: ScheduledTask | null = null;
let isSyncing = false;

export function startEmailSyncJob(): void {
  const intervalMinutes = Number(process.env.SYNC_INTERVAL_MINUTES) || 5;
  const expr = `*/${intervalMinutes} * * * *`;
  logger.info(`Email sync job started (every ${intervalMinutes} min)`);
  task = cron.schedule(expr, async () => {
    if (isSyncing) return;
    isSyncing = true;
    try { await incrementalSync(); }
    catch (err) { logger.error(`Scheduled sync failed: ${err}`); }
    finally { isSyncing = false; }
  });
}

export function stopEmailSyncJob(): void { task?.stop(); }
