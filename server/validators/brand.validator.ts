import { z } from 'zod';
import type { LogoSeasonMode } from '../shared/contracts.js';

/** Brand settings (DS-57). */
export const LOGO_SEASON_MODES = ['auto', 'classic', 'spring', 'summer', 'autumn', 'winter'] as const satisfies readonly LogoSeasonMode[];

export const updateBrandSchema = z.object({
  logoSeason: z.enum(LOGO_SEASON_MODES, 'Choose Automatic, Classic or one of the four seasons.'),
});
