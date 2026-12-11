import React, {useMemo} from 'react';
import {useI18n} from '../contexts/I18nContext';
import {
  calculatePriorityScore,
  findRouteToCoordinator,
  formatReportTime,
} from '../lib/storage';
import {
  DisasterReport,
  NetworkLink,
  NetworkNode,
  NetworkSimMode,
} from '../types/resqnet';
import {OfflineSafetyCard} from './OfflineSafetyCard';

interface OverviewDashboardProps {
  reports: DisasterReport[];
  nodes: NetworkNode[];
  links: NetworkLink[];
  networkMode: NetworkSimMode;
  browserOnline: boolean;
  checkedSafetyIds: string[];
  onToggleSafetyCheck: (id: string) => void;
  onNavigate: (view: 'overview' | 'volunteer' | 'outbox' | 'network' | 'coordinator') => void;
  onResetDemo: () => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  reports,
  nodes,
  links,
  networkMode,
  browserOnline,
  checkedSafetyIds,
  onToggleSafetyCheck,
  onNavigate,
  onResetDemo,
}) => {
  const {t, speakNow, localizeReport} = useI18n();
  const effectiveOffline = !browserOnline || networkMode === 'offline';

  const routeA = useMemo(
    () => findRouteToCoordinator('node-a', nodes, links, networkMode, browserOnline),
    [nodes, links, networkMode, browserOnline],
  );
  const routeB = useMemo(
    () => findRouteToCoordinator('node-b', nodes, links, networkMode, browserOnline),
    [nodes, links, networkMode, browserOnline],
  );

  const sentReports = reports.filter((r) => r.syncStatus === 'Sent' && !r.tamperDetected);
  const waitingReports = reports.filter(
    (r) =>
      !r.tamperDetected &&
      (r.syncStatus === 'Pending' || r.syncStatus === 'Failed' || r.syncStatus === 'Sending'),
  );
  const unassignedCount = sentReports.filter((r) => r.dispatchStatus === 'Unassigned').length;
  const activeNodesCount = nodes.filter((n) => n.online).length;

  const topPriorityReport = useMemo(() => {
    const active = sentReports.filter((r) => r.dispatchStatus !== 'Resolved');
    if (active.length === 0) return null;
    return [...active]
      .map((r) => ({report: r, eval: calculatePriorityScore(r)}))
      .sort((a, b) => b.eval.score - a.eval.score)[0];
  }, [sentReports]);

  const statusText = effectiveOffline
    ? t.common.statusOffline
    : networkMode === 'weak'
      ? t.common.statusWeak
      : t.overview.connected;

  const handleListenSummary = () => {
    const summary = `${t.overview.heroTitle}. ${t.overview.heroDesc} ${t.overview.cardConnectionStatus}: ${statusText}. ${t.overview.cardSavedOutbox}: ${waitingReports.length} ${t.overview.cardWaiting}, ${sentReports.length} ${t.overview.cardSentSafely}. ${t.overview.cardStationsActive}: ${activeNodesCount} ${t.overview.cardOf5On}. ${t.overview.cardWaitingTeam}: ${unassignedCount} ${t.overview.cardUnassigned}.`;
    speakNow(summary);
  };

  return (
    <div className="space-y-6">
      {/* Main Welcome & Quick Start Card */}
      <section className="rounded-2xl border border-[#E3E5DF] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-[#202923] [text-wrap:balance]">
              {t.overview.heroTitle}
            </h1>
            <p className="mt-2.5 text-[17px] leading-relaxed text-[#4B584F]">
              {t.overview.heroDesc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleListenSummary}
              className="min-h-[46px] rounded-xl border-2 border-[#202923] bg-white px-4 py-2 text-[15px] font-bold text-[#202923] transition-colors hover:bg-[#F3F2ED] whitespace-nowrap cursor-pointer"
            >
              {t.common.listen}
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              className="min-h-[46px] rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-2 text-[15px] font-bold text-[#202923] transition-colors hover:bg-[#E7E9E2] whitespace-nowrap cursor-pointer"
            >
              {t.overview.resetSampleData}
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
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
            onClick={() => onNavigate('network')}
            className="min-h-[52px] rounded-xl border border-[#E3E5DF] bg-white px-5 py-3 text-[16px] font-bold text-[#202923] transition-colors hover:bg-[#F3F2ED] cursor-pointer"
          >
            {t.overview.openConnectionMap}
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

      {/* 4-Column Clear Status Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">
            {t.overview.cardConnectionStatus}
          </p>
          <p
            className={`mt-2 text-[22px] font-bold ${
              effectiveOffline
                ? 'text-[#A94D48]'
                : networkMode === 'weak'
                  ? 'text-[#C18B42]'
                  : 'text-[#526B59]'
            }`}
          >
            {statusText}
          </p>
          <p className="mt-1.5 text-[14px] text-[#4B584F]">
            {browserOnline ? t.overview.cardWorksOffline : t.overview.cardSignalOff}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">{t.overview.cardSavedOutbox}</p>
          <p className="mt-2 font-mono text-[24px] font-bold text-[#C18B42] tabular-nums">
            {waitingReports.length} {t.overview.cardWaiting}
          </p>
          <p className="mt-1.5 text-[14px] text-[#4B584F]">
            {sentReports.length} {t.overview.cardSentSafely}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">
            {t.overview.cardStationsActive}
          </p>
          <p className="mt-2 font-mono text-[24px] font-bold text-[#202923] tabular-nums">
            {activeNodesCount} {t.overview.cardOf5On}
          </p>
          <p className="mt-1.5 text-[14px] text-[#4B584F]">
            {routeA || routeB ? t.overview.cardPathOpen : t.overview.cardAllBlocked}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E3E5DF] bg-white p-5">
          <p className="text-[15px] font-semibold text-[#718477]">{t.overview.cardWaitingTeam}</p>
          <p className="mt-2 font-mono text-[24px] font-bold text-[#A94D48] tabular-nums">
            {unassignedCount} {t.overview.cardUnassigned}
          </p>
          <p className="mt-1.5 text-[14px] text-[#4B584F]">{t.overview.cardOnManagerScreen}</p>
        </div>
      </div>

      {/* 3 Connected Screens */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <article className="flex flex-col justify-between rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-bold text-[#718477]">
                {t.overview.step1Label} ({reports.length} {t.overview.reportsWord})
              </p>
              <button
                type="button"
                onClick={() => speakNow(`${t.overview.step1Title}. ${t.overview.step1Desc}`)}
                className="min-h-[38px] rounded-xl border border-[#202923] bg-white px-3 py-1 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
              >
                {t.common.listen}
              </button>
            </div>
            <h2 className="mt-2.5 text-[21px] font-bold text-[#202923]">{t.overview.step1Title}</h2>
            <p className="mt-2 text-[16px] leading-relaxed text-[#4B584F]">
              {t.overview.step1Desc}
            </p>
            {waitingReports[0] && (
              <p className="mt-3.5 rounded-xl border border-[#E7CFA7] bg-[#FDF7EE] px-4 py-3 text-[14px] font-semibold text-[#8F6325]">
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
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-bold text-[#718477]">
                {t.overview.step2Label} (
                {routeA || routeB ? t.overview.connected : t.overview.blocked})
              </p>
              <button
                type="button"
                onClick={() => speakNow(`${t.overview.step2Title}. ${t.overview.step2Desc}`)}
                className="min-h-[38px] rounded-xl border border-[#202923] bg-white px-3 py-1 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
              >
                {t.common.listen}
              </button>
            </div>
            <h2 className="mt-2.5 text-[21px] font-bold text-[#202923]">{t.overview.step2Title}</h2>
            <p className="mt-2 text-[16px] leading-relaxed text-[#4B584F]">
              {t.overview.step2Desc}
            </p>
            <p className="mt-3.5 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] px-4 py-3 font-mono text-[14px] text-[#202923]">
              {t.overview.phoneAPath}{' '}
              {routeA
                ? routeA.map((id) => t.network.nodeLabels[id]?.short ?? id).join(' -> ')
                : t.overview.waitingOnPhone}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('network')}
            className="mt-5 min-h-[48px] w-full rounded-xl bg-[#202923] px-4 py-2.5 text-[16px] font-bold text-white transition-colors hover:bg-[#313E36] cursor-pointer"
          >
            {t.overview.step2Btn}
          </button>
        </article>

        <article className="flex flex-col justify-between rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[14px] font-bold text-[#718477]">
                {t.overview.step3Label} ({sentReports.length} {t.overview.received})
              </p>
              <button
                type="button"
                onClick={() => speakNow(`${t.overview.step3Title}. ${t.overview.step3Desc}`)}
                className="min-h-[38px] rounded-xl border border-[#202923] bg-white px-3 py-1 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
              >
                {t.common.listen}
              </button>
            </div>
            <h2 className="mt-2.5 text-[21px] font-bold text-[#202923]">{t.overview.step3Title}</h2>
            <p className="mt-2 text-[16px] leading-relaxed text-[#4B584F]">
              {t.overview.step3Desc}
            </p>
            {topPriorityReport && (
              <p className="mt-3.5 rounded-xl border border-[#E3B8B5] bg-[#FBF2F1] px-4 py-3 text-[14px] font-semibold text-[#A94D48]">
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
