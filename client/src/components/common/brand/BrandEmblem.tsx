import React from 'react';
import { SEASON_STYLES, type LogoSeason } from '../../../config/brandSeasons.js';

/**
 * The Hao Haang emblem (DS-57): the HH monogram in gold on a square tile, drawn in SVG from the
 * official artwork so each season can recolour it and it stays sharp at any size. Three serif stems
 * share the middle one under one bar. viewBox is 100 × 100.
 * Measured on the 1254 px artwork (cap height 357 px): stem 56, stem spacing 200, serif 145 wide,
 * serif and bar 13 thick. Scaled here to a cap height of 38 so it reads at header size.
 */

const SIZE = 100;
const CAP = 38;
const UNIT = CAP / 357;
const CX = 50;
const CAP_TOP = (SIZE - CAP) / 2;
const CAP_BOTTOM = CAP_TOP + CAP;
const STEM = 56 * UNIT;
const STEM_GAP = 200 * UNIT;
const SERIF_HALF = 72.5 * UNIT;
const SERIF = 13 * UNIT;
const BAR = 13 * UNIT;
const CY = (CAP_TOP + CAP_BOTTOM) / 2;

/** Three stems with flat hairline serifs, joined by one bar at mid-height: H and H sharing a stem. */
const Monogram: React.FC = () => {
  const centers = [CX - STEM_GAP, CX, CX + STEM_GAP];
  const height = CAP_BOTTOM - CAP_TOP;
  return (
    <>
      {centers.map((c) => (
        <React.Fragment key={c}>
          <rect x={c - STEM / 2} y={CAP_TOP} width={STEM} height={height} />
          <rect x={c - SERIF_HALF} y={CAP_TOP} width={SERIF_HALF * 2} height={SERIF} />
          <rect x={c - SERIF_HALF} y={CAP_BOTTOM - SERIF} width={SERIF_HALF * 2} height={SERIF} />
        </React.Fragment>
      ))}
      <rect x={centers[0]} y={CY - BAR / 2} width={centers[2] - centers[0]} height={BAR} />
    </>
  );
};

/** The small seasonal mark, drawn around (0, 0) inside a 22-unit badge. */
const SeasonMark: React.FC<{ season: LogoSeason; color: string; ground: string }> = ({ season, color, ground }) => {
  switch (season) {
    case 'winter':
      return (
        <g stroke={color} strokeWidth={1.3} strokeLinecap="round" fill="none">
          {[0, 60, 120].map((angle) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <line x1={0} y1={-6} x2={0} y2={6} />
              <polyline points="-1.8,-4.6 0,-3.2 1.8,-4.6" />
              <polyline points="-1.8,4.6 0,3.2 1.8,4.6" />
            </g>
          ))}
        </g>
      );
    case 'spring':
      return (
        <g>
          {[0, 72, 144, 216, 288].map((angle) => (
            <circle key={angle} cx={0} cy={-3.1} r={2.5} fill={color} transform={`rotate(${angle})`} />
          ))}
          <circle r={1.5} fill={ground} />
        </g>
      );
    case 'summer':
      return (
        <g stroke={color} strokeWidth={1.2} strokeLinecap="round">
          <circle r={2.9} fill={color} stroke="none" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <line key={angle} x1={0} y1={-4.6} x2={0} y2={-6.6} transform={`rotate(${angle})`} />
          ))}
        </g>
      );
    case 'autumn':
      return (
        <g transform="rotate(35)">
          <path d="M0 -6.6C4.4 -3.4 4.4 3 0 6.6C-4.4 3 -4.4 -3.4 0 -6.6Z" fill={color} />
          <line x1={0} y1={-4.8} x2={0} y2={7.4} stroke={ground} strokeWidth={0.7} strokeLinecap="round" />
        </g>
      );
    default:
      return null;
  }
};

export interface BrandEmblemProps {
  season: LogoSeason;
  className?: string;
  /** Set when the emblem stands alone, without the wordmark beside it. */
  title?: string;
}

export const BrandEmblem: React.FC<BrandEmblemProps> = ({ season, className = '', title }) => {
  const style = SEASON_STYLES[season];
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      data-season={season}
    >
      <rect width={SIZE} height={SIZE} rx={18} fill={style.fill} />
      <g fill={style.ink}>
        <Monogram />
      </g>
      {season !== 'classic' && (
        <g transform="translate(84 16)">
          <circle r={11} fill={style.fill} stroke={style.ink} strokeWidth={0.9} />
          <g transform="scale(1.1)">
            <SeasonMark season={season} color={style.accent} ground={style.fill} />
          </g>
        </g>
      )}
    </svg>
  );
};
