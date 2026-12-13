import { Router } from 'express';
import {
  loginController,
  twoFactorController,
  accountController,
  settingsController,
  customerAuthController,
} from '../../controllers/auth/index.js';
import { authController } from '../../controllers/auth.controller.js';
import { authAdmin, requireStaff, requireSuperadmin } from '../../middleware/authAdmin.js';
import { loginLimiter, otpLimiter, passwordLimiter, registerLimiter } from '../../middleware/rateLimit.js';
import { validateBody, validateQuery } from '../../middleware/validate.js';
import {
  changePasswordSchema,
  customerRegisterSchema,
  disable2faSchema,
  enable2faSchema,
  googleLoginSchema,
  listUsersQuerySchema,
  loginSchema,
  registerStaffSchema,
  reset2faSchema,
  setup2faSchema,
  updateAvatarSchema,
  updateProfileSchema,
  updateSettingsSchema,
  verifyOtpSchema,
} from '../../validators/auth.validator.js';

const router = Router();

router.get('/settings', authAdmin, requireStaff, settingsController.getSettings.bind(settingsController));
router.put(
  '/settings',
  authAdmin,
  requireSuperadmin,
  validateBody(updateSettingsSchema),
  settingsController.updateSettings.bind(settingsController)
);

router.post('/login', loginLimiter, validateBody(loginSchema), loginController.login.bind(loginController));
router.post('/google', loginLimiter, validateBody(googleLoginSchema), loginController.googleLogin.bind(loginController));
router.post('/verify-otp', otpLimiter, validateBody(verifyOtpSchema), loginController.verifyOtp.bind(loginController));

router.post('/2fa/setup', otpLimiter, validateBody(setup2faSchema), twoFactorController.setup2fa.bind(twoFactorController));
router.post('/2fa/enable', otpLimiter, validateBody(enable2faSchema), twoFactorController.enable2fa.bind(twoFactorController));
router.post('/2fa/initiate', authAdmin, twoFactorController.initiateSetup.bind(twoFactorController));
router.post('/2fa/disable', authAdmin, otpLimiter, validateBody(disable2faSchema), twoFactorController.disable2fa.bind(twoFactorController));
router.post('/2fa/reset', authAdmin, passwordLimiter, validateBody(reset2faSchema), twoFactorController.reset2fa.bind(twoFactorController));

router.get('/me', authAdmin, accountController.me.bind(accountController));
router.post('/logout', authAdmin, accountController.logout.bind(accountController));
router.put('/profile', authAdmin, validateBody(updateProfileSchema), accountController.updateProfile.bind(accountController));
router.put('/avatar', authAdmin, validateBody(updateAvatarSchema), accountController.updateAvatar.bind(accountController));
router.delete('/avatar', authAdmin, accountController.deleteAvatar.bind(accountController));
router.post(
  '/change-password',
  authAdmin,
  passwordLimiter,
  validateBody(changePasswordSchema),
  accountController.changePassword.bind(accountController)
);

router.post(
  '/register',
  authAdmin,
  requireSuperadmin,
  validateBody(registerStaffSchema),
  authController.register.bind(authController)
);
router.post(
  '/customer-register',
  registerLimiter,
  validateBody(customerRegisterSchema),
  customerAuthController.register.bind(customerAuthController)
);
router.get(
  '/users',
  authAdmin,
  requireStaff,
  validateQuery(listUsersQuerySchema),
  authController.listUsers.bind(authController)
);

export default router;
