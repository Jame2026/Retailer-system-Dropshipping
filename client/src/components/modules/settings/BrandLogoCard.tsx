import React, { useEffect, useState } from 'react';
import { Palette } from 'lucide-react';
import { Card } from '../../common/Card.js';
import { Button } from '../../common/Button.js';
import { Logo } from '../../common/Logo.js';
import { BrandEmblem } from '../../common/brand/BrandEmblem.js';
import { useNotification } from '../../../context/NotificationContext.js';
import { useBrand, useSaveBrand } from '../../../hooks/useBrand.js';
import { LOGO_SEASON_CHOICES, SEASON_STYLES, resolveSeason, seasonForDate } from '../../../config/brandSeasons.js';
import type { LogoSeasonMode } from '../../../../../server/shared/contracts.js';

const SEASON_MONTHS: Record<string, string> = {
  winter: 'December to February',
  spring: 'March to May',
  summer: 'June to August',
  autumn: 'September to November',
};

/** Settings → Logo & season (DS-57). Staff pick how the Hao Haang logo looks on the store and in admin. */
export const BrandLogoCard: React.FC = () => {
  const { showToast } = useNotification();
  const { data, isLoading, isError } = useBrand();
  const save = useSaveBrand();
  const saved = data?.logoSeason ?? 'auto';
  const [choice, setChoice] = useState<LogoSeasonMode>(saved);
  useEffect(() => setChoice(saved), [saved]);

  const preview = resolveSeason(choice);
  const nowSeason = seasonForDate(new Date());
  const dirty = choice !== saved;

  const onSave = async () => {
    try {
      await save.mutateAsync({ logoSeason: choice });
      showToast('success', 'Logo style saved', 'Shoppers see it within about a minute.');
    } catch (error) {
      showToast('error', 'Could not save the logo style', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  return (
    <Card className="space-y-5">
      <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
        <Palette className="h-5 w-5 text-primary-dark" aria-hidden="true" />
        <h3 className="text-sm font-bold text-slate-900">Logo &amp; season</h3>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-[#F6F1E7] px-4 py-6">
          <Logo size="md" season={preview} />
        </div>
        <div className="flex items-center justify-center rounded-xl bg-[#1C1714] px-4 py-6">
          <Logo size="md" season={preview} inverted />
        </div>
      </div>

      <fieldset disabled={isLoading || save.isPending}>
        <legend className="mb-2 text-xs font-semibold text-slate-600">Style</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {LOGO_SEASON_CHOICES.map(({ value, label }) => {
            const shown = resolveSeason(value);
            const selected = choice === value;
            const note = value === 'auto'
              ? `Changes with the seasons. Now: ${SEASON_STYLES[nowSeason].label}`
              : SEASON_STYLES[shown].note;
            return (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-colors ${
                  selected ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input type="radio" name="logo-season" value={value} checked={selected} onChange={() => setChoice(value)} className="sr-only" />
                <BrandEmblem season={shown} className="h-10 w-auto shrink-0" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{label}</span>
                  <span className="block text-[11px] leading-snug text-slate-500">{note}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <p className="text-xs text-slate-500">
        {choice === 'auto'
          ? `Automatic follows the European seasons: ${SEASON_STYLES[nowSeason].label.toLowerCase()} runs ${SEASON_MONTHS[nowSeason]}.`
          : 'This style stays until you change it.'}{' '}
        Applies to the store, the browser tab icon and this admin portal.
        {isError && ' The saved style could not be loaded, so Automatic is shown.'}
      </p>

      <div className="flex justify-end gap-2">
        {dirty && <Button variant="ghost" onClick={() => setChoice(saved)}>Reset</Button>}
        <Button onClick={onSave} disabled={!dirty || save.isPending}>{save.isPending ? 'Saving…' : 'Save logo style'}</Button>
      </div>
    </Card>
  );
};
