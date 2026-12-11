import React, {useEffect, useMemo, useState} from 'react';
import {formatTemplate, useI18n} from '../contexts/I18nContext';
import {FLOOD_ZONES, RESCUE_UNITS} from '../data/safetyAndZones';
import {localizeRoutePath} from '../lib/routeLocalize';
import {verifyReportSeal} from '../lib/security';
import {
  calculatePriorityScore,
  deduplicateReports,
  formatReportTime,
  getMinutesAgo,
  isReportStale,
} from '../lib/storage';
import {DisasterReport, DispatchStatus, PriorityEvaluation, UrgencyLevel} from '../types/resqnet';
import {VoiceClipPlayer} from './VoiceClipPlayer';

interface CommandResponseHubProps {
  reports: DisasterReport[];
  managerUnlocked: boolean;
  dismissedTamperIds: string[];
  onUnlockManager: (passcode: string) => boolean;
  onLockManager: () => void;
  onDismissTamperAlert: (reportId: string) => void;
  onAssignUnit: (reportId: string, unit: string) => void;
  onUpdateDispatchStatus: (reportId: string, status: DispatchStatus) => void;
}

type QuickTab = 'all' | 'unassigned' | 'stale' | 'in-progress' | 'resolved';
type SortMode = 'priority' | 'written-oldest' | 'written-newest';

const DISPATCH_STATUSES: DispatchStatus[] = [
  'Unassigned',
  'Assigned',
  'In Progress',
  'Resolved',
];

