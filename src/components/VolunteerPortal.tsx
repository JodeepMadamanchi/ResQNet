import React, {useState} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crosshair,
  MessageSquare,
  Minus,
  Plus,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import {FLOOD_ZONES, QUICK_EMERGENCY_PRESETS} from '../data/safetyAndZones';
import {
  buildSmsHref,
  buildSmsPayload,
  formatReportTime,
} from '../lib/storage';
import {
  DisasterReport,
  GeoCoordinates,
  NetworkSimMode,
  UrgencyLevel,
} from '../types/resqnet';
import {OfflineSafetyCard} from './OfflineSafetyCard';

interface VolunteerPortalProps {
  reports: DisasterReport[];
  networkMode: NetworkSimMode;
  browserOnline: boolean;
  checkedSafetyIds: string[];
  onToggleSafetyCheck: (id: string) => void;
  onSubmitReport: (input: {
    title: string;
    description: string;
    locationText: string;
    zoneId: string;
    coordinates?: GeoCoordinates;
    urgency: UrgencyLevel;
    peopleAffected: number;
  }) => DisasterReport;
  onRetryReport: (id: string) => void;
  onSyncAllPending: () => void;
  onRelayViaMesh: (reportId: string) => void;
}

const URGENCY_OPTIONS: {
  value: UrgencyLevel;
  label: string;
  activeClass: string;
}[] = [
  {
    value: 'Low',
    label: 'Low',
    activeClass: 'bg-slate-900 text-white border-slate-900',
  },
  {
    value: 'Medium',
    label: 'Medium',
    activeClass: 'bg-amber-600 text-white border-amber-600',
  },
  {
    value: 'High',
    label: 'High',
    activeClass: 'bg-orange-600 text-white border-orange-600',
  },
  {
    value: 'Critical',
    label: 'Critical',
    activeClass: 'bg-red-600 text-white border-red-600',
  },
];

