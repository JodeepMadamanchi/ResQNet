import React from 'react';
import {
  CheckSquare,
  PhoneCall,
  ShieldAlert,
  Square,
  X,
} from 'lucide-react';
import {
  EMERGENCY_HELPLINES,
  FLOOD_SAFETY_INSTRUCTIONS,
} from '../data/safetyAndZones';

interface OfflineSafetyCardProps {
  checkedIds: string[];
  onToggleCheck: (id: string) => void;
  recentReportId?: string;
  onDismiss?: () => void;
  compact?: boolean;
}

export const OfflineSafetyCard: React.FC<OfflineSafetyCardProps> = ({
  checkedIds,
  onToggleCheck,
  recentReportId,
  onDismiss,
  compact = false,
}) => {
  return (
    <section
      aria-label="Offline Flood Safety Guidance"
      className="rounded-2xl border border-amber-300 bg-amber-50/90 p-5 text-slate-900 shadow-xs"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-950 sm:text-lg">
              Offline Flood Safety Guidance &amp; Helplines
            </h3>
            <p className="mt-0.5 text-sm text-slate-700">
              {recentReportId ? (
                <>
                  Report <span className="font-mono font-semibold">{recentReportId}</span> is saved
                  safely on this device. Follow these cached instructions while awaiting rescue or
                  signal recovery.
                </>
              ) : (
                'Pre-saved directly inside ResQNet for zero-connectivity survival and emergency dialing.'
              )}
            </p>
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Hide safety guidance card"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-amber-100 hover:text-slate-950 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <div className={`mt-5 grid gap-5 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        <div className={compact ? '' : 'lg:col-span-7'}>
          <h4 className="text-xs font-semibold tracking-wide text-slate-700">
            Pre-Saved Flood Safety Steps ({checkedIds.length}/{FLOOD_SAFETY_INSTRUCTIONS.length}{' '}
            checked)
          </h4>
          <ul className="mt-2.5 divide-y divide-amber-200/80 rounded-xl border border-amber-200 bg-white">
            {FLOOD_SAFETY_INSTRUCTIONS.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onToggleCheck(item.id)}
                    className="flex w-full items-start gap-3 p-3.5 text-left transition-colors hover:bg-slate-50 cursor-pointer min-h-[44px]"
                  >
                    {checked ? (
                      <CheckSquare className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    ) : (
                      <Square className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-amber-800">{item.priority}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                      </div>
                      <p
                        className={`mt-0.5 text-sm font-semibold ${
                          checked ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.detail}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className={compact ? '' : 'lg:col-span-5'}>
          <h4 className="text-xs font-semibold tracking-wide text-slate-700">
            Local Emergency Helplines (Tap to Call)
          </h4>
          <div className="mt-2.5 space-y-2.5">
            {EMERGENCY_HELPLINES.map((line) => (
              <div
                key={line.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{line.agency}</p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {line.coverage}
                    {line.availableOfflineSms ? ' · Accepts SMS SOS' : ''}
                  </p>
                </div>
                <a
                  href={`tel:${line.number}`}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 font-mono text-sm font-semibold text-white tabular-nums transition-colors hover:bg-red-700 whitespace-nowrap"
                >
                  <PhoneCall className="h-4 w-4 shrink-0" />
                  <span>{line.number}</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
