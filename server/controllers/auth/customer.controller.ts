import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../database/client.js';
import { signAccessToken } from '../../services/auth/token.service.js';
import { toProfile } from '../../services/auth/admin.service.js';

const customerRegisterSchema = z.object({
  email: z.string().trim().pipe(z.email('Valid email is required')),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  name: z.string().trim().min(1, 'Name is required').max(120),
});

export class CustomerAuthController {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password, name } = customerRegisterSchema.parse(req.body);
      const normalizedEmail = email.toLowerCase();

      const existing = await prisma.adminUser.findUnique({ where: { email: normalizedEmail } });
      if (existing) {
        return res.status(409).json({
          success: false,
          error: 'An account with this email already exists. Please sign in.',
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await prisma.adminUser.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          name,
          role: 'customer',
          isActive: true,
          lastLoginAt: new Date(),
        },
      });

      const profile = toProfile(user);
      return res.status(201).json({
        success: true,
        data: {
          status: 'authenticated',
          token: signAccessToken(profile),
          user: profile,
        },
      });
    } catch (error) {
      return next(error);
    }
  }
}

export const customerAuthController = new CustomerAuthController();
