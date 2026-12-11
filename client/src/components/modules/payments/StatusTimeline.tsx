import React from 'react';
import { formatDate } from '../../../utils/formatDate.js';
import type { TimelineEntry } from '../../../types/payments.types.js';

export interface StatusTimelineProps {
  entries: TimelineEntry[];
}

/**
 * What happened to this order, in order (DS-37).
 * Built from the order's own timestamps; per-transition history arrives with DS-18.
 */
export const StatusTimeline: React.FC<StatusTimelineProps> = ({ entries }) => {
  if (entries.length === 0) return <p className="text-xs text-slate-500">No events recorded yet.</p>;

  return (
    <ol className="space-y-3">
      {entries.map((entry, index) => (
        <li key={`${entry.label}-${entry.at}`} className="flex gap-3">
          <div className="flex flex-col items-center">
            <span className={`w-2 h-2 rounded-full mt-1.5 ${index === entries.length - 1 ? 'bg-primary' : 'bg-slate-300'}`} />
            {index < entries.length - 1 && <span className="flex-1 w-px bg-slate-200 my-1" />}
          </div>
          <div className="pb-1">
            <p className="text-xs font-semibold text-slate-800">{entry.label}</p>
            <p className="text-[11px] text-slate-500">{formatDate(entry.at)}</p>
            {entry.detail && <p className="text-[11px] text-slate-600 mt-0.5 font-mono">{entry.detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
};
