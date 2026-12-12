import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../utils/logger.js';

export interface AppError extends Error {
  statusCode?: number;
  details?: unknown;
}

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,

  next: NextFunction
) {
  if (err instanceof ZodError) {
    logger.warn({ statusCode: 400, path: req.path, method: req.method }, 'Request validation failed');
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      // zod 4 renamed ZodError.errors to .issues.
      details: err.issues.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  const statusCode = err.statusCode || 500;
  if (statusCode >= 500) {
    logger.error(
      {
        err: {
          message: err.message,
          stack: err.stack,
          details: err.details,
        },
        path: req.path,
        method: req.method,
      },
      'Unhandled request error occurred'
    );
  } else {
    logger.warn({ statusCode, path: req.path, method: req.method, message: err.message }, 'Request rejected');
  }

  const message =
    statusCode === 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  return res.status(statusCode).json({
    success: false,
    error: message,
    ...(err.details ? { details: err.details } : {}),
  });
}
