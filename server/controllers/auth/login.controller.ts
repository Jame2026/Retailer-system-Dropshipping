import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { prisma } from '../../database/client.js';
import { env } from '../../config/env.js';
import { generateTotpSecret, otpauthUri } from '../../utils/totp.js';
import { logger } from '../../utils/logger.js';
import { settingsService } from '../../services/settings.service.js';
import { verifyGoogleIdToken } from '../../services/auth/google.service.js';
import { loginSchema, verifyOtpSchema, googleLoginSchema } from '../../validators/auth.validator.js';
import {
  toProfile,
  findAdminUser,
  getActiveUser,
  verifyOtpCode,
  markLoggedIn,
} from '../../services/auth/admin.service.js';
import {
  signAccessToken,
  signPurposeToken,
  verifyPurposeToken,
} from '../../services/auth/token.service.js';
import {
  checkOtpSessionAccess,
  consumeOtpSession,
  recordOtpFailure,
} from '../../services/auth/otpAttemptGuard.js';

const GENERIC_LOGIN_ERROR = 'Invalid email or password';

type SignInUser = NonNullable<Awaited<ReturnType<typeof findAdminUser>>>;

async function completeSignIn(user: SignInUser) {
  const settings = await settingsService.getAll();
  const profile = toProfile(user);

  if (!settings['auth.requireOtp'] || user.role === 'customer') {
    await markLoggedIn(user.id);
    return { status: 'authenticated' as const, token: signAccessToken(profile), user: profile };
  }

  if (user.totpEnabled && user.totpSecret) {
    return {
      status: 'otp_required' as const,
      otpSession: await signPurposeToken(user, 'otp'),
      user: profile,
    };
  }

  let secret = user.totpSecret;
  if (!secret) {
    secret = generateTotpSecret();
    await prisma.adminUser.update({ where: { id: user.id }, data: { totpSecret: secret } });
  }

  return {
    status: '2fa_setup_required' as const,
    setupToken: await signPurposeToken(user, '2fa-setup'),
    secret,
    otpauthUri: otpauthUri({
      secret,
      account: user.email,
      issuer: env.OTP_ISSUER,
      step: settings['auth.otpStepSeconds'],
      digits: settings['auth.otpLength'],
    }),
    user: profile,
  };
}

export class LoginController {

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, password, portal } = loginSchema.parse(req.body);

      const user = await findAdminUser(email);
      if (!user?.isActive) {
        logger.warn({ email }, 'Login attempt for unknown or inactive account');
        return res.status(401).json({ success: false, error: GENERIC_LOGIN_ERROR });
      }

      const passwordOk = await bcrypt.compare(password, user.passwordHash);
      if (!passwordOk) {
        logger.warn({ email }, 'Login attempt with wrong password');
        return res.status(401).json({ success: false, error: GENERIC_LOGIN_ERROR });
      }

      if (portal === 'admin' && user.role === 'customer') {
        return res.status(403).json({
          success: false,
          error: 'Customer accounts cannot access the Admin Portal. Please use the store sign-in.',
        });
      }

      return res.status(200).json({ success: true, data: await completeSignIn(user) });
    } catch (error) {
      return next(error);
    }
  }

  async verifyOtp(req: Request, res: Response, next: NextFunction) {
    try {
      const { otpSession, otp } = verifyOtpSchema.parse(req.body);
      const payload = verifyPurposeToken(otpSession, 'otp');
      if (!payload) {
        return res
          .status(401)
          .json({ success: false, error: 'Invalid or expired OTP session. Please log in again.' });
      }

      const preBlock = checkOtpSessionAccess('otp', otpSession, payload.adminId);
      if (preBlock) {
        return res.status(preBlock.status).json({ success: false, error: preBlock.error });
      }

      const user = await getActiveUser(payload.adminId);
      if (!user || (payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
        return res.status(401).json({ success: false, error: 'Account or sign-in session is no longer valid' });
      }

      if (!(await verifyOtpCode(user, otp))) {
        logger.warn({ email: user.email }, 'Failed OTP verification');
        const failure = await recordOtpFailure('otp', otpSession, user.id, payload.exp);
        return res.status(failure.status).json({ success: false, error: failure.error });
      }

      consumeOtpSession('otp', otpSession, user.id, payload.exp);
      await markLoggedIn(user.id);

      const profile = toProfile(user);
      return res.status(200).json({
        success: true,
        data: { token: signAccessToken(profile), user: profile },
      });
    } catch (error) {
      return next(error);
    }
  }

  async googleLogin(req: Request, res: Response, next: NextFunction) {
    try {
      const { credential } = googleLoginSchema.parse(req.body);

      if (!env.GOOGLE_CLIENT_ID) {
        return res
          .status(503)
          .json({ success: false, error: 'Google sign-in is not configured on this server' });
      }

      const googleProfile = await verifyGoogleIdToken(credential);
      if (!googleProfile) {
        logger.warn('Google sign-in token rejected');
        return res
          .status(401)
          .json({ success: false, error: 'Google sign-in could not be verified' });
      }

      let user = await findAdminUser(googleProfile.email);
      if (user?.isActive === false) {
        return res.status(401).json({ success: false, error: GENERIC_LOGIN_ERROR });
      }

      if (!user) {
        user = await prisma.adminUser.create({
          data: {
            email: googleProfile.email,
            name: googleProfile.name,
            passwordHash: await bcrypt.hash(randomBytes(32).toString('hex'), 10),
            role: 'customer',
            avatarUrl: googleProfile.picture ?? null,
          },
        });
        logger.info({ email: googleProfile.email }, 'Provisioned account via Google sign-in');
      } else if (!user.avatarUrl && googleProfile.picture) {
        user = await prisma.adminUser.update({
          where: { id: user.id },
          data: { avatarUrl: googleProfile.picture },
        });
      }

      logger.info({ email: user.email, role: user.role }, 'Google identity verified');
      return res.status(200).json({ success: true, data: await completeSignIn(user) });
    } catch (error) {
      return next(error);
    }
  }
}

export const loginController = new LoginController();
