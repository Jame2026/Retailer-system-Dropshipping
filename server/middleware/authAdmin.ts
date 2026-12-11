import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { getActiveUser } from '../services/auth/admin.service.js';

export interface AdminAuthPayload {
  adminId: string;
  email: string;
  role: string;
  tokenVersion?: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AdminAuthPayload;
}

const STAFF_ROLES = new Set(['superadmin', 'operator', 'support']);

// Read account state on every request so revocation and role changes apply across instances.
type ActiveUser = { email: string; role: string; tokenVersion: number } | null;
async function lookupActiveUser(id: string): Promise<ActiveUser> {
  const row = await getActiveUser(id);
  return row ? { email: row.email, role: row.role, tokenVersion: row.tokenVersion ?? 0 } : null;
}

export function isStaffRole(role?: string): boolean {
  return Boolean(role && STAFF_ROLES.has(role));
}

function decodeAccessToken(token: string): AdminAuthPayload | null {
  const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as AdminAuthPayload & { purpose?: string };
  if (decoded.purpose && decoded.purpose !== 'access') {
    return null;
  }
  return decoded;
}

export async function authAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Bearer token missing.',
    });
  }

  try {
    const decoded = decodeAccessToken(authHeader.split(' ')[1]);
    if (!decoded) {
      return res.status(401).json({
        success: false,
        error: 'Token is not an access token. Please log in again.',
      });
    }
    const current = await lookupActiveUser(decoded.adminId);
    if (!current || (decoded.tokenVersion ?? 0) !== current.tokenVersion) {
      return res.status(401).json({ success: false, error: 'This session is no longer valid. Please log in again.' });
    }
    req.user = { adminId: decoded.adminId, email: current.email, role: current.role, tokenVersion: current.tokenVersion };
    return next();
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) return next(error);
    logger.warn({ error }, 'Auth token verification failed');
    return res.status(401).json({
      success: false,
      error: 'Invalid or expired authentication token',
    });
  }
}

export async function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    try {
      const decoded = decodeAccessToken(authHeader.split(' ')[1]);
      const current = decoded ? await lookupActiveUser(decoded.adminId) : null;
      if (decoded && current) {
        if ((decoded.tokenVersion ?? 0) === current.tokenVersion) req.user = { adminId: decoded.adminId, email: current.email, role: current.role, tokenVersion: current.tokenVersion };
      }
    } catch {
      // Proceed as anonymous guest when optional token is invalid
    }
  }
  return next();
}

export function requireStaff(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.user || !isStaffRole(req.user.role)) {
    return res.status(403).json({
      success: false,
      error: 'Admin or staff role required for this action.',
    });
  }
  return next();
}

/**
 * Only an active superadmin may continue. Reads the role from the database,
 * not the token, so a demoted or deactivated account loses access at once.
 * Must run after authAdmin.
 */
export async function requireSuperadmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const current = req.user ? await getActiveUser(req.user.adminId) : null;
    if (!current || current.role !== 'superadmin') {
      return res.status(403).json({ success: false, error: 'Superadmin role required for this action.' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
