import type { Request, Response } from 'express';
import { isDatabaseReady, supportsTransactions } from '../config/db.js';

export function health(_req: Request, res: Response): void {
  const dbReady = isDatabaseReady();
  res.status(200).json({
    success: true,
    data: {
      service: 'reclaim-api',
      status: 'ok',
      database: dbReady ? 'connected' : 'disconnected',
      transactionsSupported: supportsTransactions(),
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString()
    }
  });
}

export function readiness(_req: Request, res: Response): void {
  const dbReady = isDatabaseReady();
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    data: {
      service: 'reclaim-api',
      status: dbReady ? 'ready' : 'not_ready',
      database: dbReady ? 'connected' : 'disconnected',
      transactionsSupported: supportsTransactions(),
      timestamp: new Date().toISOString()
    }
  });
}
