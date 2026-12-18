import type { LogoSeasonMode } from '../../../server/shared/contracts.js';

/** Hao Haang logo styles (DS-57). 'auto' follows the European (meteorological) seasons. */

export type LogoSeason = Exclude<LogoSeasonMode, 'auto'>;

export interface SeasonStyle {
  label: string;
  /** Oval fill, and the wordmark colour on light backgrounds. */
  fill: string;
  /** Rings and monogram (gold, silver in winter); the wordmark colour on dark backgrounds. */
  ink: string;
  /** The small seasonal mark. */
  accent: string;
  /** Shown in admin next to the choice. */
  note: string;
}

export const BRAND_NAME = 'Hao Haang';

export const SEASON_STYLES: Record<LogoSeason, SeasonStyle> = {
  // Classic is the official artwork: black oval, gold rings and monogram.
  classic: { label: 'Classic', fill: '#0B0B0B', ink: '#D1AD5B', accent: '#D1AD5B', note: 'Black and gold, as the artwork' },
  spring: { label: 'Spring', fill: '#2F5D46', ink: '#D1AD5B', accent: '#F4AFC0', note: 'Green and gold with a blossom' },
  summer: { label: 'Summer', fill: '#1F4E5F', ink: '#D1AD5B', accent: '#F59E3A', note: 'Sea teal and gold with a sun' },
  autumn: { label: 'Autumn', fill: '#6B2E1F', ink: '#D1AD5B', accent: '#E8954A', note: 'Russet and gold with a leaf' },
  winter: { label: 'Winter', fill: '#1E3350', ink: '#DCE4EE', accent: '#A9C8E8', note: 'Midnight blue and silver with a snowflake' },
};

export const LOGO_SEASON_CHOICES: Array<{ value: LogoSeasonMode; label: string }> = [
  { value: 'auto', label: 'Automatic' },
  { value: 'classic', label: 'Classic' },
  { value: 'spring', label: 'Spring' },
  { value: 'summer', label: 'Summer' },
  { value: 'autumn', label: 'Autumn' },
  { value: 'winter', label: 'Winter' },
];

/** Season by month in Europe: Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov autumn. */
export function seasonForDate(date: Date): Exclude<LogoSeason, 'classic'> {
  const month = date.getMonth();
  if (month === 11 || month <= 1) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'autumn';
}

export function resolveSeason(mode: LogoSeasonMode | undefined, date: Date = new Date()): LogoSeason {
  if (!mode || mode === 'auto') return seasonForDate(date);
  return mode in SEASON_STYLES ? mode : 'classic';
}
