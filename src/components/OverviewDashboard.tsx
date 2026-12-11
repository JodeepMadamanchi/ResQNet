import React, {useMemo} from 'react';
import {useI18n} from '../contexts/I18nContext';
import {calculatePriorityScore, formatReportTime} from '../lib/storage';
import {DisasterReport} from '../types/resqnet';
import {OfflineSafetyCard} from './OfflineSafetyCard';

interface OverviewDashboardProps {
  reports: DisasterReport[];
  browserOnline: boolean;
  checkedSafetyIds: string[];
  onToggleSafetyCheck: (id: string) => void;
  onNavigate: (view: 'overview' | 'volunteer' | 'outbox' | 'coordinator') => void;
  onResetDemo: () => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  reports,
  browserOnline,
  checkedSafetyIds,
  onToggleSafetyCheck,
  onNavigate,
  onResetDemo,
}) => {
  const {t, localizeReport} = useI18n();
  const effectiveOffline = !browserOnline;

  const sentReports = reports.filter((r) => r.syncStatus === 'Sent' && !r.tamperDetected);
  const waitingReports = reports.filter(
    (r) =>
      !r.tamperDetected &&
      (r.syncStatus === 'Pending' || r.syncStatus === 'Failed' || r.syncStatus === 'Sending'),
  );
  const unassignedCount = sentReports.filter((r) => r.dispatchStatus === 'Unassigned').length;

  const topPriorityReport = useMemo(() => {
    const active = sentReports.filter((r) => r.dispatchStatus !== 'Resolved');
    if (active.length === 0) return null;
    return [...active]
      .map((r) => ({report: r, eval: calculatePriorityScore(r)}))
      .sort((a, b) => b.eval.score - a.eval.score)[0];
  }, [sentReports]);

  const statusText = effectiveOffline ? t.common.statusOffline : t.common.statusOnline;

  return (
    <div className="space-y-6">
      {/* Main Welcome & Quick Start Card */}
      <section className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-[#202923] [text-wrap:balance]">
              {t.overview.heroTitle}
            </h1>
            {t.overview.heroDesc && (
              <p className="mt-1.5 text-[16px] font-medium text-[#4B584F]">
                {t.overview.heroDesc}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onResetDemo}
            className="min-h-[46px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-2 text-[15px] font-bold text-[#202923] transition-colors hover:bg-[#E7E9E2] whitespace-nowrap cursor-pointer"
          >
            {t.overview.resetSampleData}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('volunteer')}
            className="min-h-[52px] rounded-xl bg-[#526B59] px-6 py-3 text-[17px] font-bold text-white transition-colors hover:bg-[#425848] cursor-pointer"
          >
            {t.common.sendHelpRequestBtn}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('outbox')}
            className="min-h-[52px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-5 py-3 text-[16px] font-bold text-[#202923] transition-colors hover:bg-[#E7E9E2] cursor-pointer"
          >
            {t.common.viewSavedOutboxBtn}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('coordinator')}
            className="min-h-[52px] rounded-xl border border-[#E3E5DF] bg-white px-5 py-3 text-[16px] font-bold text-[#202923] transition-colors hover:bg-[#F3F2ED] cursor-pointer"
          >
            {t.overview.openManagerScreen}
          </button>
        </div>
      </section>

      {/* 4 Clean Stat Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">
            {t.overview.statNetworkStatus}
          </p>
          <div className="mt-2.5">
            <span
              className={`inline-block rounded-lg px-3.5 py-1.5 text-[18px] font-bold text-white ${
                effectiveOffline ? 'bg-[#A94D48]' : 'bg-[#526B59]'
              }`}
            >
              {statusText}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">{t.overview.statWaiting}</p>
          <p className="mt-2 font-mono text-[30px] font-bold text-[#C18B42] tabular-nums">
            {waitingReports.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">{t.overview.statDelivered}</p>
          <p className="mt-2 font-mono text-[30px] font-bold text-[#526B59] tabular-nums">
            {sentReports.length}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">
            {t.overview.statOfflineReady}
          </p>
          <p className="mt-2 text-[24px] font-bold text-[#526B59]">
            {t.overview.statReadyValue}
          </p>
        </div>
      </div>

      {/* 3 Connected Screens */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <article className="flex flex-col justify-between rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
          <div>
            <p className="text-[14px] font-bold text-[#718477]">
              {t.overview.step1Label} · {reports.length} {t.overview.reportsWord}
            </p>
            <h2 className="mt-2 text-[21px] font-bold text-[#202923]">{t.overview.step1Title}</h2>
            {waitingReports[0] && (
              <p className="mt-3 rounded-xl border border-[#E7CFA7] bg-[#FDF7EE] px-4 py-3 text-[14px] font-semibold text-[#8F6325]">
                {t.overview.latestWaiting} <strong>{waitingReports[0].id}</strong> —{' '}
                {localizeReport(waitingReports[0]).title}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('volunteer')}
            className="mt-5 min-h-[48px] w-full rounded-xl bg-[#526B59] px-4 py-2.5 text-[16px] font-bold text-white transition-colors hover:bg-[#425848] cursor-pointer"
          >
            {t.overview.step1Btn}
          </button>
        </article>

        <article className="flex flex-col justify-between rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
          <div>
            <p className="text-[14px] font-bold text-[#718477]">
              {t.overview.cardSavedOutbox} · {waitingReports.length} {t.overview.cardWaiting}
            </p>
            <h2 className="mt-2 text-[21px] font-bold text-[#202923]">
              {t.common.viewSavedOutboxBtn}
            </h2>
            <p className="mt-3 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-3 font-mono text-[14px] font-bold text-[#202923] tabular-nums">
              {waitingReports.length} {t.overview.cardWaiting} · {sentReports.length}{' '}
              {t.overview.cardSentSafely}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('outbox')}
            className="mt-5 min-h-[48px] w-full rounded-xl bg-[#202923] px-4 py-2.5 text-[16px] font-bold text-white transition-colors hover:bg-[#313E36] cursor-pointer"
          >
            {t.common.viewSavedOutboxBtn}
          </button>
        </article>

        <article className="flex flex-col justify-between rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
          <div>
            <p className="text-[14px] font-bold text-[#718477]">
              {t.overview.step3Label} · {unassignedCount} {t.overview.cardUnassigned}
            </p>
            <h2 className="mt-2 text-[21px] font-bold text-[#202923]">{t.overview.step3Title}</h2>
            {topPriorityReport && (
              <p className="mt-3 rounded-xl border border-[#E3B8B5] bg-[#FBF2F1] px-4 py-3 text-[14px] font-semibold text-[#A94D48]">
                {t.overview.topPriority} ({topPriorityReport.eval.score}):{' '}
                <strong>{localizeReport(topPriorityReport.report).title}</strong> ·{' '}
                {formatReportTime(topPriorityReport.report.createdAt)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('coordinator')}
            className="mt-5 min-h-[48px] w-full rounded-xl bg-[#202923] px-4 py-2.5 text-[16px] font-bold text-white transition-colors hover:bg-[#313E36] cursor-pointer"
          >
            {t.overview.step3Btn}
          </button>
        </article>
      </div>

      {/* Offline Flood Safety Tips & Helplines */}
      <OfflineSafetyCard
        checkedIds={checkedSafetyIds}
        onToggleCheck={onToggleSafetyCheck}
      />
    </div>
  );
};
