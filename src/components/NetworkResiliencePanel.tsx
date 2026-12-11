import React from 'react';
import {
  CloudOff,
  Database,
  RefreshCw,
  RotateCcw,
  Signal,
  SignalLow,
  Wifi,
} from 'lucide-react';
import {DisasterReport, NetworkSimMode} from '../types/resqnet';

interface NetworkResiliencePanelProps {
  networkMode: NetworkSimMode;
  browserOnline: boolean;
  reports: DisasterReport[];
  onChangeNetworkMode: (mode: NetworkSimMode) => void;
  onSyncAllPending: () => void;
  onResetDemo: () => void;
}

export const NetworkResiliencePanel: React.FC<NetworkResiliencePanelProps> = ({
  networkMode,
  browserOnline,
  reports,
  onChangeNetworkMode,
  onSyncAllPending,
  onResetDemo,
}) => {
  const pendingCount = reports.filter((r) => r.syncStatus === 'Pending').length;
  const failedCount = reports.filter((r) => r.syncStatus === 'Failed').length;
  const sentCount = reports.filter((r) => r.syncStatus === 'Sent').length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-950">
              Connectivity Simulator &amp; Auto-Sync Queue
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Test offline survival during the live demo or turn off Wi-Fi/Cellular directly on your
              phone—ResQNet handles both identically.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset Demo State</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              mode: 'online' as const,
              title: 'Online (4G / Fiber)',
              desc: 'Instant submission & automatic outbox flush.',
              icon: Wifi,
            },
            {
              mode: 'weak' as const,
              title: 'Weak / Intermittent',
              desc: 'High packet drop rate—triggers Failed state for Retry & SMS testing.',
              icon: SignalLow,
            },
            {
              mode: 'offline' as const,
              title: 'Complete Blackout',
              desc: 'Queues reports locally as Pending & opens Offline Safety Guidance.',
              icon: CloudOff,
            },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = networkMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => onChangeNetworkMode(opt.mode)}
                className={`flex min-h-[84px] items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${active ? 'text-white' : 'text-slate-600'}`} />
                <div>
                  <p className="text-sm font-semibold">{opt.title}</p>
                  <p className={`mt-1 text-xs ${active ? 'text-slate-300' : 'text-slate-600'}`}>
                    {opt.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Device Radio Status</p>
            <p className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Signal className="h-4 w-4 text-slate-600" />
              <span>{browserOnline ? 'Browser Online' : 'Browser Offline'}</span>
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Queued Pending</p>
            <p className="mt-1.5 font-mono text-xl font-bold text-amber-700 tabular-nums">
              {pendingCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Failed Attempts</p>
            <p className="mt-1.5 font-mono text-xl font-bold text-red-700 tabular-nums">
              {failedCount}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-slate-500">Delivered to Hub</p>
            <p className="mt-1.5 font-mono text-xl font-bold text-emerald-700 tabular-nums">
              {sentCount}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-700">
            <Database className="h-4 w-4 shrink-0 text-slate-600" />
            <span>
              Local browser storage active. All reports, safety checklists, and mesh topology state
              persist across offline restarts.
            </span>
          </div>
          {pendingCount + failedCount > 0 && (
            <button
              type="button"
              onClick={onSyncAllPending}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Flush Queue Now</span>
            </button>
          )}
        </div>
      </section>
    </div>
  );
};
