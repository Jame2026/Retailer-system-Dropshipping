import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { captureRawBody } from './middleware/verifyCjWebhook.js';
import { env } from './config/env.js';

const DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
];

const ALLOWED_ORIGINS: string[] =
  env.NODE_ENV === 'production'
    ? (env.CORS_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean)
    : DEV_ORIGINS;

export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
        cb(new Error(`CORS: origin '${origin}' not allowed`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(
    express.json({
      limit: '1mb',
      // Supplier webhooks are verified against the exact bytes that were signed.
      verify: captureRawBody,
    })
  );

  app.use(express.urlencoded({ extended: true }));

  app.use('/', routes);

  app.use((req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: `Route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  app.use(errorHandler);

  return app;
}

export const app = createApp();