export const VolunteerPortal: React.FC<VolunteerPortalProps> = ({
  reports,
  networkMode,
  browserOnline,
  checkedSafetyIds,
  onToggleSafetyCheck,
  onSubmitReport,
  onRetryReport,
  onSyncAllPending,
  onRelayViaMesh,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [zoneId, setZoneId] = useState(FLOOD_ZONES[0].id);
  const [locationText, setLocationText] = useState(FLOOD_ZONES[0].label);
  const [coordinates, setCoordinates] = useState<GeoCoordinates | undefined>(undefined);
  const [urgency, setUrgency] = useState<UrgencyLevel>('High');
  const [peopleAffected, setPeopleAffected] = useState<number>(4);

  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastSubmitted, setLastSubmitted] = useState<DisasterReport | null>(null);
  const [showOfflineSafetyBanner, setShowOfflineSafetyBanner] = useState(false);
  const [outboxFilter, setOutboxFilter] = useState<'all' | 'Pending' | 'Failed' | 'Sent'>('all');
  const [expandedSmsId, setExpandedSmsId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isEffectivelyOffline = !browserOnline || networkMode === 'offline';

  const handleZoneChange = (newZoneId: string) => {
    setZoneId(newZoneId);
    const found = FLOOD_ZONES.find((z) => z.id === newZoneId);
    if (found && newZoneId !== 'custom') {
      setLocationText(found.label);
    } else if (newZoneId === 'custom') {
      setLocationText('');
    }
  };

  const handleGetGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatusMessage('GPS unavailable on this device. Enter location manually.');
      return;
    }
    setGpsLoading(true);
    setGpsStatusMessage(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: GeoCoordinates = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        };
        setCoordinates(coords);
        setZoneId('custom');
        setLocationText(
          `GPS ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)} (±${coords.accuracy}m)`,
        );
        setGpsLoading(false);
        setGpsStatusMessage('GPS coordinates locked and attached.');
      },
      (err) => {
        setGpsLoading(false);
        setGpsStatusMessage(
          err.code === 1
            ? 'Location permission denied. Select a zone or type location manually.'
            : 'GPS signal blocked indoors. Use the zone selector or manual entry.',
        );
      },
      {enableHighAccuracy: true, timeout: 7000, maximumAge: 30000},
    );
  };

  const applyPreset = (preset: (typeof QUICK_EMERGENCY_PRESETS)[number]) => {
    setTitle(preset.title);
    setDescription(preset.description);
    setUrgency(preset.urgency);
    setPeopleAffected(preset.people);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter an emergency title.');
      return;
    }
    if (!locationText.trim()) {
      setFormError('Please provide a location or use the GPS button.');
      return;
    }
    if (!description.trim()) {
      setFormError('Please briefly describe what is happening.');
      return;
    }

    setFormError(null);
    const created = onSubmitReport({
      title: title.trim(),
      description: description.trim(),
      locationText: locationText.trim(),
      zoneId,
      coordinates,
      urgency,
      peopleAffected: Math.max(1, peopleAffected),
    });

    setLastSubmitted(created);
    if (created.syncStatus !== 'Sent' || isEffectivelyOffline) {
      setShowOfflineSafetyBanner(true);
    }

    setTitle('');
    setDescription('');
    setCoordinates(undefined);
    setGpsStatusMessage(null);
  };

  const handleCopySms = async (report: DisasterReport) => {
    try {
      await navigator.clipboard.writeText(buildSmsPayload(report));
      setCopiedId(report.id);
      setTimeout(() => setCopiedId((prev) => (prev === report.id ? null : prev)), 2000);
    } catch {
      // Clipboard might be restricted in non-HTTPS contexts
    }
  };

  const myReports = reports.filter((r) => r.isLocalSubmission || r.syncStatus !== 'Sent');
  const displayedOutbox = (myReports.length > 0 ? myReports : reports).filter((r) =>
    outboxFilter === 'all' ? true : r.syncStatus === outboxFilter,
  );
  const pendingOrFailedCount = reports.filter(
    (r) => r.syncStatus === 'Pending' || r.syncStatus === 'Failed',
  ).length;

  return (
    <div className="space-y-6">
      {showOfflineSafetyBanner && (
        <OfflineSafetyCard
          checkedIds={checkedSafetyIds}
          onToggleCheck={onToggleSafetyCheck}
          recentReportId={lastSubmitted?.id}
          onDismiss={() => setShowOfflineSafetyBanner(false)}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Fast Field Reporting Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">
                Volunteer Field Emergency Report
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Saved directly onto your device the moment you submit—works with zero signal.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOfflineSafetyBanner((prev) => !prev)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-700" />
              <span>{showOfflineSafetyBanner ? 'Hide Safety Card' : 'Safety Guide'}</span>
            </button>
          </div>

          {/* Quick Scenario Presets for Fast Field Entry & Live Demo */}
          <div className="mt-4">
            <p className="text-xs font-medium text-slate-500">Quick-fill common flood scenarios</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_EMERGENCY_PRESETS.map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="min-h-[38px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 cursor-pointer"
                >
                  {preset.title}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="emergency-title" className="block text-sm font-semibold text-slate-800">
                Emergency Title
              </label>
              <input
                id="emergency-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Elderly residents stranded on second floor"
                className="mt-1.5 w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="emergency-desc" className="block text-sm font-semibold text-slate-800">
                What Is Happening
              </label>
              <textarea
                id="emergency-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Water depth, access hazards, medical needs, landmark clues..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {/* Location: GPS Button + Zone Dropdown + Manual Text */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="zone-select" className="text-sm font-semibold text-slate-800">
                  Location
                </label>
                <button
                  type="button"
                  onClick={handleGetGps}
                  disabled={gpsLoading}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Crosshair className={`h-4 w-4 shrink-0 ${gpsLoading ? 'animate-spin' : ''}`} />
                  <span>{gpsLoading ? 'Locating...' : 'Use My Current Location'}</span>
                </button>
              </div>

              <select
                id="zone-select"
                value={zoneId}
                onChange={(e) => handleZoneChange(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                {FLOOD_ZONES.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.label} ({z.sector})
                  </option>
                ))}
              </select>

              <input
                type="text"
                aria-label="Manual location details"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="Street, building, mile marker, or coordinates"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />

              {gpsStatusMessage && (
                <p className="text-xs font-medium text-slate-700">{gpsStatusMessage}</p>
              )}
            </div>

            {/* Urgency Level & People Affected */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-8">
                <span className="block text-sm font-semibold text-slate-800">Urgency Level</span>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Urgency Level">
                  {URGENCY_OPTIONS.map((opt) => {
                    const active = urgency === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setUrgency(opt.value)}
                        className={`min-h-[44px] rounded-xl border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? opt.activeClass
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sm:col-span-4">
                <label htmlFor="people-count" className="block text-sm font-semibold text-slate-800">
                  People Affected
                </label>
                <div className="mt-1.5 flex items-center rounded-xl border border-slate-300 bg-white">
                  <button
                    type="button"
                    aria-label="Decrease people affected"
                    onClick={() => setPeopleAffected((p) => Math.max(1, p - 1))}
                    className="flex h-[44px] w-11 items-center justify-center text-slate-600 hover:bg-slate-100 rounded-l-xl cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    id="people-count"
                    type="number"
                    min={1}
                    max={9999}
                    value={peopleAffected}
                    onChange={(e) => setPeopleAffected(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full text-center font-mono text-sm font-semibold text-slate-900 tabular-nums focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Increase people affected"
                    onClick={() => setPeopleAffected((p) => p + 1)}
                    className="flex h-[44px] w-11 items-center justify-center text-slate-600 hover:bg-slate-100 rounded-r-xl cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {formError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {lastSubmitted && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <span>
                  Saved <strong className="font-mono">{lastSubmitted.id}</strong> at{' '}
                  <span className="font-mono tabular-nums">
                    {formatReportTime(lastSubmitted.createdAt)}
                  </span>
                </span>
                <span className="font-semibold text-slate-900">
                  Status: {lastSubmitted.syncStatus}
                </span>
              </div>
            )}

            <button
              type="submit"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-700 active:scale-[0.99] cursor-pointer"
            >
              <Send className="h-4 w-4 shrink-0" />
              <span>
                {isEffectivelyOffline
                  ? 'Save Offline & Queue Emergency Report'
                  : 'Submit Emergency Report'}
              </span>
            </button>
          </form>
        </section>

        {/* Right Column: Outbox / My Reports */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Outbox / My Reports</h2>
              <p className="mt-1 text-sm text-slate-600">
                Device-persisted queue with retry, SMS backup, and mesh relay.
              </p>
            </div>
            {pendingOrFailedCount > 0 && (
              <button
                type="button"
                onClick={onSyncAllPending}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span>Sync Queue ({pendingOrFailedCount})</span>
              </button>
            )}
          </div>

          {/* Interactive Filter Tabs */}
          <div className="mt-4 flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            {(['all', 'Pending', 'Failed', 'Sent'] as const).map((tab) => {
              const active = outboxFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setOutboxFilter(tab)}
                  className={`flex-1 min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-slate-950 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'all' ? 'All Reports' : tab}
                </button>
              );
            })}
          </div>

          <div className="mt-4 space-y-3">
            {displayedOutbox.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  No reports match this status
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Submitted reports are immediately stored on your device and appear here.
                </p>
              </div>
            ) : (
              displayedOutbox.map((report) => {
                const isPendingOrFailed =
                  report.syncStatus === 'Pending' || report.syncStatus === 'Failed';
                const smsExpanded = expandedSmsId === report.id;

                return (
                  <article
                    key={report.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
                  >
                    {/* Quiet unboxed metadata line */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-semibold text-slate-800">{report.id}</span>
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
                          {report.urgency} Urgency
                        </span>
                      </div>

                      {/* Explicit icon + text status (no hue-only, no capsule pill clutter) */}
                      <div
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          report.syncStatus === 'Sent'
                            ? 'text-emerald-700'
                            : report.syncStatus === 'Failed'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {report.syncStatus === 'Sent' && <CheckCircle2 className="h-4 w-4" />}
                        {report.syncStatus === 'Failed' && <XCircle className="h-4 w-4" />}
                        {report.syncStatus === 'Pending' && <Clock className="h-4 w-4" />}
                        <span>{report.syncStatus}</span>
                      </div>
                    </div>

                    <h3 className="mt-1.5 text-base font-semibold text-slate-950">{report.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">{report.description}</p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span>{report.locationText}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums font-medium text-slate-800">
                        {report.peopleAffected} affected
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Via {report.deliveryChannel}</span>
                    </div>

                    {/* Action Controls for Pending / Failed Reports */}
                    {isPendingOrFailed && (
                      <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => onRetryReport(report.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                          <span>{report.syncStatus === 'Failed' ? 'Retry' : 'Send Now'}</span>
                        </button>

                        <a
                          href={buildSmsHref(report)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100 whitespace-nowrap"
                        >
                          <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                          <span>Send via Normal Text (SMS)</span>
                        </a>

                        <button
                          type="button"
                          onClick={() => onRelayViaMesh(report.id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                        >
                          <Radio className="h-3.5 w-3.5 shrink-0 text-orange-600" />
                          <span>Relay via Mesh</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSmsId((prev) => (prev === report.id ? null : report.id))
                          }
                          className="ml-auto text-xs font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline cursor-pointer py-2 px-1"
                        >
                          {smsExpanded ? 'Hide SMS text' : 'Preview SMS'}
                        </button>
                      </div>
                    )}

                    {smsExpanded && (
                      <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-700">
                            Pre-filled Emergency SMS Payload
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopySms(report)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-800 hover:text-slate-950 cursor-pointer"
                          >
                            {copiedId === report.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        <pre className="mt-2 whitespace-pre-wrap font-mono text-xs leading-relaxed text-slate-700">
                          {buildSmsPayload(report)}
                        </pre>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