export const CommandResponseHub: React.FC<CommandResponseHubProps> = ({
  reports,
  managerUnlocked,
  dismissedTamperIds,
  onUnlockManager,
  onLockManager,
  onDismissTamperAlert,
  onAssignUnit,
  onUpdateDispatchStatus,
}) => {
  const {t, speakNow, speakOnTap, localizeReport} = useI18n();

  const [searchQuery, setSearchQuery] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<'all' | UrgencyLevel>('all');
  const [quickTab, setQuickTab] = useState<QuickTab>('all');
  const [sortMode, setSortMode] = useState<SortMode>('priority');
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const tamperedReports = useMemo(
    () => reports.filter((r) => r.tamperDetected && !dismissedTamperIds.includes(r.id)),
    [reports, dismissedTamperIds],
  );

  const deliveredReports = useMemo(
    () =>
      deduplicateReports(
        reports.filter(
          (r) => r.syncStatus === 'Sent' && !r.tamperDetected && verifyReportSeal(r),
        ),
      ),
    [reports],
  );
  const queuedCount = reports.filter(
    (r) => r.syncStatus !== 'Sent' && !r.tamperDetected,
  ).length;

  const handlePasscodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onUnlockManager(passcodeInput);
    if (ok) {
      setPasscodeInput('');
      setPasscodeError(null);
    } else {
      setPasscodeError(t.security.wrongPasscodeError);
      speakNow(t.security.wrongPasscodeError);
    }
  };

  const totalDuplicatesBlocked = useMemo(
    () => deliveredReports.reduce((sum, r) => sum + (r.duplicateAttempts ?? 0), 0),
    [deliveredReports],
  );

  const enrichedReports = useMemo(() => {
    return deliveredReports.map((r) => ({
      report: r,
      priority: calculatePriorityScore(r, nowMs),
      stale: isReportStale(r, nowMs),
      writtenMinutesAgo: getMinutesAgo(r.createdAt, nowMs),
    }));
  }, [deliveredReports, nowMs]);

  const counts = useMemo(() => {
    const unassigned = enrichedReports.filter(
      (e) => e.report.dispatchStatus === 'Unassigned',
    ).length;
    const stale = enrichedReports.filter((e) => e.stale).length;
    const inProgress = enrichedReports.filter(
      (e) => e.report.dispatchStatus === 'In Progress' || e.report.dispatchStatus === 'Assigned',
    ).length;
    const resolved = enrichedReports.filter(
      (e) => e.report.dispatchStatus === 'Resolved',
    ).length;
    const activePeople = enrichedReports
      .filter((e) => e.report.dispatchStatus !== 'Resolved')
      .reduce((sum, e) => sum + e.report.peopleAffected, 0);
    const criticalOpen = enrichedReports.filter(
      (e) => e.report.dispatchStatus !== 'Resolved' && e.priority.label === 'Critical',
    ).length;

    return {unassigned, stale, inProgress, resolved, activePeople, criticalOpen};
  }, [enrichedReports]);

  const timelineSorted = useMemo(() => {
    return [...enrichedReports].sort(
      (a, b) =>
        new Date(a.report.createdAt).getTime() - new Date(b.report.createdAt).getTime(),
    );
  }, [enrichedReports]);

  const filteredReports = useMemo(() => {
    return enrichedReports
      .filter(({report, stale, priority}) => {
        if (quickTab === 'unassigned' && report.dispatchStatus !== 'Unassigned') return false;
        if (quickTab === 'stale' && !stale) return false;
        if (
          quickTab === 'in-progress' &&
          report.dispatchStatus !== 'In Progress' &&
          report.dispatchStatus !== 'Assigned'
        ) {
          return false;
        }
        if (quickTab === 'resolved' && report.dispatchStatus !== 'Resolved') return false;

        if (
          urgencyFilter !== 'all' &&
          priority.label !== urgencyFilter &&
          report.urgency !== urgencyFilter
        ) {
          return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const locReport = localizeReport(report);
          return (
            report.id.toLowerCase().includes(q) ||
            report.title.toLowerCase().includes(q) ||
            locReport.title.toLowerCase().includes(q) ||
            report.locationText.toLowerCase().includes(q) ||
            locReport.locationText.toLowerCase().includes(q) ||
            report.description.toLowerCase().includes(q) ||
            locReport.description.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortMode === 'written-oldest') {
          return (
            new Date(a.report.createdAt).getTime() - new Date(b.report.createdAt).getTime()
          );
        }
        if (sortMode === 'written-newest') {
          return (
            new Date(b.report.createdAt).getTime() - new Date(a.report.createdAt).getTime()
          );
        }
        if (a.report.dispatchStatus === 'Resolved' && b.report.dispatchStatus !== 'Resolved') {
          return 1;
        }
        if (a.report.dispatchStatus !== 'Resolved' && b.report.dispatchStatus === 'Resolved') {
          return -1;
        }
        if (b.priority.score !== a.priority.score) {
          return b.priority.score - a.priority.score;
        }
        return (
          new Date(a.report.createdAt).getTime() - new Date(b.report.createdAt).getTime()
        );
      });
  }, [enrichedReports, quickTab, urgencyFilter, searchQuery, sortMode, localizeReport]);

  const selectedEntry =
    enrichedReports.find((e) => e.report.id === selectedReportId) ??
    filteredReports[0] ??
    null;

  const formatLocalizedPriorityExplanation = (
    report: DisasterReport,
    priority: PriorityEvaluation,
  ): string => {
    const localizedUrgency = t.volunteer.urgencyLabels[report.urgency];
    if (report.dispatchStatus === 'Resolved') {
      return formatTemplate(t.manager.priorityExplain.resolved, {
        urgency: localizedUrgency,
        uPts: priority.urgencyPoints,
        people: report.peopleAffected,
        pPts: priority.peoplePoints,
      });
    }
    const ageLabel =
      priority.ageMinutes > 0
        ? formatTemplate(t.manager.priorityExplain.minutesAgo, {m: priority.ageMinutes})
        : t.manager.priorityExplain.justWritten;
    return formatTemplate(t.manager.priorityExplain.active, {
      urgency: localizedUrgency,
      uPts: priority.urgencyPoints,
      people: report.peopleAffected,
      pPts: priority.peoplePoints,
      age: ageLabel,
      aPts: priority.agePoints,
    });
  };

  return (
    <div className="space-y-6">
      {/* Main Rescue Manager Page Heading */}
      <section className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[#E3E5DF] bg-white p-6 sm:p-7">
        <div className="max-w-2xl">
          <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-[#202923]">
            {t.manager.screenTitle}
          </h1>
          <p className="mt-1.5 text-[16px] leading-relaxed text-[#4B584F]">
            {t.manager.screenSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            speakNow(
              `${t.manager.screenTitle}. ${t.manager.screenSubtitle}. ${counts.activePeople} ${t.manager.kpiPeople}. ${counts.unassigned} ${t.manager.kpiUnassigned}.`,
            )
          }
          className="min-h-[46px] rounded-xl border-2 border-[#202923] bg-white px-4 py-2 text-[15px] font-bold text-[#202923] hover:bg-[#F3F2ED] whitespace-nowrap cursor-pointer"
        >
          {t.common.listen}
        </button>
      </section>

      {/* Blocked Tampered Messages Red Alert Banner */}
      {tamperedReports.length > 0 && (
        <section
          role="alert"
          className="rounded-2xl border-2 border-[#A94D48] bg-[#FBF2F1] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[21px] font-bold text-[#A94D48]">
                {t.security.tamperBlockedBannerTitle}
              </h2>
              <p className="mt-1 text-[16px] text-[#202923]">
                {t.security.tamperBlockedBannerDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                speakNow(
                  `${t.security.tamperBlockedBannerTitle}. ${t.security.tamperBlockedBannerDesc}`,
                )
              }
              className="min-h-[42px] rounded-xl border border-[#A94D48] bg-white px-4 py-1.5 text-[14px] font-bold text-[#A94D48] hover:bg-[#F5E1DF] cursor-pointer"
            >
              {t.common.listen}
            </button>
          </div>

          <div className="mt-3 space-y-2">
            {tamperedReports.map((blocked) => (
              <div
                key={blocked.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3B8B5] bg-white px-4 py-3 text-[14px]"
              >
                <div className="flex flex-wrap items-center gap-2 text-[#202923]">
                  <span className="font-bold text-[#A94D48]">
                    {t.security.tamperedReportLabel}
                  </span>
                  <span className="font-mono font-bold">{blocked.id}</span>
                  {blocked.volunteerBadgeId && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {t.security.badgeSentByWord} {blocked.volunteerBadgeId}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatReportTime(blocked.tamperedAt ?? blocked.createdAt)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onDismissTamperAlert(blocked.id)}
                  className="min-h-[40px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
                >
                  {t.security.dismissAlertBtn}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4-Digit Manager Passcode Lock Box */}
      {!managerUnlocked ? (
        <section className="rounded-2xl border-2 border-[#202923] bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[21px] sm:text-[24px] font-bold text-[#202923]">
                {t.security.managerLockTitle}
              </h2>
              <p className="mt-1 text-[16px] text-[#4B584F]">{t.security.managerLockSubtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-3.5 py-2 text-[14px] font-bold text-[#202923]">
                {t.security.demoPasscodeHint}
              </span>
              <button
                type="button"
                onClick={() =>
                  speakNow(
                    `${t.security.managerLockTitle}. ${t.security.managerLockSubtitle} ${t.security.demoPasscodeHint}`,
                  )
                }
                className="min-h-[42px] rounded-xl border border-[#202923] bg-white px-4 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
              >
                {t.common.listen}
              </button>
            </div>
          </div>

          <form
            onSubmit={handlePasscodeSubmit}
            className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 sm:max-w-xs">
              <label
                htmlFor="manager-passcode-input"
                className="block text-[16px] font-bold text-[#202923]"
              >
                {t.security.passcodeInputLabel}
              </label>
              <input
                id="manager-passcode-input"
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={passcodeInput}
                onChange={(e) => {
                  setPasscodeInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPasscodeError(null);
                }}
                placeholder={t.security.passcodePlaceholder}
                className="mt-2 w-full min-h-[52px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 px-4 py-2.5 font-mono text-[20px] font-bold tracking-widest text-[#202923] placeholder:text-[15px] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#718477] focus:border-[#526B59] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="min-h-[52px] rounded-xl bg-[#526B59] px-6 py-3 text-[16px] font-bold text-white transition-colors hover:bg-[#425848] whitespace-nowrap cursor-pointer"
            >
              {t.security.unlockBtn}
            </button>
          </form>

          {passcodeError && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-[#E3B8B5] bg-[#FBF2F1] px-4 py-2.5 text-[15px] font-bold text-[#A94D48]"
            >
              {passcodeError}
            </p>
          )}
        </section>
      ) : (
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C3D3C7] bg-[#EDF3EE] px-5 py-4">
          <span className="text-[16px] font-bold text-[#354B3C]">
            {t.security.unlockedStatusBadge}
          </span>
          <button
            type="button"
            onClick={onLockManager}
            className="min-h-[44px] rounded-xl border border-[#202923] bg-white px-4 py-2 text-[14px] font-bold text-[#202923] transition-colors hover:bg-[#F3F2ED] whitespace-nowrap cursor-pointer"
          >
            {t.security.lockBtn}
          </button>
        </section>
      )}

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">{t.manager.kpiPeople}</p>
          <p className="mt-2 font-mono text-[26px] font-bold text-[#202923] tabular-nums">
            {counts.activePeople}
          </p>
          <p className="mt-1.5 text-[14px] text-[#4B584F]">{t.manager.kpiPeopleSub}</p>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">{t.manager.kpiUnassigned}</p>
          <p className="mt-2 font-mono text-[26px] font-bold text-[#A94D48] tabular-nums">
            {counts.unassigned}
          </p>
          <p className="mt-1.5 text-[14px] text-[#4B584F]">
            {counts.criticalOpen} {t.manager.kpiCriticalSub}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">{t.manager.kpiStale}</p>
          <p className="mt-2 font-mono text-[26px] font-bold text-[#C18B42] tabular-nums">
            {counts.stale}
          </p>
          <p className="mt-1.5 text-[14px] text-[#4B584F]">{t.manager.kpiStaleSub}</p>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">{t.manager.kpiDuplicates}</p>
          <p className="mt-2 font-mono text-[26px] font-bold text-[#526B59] tabular-nums">
            {deliveredReports.length} {t.manager.kpiUniqueWord}
          </p>
          <p className="mt-1.5 text-[14px] text-[#4B584F]">
            {totalDuplicatesBlocked} {t.manager.kpiDuplicatesSubPrefix} · {queuedCount}{' '}
            {t.manager.kpiDuplicatesSubMid}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Area Map + Original-Time Written Timeline */}
        <section className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[21px] font-bold text-[#202923]">{t.manager.mapTitle}</h2>
                <p className="mt-0.5 text-[14px] text-[#4B584F]">{t.manager.mapSubtitle}</p>
              </div>
              <span className="font-mono text-[14px] font-bold text-[#202923] tabular-nums">
                {deliveredReports.length} {t.manager.receivedWord}
              </span>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/50 p-3">
              <svg
                viewBox="0 0 100 90"
                className="h-60 w-full rounded-lg bg-white select-none sm:h-64"
                role="img"
                aria-label={t.manager.mapTitle}
              >
                {[20, 40, 60, 80].map((v) => (
                  <React.Fragment key={v}>
                    <line x1={v} y1={0} x2={v} y2={90} stroke="#E3E5DF" strokeWidth={0.4} />
                    <line x1={0} y1={v} x2={100} y2={v} stroke="#E3E5DF" strokeWidth={0.4} />
                  </React.Fragment>
                ))}

                <path
                  d="M -5 36 Q 28 24, 52 44 T 105 56 L 105 70 Q 68 62, 46 54 T -5 50 Z"
                  fill="#4E7B8C"
                  fillOpacity={0.18}
                  stroke="#4E7B8C"
                  strokeOpacity={0.45}
                  strokeWidth={0.5}
                />

                {FLOOD_ZONES.filter((z) => z.id !== 'custom').map((z) => (
                  <g key={z.id}>
                    <circle cx={z.x} cy={z.y} r={1.2} fill="#718477" />
                    <text
                      x={z.x}
                      y={z.y + 4.2}
                      textAnchor="middle"
                      fill="#4B584F"
                      fontSize="2.6"
                      fontFamily="Inter, sans-serif"
                    >
                      {t.volunteer.zones[z.id]?.sector ?? z.sector}
                    </text>
                  </g>
                ))}

                {enrichedReports.map(({report, priority}, idx) => {
                  const zone = FLOOD_ZONES.find((z) => z.id === report.zoneId) ?? FLOOD_ZONES[6];
                  const offsetX = ((idx % 3) - 1) * 3.2;
                  const offsetY = (Math.floor(idx / 3) - 0.5) * 3.2;
                  const cx = Math.min(92, Math.max(8, zone.x + offsetX));
                  const cy = Math.min(82, Math.max(8, zone.y + offsetY));
                  const isSelected = selectedEntry?.report.id === report.id;
                  const fill =
                    report.dispatchStatus === 'Resolved'
                      ? '#526B59'
                      : priority.label === 'Critical'
                        ? '#A94D48'
                        : priority.label === 'High'
                          ? '#C18B42'
                          : '#C18B42';

                  return (
                    <g
                      key={report.id}
                      onClick={() => {
                        setSelectedReportId(report.id);
                        speakOnTap(localizeReport(report).title);
                      }}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={5.4}
                          fill="none"
                          stroke="#202923"
                          strokeWidth={0.8}
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={3.0}
                        fill={fill}
                        stroke="#FFFFFF"
                        strokeWidth={0.7}
                      />
                      <text
                        x={cx}
                        y={cy - 4.2}
                        textAnchor="middle"
                        fill="#202923"
                        fontSize="2.8"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {report.id.slice(-4)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {selectedEntry && (
              <div className="mt-4 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 p-4">
                <div className="flex items-center justify-between gap-2 text-[14px]">
                  <span className="font-mono font-bold text-[#202923]">
                    {selectedEntry.report.id}
                  </span>
                  <span className="font-mono font-bold text-[#A94D48] tabular-nums">
                    {t.manager.priorityWord} {selectedEntry.priority.score} (
                    {t.volunteer.urgencyLabels[selectedEntry.priority.label]})
                  </span>
                </div>
                <p className="mt-1.5 text-[18px] font-bold text-[#202923]">
                  {localizeReport(selectedEntry.report).title}
                </p>
                <p className="mt-1 text-[14px] font-semibold text-[#4B584F]">
                  {t.manager.locationWord} {localizeReport(selectedEntry.report).locationText}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
            <h3 className="text-[20px] font-bold text-[#202923]">{t.manager.timelineTitle}</h3>
            <p className="mt-1 text-[14px] text-[#4B584F]">{t.manager.timelineSubtitle}</p>

            <ol className="mt-4 divide-y divide-[#E3E5DF] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/40">
              {timelineSorted.map(({report, stale}) => {
                const receivedIso = report.receivedAt ?? report.lastAttemptAt ?? report.createdAt;
                const arrivalDelayMin = Math.max(
                  0,
                  Math.round(
                    (new Date(receivedIso).getTime() - new Date(report.createdAt).getTime()) /
                      60000,
                  ),
                );
                const loc = localizeReport(report);
                return (
                  <li
                    key={report.id}
                    onClick={() => {
                      setSelectedReportId(report.id);
                      speakOnTap(loc.title);
                    }}
                    className="p-3.5 text-[14px] cursor-pointer hover:bg-white transition-colors first:rounded-t-xl last:rounded-b-xl"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#202923] tabular-nums">
                        {t.manager.writtenWord} {formatReportTime(report.createdAt)}
                      </span>
                      <span
                        className={`font-bold ${
                          report.dispatchStatus === 'Resolved'
                            ? 'text-[#354B3C]'
                            : stale
                              ? 'text-[#8F6325]'
                              : 'text-[#4B584F]'
                        }`}
                      >
                        {t.manager.statuses[report.dispatchStatus]}
                      </span>
                    </div>
                    <p className="mt-1 text-[15px] font-bold text-[#202923]">
                      {report.id} · {loc.title}
                    </p>
                    <p className="mt-1 font-mono text-[14px] text-[#718477] tabular-nums">
                      {t.manager.arrivedWord} {formatReportTime(receivedIso)}
                      {arrivalDelayMin > 0
                        ? ` (+${arrivalDelayMin}m ${t.manager.lateWord})`
                        : ` (${t.manager.rightAwayWord})`}
                    </p>
                    {report.clockMismatch && (
                      <p className="mt-1.5 inline-block rounded-lg border border-[#E7CFA7] bg-[#FDF7EE] px-2.5 py-1 text-[14px] font-bold text-[#8F6325]">
                        {t.security.clockMismatchBadge}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* Right Column: Rescue Manager Priority Queue */}
        <section className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[21px] sm:text-[24px] font-bold text-[#202923]">
                {t.manager.screenTitle}
              </h2>
              <p className="mt-1 text-[15px] text-[#4B584F]">{t.manager.screenSubtitle}</p>
            </div>
            <select
              aria-label={t.manager.sortPriority}
              value={sortMode}
              onChange={(e) => {
                const mode = e.target.value as SortMode;
                setSortMode(mode);
                const lbl =
                  mode === 'priority'
                    ? t.manager.sortPriority
                    : mode === 'written-oldest'
                      ? t.manager.sortOldest
                      : t.manager.sortNewest;
                speakOnTap(lbl);
              }}
              className="min-h-[46px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-3.5 text-[14px] font-bold text-[#202923] focus:border-[#526B59] focus:outline-none"
            >
              <option value="priority">{t.manager.sortPriority}</option>
              <option value="written-oldest">{t.manager.sortOldest}</option>
              <option value="written-newest">{t.manager.sortNewest}</option>
            </select>
          </div>

          {/* Big Filter Buttons */}
          <div className="mt-4 flex flex-wrap gap-2">
            {[
              {id: 'all' as const, label: `${t.manager.tabAll} (${deliveredReports.length})`},
              {id: 'unassigned' as const, label: `${t.manager.tabUnassigned} (${counts.unassigned})`},
              {id: 'stale' as const, label: `${t.manager.tabStale} (${counts.stale})`},
              {id: 'in-progress' as const, label: `${t.manager.tabInProgress} (${counts.inProgress})`},
              {id: 'resolved' as const, label: `${t.manager.tabResolved} (${counts.resolved})`},
            ].map((tab) => {
              const active = quickTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setQuickTab(tab.id);
                    speakOnTap(tab.label);
                  }}
                  className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-[14px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? tab.id === 'stale'
                        ? 'border-[#C18B42] bg-[#C18B42] text-white'
                        : tab.id === 'unassigned'
                          ? 'border-[#A94D48] bg-[#A94D48] text-white'
                          : 'border-[#202923] bg-[#202923] text-white'
                      : 'border-[#E3E5DF] bg-[#F3F2ED] text-[#202923] hover:bg-[#E7E9E2]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search & Urgency Filter */}
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.manager.searchPlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 px-4 text-[16px] text-[#202923] placeholder:text-[#718477] sm:col-span-8 focus:border-[#526B59] focus:bg-white focus:outline-none"
            />

            <select
              aria-label={t.manager.allUrgencyLevels}
              value={urgencyFilter}
              onChange={(e) => {
                const val = e.target.value as 'all' | UrgencyLevel;
                setUrgencyFilter(val);
                speakOnTap(
                  val === 'all'
                    ? t.manager.allUrgencyLevels
                    : t.volunteer.urgencyLabels[val],
                );
              }}
              className="min-h-[48px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-3.5 text-[14px] font-bold text-[#202923] sm:col-span-4 focus:border-[#526B59] focus:outline-none"
            >
              <option value="all">{t.manager.allUrgencyLevels}</option>
              <option value="Critical">{t.volunteer.urgencyLabels.Critical}</option>
              <option value="High">{t.volunteer.urgencyLabels.High}</option>
              <option value="Medium">{t.volunteer.urgencyLabels.Medium}</option>
              <option value="Low">{t.volunteer.urgencyLabels.Low}</option>
            </select>
          </div>

          {/* Received Reports List */}
          <div className="mt-5 space-y-4">
            {filteredReports.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E3E5DF] bg-[#F3F2ED] p-8 text-center">
                <p className="text-[18px] font-bold text-[#202923]">{t.manager.emptyTitle}</p>
                <p className="mt-1 text-[16px] text-[#4B584F]">{t.manager.emptyDesc}</p>
              </div>
            ) : (
              filteredReports.map(({report, priority, stale, writtenMinutesAgo}) => {
                const receivedIso =
                  report.receivedAt ?? report.lastAttemptAt ?? report.createdAt;
                const localized = localizeReport(report);
                const localizedRoute = localizeRoutePath(report.routePath, t);
                const localizedPriorityWhy = formatLocalizedPriorityExplanation(report, priority);
                const localizedPriorityLabel = t.volunteer.urgencyLabels[priority.label];
                const localizedAssignedTeam = report.assignedUnit
                  ? t.manager.units[report.assignedUnit] ?? report.assignedUnit
                  : t.manager.noTeamYetWord;

                const priorityBadgeClass =
                  priority.label === 'Critical'
                    ? 'border-[#E3B8B5] bg-[#FBF2F1] text-[#A94D48]'
                    : priority.label === 'High' || priority.label === 'Medium'
                      ? 'border-[#E7CFA7] bg-[#FDF7EE] text-[#8F6325]'
                      : 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C]';

                const clockWarningSpeech = report.clockMismatch
                  ? ` ${t.security.clockMismatchBadge}.`
                  : '';
                const cardSpeech = `${localized.title}. ${localized.description}. ${t.manager.locationWord} ${localized.locationText}. ${report.peopleAffected} ${t.manager.peopleAffectedWord}. ${t.manager.priorityWord} ${priority.score}, ${localizedPriorityLabel}. ${localizedPriorityWhy} ${t.manager.assignedTeamWord} ${localizedAssignedTeam}.${clockWarningSpeech}`;

                return (
                  <article
                    key={report.id}
                    onClick={() => setSelectedReportId(report.id)}
                    className={`rounded-xl border p-4 sm:p-5 transition-colors cursor-pointer ${
                      selectedEntry?.report.id === report.id
                        ? 'border-[#202923] bg-white ring-1 ring-[#202923]'
                        : 'border-[#E3E5DF] bg-[#F3F2ED]/40 hover:border-[#718477] hover:bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                      <div className="flex flex-wrap items-center gap-2 text-[#4B584F]">
                        <span className="font-mono font-bold text-[#202923]">{report.id}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold text-[#202923]">
                          {t.volunteer.urgencyWord}: {t.volunteer.urgencyLabels[report.urgency]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-bold text-[#202923] tabular-nums">
                          {report.peopleAffected} {t.manager.peopleAffectedWord}
                        </span>
                        {stale && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-[#8F6325]">
                              {t.manager.notUpdatedFor} {writtenMinutesAgo}m
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            speakNow(cardSpeech);
                          }}
                          className="min-h-[40px] rounded-xl border border-[#202923] bg-white px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
                        >
                          {t.common.listen}
                        </button>
                        <span
                          className={`rounded-lg border px-3 py-1 font-mono text-[14px] font-bold tabular-nums ${priorityBadgeClass}`}
                        >
                          {t.manager.priorityWord} {priority.score} · {localizedPriorityLabel}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-2.5 text-[19px] font-bold text-[#202923]">
                      {localized.title}
                    </h3>
                    <p className="mt-1.5 text-[16px] leading-relaxed text-[#4B584F]">
                      {localized.description}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {report.volunteerBadgeId && (
                        <span className="rounded-lg border border-[#E3E5DF] bg-[#F3F2ED] px-3 py-1 text-[14px] font-bold text-[#202923]">
                          {t.security.badgeSentByWord} {report.volunteerBadgeId}
                        </span>
                      )}
                      {report.securitySeal && (
                        <span className="rounded-lg border border-[#C3D3C7] bg-[#EDF3EE] px-3 py-1 text-[14px] font-bold text-[#354B3C]">
                          {t.security.lockedAndSealedBadge}
                        </span>
                      )}
                      {report.clockMismatch && (
                        <span className="rounded-lg border border-[#E7CFA7] bg-[#FDF7EE] px-3 py-1 text-[14px] font-bold text-[#8F6325]">
                          {t.security.clockMismatchBadge}
                        </span>
                      )}
                    </div>

                    {report.clockMismatch && (
                      <p className="mt-2.5 rounded-xl border border-[#E7CFA7] bg-[#FDF7EE] px-3.5 py-2.5 text-[14px] font-semibold text-[#8F6325]">
                        {t.security.clockMismatchExplain}
                      </p>
                    )}

                    {report.voiceClip && (
                      <div className="mt-3 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[14px] font-bold text-[#202923]">
                            {t.voiceForm.voiceClipAttachedLabel}
                          </span>
                          <VoiceClipPlayer clip={report.voiceClip} compact />
                        </div>
                      </div>
                    )}

                    <p className="mt-3 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/60 px-3.5 py-2.5 text-[14px] text-[#202923]">
                      <strong>
                        {t.manager.whyPriority} {localizedPriorityLabel}:
                      </strong>{' '}
                      {localizedPriorityWhy}
                    </p>

                    <div className="mt-3 space-y-1.5 text-[14px] text-[#4B584F]">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-bold text-[#202923]">
                          {t.manager.locationWord} {localized.locationText}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {t.manager.writtenWord}: {formatReportTime(report.createdAt)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {t.manager.receivedLabel} {formatReportTime(receivedIso)}
                        </span>
                      </div>
                      <p className="font-mono text-[14px] font-semibold text-[#202923]">
                        {t.manager.routeTaken}{' '}
                        {localizedRoute.length > 0
                          ? localizedRoute.join(' -> ')
                          : report.deliveryChannel}
                      </p>
                    </div>

                    <div
                      className="mt-4 space-y-3 border-t border-[#E3E5DF] pt-4"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!managerUnlocked && (
                        <div className="rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-2.5 text-[14px] font-bold text-[#4B584F]">
                          {t.security.controlsLockedBanner}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor={`assign-${report.id}`}
                          className="block text-[15px] font-bold text-[#202923]"
                        >
                          {t.manager.assignTeamLabel}
                        </label>
                        <select
                          id={`assign-${report.id}`}
                          value={report.assignedUnit ?? ''}
                          disabled={!managerUnlocked}
                          onChange={(e) => {
                            if (e.target.value) {
                              onAssignUnit(report.id, e.target.value);
                            }
                          }}
                          className="mt-1.5 min-h-[48px] w-full rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-3.5 text-[16px] font-bold text-[#202923] focus:border-[#526B59] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-55"
                        >
                          <option value="">{t.manager.chooseTeamOption}</option>
                          {RESCUE_UNITS.map((unit) => (
                            <option key={unit} value={unit}>
                              {t.manager.units[unit] ?? unit}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {DISPATCH_STATUSES.map((status) => {
                          const active = report.dispatchStatus === status;
                          return (
                            <button
                              key={status}
                              type="button"
                              disabled={!managerUnlocked}
                              onClick={() => onUpdateDispatchStatus(report.id, status)}
                              className={`min-h-[46px] rounded-xl border px-3 py-2 text-[14px] font-bold transition-colors whitespace-nowrap ${
                                !managerUnlocked ? 'cursor-not-allowed opacity-55' : 'cursor-pointer'
                              } ${
                                active
                                  ? status === 'Resolved'
                                    ? 'border-[#526B59] bg-[#526B59] text-white'
                                    : status === 'In Progress'
                                      ? 'border-[#202923] bg-[#202923] text-white'
                                      : status === 'Assigned'
                                        ? 'border-[#C18B42] bg-[#C18B42] text-white'
                                        : 'border-[#A94D48] bg-[#A94D48] text-white'
                                  : 'border-[#E3E5DF] bg-[#F3F2ED] text-[#202923] hover:bg-[#E7E9E2]'
                              }`}
                            >
                              {t.manager.statuses[status]}
                            </button>
                          );
                        })}
                      </div>
                    </div>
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
