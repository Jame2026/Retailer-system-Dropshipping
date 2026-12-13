import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../database/client.js';
import { logger } from '../utils/logger.js';
import { AuthenticatedRequest } from '../middleware/authAdmin.js';
import { listUsersQuerySchema, registerStaffSchema } from '../validators/auth.validator.js';

export class AuthController {
  async listUsers(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { page, limit } = listUsersQuerySchema.parse(req.query);
      const skip = (page - 1) * limit;

      const [users, total] = await Promise.all([
        prisma.adminUser.findMany({
          select: {
            id: true,
            email: true,
            name: true,
            role: true,
            isActive: true,
            lastLoginAt: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        prisma.adminUser.count(),
      ]);

      return res.status(200).json({
        success: true,
        users,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (error) {
      return next(error);
    }
  }

  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password, name, role } = registerStaffSchema.parse(req.body);

      const existing = await prisma.adminUser.findUnique({ where: { email } });
      if (existing) {
        return res.status(409).json({
          success: false,
          error: 'An account with this email already exists in the database',
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const newUser = await prisma.adminUser.create({
        data: { email, passwordHash, name, role, isActive: true },
      });

      logger.info({ email: newUser.email, role: newUser.role }, 'Staff account created by superadmin');

      return res.status(201).json({
        success: true,
        user: {
          id: newUser.id,
          email: newUser.email,
          name: newUser.name,
          role: newUser.role,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const authController = new AuthController();
