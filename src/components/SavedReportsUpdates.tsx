import React, {useState} from 'react';
import {formatTemplate, useI18n} from '../contexts/I18nContext';
import {localizeRoutePath} from '../lib/routeLocalize';
import {buildSmsHref, buildSmsPayload, formatReportTime} from '../lib/storage';
import {DisasterReport, FieldUpdateItem} from '../types/resqnet';
import {VoiceClipPlayer} from './VoiceClipPlayer';

interface SavedReportsUpdatesProps {
  reports: DisasterReport[];
  fieldUpdates: FieldUpdateItem[];
  pendingFieldUpdatesCount: number;
  hasVolunteerConnection: boolean;
  onRetryReport: (id: string) => void;
  onSyncAllPending: () => void;
  onGoToSendForm: () => void;
}

export const SavedReportsUpdates: React.FC<SavedReportsUpdatesProps> = ({
  reports,
  fieldUpdates,
  pendingFieldUpdatesCount,
  hasVolunteerConnection,
  onRetryReport,
  onSyncAllPending,
  onGoToSendForm,
}) => {
  const {t, speakNow, speakOnTap, localizeReport} = useI18n();

  const [outboxFilter, setOutboxFilter] = useState<'all' | 'Pending' | 'Failed' | 'Sent'>('all');
  const [expandedSmsId, setExpandedSmsId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const myReports = reports.filter((r) => r.isLocalSubmission || r.syncStatus !== 'Sent');
  const displayedOutbox = (myReports.length > 0 ? myReports : reports).filter((r) => {
    if (outboxFilter === 'all') return true;
    if (outboxFilter === 'Pending') return r.syncStatus === 'Pending' || r.syncStatus === 'Sending';
    return r.syncStatus === outboxFilter;
  });

  const pendingOrFailedCount = reports.filter(
    (r) => !r.tamperDetected && (r.syncStatus === 'Pending' || r.syncStatus === 'Failed'),
  ).length;
  const sentCount = reports.filter((r) => r.syncStatus === 'Sent' && !r.tamperDetected).length;

  const handleCopySms = async (report: DisasterReport) => {
    try {
      await navigator.clipboard.writeText(buildSmsPayload(report));
      setCopiedId(report.id);
      speakOnTap(t.volunteer.copied);
      setTimeout(() => setCopiedId((prev) => (prev === report.id ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Heading Card */}
      <section className="rounded-2xl border border-[#E3E5DF] bg-white p-6 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-[28px] sm:text-[32px] font-bold leading-tight text-[#202923]">
              {t.common.navOutbox}
            </h1>
            <p className="mt-2 text-[16px] leading-relaxed text-[#4B584F]">
              {t.volunteer.outboxSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                speakNow(
                  `${t.common.navOutbox}. ${t.volunteer.outboxSubtitle} ${pendingOrFailedCount} ${t.overview.cardWaiting}. ${sentCount} ${t.overview.cardSentSafely}.`,
                )
              }
              className="min-h-[46px] rounded-xl border-2 border-[#202923] bg-white px-4 py-2 text-[15px] font-bold text-[#202923] hover:bg-[#F3F2ED] whitespace-nowrap cursor-pointer"
            >
              {t.common.listen}
            </button>

            <button
              type="button"
              onClick={onGoToSendForm}
              className="min-h-[48px] rounded-xl bg-[#526B59] px-5 py-2.5 text-[16px] font-bold text-white transition-colors hover:bg-[#425848] whitespace-nowrap cursor-pointer"
            >
              {t.common.sendHelpRequestBtn}
            </button>
          </div>
        </div>
      </section>

      {/* My Saved Reports (Offline Outbox) */}
      <section className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[21px] sm:text-[24px] font-bold text-[#202923]">
              {t.volunteer.outboxTitle}
            </h2>
            <p className="mt-1 text-[16px] text-[#4B584F]">{t.volunteer.outboxSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => speakNow(`${t.volunteer.outboxTitle}. ${t.volunteer.outboxSubtitle}`)}
              className="min-h-[44px] rounded-xl border border-[#202923] bg-white px-4 py-2 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] whitespace-nowrap cursor-pointer"
            >
              {t.common.listen}
            </button>
            {pendingOrFailedCount > 0 && (
              <button
                type="button"
                onClick={onSyncAllPending}
                className="min-h-[46px] rounded-xl bg-[#526B59] px-5 py-2 text-[15px] font-bold text-white transition-colors hover:bg-[#425848] whitespace-nowrap cursor-pointer"
              >
                {t.volunteer.sendAllWaiting} ({pendingOrFailedCount})
              </button>
            )}
          </div>
        </div>

        {/* Outbox Filter Tabs */}
        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-[#E3E5DF] bg-[#F3F2ED] p-1.5 sm:grid-cols-4">
          {(['all', 'Pending', 'Failed', 'Sent'] as const).map((tab) => {
            const active = outboxFilter === tab;
            const label =
              tab === 'all'
                ? t.volunteer.filterAll
                : tab === 'Pending'
                  ? t.volunteer.filterWaiting
                  : tab === 'Failed'
                    ? t.volunteer.filterFailed
                    : t.volunteer.filterSent;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setOutboxFilter(tab);
                  speakOnTap(label);
                }}
                className={`min-h-[44px] rounded-lg px-3 py-2 text-[15px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#202923] text-white'
                    : 'text-[#202923] hover:bg-white'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="mt-5 space-y-4">
          {displayedOutbox.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E3E5DF] bg-[#F3F2ED] p-8 text-center">
              <p className="text-[18px] font-bold text-[#202923]">{t.volunteer.emptyOutboxTitle}</p>
              <p className="mt-1.5 text-[16px] text-[#4B584F]">{t.volunteer.emptyOutboxDesc}</p>
            </div>
          ) : (
            displayedOutbox.map((report) => {
              const isPendingOrFailed =
                !report.tamperDetected &&
                (report.syncStatus === 'Pending' || report.syncStatus === 'Failed');
              const smsExpanded = expandedSmsId === report.id;
              const localized = localizeReport(report);
              const localizedRoute = localizeRoutePath(report.routePath, t);

              const statusBadgeClass =
                report.syncStatus === 'Sent'
                  ? 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C]'
                  : report.syncStatus === 'Failed'
                    ? 'border-[#E3B8B5] bg-[#FBF2F1] text-[#A94D48]'
                    : 'border-[#E7CFA7] bg-[#FDF7EE] text-[#8F6325]';

              const statusLabel =
                report.syncStatus === 'Sent'
                  ? t.volunteer.statusSent
                  : report.syncStatus === 'Failed'
                    ? t.volunteer.statusFailed
                    : report.syncStatus === 'Sending'
                      ? t.volunteer.statusSending
                      : t.volunteer.statusWaiting;

              const reportSpeech = `${localized.title}. ${localized.description}. ${t.manager.locationWord} ${localized.locationText}. ${report.peopleAffected} ${t.volunteer.peopleNeedHelp}. ${statusLabel}.`;

              return (
                <article
                  key={report.id}
                  className="rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/55 p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                    <div className="flex flex-wrap items-center gap-2 text-[#4B584F]">
                      <span className="font-mono font-bold text-[#202923]">{report.id}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {formatReportTime(report.createdAt)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-bold ${
                          report.urgency === 'Critical'
                            ? 'text-[#A94D48]'
                            : report.urgency === 'High'
                              ? 'text-[#C18B42]'
                              : 'text-[#202923]'
                        }`}
                      >
                        {t.volunteer.urgencyLabels[report.urgency]} {t.volunteer.urgencyWord}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakNow(reportSpeech)}
                        className="min-h-[40px] rounded-xl border border-[#202923] bg-white px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
                      >
                        {t.common.listen}
                      </button>
                      <span className={`rounded-lg border px-3 py-1 text-[14px] font-bold ${statusBadgeClass}`}>
                        {statusLabel}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-2.5 text-[19px] font-bold text-[#202923]">{localized.title}</h3>
                  <p className="mt-1.5 text-[16px] leading-relaxed text-[#4B584F]">
                    {localized.description}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px] text-[#4B584F]">
                    <span className="font-bold text-[#202923]">{localized.locationText}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-bold text-[#202923] tabular-nums">
                      {report.peopleAffected} {t.volunteer.peopleNeedHelp}
                    </span>
                    {report.volunteerBadgeId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#202923]">
                          {t.security.badgeSentByWord} {report.volunteerBadgeId}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {report.tamperDetected ? (
                      <span className="rounded-lg border border-[#E3B8B5] bg-[#FBF2F1] px-3 py-1 text-[14px] font-bold text-[#A94D48]">
                        {t.security.tamperBlockedBannerTitle}
                      </span>
                    ) : report.securitySeal ? (
                      <span className="rounded-lg border border-[#C3D3C7] bg-[#EDF3EE] px-3 py-1 text-[14px] font-bold text-[#354B3C]">
                        {t.security.lockedAndSealedBadge}
                      </span>
                    ) : null}

                    {report.clockMismatch && (
                      <span className="rounded-lg border border-[#E7CFA7] bg-[#FDF7EE] px-3 py-1 text-[14px] font-bold text-[#8F6325]">
                        {t.security.clockMismatchBadge}
                      </span>
                    )}
                  </div>

                  {localizedRoute.length > 0 && (
                    <p className="mt-3 rounded-xl border border-[#E3E5DF] bg-white px-3.5 py-2.5 font-mono text-[14px] text-[#202923]">
                      {t.volunteer.pathWord} {localizedRoute.join(' -> ')}
                    </p>
                  )}

                  {report.voiceClip && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3E5DF] bg-white px-3.5 py-2.5">
                      <span className="text-[14px] font-bold text-[#4B584F]">
                        {t.voiceForm.voiceClipAttachedLabel}
                      </span>
                      <VoiceClipPlayer clip={report.voiceClip} compact />
                    </div>
                  )}

                  {isPendingOrFailed && (
                    <div className="mt-4 space-y-2.5 border-t border-[#E3E5DF] pt-4">
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => onRetryReport(report.id)}
                          className="min-h-[48px] flex-1 rounded-xl bg-[#526B59] px-4 py-2.5 text-[16px] font-bold text-white transition-colors hover:bg-[#425848] whitespace-nowrap cursor-pointer"
                        >
                          {t.volunteer.trySendingAgain}
                        </button>

                        <a
                          href={buildSmsHref(report)}
                          onClick={() => speakOnTap(t.volunteer.sendBySms)}
                          className="inline-flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-[#E3B8B5] bg-[#FBF2F1] px-4 py-2.5 text-[16px] font-bold text-[#A94D48] transition-colors hover:bg-[#F5E1DF] whitespace-nowrap"
                        >
                          {t.volunteer.sendBySms}
                        </a>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const next = smsExpanded ? null : report.id;
                          setExpandedSmsId(next);
                          speakOnTap(
                            smsExpanded ? t.volunteer.hideSmsText : t.volunteer.seeSmsText,
                          );
                        }}
                        className="py-1 text-[14px] font-bold text-[#202923] underline underline-offset-4 hover:text-[#526B59] cursor-pointer"
                      >
                        {smsExpanded ? t.volunteer.hideSmsText : t.volunteer.seeSmsText}
                      </button>
                    </div>
                  )}

                  {smsExpanded && (
                    <div className="mt-3 rounded-xl border border-[#E3E5DF] bg-white p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[14px] font-bold text-[#202923]">
                          {t.volunteer.smsReadyLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopySms(report)}
                          className="min-h-[40px] rounded-lg border border-[#E3E5DF] bg-[#F3F2ED] px-3.5 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#E7E9E2] cursor-pointer"
                        >
                          {copiedId === report.id ? t.volunteer.copied : t.volunteer.copyText}
                        </button>
                      </div>
                      <pre className="mt-2.5 whitespace-pre-wrap font-mono text-[14px] leading-relaxed text-[#202923]">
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

      {/* Updates for All Volunteers Board */}
      <section className="rounded-2xl border border-[#E3E5DF] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[21px] sm:text-[24px] font-bold text-[#202923]">
              {t.fieldUpdates.sectionTitle}
            </h2>
            <p className="mt-1 text-[16px] text-[#4B584F]">{t.fieldUpdates.sectionSubtitle}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                speakNow(`${t.fieldUpdates.sectionTitle}. ${t.fieldUpdates.sectionSubtitle}`)
              }
              className="min-h-[42px] rounded-xl border border-[#202923] bg-white px-4 py-1.5 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
            >
              {t.common.listen}
            </button>
            <span
              className={`rounded-lg border px-3.5 py-2 text-[14px] font-bold whitespace-nowrap ${
                hasVolunteerConnection
                  ? 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C]'
                  : 'border-[#E7CFA7] bg-[#FDF7EE] text-[#8F6325]'
              }`}
            >
              {hasVolunteerConnection
                ? t.fieldUpdates.syncStatusOnline
                : t.fieldUpdates.syncStatusOffline}
            </span>
          </div>
        </div>

        {!hasVolunteerConnection && pendingFieldUpdatesCount > 0 && (
          <div
            role="status"
            className="mt-4 rounded-xl border border-[#E7CFA7] bg-[#FDF7EE] px-4 py-3 text-[15px] font-bold text-[#8F6325]"
          >
            {formatTemplate(t.fieldUpdates.offlineHoldBanner, {
              count: pendingFieldUpdatesCount,
            })}
          </div>
        )}

        {fieldUpdates.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-[#E3E5DF] bg-[#F3F2ED] p-8 text-center">
            <p className="text-[18px] font-bold text-[#202923]">{t.fieldUpdates.emptyTitle}</p>
            <p className="mt-1 text-[16px] text-[#4B584F]">{t.fieldUpdates.emptyDesc}</p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {fieldUpdates.map((item) => {
              const sampleCopy = t.sampleReports[item.reportId];
              const displayTitle = sampleCopy ? sampleCopy.title : item.title;
              const displayDesc = sampleCopy ? sampleCopy.description : item.description;
              const displayLocation = sampleCopy ? sampleCopy.locationText : item.locationText;
              const localizedUrgency = t.volunteer.urgencyLabels[item.urgency];
              const localizedStatus = t.manager.statuses[item.dispatchStatus] ?? item.dispatchStatus;
              const localizedUnit = item.assignedUnit
                ? t.manager.units[item.assignedUnit] ?? item.assignedUnit
                : null;

              const rescueStatusLabel = localizedUnit
                ? item.dispatchStatus === 'Assigned'
                  ? `${localizedUnit} ${t.fieldUpdates.teamAssignedSuffix}`
                  : `${localizedUnit} · ${localizedStatus}`
                : item.dispatchStatus === 'Unassigned'
                  ? t.fieldUpdates.waitingForTeam
                  : localizedStatus;

              const rescueBadgeClass =
                item.dispatchStatus === 'Resolved'
                  ? 'border-[#C3D3C7] bg-[#EDF3EE] text-[#354B3C]'
                  : item.dispatchStatus === 'Unassigned'
                    ? 'border-[#E7CFA7] bg-[#FDF7EE] text-[#8F6325]'
                    : 'border-[#202923] bg-[#202923] text-white';

              const updateSpeech = `${displayTitle}. ${t.manager.locationWord} ${displayLocation}. ${item.peopleAffected} ${t.manager.peopleAffectedWord}. ${localizedUrgency} ${t.volunteer.urgencyWord}. ${rescueStatusLabel}. ${displayDesc}`;

              return (
                <article
                  key={item.reportId}
                  className="rounded-xl border border-[#E3E5DF] bg-[#F3F2ED]/55 p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
                    <div className="flex flex-wrap items-center gap-2 text-[#4B584F]">
                      <span className="font-mono font-bold text-[#202923]">{item.reportId}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-bold ${
                          item.urgency === 'Critical'
                            ? 'text-[#A94D48]'
                            : item.urgency === 'High'
                              ? 'text-[#C18B42]'
                              : 'text-[#202923]'
                        }`}
                      >
                        {localizedUrgency} {t.volunteer.urgencyWord}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => speakNow(updateSpeech)}
                        className="min-h-[38px] rounded-xl border border-[#202923] bg-white px-3.5 py-1 text-[14px] font-bold text-[#202923] hover:bg-[#F3F2ED] cursor-pointer"
                      >
                        {t.common.listen}
                      </button>
                      <span className="font-mono text-[14px] text-[#4B584F] tabular-nums">
                        {t.fieldUpdates.updatedLabel} {formatReportTime(item.updatedAt)}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-2.5 text-[19px] font-bold text-[#202923]">{displayTitle}</h3>
                  <p className="mt-1.5 text-[16px] leading-relaxed text-[#4B584F]">
                    {displayDesc}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px] text-[#4B584F]">
                    <span className="font-bold text-[#202923]">
                      {t.manager.locationWord} {displayLocation}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono font-bold text-[#202923] tabular-nums">
                      {item.peopleAffected} {t.manager.peopleAffectedWord}
                    </span>
                    {item.volunteerBadgeId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-[#202923]">
                          {t.security.badgeSentByWord} {item.volunteerBadgeId}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E3E5DF] pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-lg border px-3 py-1.5 text-[14px] font-bold ${rescueBadgeClass}`}
                      >
                        {rescueStatusLabel}
                      </span>
                      {item.securitySeal && (
                        <span className="rounded-lg border border-[#C3D3C7] bg-[#EDF3EE] px-3 py-1.5 text-[14px] font-bold text-[#354B3C]">
                          {t.security.lockedAndSealedBadge}
                        </span>
                      )}
                      {item.clockMismatch && (
                        <span className="rounded-lg border border-[#E7CFA7] bg-[#FDF7EE] px-3 py-1.5 text-[14px] font-bold text-[#8F6325]">
                          {t.security.clockMismatchBadge}
                        </span>
                      )}
                    </div>

                    {item.voiceClip && <VoiceClipPlayer clip={item.voiceClip} compact />}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
