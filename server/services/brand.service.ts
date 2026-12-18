import { prisma } from '../database/client.js';
import { AUDIT_ACTIONS, recordAudit } from './auditLog.service.js';
import { LOGO_SEASON_MODES } from '../validators/brand.validator.js';
import type { BrandSettings, LogoSeasonMode } from '../shared/contracts.js';

/**
 * Brand settings (DS-57), kept as one row in app_settings. settingsService ignores keys it does
 * not know, so this row never mixes with the security settings.
 */
const KEY = 'brand.logoSeason';
const DEFAULTS: BrandSettings = { logoSeason: 'auto' };

const isMode = (value: unknown): value is LogoSeasonMode =>
  typeof value === 'string' && (LOGO_SEASON_MODES as readonly string[]).includes(value);

export interface BrandActor {
  adminId: string;
  email: string;
}

export const brandService = {
  async get(): Promise<BrandSettings> {
    const row = await prisma.appSetting.findUnique({ where: { key: KEY } });
    if (!row) return DEFAULTS;
    try {
      const value: unknown = JSON.parse(row.value);
      return { logoSeason: isMode(value) ? value : DEFAULTS.logoSeason };
    } catch {
      return DEFAULTS;
    }
  },

  async update(input: BrandSettings, actor: BrandActor): Promise<BrandSettings> {
    const before = await this.get();
    const value = JSON.stringify(input.logoSeason);
    await prisma.appSetting.upsert({ where: { key: KEY }, create: { key: KEY, value }, update: { value } });
    await recordAudit({
      actorId: actor.adminId,
      actorEmail: actor.email,
      action: AUDIT_ACTIONS.brandLogoUpdated,
      targetType: 'app_setting',
      targetId: KEY,
      before,
      after: input,
    });
    return input;
  },
};
