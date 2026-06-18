import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import emailRoutes from './routes/email.routes';
import { getActiveProvider } from './services/ai.provider';
import logger from './utils/logger';

export function createApp(): Express {
  const app = express();
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(',');
  app.use(cors({ origin: allowedOrigins, credentials: true }));
  app.use(express.json({ limit: '2mb' }));
  app.use((req: Request, _res: Response, next: NextFunction) => { logger.info(`${req.method} ${req.path}`); next(); });
  app.get('/api/health', (_req, res) => res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    dryRun: (process.env.DRY_RUN ?? 'true').toLowerCase() !== 'false',
    aiProvider: getActiveProvider(),
  }));
  app.use('/api/emails', emailRoutes);
  app.use((req: Request, res: Response) => res.status(404).json({ error: 'Not found' }));
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    logger.error(`Unhandled error: ${err.message}`);
    res.status(500).json({ error: 'Internal server error', message: err.message });
  });
  return app;
}
