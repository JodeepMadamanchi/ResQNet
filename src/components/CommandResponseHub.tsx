import React, {useMemo, useState} from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  Truck,
  Users,
} from 'lucide-react';
import {FLOOD_ZONES, RESCUE_UNITS} from '../data/safetyAndZones';
import {formatReportTime, getDispatchBadgeOrder} from '../lib/storage';
import {DisasterReport, DispatchStatus, UrgencyLevel} from '../types/resqnet';

interface CommandResponseHubProps {
  reports: DisasterReport[];
  onAssignUnit: (reportId: string, unit: string) => void;
  onUpdateDispatchStatus: (reportId: string, status: DispatchStatus) => void;
}

export const CommandResponseHub: React.FC<CommandResponseHubProps> = ({
  reports,
  onAssignUnit,
  onUpdateDispatchStatus,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | UrgencyLevel>('all');
  const [dispatchFilter, setDispatchFilter] = useState<'all' | DispatchStatus>('all');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  const deliveredReports = useMemo(
    () => reports.filter((r) => r.syncStatus === 'Sent'),
    [reports],
  );
  const queuedCount = reports.length - deliveredReports.length;

  const stats = useMemo(() => {
    const active = deliveredReports.filter((r) => r.dispatchStatus !== 'Resolved');
    const totalAffected = active.reduce((sum, r) => sum + r.peopleAffected, 0);
    const criticalUnassigned = active.filter(
      (r) => r.urgency === 'Critical' && r.dispatchStatus === 'Unassigned',
    ).length;
    const dispatchedCount = active.filter((r) => r.dispatchStatus === 'Dispatched').length;
    return {totalAffected, criticalUnassigned, dispatchedCount, queuedCount};
  }, [deliveredReports, queuedCount]);

  const filteredReports = useMemo(() => {
    return deliveredReports
      .filter((r) => (urgencyFilter === 'all' ? true : r.urgency === urgencyFilter))
      .filter((r) => (dispatchFilter === 'all' ? true : r.dispatchStatus === dispatchFilter))
      .filter((r) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          r.id.toLowerCase().includes(q) ||
          r.title.toLowerCase().includes(q) ||
          r.locationText.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const orderDiff =
          getDispatchBadgeOrder(a.dispatchStatus) - getDispatchBadgeOrder(b.dispatchStatus);
        if (orderDiff !== 0) return orderDiff;
        const urgencyRank: Record<UrgencyLevel, number> = {
          Critical: 0,
          High: 1,
          Medium: 2,
          Low: 3,
        };
        return urgencyRank[a.urgency] - urgencyRank[b.urgency];
      });
  }, [deliveredReports, urgencyFilter, dispatchFilter, searchQuery]);

  const selectedReport =
    deliveredReports.find((r) => r.id === selectedReportId) ?? filteredReports[0] ?? null;

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active People Affected</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {stats.totalAffected}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Across unresolved reports</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Critical Unassigned</span>
            <AlertOctagon className="h-4 w-4 text-red-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-red-600 tabular-nums">
            {stats.criticalUnassigned}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Immediate triage priority</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Teams Dispatched</span>
            <Truck className="h-4 w-4 text-slate-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-950 tabular-nums">
            {stats.dispatchedCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Active rescue deployments</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Awaiting Device Sync</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {stats.queuedCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Pending or failed in field</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Offline-Ready Flood Sector Tactical SVG Map */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Sector Incident Grid</h2>
              <p className="text-xs text-slate-600">
                Offline vector sector plot. Click any marker to inspect and dispatch.
              </p>
            </div>
            <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
              {deliveredReports.length} synced
            </span>
          </div>

          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 p-3">
            <svg
              viewBox="0 0 100 90"
              className="h-64 w-full select-none sm:h-72"
              role="img"
              aria-label="Flood zone sector incident map"
            >
              {/* Grid lines */}
              {[20, 40, 60, 80].map((v) => (
                <React.Fragment key={v}>
                  <line x1={v} y1={0} x2={v} y2={90} stroke="#1E293B" strokeWidth={0.4} />
                  <line x1={0} y1={v} x2={100} y2={v} stroke="#1E293B" strokeWidth={0.4} />
                </React.Fragment>
              ))}

              {/* Flooded River Basin */}
              <path
                d="M -5 36 Q 28 24, 52 44 T 105 56 L 105 70 Q 68 62, 46 54 T -5 50 Z"
                fill="#0284C7"
                fillOpacity={0.28}
                stroke="#38BDF8"
                strokeOpacity={0.45}
                strokeWidth={0.5}
              />

              {/* Zone Reference Labels */}
              {FLOOD_ZONES.filter((z) => z.id !== 'custom').map((z) => (
                <g key={z.id}>
                  <circle cx={z.x} cy={z.y} r={1.2} fill="#475569" />
                  <text
                    x={z.x}
                    y={z.y + 4.2}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize="2.7"
                    fontFamily="Public Sans, sans-serif"
                  >
                    {z.sector}
                  </text>
                </g>
              ))}

              {/* Incident Markers */}
              {deliveredReports.map((report, idx) => {
                const zone = FLOOD_ZONES.find((z) => z.id === report.zoneId) ?? FLOOD_ZONES[6];
                const offsetX = ((idx % 3) - 1) * 3.2;
                const offsetY = (Math.floor(idx / 3) - 0.5) * 3.2;
                const cx = Math.min(92, Math.max(8, zone.x + offsetX));
                const cy = Math.min(82, Math.max(8, zone.y + offsetY));
                const isSelected = selectedReport?.id === report.id;
                const fill =
                  report.dispatchStatus === 'Resolved'
                    ? '#10B981'
                    : report.urgency === 'Critical'
                      ? '#EF4444'
                      : report.urgency === 'High'
                        ? '#F97316'
                        : '#F59E0B';

                return (
                  <g
                    key={report.id}
                    onClick={() => setSelectedReportId(report.id)}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={5.2}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth={0.7}
                      />
                    )}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={2.8}
                      fill={fill}
                      stroke="#0F172A"
                      strokeWidth={0.7}
                    />
                    <text
                      x={cx}
                      y={cy - 4}
                      textAnchor="middle"
                      fill="#F8FAFC"
                      fontSize="2.8"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {report.id.slice(-4)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Incident Quick Inspector */}
          {selectedReport && (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-900">{selectedReport.id}</span>
                <span>
                  {selectedReport.urgency} · {selectedReport.dispatchStatus}
                </span>
              </div>
              <p className="mt-1 text-sm font-semibold text-slate-950">{selectedReport.title}</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{selectedReport.locationText}</span>
              </p>
            </div>
          )}
        </section>

        {/* Triage Queue & Unit Dispatch Table */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-950">Command Triage &amp; Dispatch</h2>
              <p className="text-xs text-slate-600">
                Incoming reports from direct cellular, auto-sync, and mesh relays.
              </p>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, zone, incident..."
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by urgency"
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value as 'all' | UrgencyLevel)}
              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 sm:col-span-3 focus:border-slate-900 focus:outline-none"
            >
              <option value="all">All Urgencies</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>

            <select
              aria-label="Filter by dispatch status"
              value={dispatchFilter}
              onChange={(e) => setDispatchFilter(e.target.value as 'all' | DispatchStatus)}
              className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 sm:col-span-4 focus:border-slate-900 focus:outline-none"
            >
              <option value="all">All Dispatch States</option>
              <option value="Unassigned">Unassigned</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          <div className="mt-4 space-y-3">
            {filteredReports.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">No matching synced reports</p>
                <p className="mt-1 text-xs text-slate-600">
                  Submit a field report or adjust filters to inspect triage requests.
                </p>
              </div>
            ) : (
              filteredReports.map((report) => (
                <div
                  key={report.id}
                  onClick={() => setSelectedReportId(report.id)}
                  className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                    selectedReport?.id === report.id
                      ? 'border-slate-900 bg-slate-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-slate-900">{report.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatReportTime(report.createdAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          report.urgency === 'Critical'
                            ? 'text-red-700'
                            : report.urgency === 'High'
                              ? 'text-orange-700'
                              : 'text-slate-700'
                        }`}
                      >
                        {report.urgency}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Via {report.deliveryChannel}</span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        report.dispatchStatus === 'Resolved'
                          ? 'text-emerald-700'
                          : report.dispatchStatus === 'Dispatched'
                            ? 'text-blue-700'
                            : 'text-red-700'
                      }`}
                    >
                      {report.dispatchStatus === 'Resolved' && (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {report.dispatchStatus}
                    </span>
                  </div>

                  <h3 className="mt-1.5 text-base font-semibold text-slate-950">{report.title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{report.description}</p>

                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span>{report.locationText}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {report.peopleAffected} affected
                    </span>
                  </div>

                  <div
                    className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <select
                      aria-label={`Assign rescue team to ${report.id}`}
                      value={report.assignedUnit ?? ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          onAssignUnit(report.id, e.target.value);
                        }
                      }}
                      className="min-h-[40px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="">Assign rescue team...</option>
                      {RESCUE_UNITS.map((unit) => (
                        <option key={unit} value={unit}>
                          {unit}
                        </option>
                      ))}
                    </select>

                    {report.dispatchStatus !== 'Resolved' ? (
                      <button
                        type="button"
                        onClick={() => onUpdateDispatchStatus(report.id, 'Resolved')}
                        className="min-h-[40px] rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap cursor-pointer"
                      >
                        Mark Resolved
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUpdateDispatchStatus(report.id, 'Unassigned')}
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
